import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Elimina la suscripción de ESTE dispositivo. Solo puede borrar las propias.
export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ ok: true }); // sesión ya cerrada
  let endpoint = "";
  try {
    const body = await req.json();
    endpoint = typeof body?.endpoint === "string" ? body.endpoint : "";
  } catch {
    /* sin cuerpo */
  }
  if (!endpoint) return NextResponse.json({ ok: false, error: "Falta el dispositivo." }, { status: 400 });
  try {
    await prisma.pushSubscription.deleteMany({
      where: { endpoint, userId: session.userId },
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("push unsubscribe", err);
    return NextResponse.json({ ok: false, error: "No se pudo desactivar." }, { status: 500 });
  }
}
