"use client";

import * as React from "react";
import { Download, Upload, Loader2, AlertTriangle, Check } from "lucide-react";

// Tamaño máximo (en caracteres) de cada lote enviado al servidor. El
// alojamiento limita el cuerpo de las peticiones (~4,5 MB), así que se deja
// margen y además se comprime con gzip cuando el navegador lo permite.
const MAX_BATCH_CHARS = 3_000_000;
const MAX_BATCH_ROWS = 500;
const MAX_SINGLE_ROW_CHARS = 4_200_000;

type BackupFile = {
  format: string;
  version: number;
  createdAt?: string;
  tables: Record<string, Record<string, unknown>[]>;
  relations?: {
    model: string;
    field: string;
    pairs: [string | number, (string | number)[]][];
  }[];
};

async function post(body: unknown): Promise<{ ok: boolean; error?: string }> {
  const json = JSON.stringify(body);
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  let payload: BodyInit = json;
  if (typeof CompressionStream !== "undefined") {
    try {
      const stream = new Blob([json]).stream().pipeThrough(new CompressionStream("gzip"));
      payload = await new Response(stream).blob();
      headers["Content-Type"] = "application/octet-stream";
      headers["x-gz"] = "1";
    } catch {
      payload = json; // sin compresión
    }
  }
  const res = await fetch("/api/backup/import", {
    method: "POST",
    headers,
    body: payload,
  });
  let data: { ok?: boolean; error?: string } = {};
  try {
    data = await res.json();
  } catch {
    /* respuesta no JSON */
  }
  if (!res.ok || !data.ok)
    return {
      ok: false,
      error:
        data.error ??
        (res.status === 413
          ? "Un lote supera el tamaño máximo permitido por el servidor."
          : `Error del servidor (${res.status}).`),
    };
  return { ok: true };
}

function batches(rows: Record<string, unknown>[]) {
  const out: Record<string, unknown>[][] = [];
  let cur: Record<string, unknown>[] = [];
  let size = 0;
  for (const r of rows) {
    const len = JSON.stringify(r).length;
    if (cur.length > 0 && (size + len > MAX_BATCH_CHARS || cur.length >= MAX_BATCH_ROWS)) {
      out.push(cur);
      cur = [];
      size = 0;
    }
    cur.push(r);
    size += len;
  }
  if (cur.length) out.push(cur);
  return out;
}

export function BackupPanel() {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [file, setFile] = React.useState<File | null>(null);
  const [confirm, setConfirm] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [progress, setProgress] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState(false);

  const canRun = !!file && confirm.trim().toUpperCase() === "RESTAURAR" && !busy;

  async function run() {
    if (!file) return;
    setBusy(true);
    setError(null);
    setDone(false);
    try {
      // 1) Leer y validar el fichero ANTES de tocar nada.
      setProgress("Leyendo el fichero…");
      let backup: BackupFile;
      try {
        backup = JSON.parse(await file.text());
      } catch {
        throw new Error("El fichero no es un JSON válido.");
      }
      if (backup.format !== "gaztelueta-backup" || !backup.tables)
        throw new Error("El fichero no es una copia de seguridad de la app.");

      const infoRes = await fetch("/api/backup/import");
      const info = await infoRes.json();
      if (!infoRes.ok || !info.ok)
        throw new Error(info.error ?? "No se ha podido leer el esquema actual.");
      if (!Number.isInteger(backup.version) || backup.version > info.version)
        throw new Error("La copia pertenece a una versión más reciente de la app.");

      const models: string[] = info.models;
      for (const m of models) {
        for (const row of backup.tables[m] ?? []) {
          if (JSON.stringify(row).length > MAX_SINGLE_ROW_CHARS)
            throw new Error(
              `Una fila de «${m}» (p. ej. un PDF o una foto) es demasiado grande para cargarla. No se ha modificado nada.`,
            );
        }
      }

      // 2) Vaciar la base de datos actual.
      setProgress("Vaciando la base de datos actual…");
      let r = await post({
        phase: "start",
        confirm: "RESTAURAR",
        format: backup.format,
        version: backup.version,
      });
      if (!r.ok) throw new Error(r.error);

      // 3) Insertar tabla a tabla, en orden de dependencias.
      for (let i = 0; i < models.length; i++) {
        const m = models[i];
        const rows = backup.tables[m] ?? [];
        if (rows.length === 0) continue;
        const parts = batches(rows);
        for (let b = 0; b < parts.length; b++) {
          setProgress(
            `Cargando ${m} (${i + 1}/${models.length})` +
              (parts.length > 1 ? ` · lote ${b + 1}/${parts.length}` : "") +
              "…",
          );
          r = await post({ phase: "rows", model: m, rows: parts[b] });
          if (!r.ok) throw new Error(r.error);
        }
      }

      // 4) Relaciones muchos-a-muchos (convocatorias, candidatos…).
      for (const rel of backup.relations ?? []) {
        if (!rel.pairs?.length) continue;
        setProgress(`Reconectando ${rel.model} · ${rel.field}…`);
        for (let i = 0; i < rel.pairs.length; i += 200) {
          r = await post({
            phase: "relation",
            model: rel.model,
            field: rel.field,
            pairs: rel.pairs.slice(i, i + 200),
          });
          if (!r.ok) throw new Error(r.error);
        }
      }

      setProgress("Finalizando…");
      r = await post({ phase: "finish" });
      if (!r.ok) throw new Error(r.error);

      setDone(true);
      setProgress(null);
      setTimeout(() => {
        window.location.href = "/login";
      }, 2500);
    } catch (e) {
      console.error("restaurar copia", e);
      setError(e instanceof Error ? e.message : "No se ha podido restaurar la copia.");
      setProgress(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Exportar */}
      <section className="card p-4">
        <p className="eyebrow mb-2">Exportar base de datos</p>
        <p className="mb-3 text-sm text-negro">
          Descarga un único fichero con <strong>todo el contenido</strong> de la
          app: usuarios, plantilla, planificaciones, asistencias, registros,
          multas, liga, votaciones, documentos y fotos.
        </p>
        <a
          href="/api/backup/export"
          download
          className="btn-primary w-full"
        >
          <Download size={16} /> Exportar base de datos
        </a>
        <p className="mt-2 text-xs text-gris">
          El fichero incluye datos personales y contraseñas cifradas. Guárdalo
          en un lugar seguro y no lo compartas.
        </p>
      </section>

      {/* Cargar */}
      <section className="card p-4">
        <p className="eyebrow mb-2">Cargar datos desde una copia</p>
        <div className="mb-3 flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-xs text-negro">
          <AlertTriangle size={16} className="mt-0.5 shrink-0 text-red-700" />
          <p>
            <strong>Esto sustituye TODO el contenido actual</strong> de la app
            por el del fichero. Exporta antes una copia si quieres conservar lo
            que hay ahora. Al terminar se cerrará la sesión y tendrás que
            volver a entrar.
          </p>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => {
            setFile(e.target.files?.[0] ?? null);
            setError(null);
            setDone(false);
          }}
        />
        <button
          type="button"
          className="btn-ghost w-full"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
        >
          <Upload size={16} /> {file ? "Cambiar fichero" : "Elegir fichero de copia"}
        </button>
        {file && (
          <p className="mt-2 break-all text-xs text-gris">
            {file.name} · {(file.size / 1024 / 1024).toFixed(2)} MB
          </p>
        )}

        <label className="label mt-3">
          Para confirmar, escribe RESTAURAR
        </label>
        <input
          className="field"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          placeholder="RESTAURAR"
          autoComplete="off"
          disabled={busy}
        />

        <button
          type="button"
          className="btn-primary mt-3 w-full disabled:opacity-50"
          onClick={run}
          disabled={!canRun}
        >
          {busy ? (
            <Loader2 size={16} className="animate-spin" />
          ) : (
            <Upload size={16} />
          )}
          {busy ? "Cargando datos…" : "Cargar datos"}
        </button>

        {progress && (
          <p className="mt-3 rounded-2xl bg-beige px-4 py-2.5 text-xs text-negro">
            {progress} No cierres esta pantalla.
          </p>
        )}
        {error && (
          <p className="mt-3 rounded-2xl bg-amarillo/25 px-4 py-2.5 text-sm text-negro">
            {error}
            <span className="mt-1 block text-xs text-gris">
              Si el error ocurrió tras empezar la carga, la base de datos puede
              haber quedado incompleta: corrige el problema y vuelve a cargar el
              mismo fichero (la carga siempre parte de cero).
            </span>
          </p>
        )}
        {done && (
          <p className="mt-3 flex items-center gap-1.5 rounded-2xl bg-green-100 px-4 py-2.5 text-sm font-medium text-green-700">
            <Check size={15} /> Datos cargados correctamente. Redirigiendo al
            inicio de sesión…
          </p>
        )}
      </section>
    </div>
  );
}
