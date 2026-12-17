import Link from "next/link";
import {
  MessageSquare,
  User,
  Settings,
  ChevronRight,
  BookOpen,
  Package,
  Database,
} from "lucide-react";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

const items = [
  {
    href: "/mas/propuestas",
    label: "Propuestas",
    desc: "Ideas y sugerencias del equipo",
    icon: MessageSquare,
  },
  {
    href: "/mas/perfil",
    label: "Perfil personal",
    desc: "Tu información y valoraciones",
    icon: User,
  },
  {
    href: "/mas/regimen-interno",
    label: "Régimen Interno",
    desc: "Normas internas del equipo",
    icon: BookOpen,
  },
  {
    href: "/mas/grupos-material",
    label: "Grupos de Material",
    desc: "Organización del material",
    icon: Package,
  },
  {
    href: "/mas/config",
    label: "Configuración",
    desc: "Datos del equipo",
    icon: Settings,
  },
];

// Solo el entrenador ve la copia de seguridad de la base de datos.
const backupItem = {
  href: "/mas/copia-seguridad",
  label: "Copia de seguridad",
  desc: "Exportar y cargar la base de datos",
  icon: Database,
};

export default async function MasPage() {
  const session = await getSession();
  const list =
    session?.role === "COACH" ? [...items, backupItem] : items;
  return (
    <div className="space-y-4">
      <h1 className="font-display text-2xl font-semibold text-negro">Más</h1>
      <div className="space-y-2">
        {list.map(({ href, label, desc, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="card flex items-center gap-3 p-4 transition hover:bg-beige/60"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-marino/10 text-marino">
              <Icon size={20} />
            </span>
            <div className="flex-1">
              <p className="font-medium text-negro">{label}</p>
              <p className="text-xs text-gris">{desc}</p>
            </div>
            <ChevronRight size={18} className="text-gris" />
          </Link>
        ))}
      </div>
    </div>
  );
}
