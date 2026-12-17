import { NextResponse } from "next/server";
import { gunzipSync } from "zlib";
import { getSession, endSession } from "@/lib/session";
import {
  BACKUP_FORMAT,
  BACKUP_VERSION,
  importInfo,
  wipeDatabase,
  insertRows,
  connectRelation,
  fixSequences,
} from "@/lib/backup";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function coach() {
  const s = await getSession();
  return s && s.role === "COACH" ? s : null;
}

const fail = (error: string, status = 400) =>
  NextResponse.json({ ok: false, error }, { status });

// Información del esquema actual (orden de las tablas) para que el cliente
// cargue el fichero en el orden correcto.
export async function GET() {
  if (!(await coach())) return fail("No autorizado.", 401);
  try {
    return NextResponse.json({ ok: true, ...importInfo() });
  } catch (e) {
    console.error("backup info", e);
    return fail("No se ha podido leer el esquema de la base de datos.", 500);
  }
}

// Restauración por fases (el fichero se envía en lotes pequeños para respetar
// el límite de tamaño de las peticiones del alojamiento):
//   start  → comprueba y VACÍA la base de datos
//   rows   → inserta un lote de filas de una tabla
//   relation → reconecta relaciones muchos-a-muchos
//   finish → reajusta secuencias y cierra la sesión
export async function POST(req: Request) {
  if (!(await coach())) return fail("No autorizado.", 401);

  let body: any;
  try {
    const raw = Buffer.from(await req.arrayBuffer());
    const text = (req.headers.get("x-gz") === "1" ? gunzipSync(raw) : raw).toString("utf8");
    body = JSON.parse(text);
  } catch {
    return fail("La petición no es válida.");
  }

  try {
    switch (body?.phase) {
      case "start": {
        if (body.confirm !== "RESTAURAR")
          return fail("Falta la confirmación de la restauración.");
        if (body.format !== BACKUP_FORMAT)
          return fail("El fichero no es una copia de seguridad de la app.");
        if (!Number.isInteger(body.version) || body.version > BACKUP_VERSION)
          return fail("La copia pertenece a una versión más reciente de la app.");
        await wipeDatabase();
        return NextResponse.json({ ok: true });
      }
      case "rows": {
        if (typeof body.model !== "string" || !Array.isArray(body.rows))
          return fail("Lote no válido.");
        const n = await insertRows(body.model, body.rows);
        return NextResponse.json({ ok: true, inserted: n });
      }
      case "relation": {
        if (
          typeof body.model !== "string" ||
          typeof body.field !== "string" ||
          !Array.isArray(body.pairs)
        )
          return fail("Relación no válida.");
        const n = await connectRelation(body.model, body.field, body.pairs);
        return NextResponse.json({ ok: true, connected: n });
      }
      case "finish": {
        await fixSequences();
        // Los ids de usuario pueden haber cambiado: se cierra la sesión.
        endSession();
        return NextResponse.json({ ok: true });
      }
      default:
        return fail("Fase desconocida.");
    }
  } catch (e) {
    console.error("backup import", body?.phase, body?.model, e);
    const msg = e instanceof Error ? e.message : String(e);
    return fail(
      `Error en la fase "${body?.phase}"${body?.model ? ` (${body.model})` : ""}: ${msg.slice(0, 400)}`,
      500,
    );
  }
}
