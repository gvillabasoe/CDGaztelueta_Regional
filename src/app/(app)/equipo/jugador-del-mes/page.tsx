import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ChevronLeft,
  Settings,
  Check,
  Trophy,
  ChevronRight,
} from "lucide-react";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import {
  latestPoll,
  monthlyClassification,
  winnersHistory,
  pollAdminData,
  publicBallots,
  awardPreview,
  myPollsStatus,
} from "@/lib/queries";
import {
  formatDateLong,
  formatDateShort,
  formatDateTime,
  formatDateTimeShort,
} from "@/lib/format";
import { Avatar } from "@/components/Avatar";
import { PublicVotes } from "./PublicVotes";
import { eventLabel } from "@/lib/profile";
import { AwardPanel, type AwardData } from "./AwardPanel";
import { PendingPolls, type PollItem } from "./PendingPolls";
import { pollState, POLL_STATE_LABEL } from "@/lib/deadlines";
import { MonthSelect } from "./MonthSelect";
import { AutoRefresh } from "./AutoRefresh";

export const dynamic = "force-dynamic";

const MES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];
const monthLabel = (mk: string) => {
  const [y, m] = mk.split("-");
  return `${MES[parseInt(m, 10) - 1]} ${y}`;
};

export default async function JugadorDelMesPage({
  searchParams,
}: {
  searchParams: { y?: string; m?: string };
}) {
  const session = await getSession();
  if (!session) redirect("/login");
  const isCoach = session.role === "COACH";
  const now = new Date();

  const year = parseInt(searchParams.y ?? "", 10) || now.getFullYear();
  const mRaw = parseInt(searchParams.m ?? "", 10);
  const month0 =
    (Number.isFinite(mRaw) && mRaw >= 1 && mRaw <= 12 ? mRaw : now.getMonth() + 1) - 1;
  const monthKey = `${year}-${String(month0 + 1).padStart(2, "0")}`;

  const poll = await latestPoll();
  const classification = await monthlyClassification(monthKey);
  const winners = await winnersHistory();

  const openNow = !!poll && pollState(poll, now) === "OPEN";

  // Estado personal de todas las votaciones (misma fuente que el punto rojo).
  const mine = await myPollsStatus();
  const pollItems: PollItem[] = mine.items.map((i) => ({
    pollId: i.pollId,
    state: i.state,
    label: eventLabel({
      type: i.activityType,
      opponent: i.opponent,
      matchday: i.matchday,
    }),
    dateLabel: formatDateShort(i.date),
    opensAtLabel: i.opensAt ? formatDateTime(i.opensAt) : null,
    voted: i.voted,
    pending: i.pending,
  }));

  // Premio del mes seleccionado (la aplicación es solo del entrenador).
  let award: AwardData | null = null;
  if (isCoach) {
    const pv = await awardPreview(monthKey);
    award = {
      monthKey,
      monthLabel: monthLabel(monthKey),
      monthOver: pv.monthOver,
      alreadyApplied: !!pv.already,
      appliedLabel: pv.already
        ? `${pv.already.playerName} · ${formatDateTimeShort(pv.already.appliedAt)}`
        : null,
      winnerName: pv.winner?.name ?? null,
      totalPending: pv.totalPending,
      hasPayments: pv.hasPayments,
      fines: pv.fines.map((f) => ({
        id: f.id,
        dateLabel: formatDateShort(f.date),
        concept: f.concept,
        amount: f.amount,
        paid: f.paid,
        pending: f.pending,
        forgiven: f.forgiven,
      })),
    };
  }

  let pollBlock: React.ReactNode = null;
  let publicList: React.ComponentProps<typeof PublicVotes>["ballots"] = [];
  if (poll) {
    const state = pollState(poll, now);
    const cancelled = state === "CANCELLED";
    const accepting = state === "OPEN";
    const closed = state === "CLOSED";
    const nameById = new Map(
      poll.candidates.map((c) => [c.id, `${c.firstName} ${c.lastName}`]),
    );

    // Elegibilidad y estado de voto del usuario actual (jugador o entrenador).
    let canVote = false;
    let myVoted = false;
    if (!cancelled) {
      if (isCoach) {
        const u = await prisma.user.findUnique({
          where: { id: session.userId },
          select: { canVote: true },
        });
        canVote = !!u?.canVote;
      } else {
        const me = await prisma.player.findFirst({
          where: { userId: session.userId, status: "ACTIVE" },
          select: { id: true },
        });
        canVote = !!me;
      }
      if (canVote) {
        const ballot = await prisma.ballot.findUnique({
          where: {
            pollId_voterId: { pollId: poll.id, voterId: session.userId },
          },
          select: { id: true },
        });
        myVoted = !!ballot;
      }
    }

    // Resultado definitivo (poll cerrada)
    let result: { name: string; points: number }[] = [];
    if (closed) {
      const ballots = await prisma.ballot.findMany({
        where: { pollId: poll.id, excluded: false },
        select: { firstId: true, secondId: true, thirdId: true },
      });
      const pts = new Map<string, number>();
      const add = (id: string, n: number) => pts.set(id, (pts.get(id) ?? 0) + n);
      for (const b of ballots) {
        add(b.firstId, 3);
        add(b.secondId, 2);
        add(b.thirdId, 1);
      }
      result = [...pts.entries()]
        .map(([id, points]) => ({ name: nameById.get(id) ?? "—", points }))
        .sort((a, b) => b.points - a.points)
        .slice(0, 5);
    }

    let admin: Awaited<ReturnType<typeof pollAdminData>> = null;
    if (isCoach) admin = await pollAdminData(poll.id);

    // Papeletas PÚBLICAS del partido (solo válidas: las anuladas se excluyen).
    const rawBallots = await publicBallots(poll.id);
    publicList = rawBallots.map((b) => ({
      id: b.id,
      voterName: b.voterName,
      voterPhoto: b.voterPhoto,
      onBehalf: b.onBehalf,
      dateLabel: formatDateTimeShort(b.createdAt),
      first: { name: b.first.name, photo: b.first.photo },
      second: { name: b.second.name, photo: b.second.photo },
      third: { name: b.third.name, photo: b.third.photo },
    }));

    const miVotacion = (
      <div>
        <p className="mb-2 text-xs font-bold uppercase tracking-wide text-marino">
          Mi votación
        </p>
        {cancelled ? (
          <p className="rounded-lg bg-gris/15 px-3 py-2 text-sm text-gris">
            Esta votación fue anulada.
          </p>
        ) : !canVote ? (
          <p className="rounded-lg bg-gris/15 px-3 py-2 text-sm text-gris">
            No tienes permiso para votar en Jugador del Mes.
          </p>
        ) : accepting ? (
          <>
            {myVoted ? (
              <p className="inline-flex items-center gap-1.5 rounded-lg bg-green-100 px-3 py-2 text-sm font-semibold text-green-700">
                <Check size={15} /> YA HE VOTADO
              </p>
            ) : (
              <div className="space-y-2">
                <p className="inline-flex items-center gap-1.5 rounded-lg bg-red-100 px-3 py-2 text-sm font-semibold text-red-700">
                  ⚠ NO HE VOTADO
                </p>
                <Link
                  href={`/equipo/jugador-del-mes/votar/${poll.id}`}
                  className="btn-gold w-full"
                >
                  Votar ahora
                </Link>
              </div>
            )}
            <p className="mt-1 text-xs text-gris">
              Puedes votar hasta el {formatDateTime(poll.closesAt)}.
            </p>
          </>
        ) : (
          <p className="rounded-lg bg-beige px-3 py-2 text-sm text-negro">
            La votación de este partido ha finalizado.
            {myVoted ? " Participaste en ella." : ""}
          </p>
        )}
      </div>
    );

    pollBlock = (
      <div className="card overflow-hidden">
        <div className="px-4 pt-4">
          <p className="eyebrow">Votación del último partido</p>
        </div>
        <div className="space-y-4 px-4 pb-4 pt-3 text-sm">
          <p className="text-xs font-bold uppercase tracking-wide text-marino">
            Estado: {POLL_STATE_LABEL[state]}
          </p>
          {state === "PENDING" && (
            <p className="rounded-lg bg-beige px-3 py-2 text-xs text-negro">
              La votación todavía no está abierta.
              {poll.opensAt
                ? ` Se abrirá el ${formatDateTime(poll.opensAt)}.`
                : ""}
            </p>
          )}
          <p className="font-medium capitalize text-negro">
            {poll.activity.opponent
              ? `CD Gaztelueta vs ${poll.activity.opponent}`
              : "Partido"}{" "}
            · {formatDateLong(poll.activity.date)}
          </p>

          {miVotacion}

          {isCoach && (
            <div className="border-t border-gris/10 pt-3">
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-marino">
                Gestionar votación
              </p>
              {admin && (
                <p className="mb-2 text-xs text-gris">
                  Participación: {admin.votedCount}/{admin.eligibleCount} (
                  {admin.eligibleCount
                    ? Math.round((admin.votedCount / admin.eligibleCount) * 100)
                    : 0}
                  %).
                </p>
              )}
              <Link
                href="/equipo/jugador-del-mes/admin"
                className="btn-ghost w-full"
              >
                <Settings size={15} /> Herramientas de la votación
              </Link>
            </div>
          )}

          {closed && result.length > 0 && (
            <div className="border-t border-gris/10 pt-3">
              <p className="mb-1 text-xs font-semibold text-gris">
                Resultado de este partido
              </p>
              <ol className="space-y-1">
                {result.map((r, i) => (
                  <li key={i} className="flex justify-between text-sm">
                    <span>
                      {i + 1}. {r.name}
                    </span>
                    <span className="font-semibold text-marino">
                      {r.points} pts
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      </div>
    );
  } else if (isCoach) {
    pollBlock = (
      <div className="card p-4">
        <p className="mb-3 text-sm text-gris">
          Todavía no hay ninguna votación.
        </p>
        <Link href="/equipo/jugador-del-mes/admin" className="btn-gold w-full">
          <Settings size={15} /> Crear votación
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {openNow && <AutoRefresh seconds={15} />}
      <Link
        href="/equipo"
        className="inline-flex items-center gap-0.5 text-[15px] font-medium text-marino transition active:opacity-60"
      >
        <ChevronLeft size={16} /> Mi Equipo
      </Link>
      <h1 className="font-display text-2xl font-semibold text-negro">
        Jugador del Mes
      </h1>

      {pollBlock}

      <PendingPolls items={pollItems} canVote={mine.canVote} mode="active" />

      {/* Premio del mes: visible para jugadores y entrenadores */}
      <div className="rounded-3xl border border-dorado/50 bg-gradient-to-br from-[#FBF1C7] to-[#F2DE92] p-4 shadow-[0_6px_16px_rgba(201,162,39,0.22)]">
        <p className="flex items-center gap-1.5 text-sm font-bold text-[#4A3B08]">
          <Trophy size={16} /> PREMIO JUGADOR DEL MES
        </p>
        <p className="mt-1 text-xs leading-relaxed text-negro">
          El jugador que termine el mes en primera posición quedará exento de
          pagar todas las multas que haya acumulado durante ese mismo mes.
        </p>
      </div>

      {award && <AwardPanel data={award} />}

      {/* VOTOS DEL PARTIDO: las papeletas son públicas */}
      {poll && (
        <div>
          <h2 className="eyebrow mb-2 px-1">Votos del partido</h2>
          <div className="card p-4">
            <PublicVotes ballots={publicList} />
          </div>
          <Link
            href="/equipo/jugador-del-mes/votos"
            className="card mt-2 flex items-center justify-between p-3 transition hover:bg-beige/60"
          >
            <span className="text-sm font-medium text-negro">
              Historial de votos por partido
            </span>
            <ChevronRight size={18} className="text-gris" />
          </Link>
        </div>
      )}

      {/* Clasificación mensual (provisional mientras haya votación abierta) */}
      <div>
        <h2 className="eyebrow mb-2 px-1">Clasificación mensual</h2>
        {poll &&
          (openNow ? (
            <p className="mb-2 rounded-lg bg-amarillo/20 px-3 py-2 text-xs text-negro">
              Clasificación provisional. La votación continúa abierta hasta el
              martes a las 23:59.
            </p>
          ) : poll.status !== "CANCELLED" ? (
            <p className="mb-2 rounded-lg bg-beige px-3 py-2 text-xs text-negro">
              Votación cerrada. Clasificación definitiva de este partido.
            </p>
          ) : null)}
        <MonthSelect year={year} month0={month0} />
        <div className="mt-2 space-y-2">
          {classification.length === 0 ? (
            <div className="card p-5 text-center text-sm text-gris">
              Sin jugadores.
            </div>
          ) : (
            classification.map((r, i) => {
              // Podio (solo con puntos): oro, plata y bronce con fondos suaves.
              const podium = i < 3 && r.points > 0;
              const first = i === 0 && r.points > 0;
              const PODIUM = [
                "border border-dorado/50 bg-gradient-to-br from-[#FBF1C7] to-[#F2DE92] shadow-[0_6px_16px_rgba(201,162,39,0.28)]",
                "border border-gris/40 bg-gradient-to-br from-[#F3F4F6] to-[#DADDE2] shadow-[0_6px_16px_rgba(124,129,140,0.25)]",
                "border border-[#B87333]/45 bg-gradient-to-br from-[#F6E3CE] to-[#E3B98F] shadow-[0_6px_16px_rgba(184,115,51,0.25)]",
              ];
              const MEDAL = ["bg-dorado", "bg-gris", "bg-[#B87333]"];
              return (
                <div
                  key={r.id}
                  className={
                    "flex items-center gap-3 rounded-[20px] p-3 " +
                    (podium ? PODIUM[i] : "card")
                  }
                >
                  <div className="flex w-7 justify-center">
                    {podium ? (
                      <span
                        className={
                          "flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-bold text-white " +
                          MEDAL[i]
                        }
                      >
                        {i + 1}
                      </span>
                    ) : (
                      <span className="text-[15px] font-bold tabular-nums text-gris">
                        {i + 1}
                      </span>
                    )}
                  </div>
                  <Avatar photo={r.photo} name={r.name} size={38} />
                  <span className="flex min-w-0 flex-1 items-center gap-1.5 font-semibold text-negro">
                    <span className="truncate">{r.name}</span>
                    {first && (
                      <Trophy size={15} className="shrink-0 text-[#8A6F16]" />
                    )}
                  </span>
                  <span className="font-display text-[21px] font-bold tracking-[-0.02em] tabular-nums text-marino">
                    {r.points}
                    <span className="ml-1 text-[11px] font-semibold text-gris">
                      pts
                    </span>
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Historial de ganadores */}
      <div>
        <h2 className="eyebrow mb-2 px-1">Historial de ganadores</h2>
        {winners.length === 0 ? (
          <div className="card p-5 text-center text-sm text-gris">
            Todavía no hay ganadores.
          </div>
        ) : (
          <div className="space-y-2">
            {winners.map((w) => (
              <div key={w.monthKey} className="card flex items-center gap-3 p-3">
                <Trophy size={18} className="text-dorado" />
                <Avatar photo={w.photo} name={w.name} size={36} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-negro">{w.name}</p>
                  <p className="text-xs capitalize text-gris">
                    {monthLabel(w.monthKey)}
                  </p>
                </div>
                <span className="font-semibold text-marino">{w.points} pts</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* VOTACIONES PASADAS: último apartado de la pestaña */}
      <PendingPolls items={pollItems} canVote={mine.canVote} mode="past" />
    </div>
  );
}
