import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { createBackupStream } from "@/lib/backup";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Descarga de la copia de seguridad completa. Solo entrenadores.
export async function GET() {
  const s = await getSession();
  if (!s || s.role !== "COACH")
    return new NextResponse("No autorizado", { status: 401 });

  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
  return new Response(createBackupStream(), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="gaztelueta-backup-${stamp}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
