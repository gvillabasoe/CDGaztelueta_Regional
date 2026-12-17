"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Dumbbell,
  Trophy,
  Clock,
  MapPin,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
} from "lucide-react";
import { setPublished, deletePlan } from "@/actions/plan";

export type ActivityLite = {
  id: string;
  type: "TRAINING" | "MATCH" | "DINNER";
  dayName: string;
  dateShort: string;
  startTime: string;
  endTime: string | null;
  place: string | null;
  opponent: string | null;
  matchday: number | null;
  callTime: string | null;
  kitLocal: boolean | null;
  exerciseCount: number;
  goingCount: number;
  notGoingCount: number;
  hasRecord: boolean;
  pdfPending?: boolean; // PDF nuevo sin consultar por ESTE usuario
  ymd: string; // fecha de la actividad (yyyy-mm-dd, Europe/Madrid)
  dinnerPlace: string | null; // lugar de la cena
};

export type PlanLite = {
  id: string;
  weekLabel: string;
  published: boolean;
  days: { label: string; num: number; ymd: string }[]; // lunes a domingo
  activities: ActivityLite[];
};

export function PlanList({
  isCoach,
  plans,
}: {
  isCoach: boolean;
  plans: PlanLite[];
}) {
  const router = useRouter();
  const [busy, setBusy] = React.useState<string | null>(null);

  async function togglePublish(p: PlanLite) {
    setBusy(p.id);
    await setPublished(p.id, !p.published);
    setBusy(null);
    router.refresh();
  }
  async function remove(p: PlanLite) {
    if (!confirm(`¿Eliminar la planificación "${p.weekLabel}" y sus actividades?`))
      return;
    setBusy(p.id);
    await deletePlan(p.id);
    setBusy(null);
    router.refresh();
  }

  if (plans.length === 0) {
    return (
      <div className="card p-6 text-center text-sm text-gris">
        {isCoach
          ? "Todavía no has creado ninguna planificación."
          : "Todavía no hay planificaciones publicadas."}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {plans.map((p) => (
        <div key={p.id} className="card overflow-hidden">
          <div className="flex items-center justify-between gap-2 border-b border-gris/10 bg-beige/50 px-4 py-3">
            <div className="min-w-0">
              <p className="truncate font-semibold text-negro">{p.weekLabel}</p>
              <span
                className={
                  "mt-0.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold " +
                  (p.published
                    ? "bg-green-100 text-green-700"
                    : "bg-gris/20 text-gris")
                }
              >
                {p.published ? "Publicada" : "Borrador"}
              </span>
            </div>
            {isCoach && (
              <div className="flex shrink-0 items-center gap-1">
                <button
                  onClick={() => togglePublish(p)}
                  disabled={busy === p.id}
                  className="rounded-lg p-1.5 text-marino hover:bg-marino/10"
                  aria-label={p.published ? "Ocultar" : "Publicar"}
                  title={p.published ? "Ocultar" : "Publicar"}
                >
                  {p.published ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
                <Link
                  href={`/planificacion/${p.id}`}
                  className="rounded-lg p-1.5 text-marino hover:bg-marino/10"
                  aria-label="Editar"
                >
                  <Pencil size={16} />
                </Link>
                <button
                  onClick={() => remove(p)}
                  disabled={busy === p.id}
                  className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                  aria-label="Eliminar"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            )}
          </div>

          <WeekGrid plan={p} />
        </div>
      ))}
    </div>
  );
}

// Semana en horizontal (tipo calendario): lunes a domingo, siempre los 7 días,
// con scroll horizontal cuando no caben en pantalla.
function WeekGrid({ plan: p }: { plan: PlanLite }) {
  const inWeek = new Set(p.days.map((d) => d.ymd));
  const outside = p.activities.filter((a) => !inWeek.has(a.ymd));

  return (
    <div>
      {p.activities.length === 0 && (
        <p className="px-4 pt-3 text-sm text-gris">Sin actividades.</p>
      )}
      <div className="overflow-x-auto overscroll-x-contain">
        <div className="grid snap-x auto-cols-[8.25rem] grid-flow-col gap-2 p-3">
          {p.days.map((d, idx) => {
            const list = p.activities.filter((a) => a.ymd === d.ymd);
            // Sábado y domingo: solo cambia el fondo (gris suave). Las tarjetas
            // de actividad conservan sus colores.
            const weekend = idx >= 5;
            return (
              <div
                key={d.ymd}
                className={
                  "flex snap-start flex-col overflow-hidden rounded-xl border border-gris/15 " +
                  (weekend ? "bg-gris/10" : "bg-blanco")
                }
              >
                <div
                  className={
                    "flex items-baseline justify-center gap-1.5 border-b border-gris/10 px-2 py-1.5 text-center " +
                    (weekend
                      ? "bg-gris/20"
                      : list.length > 0
                        ? "bg-beige/70"
                        : "bg-beige/30")
                  }
                >
                  <span className="text-[11px] font-bold uppercase tracking-wide text-gris">
                    {d.label}
                  </span>
                  <span className="font-display text-base font-semibold text-negro">
                    {d.num}
                  </span>
                </div>
                <div className="flex flex-1 flex-col gap-1.5 p-1.5">
                  {list.length === 0 ? (
                    <p className="py-4 text-center text-[11px] text-gris/60">
                      —
                    </p>
                  ) : (
                    list.map((a) => (
                      <ActivityCell key={a.id} a={a} published={p.published} />
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Actividades cuya fecha cae fuera de lunes–domingo: no se pierden. */}
      {outside.length > 0 && (
        <div className="border-t border-gris/10 px-3 pb-3 pt-2">
          <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-gris">
            Otras fechas
          </p>
          <div className="flex flex-wrap gap-2">
            {outside.map((a) => (
              <div key={a.id} className="w-[8.25rem]">
                <p className="mb-0.5 text-[11px] capitalize text-gris">
                  {a.dayName} {a.dateShort}
                </p>
                <ActivityCell a={a} published={p.published} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ActivityCell({
  a,
  published,
}: {
  a: ActivityLite;
  published: boolean;
}) {
  const isMatch = a.type === "MATCH";
  const isDinner = a.type === "DINNER";
  const place = isDinner ? a.dinnerPlace : a.place;
  return (
    <Link
      href={`/planificacion/actividad/${a.id}`}
      className={
        "relative block rounded-lg border p-2 text-xs transition hover:shadow-card " +
        (isDinner
          ? "border-[#6D28D9]/25 bg-[#6D28D9]/5"
          : isMatch
            ? "border-dorado/40 bg-dorado/10"
            : "border-gris/15 bg-beige/30")
      }
    >
      {a.pdfPending && (
        <span
          role="status"
          aria-label="Documento nuevo sin consultar"
          title="Documento nuevo sin consultar"
          className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-red-600 ring-2 ring-blanco"
        />
      )}
      <div className="flex items-center gap-1.5">
        <span
          className={
            "flex h-6 w-6 shrink-0 items-center justify-center rounded-full " +
            (isMatch
              ? "bg-dorado/20 text-dorado"
              : isDinner
                ? "bg-[#6D28D9]/15 text-[#5B21B6]"
                : "bg-gris/15 text-gris")
          }
        >
          {isMatch ? (
            <Trophy size={13} />
          ) : isDinner ? (
            <span aria-hidden className="text-[13px] leading-none">
              🎉
            </span>
          ) : (
            <Dumbbell size={13} />
          )}
        </span>
        <span
          className={
            "rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase leading-tight " +
            (isDinner
              ? "bg-[#6D28D9]/15 text-[#5B21B6]"
              : isMatch
                ? "bg-dorado/25 text-negro"
                : "bg-gris/15 text-gris")
          }
        >
          {isMatch ? "Partido" : isDinner ? "Cena de equipo" : "Entreno"}
        </span>
      </div>

      <p className="mt-1.5 flex items-center gap-1 font-medium text-negro">
        <Clock size={11} className="shrink-0 text-gris" />
        {a.startTime}
        {a.endTime ? `–${a.endTime}` : ""}
      </p>
      {isMatch && a.opponent && (
        <p className="mt-0.5 break-words text-gris">vs {a.opponent}</p>
      )}
      {isMatch && a.kitLocal != null && (
        <p className="mt-0.5 text-gris">
          {a.kitLocal ? "Local" : "Visitante"}
        </p>
      )}
      {place && (
        <p className="mt-0.5 flex items-start gap-1 text-gris">
          <MapPin size={11} className="mt-0.5 shrink-0" />
          <span className="break-words">{place}</span>
        </p>
      )}
      {published && (
        <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px]">
          <span className="text-green-700">{a.goingCount} asistirán</span>
          <span className="text-red-600">{a.notGoingCount} no</span>
        </p>
      )}
      {published && a.hasRecord && (
        <span className="mt-1 inline-block rounded bg-marino/10 px-1.5 text-[11px] text-marino">
          Registrado
        </span>
      )}
    </Link>
  );
}
