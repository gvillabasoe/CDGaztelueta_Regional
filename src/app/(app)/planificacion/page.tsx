import Link from "next/link";
import { Plus } from "lucide-react";
import { getSession } from "@/lib/session";
import {
  weeklyPlans,
  playerCount,
  pendingPdfActivityIds,
  currentPlayer,
} from "@/lib/queries";
import { formatDateShort } from "@/lib/format";
import { getMatchExcludedPlayers } from "@/lib/matchEligibility";
import { prisma } from "@/lib/prisma";
import { materialMembers } from "@/lib/materialQueries";
import { PlanList } from "./PlanList";

export const dynamic = "force-dynamic";

const weekday = (d: Date) =>
  new Intl.DateTimeFormat("es-ES", {
    weekday: "long",
    timeZone: "Europe/Madrid",
  }).format(d);

const DAY_SHORT = ["LUN", "MAR", "MIÉ", "JUE", "VIE", "SÁB", "DOM"];

// Fecha (yyyy-mm-dd) en Europe/Madrid, igual que el resto de fechas de la app.
const ymdMadrid = (d: Date) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Madrid",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);

// Los 7 días de la semana (lunes a domingo) con su número del mes.
function weekDays(weekStart: Date) {
  const [y, m, d] = ymdMadrid(weekStart).split("-").map((x) => parseInt(x, 10));
  return DAY_SHORT.map((label, i) => {
    const dt = new Date(Date.UTC(y, m - 1, d + i));
    return { label, num: dt.getUTCDate(), ymd: dt.toISOString().slice(0, 10) };
  });
}

export default async function PlanificacionPage({
  searchParams,
}: {
  searchParams?: { semana?: string; dia?: string };
}) {
  const session = await getSession();
  const isCoach = session?.role === "COACH";
  // Enlaces desde las notificaciones: semana concreta o día concreto.
  const focusDay = /^\d{4}-\d{2}-\d{2}$/.test(searchParams?.dia ?? "")
    ? searchParams!.dia
    : undefined;
  const focusPlanId =
    typeof searchParams?.semana === "string" && searchParams.semana.length < 40
      ? searchParams.semana
      : undefined;
  const total = await playerCount();
  const plans = await weeklyPlans(!isCoach);
  // Sesiones con PDF nuevo sin consultar por ESTE usuario.
  const pendingPdf = await pendingPdfActivityIds();
  // Jugadores sin ficha federativa: no cuentan en la asistencia de PARTIDOS.
  const matchExcluded = await getMatchExcludedPlayers();

  // Jugadores INVITADOS de cada entrenamiento: cuentan como "sí asistirán".
  // Se leen siempre en directo (la página es dinámica). Si la consulta falla,
  // la lista se muestra igualmente, sin invitados.
  const guestCounts = new Map<string, number>();
  try {
    const ids = plans.flatMap((p) => p.activities.map((a) => a.id));
    if (ids.length > 0) {
      const rows = await prisma.activityGuest.groupBy({
        by: ["activityId"],
        where: { activityId: { in: ids } },
        _count: { _all: true },
      });
      for (const r of rows) guestCounts.set(r.activityId, r._count._all);
    }
  } catch (err) {
    console.error("guestCounts", err);
  }

  // Grupos de material: integrantes y grupo propio (para el aviso personal).
  const members = await materialMembers();
  const me = isCoach ? null : await currentPlayer();
  const myGroup = me?.status === "ACTIVE" ? me.materialGroup : null;

  const lite = plans.map((p) => {
    const end = new Date(p.weekStart);
    end.setDate(end.getDate() + 6);
    return {
      id: p.id,
      published: p.published,
      weekLabel: `Semana ${formatDateShort(p.weekStart)} – ${formatDateShort(end)}`,
      days: weekDays(p.weekStart),
      activities: p.activities.map((a) => {
        const isMatch = a.type === "MATCH";
        const notGoing = a.attendance.filter(
          (x) =>
            x.status === "NOT_GOING" &&
            !(isMatch && x.playerId && matchExcluded.ids.has(x.playerId)),
        ).length;
        const attendees = isMatch ? total - matchExcluded.activeCount : total;
        return {
          id: a.id,
          type: a.type,
          dayName: weekday(a.date),
          dateShort: formatDateShort(a.date),
          ymd: ymdMadrid(a.date),
          dinnerPlace: a.dinnerPlace,
          startTime: a.startTime,
          endTime: a.endTime,
          place: a.place,
          opponent: a.opponent,
          matchday: a.matchday,
          callTime: a.callTime,
          kitLocal: a.kitLocal,
          exerciseCount: a._count.exercises,
          exerciseNames: a.exercises.map((e) => e.task),
          // Asistentes = jugadores habituales con "sí" + invitados de la sesión.
          goingCount: attendees - notGoing + (guestCounts.get(a.id) ?? 0),
          notGoingCount: notGoing,
          hasRecord: !!(a.trainingRecord || a.matchRecord),
          pdfPending: pendingPdf.has(a.id),
        };
      }),
    };
  });

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-semibold text-negro">
            Planificación
          </h1>
          <p className="mt-1 text-[13px] leading-snug text-gris">
            Entrenamientos, partidos y registros por semana.
          </p>
        </div>
        {isCoach && (
          <Link
            href="/planificacion/nueva"
            aria-label="Crear semana"
            title="Crear semana"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-dorado text-marino shadow-[0_4px_12px_rgba(201,162,39,0.4)] transition active:scale-90"
          >
            <Plus size={21} strokeWidth={2.4} />
          </Link>
        )}
      </div>
      <PlanList
        isCoach={isCoach}
        plans={lite}
        focusPlanId={focusPlanId}
        focusDay={focusDay}
        members={members}
        myGroup={myGroup}
      />
    </div>
  );
}
