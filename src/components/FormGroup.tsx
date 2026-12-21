import * as React from "react";

// Grupo de filas de formulario al estilo ajustes de iOS: etiqueta a la
// izquierda, valor a la derecha, separadores finos.
export function FormGroup({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={
        "divide-y divide-marino/[0.07] overflow-hidden rounded-2xl bg-white shadow-soft ring-1 ring-marino/[0.05] " +
        className
      }
    >
      {children}
    </div>
  );
}

export function FormRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex items-center justify-between gap-3 px-4 py-3">
      <span className="shrink-0 text-[15px] font-medium text-negro">{label}</span>
      <span className="flex min-w-0 flex-1 items-center justify-end">{children}</span>
    </label>
  );
}
