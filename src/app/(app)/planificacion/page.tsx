import Link from "next/link";
import { Plus } from "lucide-react";
import { getSession } from "@/lib/session";
import {
  weeklyPlans,
  playerCount,
  pendingPdfActivityIds,
} from "@/lib/queries";
import { formatDateShort } from "@/lib/format";
import { getMatchExcludedPlayers } from "@/lib/matchEligibility";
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

export default async function PlanificacionPage() {
  const session = await getSession();
  const isCoach = session?.role === "COACH";
  const total = await playerCount();
  const plans = await weeklyPlans(!isCoach);
  // Sesiones con PDF nuevo sin consultar por ESTE usuario.
  const pendingPdf = await pendingPdfActivityIds();
  // Jugadores sin ficha federativa: no cuentan en la asistencia de PARTIDOS.
  const matchExcluded = await getMatchExcludedPlayers();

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
          goingCount: attendees - notGoing,
          notGoingCount: notGoing,
          hasRecord: !!(a.trainingRecord || a.matchRecord),
          pdfPending: pendingPdf.has(a.id),
        };
      }),
    };
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-negro">
            Planificación
          </h1>
          <p className="text-sm text-gris">
            Entrenamientos, partidos y registros por semana.
          </p>
        </div>
        {isCoach && (
          <Link href="/planificacion/nueva" className="btn-gold shrink-0">
            <Plus size={16} /> Crear
          </Link>
        )}
      </div>
      <PlanList isCoach={isCoach} plans={lite} />
    </div>
  );
}
