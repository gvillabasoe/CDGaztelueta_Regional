"use client";

import * as React from "react";

// Hoja inferior (modal ligero) al estilo iOS:
//  · sube desde abajo sobre un velo que atenúa el fondo;
//  · se cierra con el velo, con Escape o arrastrando la cabecera hacia abajo
//    (el contenido sigue al dedo 1:1 y, al soltar, se asienta o se cierra);
//  · el contenido interior se desplaza con normalidad.
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}) {
  const [shown, setShown] = React.useState(false);
  const [dy, setDy] = React.useState(0);
  const [drag, setDrag] = React.useState(false);
  const startY = React.useRef<number | null>(null);
  const lastY = React.useRef(0);
  const lastT = React.useRef(0);
  const vel = React.useRef(0);

  // Entrada: se monta fuera de pantalla y se desliza hacia arriba.
  React.useEffect(() => {
    if (!open) {
      setShown(false);
      setDy(0);
      return;
    }
    const id = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(id);
  }, [open]);

  const close = React.useCallback(() => {
    setShown(false);
    window.setTimeout(onClose, 220);
  }, [onClose]);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  if (!open) return null;

  function down(e: React.PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    startY.current = e.clientY;
    lastY.current = e.clientY;
    lastT.current = performance.now();
    vel.current = 0;
    setDrag(true);
  }
  function move(e: React.PointerEvent<HTMLDivElement>) {
    if (startY.current == null) return;
    const delta = e.clientY - startY.current;
    const now = performance.now();
    const dt = Math.max(now - lastT.current, 1);
    vel.current = (e.clientY - lastY.current) / dt; // px/ms
    lastY.current = e.clientY;
    lastT.current = now;
    // Hacia abajo sigue al dedo; hacia arriba, resistencia progresiva.
    setDy(delta > 0 ? delta : delta * 0.15);
  }
  function up() {
    if (startY.current == null) return;
    const shouldClose = dy > 120 || vel.current > 0.6;
    startY.current = null;
    setDrag(false);
    if (shouldClose) close();
    else setDy(0);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div
        className="absolute inset-0 bg-marino/40 transition-opacity duration-200"
        style={{ opacity: shown ? 1 : 0 }}
        onClick={close}
        aria-hidden
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative flex max-h-[90vh] w-full max-w-[760px] flex-col rounded-t-[30px] bg-white/90 shadow-[0_-14px_44px_rgba(22,35,63,0.22)] backdrop-blur-2xl"
        style={{
          transform: shown ? `translateY(${dy}px)` : "translateY(100%)",
          transition: drag
            ? "none"
            : "transform 340ms cubic-bezier(0.32, 0.72, 0, 1)",
        }}
      >
        <div
          className="touch-none select-none px-5 pb-2 pt-2.5"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
        >
          <div className="mx-auto mb-3 h-[5px] w-10 rounded-full bg-marino/20" />
          <div className="flex items-center justify-between gap-3">
            <p className="text-[20px] font-bold tracking-[-0.02em] text-negro">
              {title}
            </p>
            <button
              type="button"
              onClick={close}
              onPointerDown={(e) => e.stopPropagation()}
              className="text-[15px] font-semibold text-marino active:opacity-60"
            >
              Cancelar
            </button>
          </div>
        </div>
        <div className="overflow-y-auto overscroll-contain px-5 pb-[max(env(safe-area-inset-bottom),1.25rem)] pt-2">
          {children}
        </div>
      </div>
    </div>
  );
}
