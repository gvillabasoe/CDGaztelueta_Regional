import "server-only";
import { prisma } from "@/lib/prisma";
import { publicName } from "@/lib/profile";
import type { MaterialMember } from "@/lib/material";

// Plantilla activa con su grupo de material, ordenada por mote.
export async function materialMembers(): Promise<MaterialMember[]> {
  const rows = await prisma.player.findMany({
    where: { status: "ACTIVE" },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      nickname: true,
      photo: true,
      materialGroup: true,
    },
  });
  return rows
    .map((p) => ({
      id: p.id,
      name: publicName(p.nickname, p.firstName, p.lastName),
      firstName: p.firstName,
      lastName: p.lastName,
      photo: p.photo,
      group: p.materialGroup,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "es", { sensitivity: "base" }));
}
