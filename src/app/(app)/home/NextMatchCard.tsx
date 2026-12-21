"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Clock, MapPin, Pencil, Loader2 } from "lucide-react";
import { Switch } from "@/components/Switch";
import { Sheet } from "@/components/Sheet";
import { FormGroup, FormRow } from "@/components/FormGroup";
import { updateNextMatch } from "@/actions/nextmatch";

type Data = {
  matchday: number | null;
  date: string | null; // yyyy-mm-dd
  time: string | null;
  opponent: string | null;
  place: string | null;
  isHome: boolean;
};

export function NextMatchCard({
  isCoach,
  data,
  dateLong,
}: {
  isCoach: boolean;
  data: Data;
  dateLong: string | null;
}) {
  const router = useRouter();
  const [editing, setEditing] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [matchday, setMatchday] = React.useState(
    data.matchday != null ? String(data.matchday) : "",
  );
  const [date, setDate] = React.useState(data.date ?? "");
  const [time, setTime] = React.useState(data.time ?? "");
  const [opponent, setOpponent] = React.useState(data.opponent ?? "");
  const [place, setPlace] = React.useState(data.place ?? "");
  const [isHome, setIsHome] = React.useState(data.isHome);

  const hasData = data.date || data.opponent || data.matchday != null;

  async function save() {
    setSaving(true);
    setError(null);
    const res = await updateNextMatch({
      matchday: matchday.trim() ? parseInt(matchday, 10) : null,
      date: date || null,
      time: time || null,
      opponent: opponent.trim() || null,
      place: place.trim() || null,
      isHome,
    });
    setSaving(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setEditing(false);
    router.refresh();
  }

  // Edición en hoja inferior (mismos campos y misma lógica de guardado).
  const editSheet =
    isCoach && editing ? (
      <Sheet open onClose={() => setEditing(false)} title="Editar próximo partido">
        <FormGroup>
          <FormRow label="Jornada">
            <input
              className="row-input"
              inputMode="numeric"
              placeholder="Nº"
              value={matchday}
              onChange={(e) => setMatchday(e.target.value)}
            />
          </FormRow>
          <FormRow label="Rival">
            <input
              className="row-input"
              placeholder="Equipo rival"
              value={opponent}
              onChange={(e) => setOpponent(e.target.value)}
            />
          </FormRow>
          <FormRow label="Fecha">
            <input
              type="date"
              className="row-input"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </FormRow>
          <FormRow label="Hora">
            <input
              type="time"
              className="row-input"
              value={time}
              onChange={(e) => setTime(e.target.value)}
            />
          </FormRow>
          <FormRow label="Campo / instalación">
            <input
              className="row-input"
              placeholder="Campo"
              value={place}
              onChange={(e) => setPlace(e.target.value)}
            />
          </FormRow>
          <div className="flex items-center justify-between px-4 py-3">
            <span className="text-[15px] font-medium">
              {isHome ? "Local" : "Visitante"}
            </span>
            <Switch checked={isHome} onChange={setIsHome} label="Local o visitante" />
          </div>
        </FormGroup>
        {error && (
          <p className="mt-3 rounded-2xl bg-amarillo/25 px-4 py-2.5 text-sm">
            {error}
          </p>
        )}
        <button
          className="btn-primary mt-4 w-full"
          onClick={save}
          disabled={saving}
        >
          {saving && <Loader2 size={16} className="animate-spin" />} Guardar
        </button>
      </Sheet>
    ) : null;

  return (
    <>
    {editSheet}
    <div className="card overflow-hidden p-5">
      <div className="flex items-center justify-between">
        <p className="eyebrow">Próximo partido</p>
        {isCoach && (
          <button
            onClick={() => setEditing(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-marino/[0.07] px-3 py-1.5 text-xs font-semibold text-marino transition active:scale-95"
          >
            <Pencil size={13} /> Editar
          </button>
        )}
      </div>
      <div className="mt-3">
        {!hasData ? (
          <p className="text-sm text-gris">
            Todavía no se ha configurado el próximo partido.
          </p>
        ) : (
          <>
            <div className="flex items-center gap-2">
              {data.matchday != null && (
                <span className="chip bg-dorado/20 text-[#8a6d0b]">
                  Jornada {data.matchday}
                </span>
              )}
              <span
                className={
                  "chip " +
                  (data.isHome
                    ? "bg-marino/10 text-marino"
                    : "bg-gris/15 text-negro")
                }
              >
                {data.isHome ? "Local" : "Visitante"}
              </span>
            </div>
            <p className="mt-3 text-[26px] font-bold leading-[1.1] tracking-[-0.027em] text-negro">
              {/* Orden real: el equipo local va primero. Siempre "vs". */}
              {data.isHome
                ? `CD Gaztelueta vs ${data.opponent || "—"}`
                : `${data.opponent || "—"} vs CD Gaztelueta`}
            </p>
            <div className="mt-4 space-y-2 text-[14.5px] text-negro">
              {dateLong && (
                <p className="flex items-center gap-2.5 capitalize">
                  <CalendarDays size={16} className="text-gris" /> {dateLong}
                </p>
              )}
              {data.time && (
                <p className="flex items-center gap-2.5">
                  <Clock size={16} className="text-gris" /> {data.time}
                </p>
              )}
              {data.place && (
                <p className="flex items-center gap-2.5">
                  <MapPin size={16} className="text-gris" /> {data.place}
                </p>
              )}
            </div>
          </>
        )}
      </div>
    </div>
    </>
  );
}
