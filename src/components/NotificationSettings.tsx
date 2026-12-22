"use client";

import * as React from "react";
import { Bell, BellOff, Loader2, Send, Smartphone } from "lucide-react";
import {
  getPushState,
  enablePush,
  disablePush,
  type PushState,
} from "@/lib/pushClient";

// Ajuste de notificaciones de ESTE dispositivo. El permiso solo se pide al
// pulsar el botón; si no se concede (o no hay soporte), la app funciona igual.
export function NotificationSettings() {
  const [state, setState] = React.useState<PushState | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [msg, setMsg] = React.useState<{ ok: boolean; text: string } | null>(null);

  const refresh = React.useCallback(async () => {
    setState(await getPushState());
  }, []);
  React.useEffect(() => {
    void refresh();
  }, [refresh]);

  async function turnOn() {
    setBusy(true);
    setMsg(null);
    const r = await enablePush();
    setBusy(false);
    if (!r.ok) setMsg({ ok: false, text: r.error ?? "No se pudo activar." });
    else setMsg({ ok: true, text: "Notificaciones activadas en este dispositivo." });
    await refresh();
  }

  async function turnOff() {
    setBusy(true);
    setMsg(null);
    await disablePush();
    setBusy(false);
    setMsg({ ok: true, text: "Notificaciones desactivadas en este dispositivo." });
    await refresh();
  }

  async function test() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/push/test", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      setMsg(
        res.ok && data.ok
          ? { ok: true, text: "Prueba enviada. Debería llegarte en unos segundos." }
          : { ok: false, text: data.error ?? "No se pudo enviar la prueba." },
      );
    } catch {
      setMsg({ ok: false, text: "No se pudo enviar la prueba." });
    }
    setBusy(false);
  }

  const info: Record<PushState, string> = {
    unsupported: "Este navegador no admite notificaciones. La aplicación funciona con normalidad y los avisos siguen apareciendo dentro de ella.",
    "needs-install": "En iPhone, las notificaciones solo funcionan si añades la web a la pantalla de inicio: pulsa Compartir → «Añadir a pantalla de inicio» y ábrela desde su icono (iOS 16.4 o superior).",
    "not-configured": "Las notificaciones aún no están configuradas en el servidor.",
    denied: "Has bloqueado las notificaciones. Para activarlas, permítelas para esta web en los ajustes del navegador o del teléfono.",
    off: "Recibe avisos en el móvil aunque no tengas la aplicación abierta: nueva planificación, recordatorio de actividades del día y multas pendientes.",
    on: "Las notificaciones están activadas en este dispositivo.",
  };

  return (
    <div className="card p-5">
      <div className="flex items-center gap-3">
        <span
          className={
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white " +
            (state === "on"
              ? "bg-gradient-to-br from-[#4ade80] to-[#16a34a]"
              : "bg-gradient-to-br from-[#2c3f6b] to-marino")
          }
        >
          {state === "needs-install" ? <Smartphone size={20} /> : state === "on" ? <Bell size={20} /> : <BellOff size={20} />}
        </span>
        <div className="min-w-0">
          <p className="text-[15px] font-semibold text-negro">Notificaciones</p>
          <p className="text-[12.5px] text-gris">
            {state === null ? "Comprobando…" : state === "on" ? "Activadas" : "Desactivadas"}
          </p>
        </div>
      </div>

      {state && (
        <p className="mt-3 text-[13px] leading-relaxed text-gris">{info[state]}</p>
      )}

      {state === "off" && (
        <button className="btn-primary mt-4 w-full" onClick={turnOn} disabled={busy}>
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Bell size={16} />}
          Activar notificaciones
        </button>
      )}
      {state === "on" && (
        <div className="mt-4 flex gap-2">
          <button className="btn-ghost flex-1" onClick={test} disabled={busy}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
            Enviar prueba
          </button>
          <button className="btn-ghost flex-1" onClick={turnOff} disabled={busy}>
            <BellOff size={16} /> Desactivar
          </button>
        </div>
      )}

      {msg && (
        <p
          className={
            "mt-3 rounded-2xl px-4 py-2.5 text-sm " +
            (msg.ok ? "bg-green-100 text-green-800" : "bg-amarillo/25 text-negro")
          }
        >
          {msg.text}
        </p>
      )}
    </div>
  );
}
