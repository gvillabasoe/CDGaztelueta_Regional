import { NextResponse } from "next/server";
import { madridParts } from "@/lib/madrid";
import {
  backfillFirstPublished,
  runDailyActivityReminders,
  runMonthlyFinesReminders,
  runWeeklyMaterialReminders,
} from "@/lib/notify";
import { pushConfigured } from "@/lib/push";

// Tareas programadas de notificaciones (Vercel Cron).
//
// El cron se dispara dos veces al día, a las 07:00 y 08:00 UTC. Una de ellas
// coincide siempre con las 09:00 de Madrid (08:00 UTC en invierno, 07:00 UTC en
// verano). Aquí se comprueba la hora LOCAL de España y solo se actúa a las 09:xx,
// de modo que el horario de verano/invierno no desplaza los avisos.
//
// Protegido por secreto: Vercel envía "Authorization: Bearer <CRON_SECRET>"
// automáticamente cuando CRON_SECRET está definida.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret)
    return NextResponse.json({ ok: false, error: "CRON_SECRET no configurado." }, { status: 503 });
  if (req.headers.get("authorization") !== `Bearer ${secret}`)
    return NextResponse.json({ ok: false, error: "No autorizado." }, { status: 401 });

  const now = new Date();
  const local = madridParts(now);
  const url = new URL(req.url);
  // ?force=1 permite lanzarlo a mano para probar (sigue exigiendo el secreto).
  const force = url.searchParams.get("force") === "1";

  const out: Record<string, unknown> = {
    ok: true,
    madrid: `${local.ymd} ${String(local.hour).padStart(2, "0")}:${String(local.minute).padStart(2, "0")}`,
  };

  // Semanas ya visibles antes de existir este sistema: no deben generar aviso.
  try {
    out.backfill = await backfillFirstPublished();
  } catch (err) {
    console.error("backfill", err);
  }

  if (!force && local.hour !== 9) {
    out.skipped = "No son las 09:00 en Madrid.";
    return NextResponse.json(out);
  }
  if (!pushConfigured()) {
    out.skipped = "Claves VAPID sin configurar.";
    return NextResponse.json(out);
  }

  try {
    out.daily = await runDailyActivityReminders(now);
  } catch (err) {
    console.error("cron daily", err);
    out.daily = { error: true };
  }
  try {
    out.material = await runWeeklyMaterialReminders(now); // solo actúa los lunes
  } catch (err) {
    console.error("cron material", err);
    out.material = { error: true };
  }
  if (local.day === 1) {
    try {
      out.fines = await runMonthlyFinesReminders(now);
    } catch (err) {
      console.error("cron fines", err);
      out.fines = { error: true };
    }
  }
  return NextResponse.json(out);
}
