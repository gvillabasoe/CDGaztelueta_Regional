// Fechas y horas en Europe/Madrid, independientes de la zona del servidor
// (Vercel funciona en UTC). Respeta el horario de verano/invierno.

const TZ = "Europe/Madrid";

export type MadridNow = {
  ymd: string; // 2026-12-22
  year: number;
  month: number; // 1-12
  day: number;
  hour: number; // 0-23
  minute: number;
};

export function madridParts(date: Date = new Date()): MadridNow {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (t: string) =>
    parseInt(parts.find((p) => p.type === t)?.value ?? "0", 10);
  const year = get("year");
  const month = get("month");
  const day = get("day");
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    ymd: `${year}-${pad(month)}-${pad(day)}`,
    year,
    month,
    day,
    hour: get("hour") % 24,
    minute: get("minute"),
  };
}

// yyyy-mm-dd de una fecha almacenada (p. ej. el día de una actividad).
export function madridYmd(date: Date): string {
  return madridParts(date).ymd;
}

// Suma días a un yyyy-mm-dd (aritmética de calendario, sin husos horarios).
export function addDaysYmd(ymd: string, days: number): string {
  const [y, m, d] = ymd.split("-").map((x) => parseInt(x, 10));
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

// "4/1" a partir de yyyy-mm-dd.
export function shortDmy(ymd: string): string {
  const [, m, d] = ymd.split("-").map((x) => parseInt(x, 10));
  return `${d}/${m}`;
}

const MONTHS = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];
export const monthName = (month1to12: number) => MONTHS[month1to12 - 1] ?? "";

// Mes calendario anterior a (year, month1to12).
export function previousMonth(year: number, month1to12: number) {
  return month1to12 === 1
    ? { year: year - 1, month: 12 }
    : { year, month: month1to12 - 1 };
}

// Importe en euros sin decimales superfluos: "7 €", "7,50 €".
export function euro(n: number): string {
  const r = Math.round(n * 100) / 100;
  const txt = Number.isInteger(r)
    ? String(r)
    : r.toFixed(2).replace(".", ",");
  return `${txt} €`;
}

// "martes 22" a partir de yyyy-mm-dd (aritmética de calendario, sin zonas).
export function weekdayEs(ymd: string): string {
  const [y, m, d] = ymd.split("-").map((x) => parseInt(x, 10));
  const names = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  return `${names[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]} ${d}`;
}
