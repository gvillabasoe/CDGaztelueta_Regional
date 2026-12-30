"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Dumbbell,
  Trophy,
  PartyPopper,
  MapPin,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  FileText,
  Sun,
} from "lucide-react";
import { setPublished, deletePlan } from "@/actions/plan";
import { mondayOfYmd, type MaterialMember } from "@/lib/material";
import { MaterialWeek } from "./MaterialWeek";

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
  exerciseNames: string[]; // solo nombres, para la vista previa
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

const LETTERS = ["L", "M", "X", "J", "V", "S", "D"];
const DAY_FULL = [
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
  "Domingo",
];

const todayMadrid = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Madrid",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

const dayMs = (ymd: string) => Date.parse(ymd + "T00:00:00Z");

// Semana inicial: la que contiene hoy; si no, la más cercana a hoy.
function initialIndex(
  plans: PlanLite[],
  today: string,
  focusPlanId?: string,
  focusDay?: string,
) {
  if (plans.length === 0) return 0;
  // Enlace desde una notificación: día concreto o semana concreta.
  if (focusDay) {
    const i = plans.findIndex((p) => p.days.some((d) => d.ymd === focusDay));
    if (i >= 0) return i;
  }
  if (focusPlanId) {
    const i = plans.findIndex((p) => p.id === focusPlanId);
    if (i >= 0) return i;
  }
  const inWeek = plans.findIndex((p) => p.days.some((d) => d.ymd === today));
  if (inWeek >= 0) return inWeek;
  let best = 0;
  let bestDist = Infinity;
  plans.forEach((p, i) => {
    const dist = Math.abs(dayMs(p.days[0]?.ymd ?? today) - dayMs(today));
    if (dist < bestDist) {
      bestDist = dist;
      best = i;
    }
  });
  return best;
}

// Día inicial de una semana: hoy si está dentro; si no, el primero con
// actividad; si no, el lunes.
function initialDay(plan: PlanLite | undefined, today: string) {
  if (!plan) return "";
  if (plan.days.some((d) => d.ymd === today)) return today;
  const withAct = plan.days.find((d) =>
    plan.activities.some((a) => a.ymd === d.ymd),
  );
  return (withAct ?? plan.days[0])?.ymd ?? "";
}

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

export function PlanList({
  isCoach,
  plans,
  focusPlanId,
  focusDay,
  members,
  myGroup,
}: {
  isCoach: boolean;
  plans: PlanLite[];
  focusPlanId?: string;
  focusDay?: string;
  members: MaterialMember[];
  myGroup: number | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = React.useState<string | null>(null);
  const [menu, setMenu] = React.useState(false);
  const today = React.useMemo(() => todayMadrid(), []);

  const [idx, setIdx] = React.useState(() =>
    initialIndex(plans, today, focusPlanId, focusDay),
  );
  const safeIdx = Math.min(idx, Math.max(plans.length - 1, 0));
  const plan: PlanLite | undefined = plans[safeIdx];
  const [sel, setSel] = React.useState(() => {
    const p = plans[initialIndex(plans, today, focusPlanId, focusDay)];
    if (focusDay && p?.days.some((d) => d.ymd === focusDay)) return focusDay;
    return initialDay(p, today);
  });

  // Gesto de deslizar entre días (sigue al dedo; al soltar se asienta).
  const [dx, setDx] = React.useState(0);
  const [drag, setDrag] = React.useState(false);
  const start = React.useRef<{ x: number; y: number } | null>(null);
  const locked = React.useRef<"h" | "v" | null>(null);

  async function togglePublish(p: PlanLite) {
    setMenu(false);
    setBusy(p.id);
    await setPublished(p.id, !p.published);
    setBusy(null);
    router.refresh();
  }
  async function remove(p: PlanLite) {
    setMenu(false);
    if (!confirm(`¿Eliminar la planificación "${p.weekLabel}" y sus actividades?`))
      return;
    setBusy(p.id);
    await deletePlan(p.id);
    setBusy(null);
    router.refresh();
  }

  // Si la semana en curso no tiene planificación, el grupo de material (y el
  // aviso) se muestran igualmente.
  const currentWeek = plans.some((p) => p.days.some((d) => d.ymd === today)) ? null : (
    <MaterialWeek monday={mondayOfYmd(today)} today={today} members={members} myGroup={myGroup} />
  );

  if (plans.length === 0 || !plan) {
    return (
      <div className="space-y-4">
        {currentWeek}
        <div className="card p-6 text-center text-sm text-gris">
          {isCoach
            ? "Todavía no has creado ninguna planificación."
            : "Todavía no hay planificaciones publicadas."}
        </div>
      </div>
    );
  }

  const dayIdx = Math.max(
    plan.days.findIndex((d) => d.ymd === sel),
    0,
  );
  const day = plan.days[dayIdx];
  const list = plan.activities.filter((a) => a.ymd === day?.ymd);
  const inWeek = new Set(plan.days.map((d) => d.ymd));
  const outside = plan.activities.filter((a) => !inWeek.has(a.ymd));

  function gotoWeek(i: number, pick: "first" | "last") {
    const p = plans[i];
    if (!p) return;
    setIdx(i);
    setMenu(false);
    if (pick === "last") setSel(p.days[6]?.ymd ?? "");
    else setSel(initialDay(p, today));
  }
  // Semanas ordenadas de más reciente (0) a más antigua.
  const hasOlder = safeIdx < plans.length - 1;
  const hasNewer = safeIdx > 0;

  function moveDay(delta: number) {
    const n = dayIdx + delta;
    if (n >= 0 && n <= 6) setSel(plan!.days[n].ymd);
    else if (n > 6 && hasNewer) {
      setIdx(safeIdx - 1);
      setSel(plans[safeIdx - 1].days[0].ymd);
    } else if (n < 0 && hasOlder) {
      setIdx(safeIdx + 1);
      setSel(plans[safeIdx + 1].days[6].ymd);
    }
  }

  function onTouchStart(e: React.TouchEvent) {
    const t = e.touches[0];
    start.current = { x: t.clientX, y: t.clientY };
    locked.current = null;
  }
  function onTouchMove(e: React.TouchEvent) {
    if (!start.current) return;
    const t = e.touches[0];
    const mx = t.clientX - start.current.x;
    const my = t.clientY - start.current.y;
    if (!locked.current) {
      // Histéresis: decide la dirección tras un pequeño recorrido.
      if (Math.abs(mx) < 10 && Math.abs(my) < 10) return;
      locked.current = Math.abs(mx) > Math.abs(my) ? "h" : "v";
    }
    if (locked.current === "h") {
      setDrag(true);
      // Resistencia progresiva (el contenido sigue al dedo, pero con freno).
      setDx(mx * 0.7);
    }
  }
  function onTouchEnd() {
    if (locked.current === "h") {
      if (dx < -45) moveDay(1);
      else if (dx > 45) moveDay(-1);
    }
    start.current = null;
    locked.current = null;
    setDrag(false);
    setDx(0);
  }

  const counts = (type: ActivityLite["type"]) =>
    list.filter((a) => a.type === type).length;
  const sub =
    list.length === 0
      ? "Sin actividad"
      : [
          counts("TRAINING") && plural(counts("TRAINING"), "entrenamiento", "entrenamientos"),
          counts("MATCH") && plural(counts("MATCH"), "partido", "partidos"),
          counts("DINNER") && plural(counts("DINNER"), "cena", "cenas"),
        ]
          .filter(Boolean)
          .join(" · ");

  return (
    <div className="space-y-4">
      {currentWeek}
      {/* Semana: cristal con selector de semana y tira de 7 días */}
      <div className="glass rounded-[26px] p-3 pb-2.5">
        <div className="mb-2.5 flex items-center gap-1.5 px-1">
          <button
            type="button"
            onClick={() => gotoWeek(safeIdx + 1, "first")}
            disabled={!hasOlder}
            aria-label="Semana anterior"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-marino/[0.07] text-marino transition active:scale-90 disabled:opacity-30"
          >
            <ChevronLeft size={17} strokeWidth={2.4} />
          </button>
          <div className="flex min-w-0 flex-1 items-center justify-center gap-2">
            <p className="truncate text-[17px] font-semibold tracking-[-0.01em] text-negro">
              {plan.weekLabel.replace("Semana ", "")}
            </p>
            <span
              className={
                "shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold " +
                (plan.published
                  ? "bg-green-600/15 text-green-700"
                  : "bg-gris/20 text-[#5b6070]")
              }
            >
              {plan.published ? "Publicada" : "Borrador"}
            </span>
          </div>
          <button
            type="button"
            onClick={() => gotoWeek(safeIdx - 1, "first")}
            disabled={!hasNewer}
            aria-label="Semana siguiente"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-marino/[0.07] text-marino transition active:scale-90 disabled:opacity-30"
          >
            <ChevronRight size={17} strokeWidth={2.4} />
          </button>
          {isCoach && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenu((v) => !v)}
                aria-label="Acciones de la semana"
                aria-expanded={menu}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-marino/[0.07] text-marino transition active:scale-90"
              >
                <MoreHorizontal size={18} />
              </button>
              {menu && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setMenu(false)}
                    aria-hidden
                  />
                  <div className="absolute right-0 top-10 z-40 w-52 overflow-hidden rounded-2xl bg-white/95 py-1 shadow-float ring-1 ring-black/5 backdrop-blur-xl">
                    <button
                      type="button"
                      onClick={() => togglePublish(plan)}
                      disabled={busy === plan.id}
                      className="flex w-full items-center gap-3 px-4 py-3 text-left text-[15px] text-negro active:bg-marino/5"
                    >
                      {plan.published ? <EyeOff size={17} /> : <Eye size={17} />}
                      {plan.published ? "Ocultar a jugadores" : "Publicar"}
                    </button>
                    <Link
                      href={`/planificacion/${plan.id}`}
                      className="flex w-full items-center gap-3 px-4 py-3 text-[15px] text-negro active:bg-marino/5"
                    >
                      <Pencil size={17} /> Editar semana
                    </Link>
                    <button
                      type="button"
                      onClick={() => remove(plan)}
                      disabled={busy === plan.id}
                      className="flex w-full items-center gap-3 px-4 py-3 text-left text-[15px] text-red-600 active:bg-red-50"
                    >
                      <Trash2 size={17} /> Eliminar semana
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-7 gap-0.5" role="tablist" aria-label="Días de la semana">
          {plan.days.map((d, i) => {
            const acts = plan.activities.filter((a) => a.ymd === d.ymd);
            const types = Array.from(new Set(acts.map((a) => a.type)));
            const isSel = d.ymd === day?.ymd;
            const isToday = d.ymd === today;
            const weekend = i >= 5;
            // Número destacado con el color de la actividad. Si hay varias el
            // mismo día manda una sola (partido > cena > entrenamiento) y los
            // puntos de debajo siguen mostrando todos los tipos.
            const main = types.includes("MATCH")
              ? "MATCH"
              : types.includes("DINNER")
                ? "DINNER"
                : types.includes("TRAINING")
                  ? "TRAINING"
                  : null;
            const tint =
              main === "MATCH"
                ? "bg-dorado/25 font-bold text-[#8a6d0b]"
                : main === "DINNER"
                  ? "bg-[#6D28D9]/15 font-bold text-[#5B21B6]"
                  : main === "TRAINING"
                    ? "bg-marino/10 font-bold text-marino"
                    : null;
            return (
              <button
                key={d.ymd}
                type="button"
                role="tab"
                aria-selected={isSel}
                aria-label={`${DAY_FULL[i]} ${d.num}${acts.length ? `, ${plural(acts.length, "actividad", "actividades")}` : ", sin actividad"}`}
                onClick={() => setSel(d.ymd)}
                className={
                  "flex flex-col items-center rounded-[20px] pb-1.5 pt-1.5 transition active:scale-95 " +
                  (weekend ? "bg-gris/[0.14]" : "")
                }
              >
                <span
                  className={
                    "text-[11px] font-semibold tracking-wide " +
                    (isSel ? "text-marino" : "text-gris")
                  }
                >
                  {LETTERS[i]}
                </span>
                <span
                  className={
                    "mt-1 flex h-[34px] w-[34px] items-center justify-center rounded-full text-[17px] font-semibold tracking-[-0.01em] tabular-nums transition " +
                    (isSel
                      ? "bg-marino text-white shadow-[0_4px_10px_rgba(22,35,63,0.35)] " +
                        (isToday
                          ? "ring-2 ring-dorado ring-offset-2 ring-offset-white"
                          : "")
                      : (tint ?? (weekend ? "text-gris" : "text-negro")) +
                        (isToday ? " ring-2 ring-inset ring-dorado" : ""))
                  }
                >
                  {d.num}
                </span>
                <span className="mt-1 flex h-[7px] items-center gap-[3px]">
                  {types.map((t) => (
                    <i
                      key={t}
                      className={
                        "block h-[5px] w-[5px] rounded-full " +
                        (t === "MATCH"
                          ? "bg-dorado"
                          : t === "DINNER"
                            ? "bg-[#6D28D9]"
                            : "bg-marino")
                      }
                    />
                  ))}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <MaterialWeek
        key={plan.id}
        monday={plan.days[0].ymd}
        today={today}
        members={members}
        myGroup={myGroup}
      />

      {/* Día seleccionado (se puede deslizar a izquierda/derecha) */}
      <div
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={onTouchEnd}
        style={{
          transform: `translateX(${dx}px)`,
          transition: drag ? "none" : "transform 320ms cubic-bezier(0.2, 0.8, 0.2, 1)",
          touchAction: "pan-y",
        }}
      >
        <div className="mb-2.5 px-1.5">
          <h2 className="text-[26px] font-bold leading-[1.1] tracking-[-0.022em] text-negro">
            {DAY_FULL[dayIdx]} {day?.num}
          </h2>
          <p className="mt-0.5 text-[13.5px] text-gris">{sub}</p>
        </div>

        {list.length === 0 ? (
          <div className="rounded-3xl border-[1.5px] border-dashed border-gris/40 bg-white/55 px-5 py-9 text-center">
            <span className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-gris/15 text-gris">
              <Sun size={26} strokeWidth={1.6} />
            </span>
            <p className="text-[18px] font-semibold tracking-[-0.01em] text-negro">
              Día libre
            </p>
            <p className="mt-1 text-[13px] text-gris">
              No hay nada programado este día.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {list.map((a) => (
              <ActivityCard key={a.id} a={a} published={plan.published} />
            ))}
          </div>
        )}
      </div>

      {/* Actividades cuya fecha cae fuera de lunes–domingo: no se pierden. */}
      {outside.length > 0 && (
        <div>
          <p className="eyebrow mb-2 px-1.5">Otras fechas</p>
          <div className="space-y-3">
            {outside.map((a) => (
              <div key={a.id}>
                <p className="mb-1 px-1.5 text-[12px] capitalize text-gris">
                  {a.dayName} {a.dateShort}
                </p>
                <ActivityCard a={a} published={plan.published} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Ring({ going, total }: { going: number; total: number }) {
  const r = 19;
  const c = 2 * Math.PI * r;
  const frac = total > 0 ? Math.min(going / total, 1) : 0;
  return (
    <svg width="46" height="46" viewBox="0 0 46 46" className="shrink-0" aria-hidden>
      <circle cx="23" cy="23" r={r} fill="none" stroke="#e5e7eb" strokeWidth="5" />
      <circle
        cx="23"
        cy="23"
        r={r}
        fill="none"
        stroke="#16a34a"
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray={`${c * frac} ${c}`}
        transform="rotate(-90 23 23)"
      />
      <text
        x="23"
        y="28"
        textAnchor="middle"
        fontSize="14"
        fontWeight="700"
        fill="#1A1A1A"
      >
        {going}
      </text>
    </svg>
  );
}

function ActivityCard({
  a,
  published,
}: {
  a: ActivityLite;
  published: boolean;
}) {
  const isMatch = a.type === "MATCH";
  const isDinner = a.type === "DINNER";
  const place = isDinner ? a.dinnerPlace : a.place;
  // Orden real: el equipo local va primero.
  const matchTitle = isMatch
    ? a.opponent
      ? a.kitLocal === false
        ? `${a.opponent} vs CD Gaztelueta`
        : `CD Gaztelueta vs ${a.opponent}`
      : "Partido"
    : null;
  const total = a.goingCount + a.notGoingCount;
  const label = isMatch ? "Partido" : isDinner ? "Cena de equipo" : "Entrenamiento";
  const Icon = isMatch ? Trophy : isDinner ? PartyPopper : Dumbbell;

  return (
    <Link
      href={`/planificacion/actividad/${a.id}`}
      className="flex gap-3.5 rounded-3xl bg-white p-4 shadow-card transition duration-100 active:scale-[0.98]"
    >
      <span
        className={
          "flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-2xl text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_4px_10px_rgba(0,0,0,0.12)] " +
          (isMatch
            ? "bg-gradient-to-br from-[#E2C253] to-dorado"
            : isDinner
              ? "bg-gradient-to-br from-[#8b5cf6] to-[#6D28D9]"
              : "bg-gradient-to-br from-[#2c3f6b] to-marino")
        }
      >
        <Icon size={22} strokeWidth={1.9} />
      </span>
      <div className="min-w-0 flex-1">
        <p
          className={
            "flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.09em] " +
            (isMatch
              ? "text-[#9a7b12]"
              : isDinner
                ? "text-[#5B21B6]"
                : "text-marino")
          }
        >
          {label}
          {a.pdfPending && (
            <span
              role="status"
              aria-label="Documento nuevo sin consultar"
              title="Documento nuevo sin consultar"
              className="h-2 w-2 rounded-full bg-red-600"
            />
          )}
        </p>
        <p className="mt-0.5 text-[32px] font-bold leading-[1.1] tracking-[-0.03em] tabular-nums text-negro">
          {a.startTime}
          {a.endTime ? (
            <span className="ml-1 text-[16px] font-semibold tracking-normal text-gris">
              – {a.endTime}
            </span>
          ) : null}
        </p>
        {matchTitle && (
          <p className="mt-0.5 break-words text-[16px] font-semibold tracking-[-0.005em] text-negro">
            {matchTitle}
          </p>
        )}
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {isMatch && a.matchday != null && (
            <span className="inline-flex items-center rounded-full bg-dorado/20 px-2.5 py-1 text-xs font-semibold text-[#8a6d0b]">
              Jornada {a.matchday}
            </span>
          )}
          {isMatch && a.kitLocal != null && (
            <span className="inline-flex items-center rounded-full bg-marino/[0.06] px-2.5 py-1 text-xs font-medium text-[#4b5060]">
              {a.kitLocal ? "Local" : "Visitante"}
            </span>
          )}
          {place && (
            <span className="inline-flex items-center gap-1 rounded-full bg-marino/[0.06] px-2.5 py-1 text-xs font-medium text-[#4b5060]">
              <MapPin size={12} /> {place}
            </span>
          )}
          {!isMatch && !isDinner && a.exerciseCount > 0 && (
            <span className="inline-flex items-center rounded-full bg-marino/[0.06] px-2.5 py-1 text-xs font-medium text-[#4b5060]">
              {plural(a.exerciseCount, "ejercicio", "ejercicios")}
            </span>
          )}
          {a.pdfPending && (
            <span className="inline-flex items-center gap-1 rounded-full bg-red-600/10 px-2.5 py-1 text-xs font-semibold text-red-700">
              <FileText size={12} /> Documento nuevo
            </span>
          )}
          {published && a.hasRecord && (
            <span className="inline-flex items-center rounded-full bg-marino/10 px-2.5 py-1 text-xs font-medium text-marino">
              Registrado
            </span>
          )}
        </div>
        {/* Vista previa de los ejercicios (solo nombres) */}
        {!isMatch && !isDinner && (
          <div className="mt-3">
            {a.exerciseNames.length > 0 ? (
              <ul className="space-y-1 text-[13px] leading-snug text-[#4b5060]">
                {a.exerciseNames.slice(0, 3).map((n, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-marino/40" />
                    <span className="line-clamp-1 break-words">{n}</span>
                  </li>
                ))}
                {a.exerciseNames.length > 3 && (
                  <li className="pl-3 text-[12px] font-medium text-gris">
                    +{a.exerciseNames.length - 3} más
                  </li>
                )}
              </ul>
            ) : (
              <p className="text-[12.5px] text-gris">
                Sin ejercicios añadidos todavía
              </p>
            )}
          </div>
        )}
        {published && (
          <div className="mt-3 flex items-center gap-3 rounded-2xl bg-marino/[0.04] py-2 pl-2 pr-3">
            <Ring going={a.goingCount} total={total} />
            <div>
              <p className="text-[14px] font-semibold text-green-700">
                {a.goingCount} asistirán
              </p>
              <p className="mt-px text-[12.5px] text-red-600">
                {a.notGoingCount} no
              </p>
            </div>
          </div>
        )}
      </div>
    </Link>
  );
}
