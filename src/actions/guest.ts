"use server";

import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { revalidatePath } from "next/cache";

// Jugadores invitados de un ENTRENAMIENTO. Solo el entrenador puede añadirlos
// o quitarlos. No crean jugador de plantilla, cuenta ni ficha.

async function coach() {
  const s = await getSession();
  return s && s.role === "COACH" ? s : null;
}

const clean = (v: string | null | undefined, max: number) => {
  const t = (v ?? "").replace(/\s+/g, " ").trim();
  return t ? t.slice(0, max) : null;
};

export async function addGuest(
  activityId: string,
  input: { name: string; nickname?: string | null; note?: string | null },
) {
  const s = await coach();
  if (!s) return { ok: false as const, error: "No autorizado." };

  const name = clean(input.name, 80);
  if (!name)
    return { ok: false as const, error: "Escribe el nombre del jugador." };

  try {
    const activity = await prisma.activity.findUnique({
      where: { id: activityId },
      select: { id: true, type: true },
    });
    if (!activity)
      return { ok: false as const, error: "No se ha encontrado la sesión." };
    if (activity.type !== "TRAINING")
      return {
        ok: false as const,
        error: "Solo se pueden añadir invitados en entrenamientos.",
      };

    await prisma.activityGuest.create({
      data: {
        activityId,
        name,
        nickname: clean(input.nickname, 40),
        note: clean(input.note, 200),
        addedByName: s.username ?? null,
      },
    });
    revalidatePath(`/planificacion/actividad/${activityId}`);
    // La tarjeta de la vista semanal debe recalcular el contador.
    revalidatePath("/planificacion");
    return { ok: true as const };
  } catch (err) {
    console.error("addGuest", activityId, err);
    return {
      ok: false as const,
      error: "No se ha podido añadir al jugador. Inténtalo de nuevo.",
    };
  }
}

export async function removeGuest(guestId: string) {
  if (!(await coach())) return { ok: false as const, error: "No autorizado." };
  try {
    const g = await prisma.activityGuest.findUnique({
      where: { id: guestId },
      select: { activityId: true },
    });
    if (!g) return { ok: true as const }; // ya no existe
    await prisma.activityGuest.delete({ where: { id: guestId } });
    revalidatePath(`/planificacion/actividad/${g.activityId}`);
    revalidatePath("/planificacion");
    return { ok: true as const };
  } catch (err) {
    console.error("removeGuest", guestId, err);
    return {
      ok: false as const,
      error: "No se ha podido quitar al jugador. Inténtalo de nuevo.",
    };
  }
}
