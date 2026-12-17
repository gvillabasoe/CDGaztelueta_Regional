import "server-only";
import { prisma } from "@/lib/prisma";

// ─────────────────────────────────────────────────────────────────────────────
// Jugadores SIN ficha federativa: no pueden jugar partidos, por lo que no deben
// aparecer en la asistencia de las actividades de tipo PARTIDO.
//
// La excepción es SOLO para partidos. En entrenamientos y cenas de equipo estos
// jugadores se comportan como cualquier otro. No se eliminan de la plantilla ni
// se marcan como inactivos.
//
// Identificación (de más a menos fiable):
//   1) IDs de base de datos: constante MATCH_EXCLUDED_PLAYER_IDS (abajo) o
//      variable de entorno MATCH_EXCLUDED_PLAYER_IDS (ids separados por comas).
//   2) Nombre completo normalizado (sin tildes, mayúsculas ni guiones), como
//      respaldo mientras no se hayan configurado los IDs.
// ─────────────────────────────────────────────────────────────────────────────

// Pega aquí los IDs (cuid) de los tres jugadores si prefieres no usar la
// variable de entorno.
export const MATCH_EXCLUDED_PLAYER_IDS: string[] = [];

const MATCH_EXCLUDED_FULL_NAMES = [
  "Diego Ormaeche Barber",
  "Bosco Gómez-Guadalupe",
  "Borja Prieto González de Heredia",
];

function normalize(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const EXCLUDED_NAMES_NORM = new Set(
  MATCH_EXCLUDED_FULL_NAMES.map(normalize),
);

function configuredIds(): Set<string> {
  const fromEnv = (process.env.MATCH_EXCLUDED_PLAYER_IDS ?? "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  return new Set([...MATCH_EXCLUDED_PLAYER_IDS, ...fromEnv]);
}

export function isMatchExcludedPlayer(
  p: { id: string; firstName: string; lastName: string },
  ids: Set<string> = configuredIds(),
): boolean {
  if (ids.has(p.id)) return true;
  return EXCLUDED_NAMES_NORM.has(normalize(`${p.firstName} ${p.lastName}`));
}

// Ids de los jugadores excluidos de la asistencia de partidos, y cuántos de
// ellos están activos (para ajustar el total de asistentes de un partido).
export async function getMatchExcludedPlayers(): Promise<{
  ids: Set<string>;
  activeCount: number;
}> {
  const cfg = configuredIds();
  try {
    const all = await prisma.player.findMany({
      select: { id: true, firstName: true, lastName: true, status: true },
    });
    const ids = new Set<string>(cfg);
    let activeCount = 0;
    for (const p of all) {
      if (isMatchExcludedPlayer(p, cfg)) {
        ids.add(p.id);
        if (p.status === "ACTIVE") activeCount++;
      }
    }
    return { ids, activeCount };
  } catch (err) {
    // Un fallo aquí no debe tumbar la pantalla: se usan solo los ids configurados.
    console.error("getMatchExcludedPlayers", err);
    return { ids: cfg, activeCount: 0 };
  }
}

export async function isMatchExcludedPlayerId(
  playerId: string,
): Promise<boolean> {
  const cfg = configuredIds();
  if (cfg.has(playerId)) return true;
  try {
    const p = await prisma.player.findUnique({
      where: { id: playerId },
      select: { id: true, firstName: true, lastName: true },
    });
    return p ? isMatchExcludedPlayer(p, cfg) : false;
  } catch (err) {
    console.error("isMatchExcludedPlayerId", err);
    return false;
  }
}
