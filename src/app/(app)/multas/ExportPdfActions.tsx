"use client";

import * as React from "react";
import { Download, FileDown, Loader2, Share2 } from "lucide-react";

// Genera el PDF como fichero real y ofrece descargarlo o compartirlo. Se genera
// ANTES de pulsar «Compartir» porque el móvil exige que el menú nativo se abra
// directamente desde la pulsación.
export function ExportPdfActions({
  year,
  month,
  label,
}: {
  year: number;
  month: number; // 1-12
  label: string;
}) {
  const [file, setFile] = React.useState<File | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const canShare =
    !!file && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });

  async function generate() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/multas/pdf?y=${year}&m=${month}`, { cache: "no-store" });
      if (!res.ok || !res.headers.get("content-type")?.includes("application/pdf"))
        throw new Error(String(res.status));
      const name =
        /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ??
        "CD_Gaztelueta_Multas.pdf";
      setFile(new File([await res.blob()], name, { type: "application/pdf" }));
    } catch {
      setError("No se ha podido generar el PDF. Inténtalo de nuevo.");
    }
    setBusy(false);
  }

  async function share() {
    if (!file) return;
    setError(null);
    try {
      await navigator.share({ files: [file] });
    } catch (err) {
      if ((err as Error)?.name !== "AbortError")
        setError("No se ha podido compartir. Descarga el PDF y compártelo desde el teléfono.");
    }
  }

  function download() {
    if (!file) return;
    // En iPhone/iPad con la app instalada, un enlace de descarga abre una vista
    // previa sin salida: se guarda desde el menú nativo («Guardar en Archivos»).
    const ios =
      /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const installed =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (ios && installed && canShare) {
      void share();
      return;
    }
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  return (
    <div className="mt-4 space-y-2">
      {!file ? (
        <button className="btn-primary w-full" onClick={generate} disabled={busy}>
          {busy ? <Loader2 size={16} className="animate-spin" /> : <FileDown size={16} />}
          Generar PDF de {label}
        </button>
      ) : (
        <>
          <p className="break-all px-1 text-center text-[13px] text-gris">{file.name}</p>
          <button className="btn-primary w-full" onClick={download}>
            <Download size={16} /> Descargar PDF
          </button>
          {canShare ? (
            <button className="btn-gold w-full" onClick={share}>
              <Share2 size={16} /> Compartir PDF
            </button>
          ) : (
            <p className="px-1 text-center text-[12.5px] text-gris">
              Este dispositivo no permite compartir desde la app: descarga el PDF y envíalo
              desde tus archivos.
            </p>
          )}
        </>
      )}
      {error && <p className="rounded-lg bg-amarillo/25 px-3 py-2 text-sm">{error}</p>}
    </div>
  );
}
