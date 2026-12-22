import "server-only";
import * as webpush from "web-push";
import { prisma } from "@/lib/prisma";

// Envío de notificaciones Web Push (estándar, sin proveedores de pago).
// Las claves VAPID se leen de variables de entorno; nunca van en el código.

export type PushPayload = {
  title: string;
  body: string;
  url: string; // ruta interna, p. ej. "/planificacion?semana=…"
  tag?: string;
};

let configured: boolean | null = null;

export function pushConfigured(): boolean {
  if (configured !== null) return configured;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) {
    configured = false;
    return false;
  }
  try {
    webpush.setVapidDetails(
      process.env.VAPID_SUBJECT || "mailto:contacto@cdgaztelueta.local",
      pub,
      priv,
    );
    configured = true;
  } catch (err) {
    console.error("VAPID no válido", err);
    configured = false;
  }
  return configured;
}

// Solo rutas internas: nunca URLs externas.
export function safeUrl(url: string): string {
  return url.startsWith("/") && !url.startsWith("//") ? url : "/planificacion";
}

export type SendResult = {
  devices: number;
  accepted: number; // aceptadas por el servicio push (no implica entrega al móvil)
  failed: number;
  removed: number; // suscripciones caducadas eliminadas (404/410)
};

// Envía a TODOS los dispositivos de un usuario. Elimina las suscripciones
// que el servicio push declara caducadas.
export async function sendToUser(
  userId: string,
  payload: PushPayload,
): Promise<SendResult> {
  const res: SendResult = { devices: 0, accepted: 0, failed: 0, removed: 0 };
  if (!pushConfigured()) return res;

  const subs = await prisma.pushSubscription.findMany({
    where: { userId },
    select: { id: true, endpoint: true, p256dh: true, auth: true },
  });
  res.devices = subs.length;
  if (subs.length === 0) return res;

  const body = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: safeUrl(payload.url),
    tag: payload.tag,
  });

  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          body,
          { TTL: 60 * 60 * 12, urgency: "normal", timeout: 8000 },
        );
        res.accepted++;
      } catch (err) {
        const code = (err as { statusCode?: number })?.statusCode;
        if (code === 404 || code === 410) {
          // Suscripción caducada o revocada: se limpia.
          await prisma.pushSubscription
            .deleteMany({ where: { id: s.id } })
            .catch(() => undefined);
          res.removed++;
        } else {
          res.failed++;
          console.error("push", code ?? "", (err as Error)?.message);
        }
      }
    }),
  );
  return res;
}
