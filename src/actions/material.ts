"use server";

import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { revalidatePath } from "next/cache";
import { validMaterialGroup } from "@/lib/material";

// Asigna (o quita) el grupo de material de un jugador. Solo entrenadores.
export async function setMaterialGroup(playerId: string, group: number | null) {
  const s = await getSession();
  if (!s || s.role !== "COACH") return { ok: false as const, error: "No autorizado." };
  if (group !== null && validMaterialGroup(group) === null)
    return { ok: false as const, error: "Grupo no válido." };
  try {
    await prisma.player.update({ where: { id: playerId }, data: { materialGroup: group } });
  } catch (err) {
    console.error("setMaterialGroup", err);
    return { ok: false as const, error: "No se ha podido guardar. Inténtalo de nuevo." };
  }
  revalidatePath("/mas/grupos-material");
  revalidatePath("/planificacion");
  revalidatePath(`/equipo/${playerId}`);
  return { ok: true as const };
}
