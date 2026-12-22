"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Binoculars, Users, KeyRound, Pencil, Loader2, Trash2 } from "lucide-react";
import { Sheet } from "@/components/Sheet";
import { saveScouting, deleteScouting } from "@/actions/scouting";

type Data = { general: string; keyPlayers: string; keys: string };

// Ficha informativa del rival. Los jugadores la ven como una ficha de lectura;
// el entrenador además puede editarla en una hoja inferior.
export function ScoutingCard({
  activityId,
  opponent,
  canEdit,
  initial,
}: {
  activityId: string;
  opponent: string | null;
  canEdit: boolean;
  initial: Data | null;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [general, setGeneral] = React.useState(initial?.general ?? "");
  const [keyPlayers, setKeyPlayers] = React.useState(initial?.keyPlayers ?? "");
  const [keys, setKeys] = React.useState(initial?.keys ?? "");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const hasData = !!(initial && (initial.general || initial.keyPlayers || initial.keys));

  function openEditor() {
    setGeneral(initial?.general ?? "");
    setKeyPlayers(initial?.keyPlayers ?? "");
    setKeys(initial?.keys ?? "");
    setError(null);
    setOpen(true);
  }

  async function save() {
    setBusy(true);
    setError(null);
    const res = await saveScouting(activityId, { general, keyPlayers, keys });
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setOpen(false);
    router.refresh();
  }

  async function remove() {
    if (!confirm("¿Eliminar toda la información del scouting de este rival?")) return;
    setBusy(true);
    const res = await deleteScouting(activityId);
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setOpen(false);
    router.refresh();
  }

  const sections: { icon: React.ReactNode; title: string; text: string | undefined }[] = [
    { icon: <Binoculars size={15} />, title: "Características generales", text: initial?.general },
    { icon: <Users size={15} />, title: "Jugadores a tener en cuenta", text: initial?.keyPlayers },
    { icon: <KeyRound size={15} />, title: "Claves del partido", text: initial?.keys },
  ];

  // Los jugadores no ven nada si el entrenador aún no ha escrito scouting.
  if (!canEdit && !hasData) return null;

  return (
    <section className="card overflow-hidden">
      <div className="flex items-start justify-between gap-3 bg-gradient-to-br from-marino to-[#2c3f6b] px-5 py-4 text-beige">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-dorado">
            Scouting del rival
          </p>
          <p className="mt-0.5 break-words text-[20px] font-bold leading-tight tracking-[-0.02em]">
            {opponent || "Rival"}
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={openEditor}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold text-white transition active:scale-95"
          >
            <Pencil size={13} /> {hasData ? "Editar" : "Añadir"}
          </button>
        )}
      </div>

      {hasData ? (
        <div className="space-y-5 px-5 py-5">
          {sections
            .filter((s) => s.text)
            .map((s) => (
              <div key={s.title}>
                <p className="mb-1.5 flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.08em] text-dorado">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-dorado/20 text-[#8a6d0b]">
                    {s.icon}
                  </span>
                  {s.title}
                </p>
                <p className="whitespace-pre-line break-words text-[15px] leading-relaxed text-negro">
                  {s.text}
                </p>
              </div>
            ))}
        </div>
      ) : (
        <p className="px-5 py-5 text-sm text-gris">
          Todavía no has escrito información sobre este rival. Pulsa «Añadir» para
          preparar el scouting; los jugadores podrán leerlo antes del partido.
        </p>
      )}

      {canEdit && (
        <Sheet open={open} onClose={() => setOpen(false)} title="Scouting del rival">
          <div className="space-y-4">
            <div>
              <label className="label">Características generales</label>
              <textarea
                className="field"
                rows={5}
                maxLength={4000}
                placeholder="Cómo juega, sistema habitual, cómo defiende y presiona, fortalezas y debilidades…"
                value={general}
                onChange={(e) => setGeneral(e.target.value)}
              />
            </div>
            <div>
              <label className="label">Jugadores a tener en cuenta</label>
              <textarea
                className="field"
                rows={5}
                maxLength={4000}
                placeholder={"Nº 10 – Pablo\nMediapunta, muy técnico. Evitar que reciba entre líneas.\n\nNº 9 – Keita\nDelantero rápido, ataca la espalda de los centrales."}
                value={keyPlayers}
                onChange={(e) => setKeyPlayers(e.target.value)}
              />
            </div>
            <div>
              <label className="label">Claves del partido</label>
              <textarea
                className="field"
                rows={4}
                maxLength={4000}
                placeholder="Qué debemos hacer para ganar: presión alta, aprovechar las espaldas de los laterales…"
                value={keys}
                onChange={(e) => setKeys(e.target.value)}
              />
            </div>
            {error && (
              <p className="rounded-2xl bg-amarillo/25 px-4 py-2.5 text-sm">{error}</p>
            )}
            <button className="btn-primary w-full" onClick={save} disabled={busy}>
              {busy && <Loader2 size={16} className="animate-spin" />} Guardar scouting
            </button>
            {hasData && (
              <button
                type="button"
                className="btn w-full bg-red-600/10 text-red-700"
                onClick={remove}
                disabled={busy}
              >
                <Trash2 size={16} /> Eliminar scouting
              </button>
            )}
          </div>
        </Sheet>
      )}
    </section>
  );
}
