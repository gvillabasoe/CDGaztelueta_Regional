import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

// ─────────────────────────────────────────────────────────────────────────────
// Copia de seguridad completa de la base de datos (exportar / restaurar).
//
// Todo se deduce del propio esquema de Prisma (DMMF), de modo que cualquier
// tabla o campo que se añada en el futuro entra automáticamente en la copia.
//
// Formato: un único fichero JSON
//   { format, version, createdAt, models, tables, relations }
//   · tables:    { Modelo: [ fila, fila… ] }  (Bytes → base64, fechas → ISO)
//   · relations: relaciones muchos-a-muchos implícitas (p. ej. convocatorias)
// ─────────────────────────────────────────────────────────────────────────────

export const BACKUP_FORMAT = "gaztelueta-backup";
export const BACKUP_VERSION = 1;

type DField = {
  name: string;
  kind: string;
  type: string;
  isList: boolean;
  isId: boolean;
  relationName?: string;
  relationFromFields?: readonly string[];
  default?: unknown;
};
type DModel = { name: string; dbName: string | null; fields: readonly DField[] };

function allModels(): DModel[] {
  const list = (Prisma as any).dmmf?.datamodel?.models as DModel[] | undefined;
  if (!list || list.length === 0)
    throw new Error("No se ha podido leer el esquema de la base de datos.");
  return list;
}

function delegate(modelName: string): any {
  return (prisma as any)[modelName.charAt(0).toLowerCase() + modelName.slice(1)];
}

const scalarFields = (m: DModel) =>
  m.fields.filter((f) => f.kind === "scalar" || f.kind === "enum");

const idField = (m: DModel) => m.fields.find((f) => f.isId)?.name ?? "id";

// Modelos ordenados de modo que cada tabla va DESPUÉS de las que referencia
// (necesario para insertar sin romper claves foráneas).
export function orderedModels(): DModel[] {
  const models = allModels();
  const byName = new Map(models.map((m) => [m.name, m]));
  const out: DModel[] = [];
  const done = new Set<string>();
  const visiting = new Set<string>();
  const visit = (m: DModel) => {
    if (done.has(m.name) || visiting.has(m.name)) return;
    visiting.add(m.name);
    for (const f of m.fields) {
      if (f.kind === "object" && (f.relationFromFields?.length ?? 0) > 0) {
        const dep = byName.get(f.type);
        if (dep && dep.name !== m.name) visit(dep);
      }
    }
    visiting.delete(m.name);
    done.add(m.name);
    out.push(m);
  };
  models.forEach(visit);
  return out;
}

export type M2M = { model: string; field: string; target: string };

// Relaciones muchos-a-muchos implícitas (se guardan una sola vez).
export function manyToMany(): M2M[] {
  const models = allModels();
  const seen = new Set<string>();
  const out: M2M[] = [];
  for (const m of models) {
    for (const f of m.fields) {
      if (f.kind !== "object" || !f.isList || !f.relationName) continue;
      const other = models.find((x) => x.name === f.type);
      const back = other?.fields.find(
        (o) =>
          o.relationName === f.relationName &&
          !(other.name === m.name && o.name === f.name),
      );
      if (!other || !back || !back.isList) continue;
      if (seen.has(f.relationName)) continue;
      seen.add(f.relationName);
      out.push({ model: m.name, field: f.name, target: other.name });
    }
  }
  return out;
}

// ───────────────────────────── EXPORTAR ──────────────────────────────

function serializeValue(f: DField, v: unknown): unknown {
  if (v === null || v === undefined) return null;
  if (f.isList && Array.isArray(v)) return v.map((x) => serializeValue({ ...f, isList: false }, x));
  if (f.type === "Bytes") return Buffer.from(v as Uint8Array).toString("base64");
  if (f.type === "DateTime") return (v as Date).toISOString();
  if (f.type === "BigInt" || f.type === "Decimal") return String(v);
  return v;
}

function serializeRow(m: DModel, row: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const f of scalarFields(m)) out[f.name] = serializeValue(f, row[f.name]);
  return out;
}

async function* generate(): AsyncGenerator<string> {
  const models = orderedModels();
  const meta: Record<string, string[]> = {};
  for (const m of models) meta[m.name] = scalarFields(m).map((f) => f.name);

  yield `{"format":${JSON.stringify(BACKUP_FORMAT)},"version":${BACKUP_VERSION},` +
    `"createdAt":${JSON.stringify(new Date().toISOString())},` +
    `"models":${JSON.stringify(meta)},"tables":{`;

  for (let i = 0; i < models.length; i++) {
    const m = models[i];
    const idF = idField(m);
    const heavy = scalarFields(m).some((f) => f.type === "Bytes");
    const take = heavy ? 20 : 500;
    yield `${i ? "," : ""}${JSON.stringify(m.name)}:[`;
    let cursor: unknown = undefined;
    let first = true;
    for (;;) {
      const rows: Record<string, unknown>[] = await delegate(m.name).findMany({
        take,
        orderBy: { [idF]: "asc" },
        ...(cursor !== undefined ? { cursor: { [idF]: cursor }, skip: 1 } : {}),
      });
      if (rows.length === 0) break;
      for (const r of rows) {
        yield (first ? "" : ",") + JSON.stringify(serializeRow(m, r));
        first = false;
      }
      cursor = rows[rows.length - 1][idF];
      if (rows.length < take) break;
    }
    yield "]";
  }

  yield `},"relations":[`;
  const rels = manyToMany();
  const models2 = allModels();
  for (let i = 0; i < rels.length; i++) {
    const r = rels[i];
    const owner = models2.find((x) => x.name === r.model)!;
    const target = models2.find((x) => x.name === r.target)!;
    const oId = idField(owner);
    const tId = idField(target);
    const rows: Record<string, any>[] = await delegate(r.model).findMany({
      select: { [oId]: true, [r.field]: { select: { [tId]: true } } },
    });
    const pairs = rows
      .filter((x) => x[r.field].length > 0)
      .map((x) => [x[oId], x[r.field].map((t: any) => t[tId])]);
    yield `${i ? "," : ""}${JSON.stringify({ model: r.model, field: r.field, pairs })}`;
  }
  yield "]}";
}

// Stream con contrapresión: la copia se genera por trozos, sin cargar toda la
// base de datos en memoria.
export function createBackupStream(): ReadableStream<Uint8Array> {
  const enc = new TextEncoder();
  const it = generate();
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { value, done } = await it.next();
        if (done) controller.close();
        else controller.enqueue(enc.encode(value));
      } catch (err) {
        console.error("backup export", err);
        controller.error(err);
      }
    },
    async cancel() {
      await it.return?.(undefined);
    },
  });
}

// ───────────────────────────── RESTAURAR ─────────────────────────────

export function importInfo() {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    models: orderedModels().map((m) => m.name),
    relations: manyToMany().map((r) => ({ model: r.model, field: r.field })),
  };
}

function deserializeValue(f: DField, v: unknown): unknown {
  if (v === null || v === undefined) {
    return f.type === "Json" ? Prisma.JsonNull : null;
  }
  if (f.isList && Array.isArray(v)) return v.map((x) => deserializeValue({ ...f, isList: false }, x));
  if (f.type === "Bytes") return Buffer.from(String(v), "base64");
  if (f.type === "DateTime") return new Date(String(v));
  if (f.type === "BigInt") return BigInt(String(v));
  return v;
}

// Vacía TODAS las tablas (y reinicia secuencias).
export async function wipeDatabase() {
  const names = allModels()
    .map((m) => `"${(m.dbName ?? m.name).replace(/"/g, '""')}"`)
    .join(", ");
  await prisma.$executeRawUnsafe(
    `TRUNCATE TABLE ${names} RESTART IDENTITY CASCADE`,
  );
}

export async function insertRows(modelName: string, rows: Record<string, unknown>[]) {
  const m = allModels().find((x) => x.name === modelName);
  if (!m) throw new Error(`Tabla desconocida: ${modelName}`);
  if (rows.length === 0) return 0;
  const fields = scalarFields(m);
  const data = rows.map((raw) => {
    const row: Record<string, unknown> = {};
    for (const f of fields) {
      // Campos que no vienen en el fichero: se aplica el valor por defecto.
      if (!(f.name in raw)) continue;
      row[f.name] = deserializeValue(f, raw[f.name]);
    }
    return row;
  });
  const res = await delegate(m.name).createMany({ data });
  return res.count as number;
}

export async function connectRelation(
  modelName: string,
  field: string,
  pairs: [string | number, (string | number)[]][],
) {
  const rel = manyToMany().find((r) => r.model === modelName && r.field === field);
  if (!rel) throw new Error(`Relación desconocida: ${modelName}.${field}`);
  const models = allModels();
  const oId = idField(models.find((x) => x.name === rel.model)!);
  const tId = idField(models.find((x) => x.name === rel.target)!);
  const ops = pairs
    .filter(([, ids]) => ids.length > 0)
    .map(([ownerId, ids]) =>
      delegate(rel.model).update({
        where: { [oId]: ownerId },
        data: { [field]: { connect: ids.map((id) => ({ [tId]: id })) } },
      }),
    );
  for (let i = 0; i < ops.length; i += 100) {
    await prisma.$transaction(ops.slice(i, i + 100));
  }
  return ops.length;
}

// Tras insertar con ids explícitos, las secuencias autoincrementales deben
// continuar desde el máximo (hoy el esquema no usa ninguna; queda por seguridad).
export async function fixSequences() {
  for (const m of allModels()) {
    for (const f of scalarFields(m)) {
      if ((f.default as any)?.name !== "autoincrement") continue;
      const t = `"${(m.dbName ?? m.name).replace(/"/g, '""')}"`;
      const c = `"${f.name.replace(/"/g, '""')}"`;
      await prisma.$queryRawUnsafe(
        `SELECT setval(pg_get_serial_sequence('${t.replace(/'/g, "''")}', '${f.name.replace(/'/g, "''")}'), ` +
          `COALESCE((SELECT MAX(${c}) FROM ${t}), 0) + 1, false)`,
      );
    }
  }
}
