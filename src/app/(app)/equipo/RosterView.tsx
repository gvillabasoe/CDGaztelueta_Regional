"use client";

import * as React from "react";
import Link from "next/link";
import { Search, UserPlus, Star, ChevronRight, Users } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { publicName } from "@/lib/profile";

type P = {
  id: string;
  firstName: string;
  lastName: string;
  nickname: string | null;
  number: number | null;
  positions: string[];
  photo: string | null;
  isCaptain: boolean;
};

type Sort = "name" | "number" | "position";

export function RosterView({
  isCoach,
  players,
  pendingCount = 0,
  votePending = false,
}: {
  isCoach: boolean;
  players: P[];
  pendingCount?: number;
  votePending?: boolean;
}) {
  const [q, setQ] = React.useState("");
  const [sort, setSort] = React.useState<Sort>("name");

  const nameOf = (p: P) => `${p.firstName} ${p.lastName}`;

  const filtered = players.filter((p) => {
    const hay = `${p.firstName} ${p.lastName} ${p.nickname ?? ""} ${
      p.number ?? ""
    } ${p.positions.join(" ")}`.toLowerCase();
    return hay.includes(q.trim().toLowerCase());
  });

  const sorted = [...filtered].sort((a, b) => {
    if (sort === "number")
      return (
        (a.number ?? 9999) - (b.number ?? 9999) ||
        nameOf(a).localeCompare(nameOf(b), "es")
      );
    if (sort === "position")
      return (
        (a.positions[0] ?? "zzz").localeCompare(b.positions[0] ?? "zzz", "es") ||
        nameOf(a).localeCompare(nameOf(b), "es")
      );
    return nameOf(a).localeCompare(nameOf(b), "es");
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-negro">
            Mi Equipo
          </h1>
          <p className="text-sm text-gris">{players.length} jugadores activos</p>
        </div>
        {isCoach && (
          <Link href="/equipo/nueva" className="btn-gold shrink-0">
            <UserPlus size={16} /> Crear ficha
          </Link>
        )}
      </div>

      <Link
        href="/equipo/jugador-del-mes"
        className="card flex items-center justify-between p-3 transition hover:bg-beige/60"
      >
        <span className="flex items-center gap-2 text-sm font-medium text-negro">
          <span className="relative flex items-center">
            <Star size={18} className="text-dorado" />
            {votePending && (
              <span
                role="status"
                aria-label="Tienes una votación pendiente de completar"
                className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-red-600 ring-2 ring-blanco"
              />
            )}
          </span>
          Jugador del Mes
        </span>
        {votePending ? (
          <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">
            Votación pendiente
          </span>
        ) : (
          <ChevronRight size={18} className="text-gris" />
        )}
      </Link>

      {isCoach && (
        <Link
          href="/equipo/gestionar"
          className="card flex items-center justify-between p-3 transition hover:bg-beige/60"
        >
          <span className="flex items-center gap-2 text-sm font-medium text-negro">
            <Users size={18} className="text-marino" />
            Gestionar plantilla
          </span>
          {pendingCount > 0 ? (
            <span className="rounded-full bg-amarillo/40 px-2 py-0.5 text-xs font-semibold text-negro">
              {pendingCount} pendiente{pendingCount === 1 ? "" : "s"}
            </span>
          ) : (
            <ChevronRight size={18} className="text-gris" />
          )}
        </Link>
      )}

      <div className="space-y-2.5">
        <div className="relative">
          <Search
            size={17}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gris"
          />
          <input
            className="field pl-10"
            placeholder="Buscar por nombre, dorsal o posición"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        {/* Orden: control segmentado al estilo iOS */}
        <div
          className="flex rounded-xl bg-[rgba(118,118,128,0.14)] p-0.5"
          role="tablist"
          aria-label="Ordenar"
        >
          {(
            [
              ["name", "Nombre"],
              ["number", "Dorsal"],
              ["position", "Posición"],
            ] as [Sort, string][]
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={sort === k}
              onClick={() => setSort(k)}
              className={
                "flex-1 rounded-[10px] py-1.5 text-[13px] font-semibold transition " +
                (sort === k
                  ? "bg-white text-negro shadow-[0_2px_6px_rgba(0,0,0,0.14)]"
                  : "text-[#4b5060]")
              }
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      <div className="card divide-y divide-marino/[0.07] overflow-hidden">
        {sorted.length === 0 && (
          <div className="p-6 text-center text-sm text-gris">
            No hay jugadores que coincidan.
          </div>
        )}
        {sorted.map((p) => (
          <Link
            key={p.id}
            href={`/equipo/${p.id}`}
            className="flex items-center gap-3 px-4 py-3 transition active:bg-marino/5"
          >
            <div className="relative">
              <Avatar
                photo={p.photo}
                name={publicName(p.nickname, p.firstName, p.lastName)}
                size={44}
              />
              {p.number != null && (
                <span className="absolute -bottom-1 -right-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-marino px-1 text-[11px] font-bold text-beige">
                  {p.number}
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 truncate font-medium text-negro">
                {p.firstName} {p.lastName}
                {p.isCaptain && <Star size={13} className="text-dorado" />}
              </p>
              <p className="truncate text-xs text-gris">
                {p.nickname ? `“${p.nickname}” · ` : ""}
                {p.positions.length ? p.positions.join(", ") : "Sin posición"}
              </p>
            </div>
            <ChevronRight size={18} className="text-gris" />
          </Link>
        ))}
      </div>
    </div>
  );
}
