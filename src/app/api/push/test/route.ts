import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { sendToUser, pushConfigured } from "@/lib/push";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Notificación de prueba: SOLO a los dispositivos del usuario que la pulsa.
// Limitada a una por minuto y usuario. No es un canal de difusión.
export async function POST() {
  const session = await getSession();
  if (!session) return NextResponse.json({ ok: false, error: "No autorizado." }, { status: 401 });
  if (!pushConfigured())
    return NextResponse.json({ ok: false, error: "Las notificaciones no están configuradas en el servidor." }, { status: 503 });

  const bucket = Math.floor(Date.now() / 60000);
  try {
    await prisma.notificationLog.create({
      data: { key: `test:${session.userId}:${bucket}`, kind: "TEST", userId: session.userId },
    });
  } catch (err) {
    if ((err as { code?: string })?.code === "P2002")
      return NextResponse.json({ ok: false, error: "Espera un minuto antes de enviar otra prueba." }, { status: 429 });
    console.error("push test", err);
    return NextResponse.json({ ok: false, error: "No se pudo enviar la prueba." }, { status: 500 });
  }

  const r = await sendToUser(session.userId, {
    title: "CD Gaztelueta 🔔",
    body: "Las notificaciones funcionan en este dispositivo.",
    url: "/mas/perfil",
    tag: "test",
  });
  await prisma.notificationLog
    .update({
      where: { key: `test:${session.userId}:${bucket}` },
      data: {
        status: r.devices === 0 ? "NO_DEVICE" : r.accepted > 0 ? "SENT" : "FAILED",
        devices: r.devices,
        accepted: r.accepted,
        failed: r.failed,
      },
    })
    .catch(() => undefined);

  if (r.devices === 0)
    return NextResponse.json({ ok: false, error: "Este usuario no tiene ningún dispositivo con notificaciones activadas." }, { status: 404 });
  if (r.accepted === 0)
    return NextResponse.json({ ok: false, error: "El servicio de notificaciones rechazó el envío. Desactiva y vuelve a activar las notificaciones." }, { status: 502 });
  return NextResponse.json({ ok: true, devices: r.devices, accepted: r.accepted });
}
