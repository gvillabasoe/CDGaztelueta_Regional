"use client";

import * as React from "react";
import { ChevronRight, Shirt, TriangleAlert } from "lucide-react";
import { Sheet } from "@/components/Sheet";
import { MaterialMembers } from "@/components/MaterialMembers";
import { materialGroupForDate, type MaterialMember } from "@/lib/material";

// Grupo de material de la semana que empieza en `monday`. El aviso personal
// solo aparece durante la semana en curso y desaparece al comenzar la siguiente.
export function MaterialWeek({
  monday,
  today,
  members,
  myGroup,
}: {
  monday: string;
  today: string;
  members: MaterialMember[];
  myGroup: number | null;
}) {
  const [open, setOpen] = React.useState(false);
  const group = materialGroupForDate(monday);
  if (group === null) return null;

  const list = members.filter((m) => m.group === group);
  const end = new Date(`${monday}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() + 6);
  const isCurrent = today >= monday && today <= end.toISOString().slice(0, 10);

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-3 rounded-3xl bg-white p-3.5 text-left shadow-card transition active:scale-[0.98]"
      >
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-dorado/20 text-marino">
          <Shirt size={21} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="eyebrow block">
            Grupo de material de {isCurrent ? "esta semana" : "la semana"}
          </span>
          <span className="block text-[17px] font-semibold text-negro">
            Grupo {group}
            <span className="ml-1.5 text-[13px] font-medium text-gris">
              · {list.length} {list.length === 1 ? "integrante" : "integrantes"}
            </span>
          </span>
        </span>
        <ChevronRight size={18} className="shrink-0 text-gris" />
      </button>

      {isCurrent && myGroup === group && (
        <div
          role="alert"
          className="flex gap-3 rounded-3xl border-[1.5px] border-red-300 bg-red-50 p-4 text-red-700"
        >
          <TriangleAlert size={22} className="mt-0.5 shrink-0" />
          <div>
            <p className="text-[15px] font-bold uppercase">Esta semana te toca material</p>
            <p className="mt-0.5 text-[13.5px] font-semibold">
              Perteneces al Grupo {group}, encargado del material durante esta semana.
            </p>
          </div>
        </div>
      )}

      <Sheet open={open} onClose={() => setOpen(false)} title={`Grupo de material ${group}`}>
        <MaterialMembers members={list} />
      </Sheet>
    </div>
  );
}
