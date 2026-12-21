"use client";

import * as React from "react";
import {
  Check,
  X,
  Loader2,
  MessageSquare,
  Clock,
  Plus,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { ABSENCE_REASONS, ABSENCE_LABEL } from "@/lib/labels";
import { setMyAttendance, setPlayerAttendance } from "@/actions/attendance";
import { addGuest, removeGuest } from "@/actions/guest";
import { Sheet } from "@/components/Sheet";
import { FormGroup, FormRow } from "@/components/FormGroup";

type Status = "GOING" | "NOT_GOING";
type AP = {
  id: string;
  firstName: string;
  lastName: string;
  photo: string | null;
  status: Status;
  reason: string | null;
  explanation: string | null;
  outOfTime: boolean;
  modifiedByName?: string | null;
  modifiedAtLabel?: string | null;
};

type Guest = {
  id: string;
  name: string;
  nickname: string | null;
  note: string | null;
};

const NOTICE =
  "La asistencia debe modificarse antes de las 14:00 del día del entrenamiento. " +
  "Si no puedes asistir y no lo has comunicado a través de la aplicación dentro del plazo, " +
  "deberás avisar personalmente al míster mediante WhatsApp. " +
  "Las ausencias comunicadas fuera de plazo tendrán una multa de 2 €.";

const WHATSAPP_MSG =
  "Hola, míster. No voy a poder asistir al entrenamiento de hoy y no he podido avisarlo dentro del plazo establecido.";

export function AttendancePanel({
  activityId,
  isCoach,
  myPlayerId,
  players,
  isTraining,
  closed,
  guests = [],
  canManageGuests = false,
}: {
  activityId: string;
  isCoach: boolean;
  myPlayerId: string | null;
  players: AP[];
  isTraining: boolean;
  closed: boolean;
  guests?: Guest[];
  canManageGuests?: boolean;
}) {
  const router = useRouter();

  // Aviso "Deshacer" tras quitar a un invitado (en lugar de pedir confirmación).
  const [undo, setUndo] = React.useState<Guest | null>(null);
  React.useEffect(() => {
    if (!undo) return;
    const id = window.setTimeout(() => setUndo(null), 6000);
    return () => window.clearTimeout(id);
  }, [undo]);

  // Solo PRESENTACIÓN: se agrupa sin alterar ningún estado y conservando el
  // orden interno que ya trae la plantilla dentro de cada grupo.
  const goingList = players.filter((p) => p.status === "GOING");
  const notGoingList = players.filter((p) => p.status === "NOT_GOING");

  function renderRow(p: AP) {
    return (
      <Row
            key={p.id}
            p={p}
            isCoach={isCoach}
            editable={
              isCoach || (p.id === myPlayerId && !(isTraining && closed))
            }
            onSave={async (status, reason, explanation) => {
              const res = isCoach
                ? await setPlayerAttendance(
                    activityId,
                    p.id,
                    status,
                    reason,
                    explanation,
                  )
                : await setMyAttendance(activityId, status, reason, explanation);
              if (!res.ok) return res.error;
              router.refresh();
              return null;
            }}
          />
    );
  }

  function openWhatsApp() {
    const url = "https://wa.me/?text=" + encodeURIComponent(WHATSAPP_MSG);
    window.open(url, "_blank", "noopener,noreferrer");
  }

  return (
    <div>
      {/* Aviso obligatorio en cada entrenamiento */}
      {isTraining && (
        <p className="mb-3 rounded-xl bg-amarillo/20 p-3 text-xs leading-relaxed text-negro">
          {NOTICE}
        </p>
      )}

      {/* Estado del plazo (solo entrenamientos) */}
      {isTraining && !closed && (
        <p className="mb-3 flex items-center gap-1.5 text-xs text-gris">
          <Clock size={13} />
          Puedes modificar tu asistencia hasta las 14:00 del día del
          entrenamiento.
        </p>
      )}
      {isTraining && closed && (
        <div className="mb-3 rounded-xl border border-gris/20 bg-beige/60 p-3">
          <p className="flex items-center gap-1.5 text-xs font-medium text-negro">
            <Clock size={13} />
            El plazo para modificar la asistencia ha finalizado.
          </p>
          {!isCoach && (
            <button
              onClick={openWhatsApp}
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-marino px-3 py-1.5 text-xs font-semibold text-blanco"
            >
              <MessageSquare size={13} /> AVISAR AL ENTRENADOR
            </button>
          )}
        </div>
      )}

      {/* Resumen superior: se calcula desde los MISMOS registros de asistencia */}
      <div className="card mb-3 flex items-center gap-3.5 p-3.5">
        <SummaryRing
          going={goingList.length + guests.length}
          total={goingList.length + guests.length + notGoingList.length}
        />
        <div className="min-w-0 flex-1">
          <p className="eyebrow mb-1">Asistencia</p>
          <p className="flex items-center gap-1.5 text-[15px] font-semibold text-green-700">
            <Check size={15} /> {goingList.length + guests.length} asistirán
          </p>
          <p className="mt-0.5 flex items-center gap-1.5 text-[13.5px] font-medium text-red-600">
            <X size={14} /> {notGoingList.length} no asistirán
          </p>
        </div>
        {isCoach && (
          <span className="shrink-0 rounded-full bg-marino/[0.07] px-3 py-1.5 text-xs font-semibold text-marino">
            {players.length + guests.length}{" "}
            {isTraining ? "incluidos" : "jugadores"}
          </span>
        )}
      </div>

      {/* Añadir jugador invitado (solo entrenador, solo entrenamientos) */}
      {canManageGuests && (
        <AddGuest
          onAdd={async (input) => {
            const res = await addGuest(activityId, input);
            if (!res.ok) return res.error;
            router.refresh();
            return null;
          }}
        />
      )}

      {/* Bloque 1: ASISTIRÁN */}
      <div className="mb-4">
        <div className="mb-2 flex items-center gap-2 rounded-lg border-l-4 border-green-600 bg-green-50 px-3 py-2">
          <Check size={16} className="text-green-700" />
          <span className="text-sm font-bold text-green-800">
            ASISTIRÁN — {goingList.length + guests.length}{" "}
            {goingList.length + guests.length === 1 ? "jugador" : "jugadores"}
          </span>
        </div>
        <div className="space-y-2">
          {goingList.map((p) => renderRow(p))}
          {guests.map((g) => (
            <GuestRow
              key={g.id}
              g={g}
              canManage={canManageGuests}
              onRemove={async () => {
                const res = await removeGuest(g.id);
                if (!res.ok) return res.error;
                setUndo(g);
                router.refresh();
                return null;
              }}
            />
          ))}
          {goingList.length === 0 && guests.length === 0 && (
            <p className="px-1 text-sm text-gris">
              Todavía no hay confirmaciones.
            </p>
          )}
        </div>
      </div>

      {/* Bloque 2: NO ASISTIRÁN */}
      <div>
        <div className="mb-2 flex items-center gap-2 rounded-lg border-l-4 border-red-600 bg-red-50 px-3 py-2">
          <X size={16} className="text-red-700" />
          <span className="text-sm font-bold text-red-800">
            NO ASISTIRÁN — {notGoingList.length}{" "}
            {notGoingList.length === 1 ? "jugador" : "jugadores"}
          </span>
        </div>
        <div className="space-y-2">
          {notGoingList.map((p) => renderRow(p))}
          {notGoingList.length === 0 && (
            <p className="px-1 text-sm text-gris">Ninguna ausencia.</p>
          )}
        </div>
      </div>

      {players.length === 0 && (
        <p className="mt-3 text-sm text-gris">Sin jugadores en la plantilla.</p>
      )}

      {undo && (
        <div
          role="status"
          className="fixed bottom-28 left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-[420px] -translate-x-1/2 items-center justify-between gap-3 rounded-2xl bg-marino/95 px-4 py-3 text-[14px] text-white shadow-float backdrop-blur"
        >
          <span className="min-w-0 truncate">{undo.name} quitado</span>
          <button
            type="button"
            className="shrink-0 font-semibold text-[#E2C253] active:opacity-60"
            onClick={async () => {
              const g = undo;
              setUndo(null);
              const res = await addGuest(activityId, {
                name: g.name,
                nickname: g.nickname,
                note: g.note,
              });
              if (res.ok) router.refresh();
            }}
          >
            Deshacer
          </button>
        </div>
      )}
    </div>
  );
}

function Row({
  p,
  isCoach,
  editable,
  onSave,
}: {
  p: AP;
  isCoach: boolean;
  editable: boolean;
  onSave: (
    status: "GOING" | "NOT_GOING",
    reason: string | null,
    explanation: string | null,
  ) => Promise<string | null>;
}) {
  const [mode, setMode] = React.useState<"idle" | "absence">("idle");
  const [reason, setReason] = React.useState(p.reason ?? "LESION");
  const [explanation, setExplanation] = React.useState(p.explanation ?? "");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function go() {
    setBusy(true);
    setError(null);
    const err = await onSave("GOING", null, null);
    setBusy(false);
    if (err) setError(err);
  }
  async function confirmAbsence() {
    setBusy(true);
    setError(null);
    const err = await onSave("NOT_GOING", reason, explanation);
    setBusy(false);
    if (err) {
      setError(err);
      return;
    }
    setMode("idle");
  }

  return (
    <div className="card p-3">
      <div className="flex items-center gap-3">
        <PlayerAvatar
          photo={p.photo}
          firstName={p.firstName}
          lastName={p.lastName}
          size={36}
        />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 truncate text-sm font-medium text-negro">
            {p.firstName} {p.lastName}
            {isCoach && p.outOfTime && (
              <span className="rounded bg-amarillo/40 px-1.5 py-0.5 text-[10px] font-semibold text-negro">
                fuera de plazo
              </span>
            )}
          </p>
          {p.status === "NOT_GOING" && mode === "idle" && (
            <div className="text-xs text-gris">
              <p className="font-medium text-negro">
                {p.reason
                  ? (ABSENCE_LABEL[p.reason] ?? p.reason)
                  : "Motivo no disponible"}
              </p>
              {p.explanation && (
                <p className="whitespace-pre-line break-words">
                  {p.explanation}
                </p>
              )}
              {/* Auditoría: solo para el entrenador y como texto secundario. */}
              {isCoach && (p.modifiedByName || p.modifiedAtLabel) && (
                <p className="mt-0.5 text-[11px] text-gris">
                  {p.outOfTime ? "Modificado fuera de plazo" : "Modificado"}
                  {p.modifiedByName ? ` por ${p.modifiedByName}` : ""}
                  {p.modifiedAtLabel ? ` · ${p.modifiedAtLabel}` : ""}
                </p>
              )}
            </div>
          )}
        </div>

        {mode === "idle" &&
          (editable ? (
            <div className="flex shrink-0 gap-1">
              <button
                onClick={go}
                disabled={busy}
                className={
                  "flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition " +
                  (p.status === "GOING"
                    ? "bg-green-600 text-white"
                    : "bg-green-50 text-green-700 hover:bg-green-100")
                }
              >
                {busy && p.status !== "GOING" ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <Check size={13} />
                )}
                Sí
              </button>
              <button
                onClick={() => setMode("absence")}
                disabled={busy}
                className={
                  "flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition " +
                  (p.status === "NOT_GOING"
                    ? "bg-red-600 text-white"
                    : "bg-red-50 text-red-700 hover:bg-red-100")
                }
              >
                <X size={13} />
                No
              </button>
            </div>
          ) : (
            <span
              className={
                "shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold " +
                (p.status === "GOING"
                  ? "bg-green-100 text-green-700"
                  : "bg-red-100 text-red-700")
              }
            >
              {p.status === "GOING" ? "Sí, asistirá" : "No asistirá"}
            </span>
          ))}
      </div>

      {mode === "absence" && (
        <div className="mt-3 space-y-2 border-t border-gris/10 pt-3">
          <p className="rounded-lg bg-amarillo/20 px-3 py-1.5 text-[11px] leading-snug text-negro">
            Recuerda: las ausencias comunicadas fuera de plazo (después de las
            14:00) tendrán una multa de 2 €.
          </p>
          <div>
            <label className="label">Motivo de la ausencia</label>
            <select
              className="field"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            >
              {ABSENCE_REASONS.map((r) => (
                <option key={r} value={r}>
                  {ABSENCE_LABEL[r]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Explicación</label>
            <textarea
              className="field"
              rows={2}
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              placeholder="Breve explicación (obligatoria)"
            />
          </div>
          {error && (
            <p className="rounded-lg bg-amarillo/25 px-3 py-1.5 text-xs">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <button
              className="btn-primary flex-1 py-2 text-xs"
              onClick={confirmAbsence}
              disabled={busy}
            >
              {busy && <Loader2 size={13} className="animate-spin" />} Confirmar
              ausencia
            </button>
            <button
              className="btn-ghost py-2 text-xs"
              onClick={() => {
                setMode("idle");
                setError(null);
              }}
              disabled={busy}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// Formulario sencillo para añadir un jugador invitado a ESTE entrenamiento,
// en una hoja inferior con campos agrupados.
function AddGuest({
  onAdd,
}: {
  onAdd: (input: {
    name: string;
    nickname: string | null;
    note: string | null;
  }) => Promise<string | null>;
}) {
  const [open, setOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [nickname, setNickname] = React.useState("");
  const [note, setNote] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  function reset() {
    setName("");
    setNickname("");
    setNote("");
    setError(null);
    setOpen(false);
  }

  async function submit() {
    if (!name.trim()) {
      setError("Escribe el nombre del jugador.");
      return;
    }
    setBusy(true);
    setError(null);
    const err = await onAdd({
      name: name.trim(),
      nickname: nickname.trim() || null,
      note: note.trim() || null,
    });
    setBusy(false);
    if (err) {
      setError(err);
      return;
    }
    reset();
  }

  return (
    <>
      <button
        type="button"
        className="btn-ghost mb-4 w-full"
        onClick={() => setOpen(true)}
      >
        <Plus size={16} /> AÑADIR JUGADOR
      </button>
      <Sheet open={open} onClose={reset} title="Jugador invitado">
        <FormGroup>
          <FormRow label="Nombre">
            <input
              className="row-input"
              placeholder="Nombre del jugador"
              value={name}
              maxLength={80}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
          </FormRow>
          <FormRow label="Mote">
            <input
              className="row-input"
              placeholder="Opcional"
              value={nickname}
              maxLength={40}
              onChange={(e) => setNickname(e.target.value)}
            />
          </FormRow>
          <FormRow label="Observación">
            <input
              className="row-input"
              placeholder="Opcional"
              value={note}
              maxLength={200}
              onChange={(e) => setNote(e.target.value)}
            />
          </FormRow>
        </FormGroup>
        <p className="mx-1 mt-2 text-xs text-gris">
          Solo se añade a la asistencia de este entrenamiento. No se crea como
          jugador de la plantilla.
        </p>
        {error && (
          <p className="mt-3 rounded-2xl bg-amarillo/25 px-4 py-2.5 text-sm">
            {error}
          </p>
        )}
        <button
          type="button"
          className="btn-primary mt-4 w-full"
          onClick={submit}
          disabled={busy}
        >
          {busy && <Loader2 size={15} className="animate-spin" />} AÑADIR A LA
          ASISTENCIA
        </button>
      </Sheet>
    </>
  );
}

// Fila de un jugador invitado: mismo estilo que el resto, con etiqueta INVITADO.
function GuestRow({
  g,
  canManage,
  onRemove,
}: {
  g: Guest;
  canManage: boolean;
  onRemove: () => Promise<string | null>;
}) {
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [first, ...rest] = g.name.split(" ");

  async function remove() {
    setBusy(true);
    setError(null);
    const err = await onRemove();
    setBusy(false);
    if (err) setError(err);
  }

  return (
    <div className="card p-3">
      <div className="flex items-center gap-3">
        <PlayerAvatar
          photo={null}
          firstName={first ?? ""}
          lastName={rest.join(" ")}
          size={36}
        />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-negro">
            <span className="break-words">{g.name}</span>
            <span className="rounded bg-marino/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-marino">
              Invitado
            </span>
          </p>
          {g.nickname && (
            <p className="text-xs text-gris">“{g.nickname}”</p>
          )}
          {/* La observación es interna: solo la ve el entrenador. */}
          {canManage && g.note && (
            <p className="break-words text-xs text-gris">{g.note}</p>
          )}
        </div>
        {canManage && (
          <button
            type="button"
            onClick={remove}
            disabled={busy}
            className="shrink-0 rounded p-1.5 text-red-600 hover:bg-red-50 disabled:opacity-50"
            aria-label="Quitar de la sesión"
            title="Quitar de la sesión"
          >
            {busy ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Trash2 size={16} />
            )}
          </button>
        )}
      </div>
      {error && (
        <p className="mt-2 rounded-lg bg-amarillo/25 px-3 py-1.5 text-xs">
          {error}
        </p>
      )}
    </div>
  );
}

// Anillo de asistencia: proporción de asistentes sobre el total.
function SummaryRing({ going, total }: { going: number; total: number }) {
  const r = 19;
  const c = 2 * Math.PI * r;
  const frac = total > 0 ? Math.min(going / total, 1) : 0;
  return (
    <svg width="52" height="52" viewBox="0 0 46 46" className="shrink-0" aria-hidden>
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
      <text x="23" y="28" textAnchor="middle" fontSize="14" fontWeight="700" fill="#1A1A1A">
        {going}
      </text>
    </svg>
  );
}
