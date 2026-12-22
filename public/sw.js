/* Service Worker del CD Gaztelueta: recibe notificaciones push y abre la
   pantalla correspondiente al pulsarlas. No cachea nada (la app siempre muestra
   datos actuales). */

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { title: "CD Gaztelueta", body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "CD Gaztelueta";
  const options = {
    body: data.body || "",
    icon: "/api/app-icon/192",
    badge: "/api/app-icon/192",
    tag: data.tag || undefined,
    renotify: false,
    data: { url: data.url || "/planificacion" },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

// Solo se abren rutas internas de la propia aplicación.
function safeTarget(url) {
  try {
    const u = new URL(url, self.location.origin);
    if (u.origin !== self.location.origin) return "/planificacion";
    return u.pathname + u.search + u.hash;
  } catch (e) {
    return "/planificacion";
  }
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = safeTarget(
    (event.notification.data && event.notification.data.url) || "/planificacion",
  );
  event.waitUntil(
    (async () => {
      const wins = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      for (const w of wins) {
        if (new URL(w.url).origin === self.location.origin) {
          try {
            await w.focus();
            if ("navigate" in w) await w.navigate(target);
            return;
          } catch (e) {
            /* se intenta abrir una ventana nueva */
          }
        }
      }
      await self.clients.openWindow(target);
    })(),
  );
});
