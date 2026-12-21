// Estado de carga de toda el área privada: esqueletos suaves en lugar de una
// pantalla en blanco. Aparece al instante al navegar, mientras llegan los datos.
export default function Loading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Cargando">
      <div className="h-8 w-48 animate-pulse rounded-xl bg-marino/10" />
      <div className="h-4 w-64 animate-pulse rounded-lg bg-marino/[0.07]" />
      <div className="card h-28 animate-pulse bg-white/70" />
      <div className="card h-20 animate-pulse bg-white/70" />
      <div className="card h-20 animate-pulse bg-white/70" />
    </div>
  );
}
