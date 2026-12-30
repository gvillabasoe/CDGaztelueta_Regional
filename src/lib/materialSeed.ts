// Asignación INICIAL de los grupos de material: relaciona los nombres y motes de
// la hoja del entrenador con las fichas existentes. Nunca crea jugadores; si un
// nombre no identifica claramente a una sola ficha, queda pendiente.

export const INITIAL_GROUPS: Record<number, string[]> = {
  1: ["Herre", "Álvaro García", "Urza", "Gonpe", "Nicola", "Zamanillo", "Nacho"],
  2: ["Gómez", "Dele", "Manu", "Ramón", "Peñín", "Estanis", "Bosco"],
  3: ["DelaRica", "Martino", "Pedro", "Rami", "Javi García", "Borcho", "Gorka"],
  4: ["Bonti", "Lobato", "Burón", "Txoman", "Garimbas", "Orma", "Lasa"],
};

export type SeedPlayer = {
  id: string;
  firstName: string;
  lastName: string;
  nickname: string | null;
};

const words = (s: string | null | undefined) =>
  (s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
const compact = (s: string | null | undefined) => words(s).join("");

// ¿`target` coincide con el comienzo del apellido ("DelaRica" ~ "de la Rica Sanz")?
const surnameStarts = (lastName: string, target: string) => {
  const w = words(lastName);
  return w.some((_, i) => w.slice(0, i + 1).join("") === target);
};

export function matchInitialGroups(players: SeedPlayer[]) {
  const found: { name: string; group: number; player: SeedPlayer }[] = [];
  const pending: { name: string; group: number; reason: string }[] = [];

  for (const [g, names] of Object.entries(INITIAL_GROUPS)) {
    for (const name of names) {
      const t = words(name);
      const c = t.join("");
      // Criterios de más a menos fiable; decide el primero que tenga candidatos.
      const tiers: ((p: SeedPlayer) => boolean)[] = [
        (p) => compact(p.nickname) === c,
        (p) =>
          compact(`${p.firstName} ${p.lastName}`) === c ||
          (t.length > 1 &&
            compact(p.firstName).startsWith(t[0]) &&
            surnameStarts(p.lastName, t.slice(1).join(""))),
        (p) => surnameStarts(p.lastName, c),
        (p) => compact(p.firstName) === c,
      ];
      let candidates: SeedPlayer[] = [];
      for (const test of tiers) {
        candidates = players.filter(test);
        if (candidates.length > 0) break;
      }
      if (candidates.length === 1)
        found.push({ name, group: Number(g), player: candidates[0] });
      else
        pending.push({
          name,
          group: Number(g),
          reason: candidates.length === 0 ? "sin coincidencia" : "varias fichas posibles",
        });
    }
  }

  // Una ficha reclamada por dos nombres distintos no es una coincidencia clara.
  const times = new Map<string, number>();
  for (const f of found) times.set(f.player.id, (times.get(f.player.id) ?? 0) + 1);
  const matches = found.filter((f) => times.get(f.player.id) === 1);
  for (const f of found)
    if (times.get(f.player.id)! > 1)
      pending.push({ name: f.name, group: f.group, reason: "ficha repetida" });

  return { matches, pending };
}
