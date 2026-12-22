// Utilidades de notificaciones push en el NAVEGADOR (no importar en el servidor).

export type PushState =
  | "unsupported" // el navegador no admite push
  | "needs-install" // iPhone: hay que añadir la web a la pantalla de inicio
  | "not-configured" // faltan las claves en el servidor
  | "denied" // permiso bloqueado por el usuario
  | "off" // disponible, sin activar
  | "on"; // activado en este dispositivo

const PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

function isIos() {
  if (typeof navigator === "undefined") return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

function isStandalone() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function hasPushApi() {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

function keyToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(b64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function registration() {
  const existing = await navigator.serviceWorker.getRegistration("/");
  return existing ?? (await navigator.serviceWorker.register("/sw.js", { scope: "/" }));
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!hasPushApi()) return null;
  try {
    const reg = await navigator.serviceWorker.getRegistration("/");
    return (await reg?.pushManager.getSubscription()) ?? null;
  } catch {
    return null;
  }
}

export async function getPushState(): Promise<PushState> {
  if (!hasPushApi()) return isIos() && !isStandalone() ? "needs-install" : "unsupported";
  if (isIos() && !isStandalone()) return "needs-install";
  if (!PUBLIC_KEY) return "not-configured";
  if (Notification.permission === "denied") return "denied";
  const sub = await currentSubscription();
  return sub && Notification.permission === "granted" ? "on" : "off";
}

async function send(sub: PushSubscription) {
  const json = sub.toJSON();
  const res = await fetch("/api/push/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      endpoint: json.endpoint,
      keys: json.keys,
      userAgent: navigator.userAgent,
    }),
  });
  return res.ok;
}

// Activa las notificaciones EN ESTE DISPOSITIVO. Debe llamarse desde un gesto
// del usuario (pulsar un botón): el permiso nunca se pide de forma automática.
export async function enablePush(): Promise<{ ok: boolean; error?: string }> {
  try {
    if (!hasPushApi()) return { ok: false, error: "Este navegador no admite notificaciones." };
    if (!PUBLIC_KEY) return { ok: false, error: "Las notificaciones no están configuradas." };
    const permission = await Notification.requestPermission();
    if (permission !== "granted")
      return { ok: false, error: "No se concedió el permiso de notificaciones." };
    const reg = await registration();
    await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub)
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: keyToUint8Array(PUBLIC_KEY),
      });
    if (!(await send(sub))) return { ok: false, error: "No se pudo guardar el dispositivo." };
    return { ok: true };
  } catch (err) {
    console.error("enablePush", err);
    return { ok: false, error: "No se pudieron activar las notificaciones." };
  }
}

// Desactiva en este dispositivo: baja en el servidor y en el navegador.
export async function disablePush(): Promise<void> {
  try {
    const sub = await currentSubscription();
    if (!sub) return;
    await fetch("/api/push/unsubscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ endpoint: sub.endpoint }),
    }).catch(() => undefined);
    await sub.unsubscribe().catch(() => undefined);
  } catch (err) {
    console.error("disablePush", err);
  }
}

// Al cerrar sesión: este dispositivo deja de recibir avisos del usuario saliente
// (el permiso del navegador se conserva para el siguiente inicio de sesión).
export async function detachDeviceFromUser(): Promise<void> {
  try {
    const sub = await currentSubscription();
    if (!sub) return;
    await fetch("/api/push/unsubscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ endpoint: sub.endpoint }),
    }).catch(() => undefined);
  } catch {
    /* no bloquea el cierre de sesión */
  }
}

// Con el permiso ya concedido y una suscripción existente, la asocia al usuario
// que tiene la sesión abierta (cubre el cambio de usuario en el mismo móvil).
export async function syncDeviceWithUser(): Promise<void> {
  try {
    if (!hasPushApi() || !PUBLIC_KEY) return;
    if (Notification.permission !== "granted") return;
    const sub = await currentSubscription();
    if (sub) await send(sub);
  } catch {
    /* silencioso */
  }
}
