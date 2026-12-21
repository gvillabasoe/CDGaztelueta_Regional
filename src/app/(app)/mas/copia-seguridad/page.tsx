import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { getSession } from "@/lib/session";
import { BackupPanel } from "./BackupPanel";

export const dynamic = "force-dynamic";

// Copia de seguridad de la base de datos: solo entrenadores.
export default async function CopiaSeguridadPage() {
  const session = await getSession();
  if (!session || session.role !== "COACH") redirect("/mas");

  return (
    <div className="space-y-4">
      <Link
        href="/mas"
        className="inline-flex items-center gap-0.5 text-[15px] font-medium text-marino transition active:opacity-60"
      >
        <ChevronLeft size={16} /> Más
      </Link>
      <h1 className="font-display text-2xl font-semibold text-negro">
        Copia de seguridad
      </h1>

      <BackupPanel />

      <section className="card p-4">
        <p className="eyebrow mb-2">Si la base de datos se cae</p>
        <ol className="list-decimal space-y-1 pl-5 text-sm text-negro">
          <li>Crea la nueva base de datos y actualiza DATABASE_URL.</li>
          <li>
            Crea las tablas con <code>npm run db:push</code> (el despliegue en
            Vercel ya lo hace).
          </li>
          <li>
            Abre <code>/api/setup</code> una vez para crear las cuentas de
            entrenador.
          </li>
          <li>Entra como entrenador y ve a Más → Copia de seguridad.</li>
          <li>Elige el fichero descargado y pulsa «Cargar datos».</li>
        </ol>
      </section>
    </div>
  );
}
