"use server";

import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { revalidatePath } from "next/cache";

// Scouting del rival de un PARTIDO. Solo el entrenador puede crearlo,
// modificarlo o borrarlo (se valida aquí, en el servidor); los jugadores
// únicamente lo leen desde el detalle del partido.

const MAX = 4000;

const clean = (v: string | null | undefined) => {
  const t = (v ?? "").replace(/\r\n/g, "\n").trim();
  return t ? t.slice(0, MAX) : null;
};

export async function saveScouting(
  activityId: string,
  input: { general: string; keyPlayers: string; keys: string },
) {
  const s = await getSession();
  if (!s || s.role !== "COACH")
    return { ok: false as const, error: "No autorizado." };

  const general = clean(input.general);
  const keyPlayers = clean(input.keyPlayers);
  const keys = clean(input.keys);

  try {
    const activity = await prisma.activity.findUnique({
      where: { id: activityId },
      select: { id: true, type: true },
    });
    if (!activity)
      return { ok: false as const, error: "No se ha encontrado el partido." };
    if (activity.type !== "MATCH")
      return {
        ok: false as const,
        error: "El scouting solo está disponible en partidos.",
      };

    if (!general && !keyPlayers && !keys) {
      // Todo vacío = eliminar la información.
      await prisma.rivalScouting.deleteMany({ where: { activityId } });
    } else {
      await prisma.rivalScouting.upsert({
        where: { activityId },
        create: {
          activityId,
          general,
          keyPlayers,
          keys,
          updatedByName: s.username,
        },
        update: { general, keyPlayers, keys, updatedByName: s.username },
      });
    }
    revalidatePath(`/planificacion/actividad/${activityId}`);
    return { ok: true as const };
  } catch (err) {
    console.error("saveScouting", activityId, err);
    return {
      ok: false as const,
      error: "No se ha podido guardar el scouting. Inténtalo de nuevo.",
    };
  }
}

export async function deleteScouting(activityId: string) {
  const s = await getSession();
  if (!s || s.role !== "COACH")
    return { ok: false as const, error: "No autorizado." };
  try {
    await prisma.rivalScouting.deleteMany({ where: { activityId } });
    revalidatePath(`/planificacion/actividad/${activityId}`);
    return { ok: true as const };
  } catch (err) {
    console.error("deleteScouting", activityId, err);
    return { ok: false as const, error: "No se ha podido eliminar." };
  }
}
