// Textos de los avisos diarios (sin dependencias: se puede probar de forma aislada).
export type PushPayload = {
  title: string;
  body: string;
  url: string;
  tag?: string;
};

export type DayActivity = {
  id: string;
  type: "TRAINING" | "MATCH" | "DINNER";
  startTime: string;
};

const LABEL: Record<DayActivity["type"], string> = {
  TRAINING: "entrenamiento",
  MATCH: "partido",
  DINNER: "cena de equipo",
};

function joinEs(parts: string[]): string {
  if (parts.length <= 1) return parts.join("");
  return parts.slice(0, -1).join(", ") + " y " + parts[parts.length - 1];
}

export function buildDailyPayload(
  acts: DayActivity[],
  ymd: string,
  isCoach: boolean,
): PushPayload {
  const sorted = [...acts].sort((a, b) => a.startTime.localeCompare(b.startTime));
  if (sorted.length === 1) {
    const a = sorted[0];
    const url = `/planificacion/actividad/${a.id}`;
    if (a.type === "TRAINING")
      return {
        title: "¡Hoy toca entrenar! ⚽",
        body: isCoach
          ? `Entrenamiento a las ${a.startTime}. Consulta la planificación y la asistencia en la aplicación.`
          : `Entrenamiento a las ${a.startTime}. Si finalmente eres baja, indícalo en la app para que el míster pueda organizar la sesión.`,
        url,
        tag: `day-${ymd}`,
      };
    if (a.type === "MATCH")
      return {
        title: "¡Hoy hay partido! 🏆",
        body: "Consulta la hora, el rival y el lugar del encuentro en la aplicación.",
        url,
        tag: `day-${ymd}`,
      };
    return {
      title: "¡Hoy tenemos cena de equipo! 🍽️",
      body: "Consulta la hora y el lugar de la cena en la aplicación.",
      url,
      tag: `day-${ymd}`,
    };
  }
  const items = sorted.map((a, i) => {
    const t = `${LABEL[a.type]} a las ${a.startTime}`;
    return i === 0 ? t.charAt(0).toUpperCase() + t.slice(1) : t;
  });
  return {
    title: `Tienes ${sorted.length} actividades hoy 📋`,
    body: `${joinEs(items)}. Consulta la planificación.`,
    url: `/planificacion?dia=${ymd}`,
    tag: `day-${ymd}`,
  };
}

