import "server-only";
import { prisma } from "@/lib/prisma";
import { sendToUser, pushConfigured, type PushPayload } from "@/lib/push";
import { buildDailyPayload, type DayActivity } from "@/lib/notifyMessages";
import { paidOfFine, pendingOfFine } from "@/lib/queries";
import { getMatchExcludedPlayers } from "@/lib/matchEligibility";
import {
  madridParts,
  madridYmd,
  weekdayEs,
  addDaysYmd,
  shortDmy,
  monthName,
  previousMonth,
  euro,
} from "@/lib/madrid";
import { materialGroupForDate, mondayOfYmd } from "@/lib/material";

// ─────────────────────────────────────────────────────────────────────────────
// Avisos automáticos (push). Cada aviso por destinatario se registra en
// NotificationLog con una clave única, de modo que los reintentos y las
// ejecuciones simultáneas no generan duplicados.
// ─────────────────────────────────────────────────────────────────────────────

const STALE_SENDING_MS = 30 * 60 * 1000;
const MAX_ATTEMPTS = 3;

async function claim(key: string, kind: string, userId: string): Promise<boolean> {
  try {
    await prisma.notificationLog.create({ data: { key, kind, userId } });
    return true;
  } catch (err) {
    if ((err as { code?: string })?.code !== "P2002") throw err;
  }
  // Ya existía: solo se reintenta si falló antes o se quedó a medias.
  const stale = new Date(Date.now() - STALE_SENDING_MS);
  const re = await prisma.notificationLog.updateMany({
    where: {
      key,
      attempts: { lt: MAX_ATTEMPTS },
      OR: [
        { status: "FAILED" },
        { status: "SENDING", updatedAt: { lt: stale } },
      ],
    },
    data: { status: "SENDING", attempts: { increment: 1 } },
  });
  return re.count === 1;
}

export type Outcome = "sent" | "no-device" | "failed" | "skipped";

export async function notifyOnce(
  key: string,
  kind: string,
  userId: string,
  payload: PushPayload,
): Promise<Outcome> {
  if (!(await claim(key, kind, userId))) return "skipped";
  try {
    const r = await sendToUser(userId, payload);
    const status =
      r.devices === 0 ? "NO_DEVICE" : r.accepted > 0 ? "SENT" : "FAILED";
    await prisma.notificationLog.update({
      where: { key },
      data: {
        status,
        devices: r.devices,
        accepted: r.accepted,
        failed: r.failed,
      },
    });
    return status === "SENT" ? "sent" : status === "NO_DEVICE" ? "no-device" : "failed";
  } catch (err) {
    console.error("notifyOnce", key, err);
    await prisma.notificationLog
      .update({
        where: { key },
        data: { status: "FAILED", detail: String((err as Error)?.message).slice(0, 300) },
      })
      .catch(() => undefined);
    return "failed";
  }
}

// Ejecuta tareas en lotes pequeños para no saturar la función serverless.
async function inBatches<T>(items: T[], size: number, fn: (x: T) => Promise<unknown>) {
  for (let i = 0; i < items.length; i += size) {
    await Promise.allSettled(items.slice(i, i + size).map(fn));
  }
}

// ── Destinatarios ────────────────────────────────────────────────────────────

// Jugadores ACTIVOS con cuenta vinculada. Inactivos, pendientes y fichas sin
// cuenta quedan fuera.
async function activePlayerUsers() {
  const rows = await prisma.player.findMany({
    where: { status: "ACTIVE", userId: { not: null } },
    select: { id: true, userId: true },
  });
  return rows.map((p) => ({ playerId: p.id, userId: p.userId as string }));
}

async function coachUserIds(): Promise<string[]> {
  const rows = await prisma.user.findMany({
    where: { role: "COACH" },
    select: { id: true },
  });
  return rows.map((u) => u.id);
}

// ── A) Primera publicación de una semana ─────────────────────────────────────

export async function notifyPlanPublished(planId: string) {
  if (!pushConfigured()) return;
  const plan = await prisma.weeklyPlan.findUnique({
    where: { id: planId },
    select: { id: true, weekStart: true, published: true },
  });
  if (!plan || !plan.published) return;
  const start = madridYmd(plan.weekStart);
  const end = addDaysYmd(start, 6);
  const payload: PushPayload = {
    title: "Nueva planificación disponible 📅",
    body: `Ya puedes consultar los entrenamientos y actividades de la semana del ${shortDmy(start)} al ${shortDmy(end)}.`,
    url: `/planificacion?semana=${plan.id}`,
    tag: `plan-${plan.id}`,
  };
  const users = await activePlayerUsers();
  await inBatches(users, 10, (u) =>
    notifyOnce(`plan:${plan.id}:${u.userId}`, "PLAN", u.userId, payload),
  );
}

// ── B) Día 1: multas pendientes del mes anterior ─────────────────────────────

export async function runMonthlyFinesReminders(now: Date = new Date()) {
  const mp = madridParts(now);
  const prev = previousMonth(mp.year, mp.month);
  // Mismos límites de mes que la pantalla de Multas (finesForMonth).
  const from = new Date(prev.year, prev.month - 1, 1, 0, 0, 0, 0);
  const to = new Date(prev.year, prev.month, 1, 0, 0, 0, 0);
  const fines = await prisma.fine.findMany({
    where: { date: { gte: from, lt: to } },
    select: {
      amount: true,
      paid: true,
      amountPaid: true,
      forgiven: true,
      staffUserId: true,
      player: { select: { userId: true, status: true } },
    },
  });

  // Deuda real por cuenta: pendingOfFine ya excluye las perdonadas y descuenta
  // pagos parciales.
  const debt = new Map<string, number>();
  for (const f of fines) {
    let userId: string | null = null;
    if (f.staffUserId) userId = f.staffUserId;
    else if (f.player?.userId && f.player.status === "ACTIVE")
      userId = f.player.userId;
    if (!userId) continue;
    debt.set(userId, (debt.get(userId) ?? 0) + pendingOfFine(f));
  }

  const ym = `${prev.year}-${String(prev.month).padStart(2, "0")}`;
  const month = monthName(prev.month);
  const targets = Array.from(debt.entries()).filter(([, d]) => d > 0.004);
  let sent = 0;
  await inBatches(targets, 10, async ([userId, d]) => {
    const r = await notifyOnce(`fines:${userId}:${ym}`, "FINES", userId, {
      title: "Tienes multas pendientes 💰",
      body: `Tienes ${euro(d)} pendientes de ${month}. Consulta el detalle en la aplicación.`,
      url: "/multas",
      tag: `fines-${ym}`,
    });
    if (r === "sent") sent++;
  });
  return { month: ym, withDebt: targets.length, sent };
}

// ── C) 09:00: recordatorio de actividades del día ────────────────────────────

export async function runDailyActivityReminders(now: Date = new Date()) {
  const today = madridParts(now).ymd;
  // Margen de ±1 día en la consulta; el día exacto se filtra en hora de Madrid.
  const lo = new Date(`${addDaysYmd(today, -1)}T00:00:00Z`);
  const hi = new Date(`${addDaysYmd(today, 2)}T00:00:00Z`);
  const activities = await prisma.activity.findMany({
    // Solo planificaciones VIGENTES y publicadas: lo eliminado o despublicado
    // antes de las 09:00 ya no existe en esta consulta.
    where: { plan: { published: true }, date: { gte: lo, lt: hi } },
    select: {
      id: true,
      type: true,
      date: true,
      startTime: true,
      calledPlayers: { select: { userId: true, status: true } },
      calledStaff: { select: { id: true } },
    },
  });
  const todays = activities.filter((a) => madridYmd(a.date) === today);
  if (todays.length === 0) return { date: today, activities: 0, users: 0, sent: 0 };

  const [players, coachIds, excluded] = await Promise.all([
    activePlayerUsers(),
    coachUserIds(),
    todays.some((a) => a.type === "MATCH")
      ? getMatchExcludedPlayers()
      : Promise.resolve({ ids: new Set<string>(), activeCount: 0 }),
  ]);
  const coachSet = new Set(coachIds);

  const perUser = new Map<string, DayActivity[]>();
  const add = (userId: string, a: DayActivity) => {
    const list = perUser.get(userId) ?? [];
    if (!list.some((x) => x.id === a.id)) list.push(a);
    perUser.set(userId, list);
  };

  for (const a of todays) {
    const da: DayActivity = { id: a.id, type: a.type, startTime: a.startTime };
    if (a.type === "TRAINING") {
      players.forEach((p) => add(p.userId, da));
      coachIds.forEach((id) => add(id, da));
    } else if (a.type === "MATCH") {
      // Sin convocatoria en Planificación: plantilla activa (salvo los jugadores
      // sin ficha federativa) y cuerpo técnico.
      players
        .filter((p) => !excluded.ids.has(p.playerId))
        .forEach((p) => add(p.userId, da));
      coachIds.forEach((id) => add(id, da));
    } else {
      // Cena: jugadores y cuerpo técnico incluidos en la actividad; si no hay
      // lista (cenas antiguas), toda la plantilla activa y el cuerpo técnico.
      const calledPlayers = a.calledPlayers.filter(
        (p) => p.status === "ACTIVE" && p.userId,
      );
      if (calledPlayers.length === 0 && a.calledStaff.length === 0) {
        players.forEach((p) => add(p.userId, da));
        coachIds.forEach((id) => add(id, da));
      } else {
        calledPlayers.forEach((p) => add(p.userId as string, da));
        a.calledStaff.forEach((s) => add(s.id, da));
      }
    }
  }

  const entries = Array.from(perUser.entries());
  let sent = 0;
  await inBatches(entries, 10, async ([userId, acts]) => {
    const r = await notifyOnce(
      `daily:${userId}:${today}`,
      "DAILY",
      userId,
      buildDailyPayload(acts, today, coachSet.has(userId)),
    );
    if (r === "sent") sent++;
  });
  return { date: today, activities: todays.length, users: entries.length, sent };
}

// ── Lunes 09:00: grupo de material de la semana ─────────────────────────────

export async function runWeeklyMaterialReminders(now: Date = new Date()) {
  const today = madridParts(now).ymd;
  const monday = mondayOfYmd(today);
  const group = materialGroupForDate(today);
  if (today !== monday || group === null) return { week: monday, group, users: 0, sent: 0 };

  const players = await prisma.player.findMany({
    where: { status: "ACTIVE", userId: { not: null }, materialGroup: group },
    select: { userId: true },
  });
  let sent = 0;
  await inBatches(players, 10, async (p) => {
    const userId = p.userId as string;
    // Clave por usuario y semana: un único aviso semanal.
    const r = await notifyOnce(`material:${userId}:${monday}`, "MATERIAL", userId, {
      title: "Esta semana te toca material 🎽",
      body: "Tu grupo es el encargado del material durante esta semana. Consulta la planificación para más información.",
      url: `/planificacion?dia=${monday}`,
      tag: `material-${monday}`,
    });
    if (r === "sent") sent++;
  });
  return { week: monday, group, users: players.length, sent };
}

// Marca como "ya publicadas" las semanas visibles antes de existir este
// sistema, para que ocultarlas y volver a mostrarlas no genere un aviso.
export async function backfillFirstPublished() {
  const r = await prisma.weeklyPlan.updateMany({
    where: { published: true, firstPublishedAt: null },
    data: { firstPublishedAt: new Date() },
  });
  return r.count;
}

// ── D) PDF de un entrenamiento adjuntado por el entrenador ───────────────────

// El identificador incluye la VERSIÓN del documento: cada subida incrementa
// fileVersion, así que un PDF nuevo avisa una vez y repetir el guardado sin
// tocar el documento nunca vuelve a avisar.
export async function notifyTrainingPdf(activityId: string, fileVersion: number) {
  if (!pushConfigured()) return;
  const a = await prisma.activity.findUnique({
    where: { id: activityId },
    select: {
      id: true,
      type: true,
      date: true,
      fileName: true,
      plan: { select: { published: true } },
    },
  });
  // Solo entrenamientos con documento y en una semana ya visible para los
  // jugadores (si no está publicada, el aviso de publicación ya cubrirá el PDF).
  if (!a || a.type !== "TRAINING" || !a.fileName || !a.plan.published) return;

  const ymd = madridYmd(a.date);
  const isToday = ymd === madridParts().ymd;
  const payload: PushPayload = isToday
    ? {
        title: "El entrenador ha subido el entrenamiento de hoy",
        body: "Ya puedes consultar la sesión y ver qué ejercicios se van a realizar.",
        url: `/planificacion/actividad/${a.id}`,
        tag: `pdf-${a.id}`,
      }
    : {
        title: "Nuevo PDF de entrenamiento disponible",
        body: `Consulta en la app el contenido del entrenamiento del ${weekdayEs(ymd)}.`,
        url: `/planificacion/actividad/${a.id}`,
        tag: `pdf-${a.id}`,
      };

  // Jugadores activos con cuenta (los inactivos y las fichas sin cuenta quedan fuera).
  const users = await activePlayerUsers();
  await inBatches(users, 10, (u) =>
    notifyOnce(`pdf:${a.id}:v${fileVersion}:${u.userId}`, "PDF", u.userId, payload),
  );
}
