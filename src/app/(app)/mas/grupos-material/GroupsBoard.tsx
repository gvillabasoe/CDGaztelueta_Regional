"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { MaterialMembers } from "@/components/MaterialMembers";
import { setMaterialGroup } from "@/actions/material";
import { MATERIAL_GROUPS, type MaterialMember } from "@/lib/material";

export function GroupsBoard({
  isCoach,
  members,
  myGroup,
}: {
  isCoach: boolean;
  members: MaterialMember[];
  myGroup: number | null;
}) {
  const router = useRouter();
  const [managing, setManaging] = React.useState(false);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  async function change(id: string, value: string) {
    setBusy(id);
    setError(null);
    const res = await setMaterialGroup(id, value ? Number(value) : null);
    setBusy(null);
    if (!res.ok) setError(res.error);
    router.refresh();
  }

  const unassigned = members.filter((m) => m.group === null);
  const sections: (number | null)[] =
    isCoach && (managing || unassigned.length > 0)
      ? [...MATERIAL_GROUPS, null]
      : [...MATERIAL_GROUPS];

  return (
    <div className="space-y-3">
      {isCoach && (
        <button className="btn-ghost w-full" onClick={() => setManaging((v) => !v)}>
          {managing ? "Terminar" : "Gestionar integrantes"}
        </button>
      )}
      {error && <p className="rounded-lg bg-amarillo/25 px-3 py-2 text-sm">{error}</p>}
      {sections.map((g) => {
        const list = members.filter((m) => m.group === g);
        return (
          <section key={g ?? "none"} className="card p-4">
            <p className="eyebrow mb-3">
              {g === null ? "Sin grupo asignado" : `Grupo de material ${g}`} · {list.length}
              {g !== null && g === myGroup ? " · Tu grupo" : ""}
            </p>
            {managing ? (
              <ul className="space-y-2">
                {list.map((m) => (
                  <li key={m.id} className="flex items-center gap-3">
                    <PlayerAvatar photo={m.photo} firstName={m.firstName} lastName={m.lastName} size={36} />
                    <span className="min-w-0 flex-1 break-words text-[14px] font-medium">{m.name}</span>
                    <select
                      aria-label={`Grupo de material de ${m.name}`}
                      className="field !w-auto !py-2"
                      value={m.group ?? ""}
                      disabled={busy === m.id}
                      onChange={(e) => change(m.id, e.target.value)}
                    >
                      <option value="">Sin grupo asignado</option>
                      {MATERIAL_GROUPS.map((n) => (
                        <option key={n} value={n}>
                          Grupo {n}
                        </option>
                      ))}
                    </select>
                  </li>
                ))}
                {list.length === 0 && (
                  <li className="text-[13px] text-gris">Sin jugadores.</li>
                )}
              </ul>
            ) : (
              <MaterialMembers members={list} />
            )}
          </section>
        );
      })}
    </div>
  );
}
