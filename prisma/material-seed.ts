// Se ejecuta en cada despliegue, pero solo asigna UNA vez (marca en TeamProfile):
// los cambios posteriores del entrenador nunca se sobrescriben.
import { PrismaClient } from "@prisma/client";
import { matchInitialGroups } from "../src/lib/materialSeed";

const prisma = new PrismaClient();

async function main() {
  const team = await prisma.teamProfile.findUnique({
    where: { id: 1 },
    select: { materialSeededAt: true },
  });
  if (team?.materialSeededAt) {
    console.log("Grupos de material: la asignación inicial ya se hizo.");
    return;
  }
  const players = await prisma.player.findMany({
    where: { status: { not: "INACTIVE" } },
    select: { id: true, firstName: true, lastName: true, nickname: true },
  });
  if (players.length === 0) return;

  const { matches, pending } = matchInitialGroups(players);
  const now = new Date();
  await prisma.$transaction([
    ...matches.map((m) =>
      prisma.player.updateMany({
        where: { id: m.player.id, materialGroup: null },
        data: { materialGroup: m.group },
      }),
    ),
    prisma.teamProfile.upsert({
      where: { id: 1 },
      update: { materialSeededAt: now },
      create: { id: 1, materialSeededAt: now },
    }),
  ]);

  console.log(`Grupos de material: ${matches.length} fichas asignadas.`);
  for (const m of matches)
    console.log(`  Grupo ${m.group}: ${m.name} -> ${m.player.firstName} ${m.player.lastName}`);
  for (const p of pending)
    console.log(`  PENDIENTE (Grupo ${p.group}): ${p.name} (${p.reason})`);
}

main()
  .catch((e) => console.error("Grupos de material: no se ha podido asignar.", e))
  .finally(() => prisma.$disconnect());
