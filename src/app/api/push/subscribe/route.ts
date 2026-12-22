import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Registra (o reasigna) la suscripción push de ESTE dispositivo para el usuario
// de la sesión. El endpoint es único: si otro usuario inicia sesión en el mismo
// dispositivo, la suscripción pasa a él, de modo que nunca queda asociada a la
// persona equivocada.
export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ ok: false, error: "No autorizado." }, { status: 401 });

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Petición no válida." }, { status: 400 });
  }
  const endpoint = typeof body?.endpoint === "string" ? body.endpoint : "";
  const p256dh = typeof body?.keys?.p256dh === "string" ? body.keys.p256dh : "";
  const auth = typeof body?.keys?.auth === "string" ? body.keys.auth : "";
  if (
    !endpoint.startsWith("https://") ||
    endpoint.length > 1000 ||
    !p256dh ||
    p256dh.length > 300 ||
    !auth ||
    auth.length > 100
  )
    return NextResponse.json({ ok: false, error: "Suscripción no válida." }, { status: 400 });

  const userAgent =
    typeof body?.userAgent === "string" ? body.userAgent.slice(0, 250) : null;
  try {
    await prisma.pushSubscription.upsert({
      where: { endpoint },
      create: { endpoint, p256dh, auth, userAgent, userId: session.userId },
      update: { p256dh, auth, userAgent, userId: session.userId },
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("push subscribe", err);
    return NextResponse.json({ ok: false, error: "No se pudo guardar la suscripción." }, { status: 500 });
  }
}
