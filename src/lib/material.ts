// Grupos de material: rotación semanal automática (funciones puras, usables en
// cliente y servidor).

export const MATERIAL_GROUPS = [1, 2, 3, 4] as const;

// Lunes de la primera semana de la rotación (Grupo 1).
export const MATERIAL_START = "2027-01-04";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

// Grupo encargado en la semana que contiene la fecha (yyyy-mm-dd), o null si es
// anterior al inicio. La rotación es continua: no se reinicia al cambiar de mes.
export function materialGroupForDate(ymd: string): number | null {
  const diff = Date.parse(`${ymd}T00:00:00Z`) - Date.parse(`${MATERIAL_START}T00:00:00Z`);
  if (!Number.isFinite(diff) || diff < 0) return null;
  return (Math.floor(diff / WEEK_MS) % MATERIAL_GROUPS.length) + 1;
}

// Lunes (yyyy-mm-dd) de la semana que contiene la fecha.
export function mondayOfYmd(ymd: string): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

export const validMaterialGroup = (v: unknown): number | null =>
  typeof v === "number" && (MATERIAL_GROUPS as readonly number[]).includes(v) ? v : null;

export type MaterialMember = {
  id: string;
  name: string; // mote (o nombre real si no tiene)
  firstName: string;
  lastName: string;
  photo: string | null;
  group: number | null;
};
