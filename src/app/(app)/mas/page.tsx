import Link from "next/link";
import {
  MessageSquare,
  User,
  Settings,
  ChevronRight,
  BookOpen,
  Package,
  Database,
  type LucideIcon,
} from "lucide-react";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

type Item = {
  href: string;
  label: string;
  desc: string;
  icon: LucideIcon;
  tone: string; // degradado del icono
};

const TONE = {
  marino: "from-[#2c3f6b] to-marino",
  oro: "from-[#E2C253] to-dorado",
  violeta: "from-[#8b5cf6] to-[#6D28D9]",
  gris: "from-[#9aa0ac] to-gris",
  rojo: "from-[#f87171] to-[#dc2626]",
};

// Grupos de la lista (estilo ajustes): mismos apartados y textos de siempre.
const GROUPS: Item[][] = [
  [
    {
      href: "/mas/propuestas",
      label: "Propuestas",
      desc: "Ideas y sugerencias del equipo",
      icon: MessageSquare,
      tone: TONE.marino,
    },
    {
      href: "/mas/perfil",
      label: "Perfil personal",
      desc: "Tu información y valoraciones",
      icon: User,
      tone: TONE.oro,
    },
  ],
  [
    {
      href: "/mas/regimen-interno",
      label: "Régimen Interno",
      desc: "Normas internas del equipo",
      icon: BookOpen,
      tone: TONE.violeta,
    },
    {
      href: "/mas/grupos-material",
      label: "Grupos de Material",
      desc: "Organización del material",
      icon: Package,
      tone: TONE.gris,
    },
  ],
  [
    {
      href: "/mas/config",
      label: "Configuración",
      desc: "Datos del equipo",
      icon: Settings,
      tone: TONE.marino,
    },
  ],
];

// Solo el entrenador ve la copia de seguridad de la base de datos.
const BACKUP: Item = {
  href: "/mas/copia-seguridad",
  label: "Copia de seguridad",
  desc: "Exportar y cargar la base de datos",
  icon: Database,
  tone: TONE.rojo,
};

export default async function MasPage() {
  const session = await getSession();
  const groups =
    session?.role === "COACH"
      ? [...GROUPS.slice(0, 2), [...GROUPS[2], BACKUP]]
      : GROUPS;

  return (
    <div className="space-y-4">
      <h1 className="font-display text-2xl font-semibold text-negro">Más</h1>
      {groups.map((g, gi) => (
        <div
          key={gi}
          className="card divide-y divide-marino/[0.07] overflow-hidden"
        >
          {g.map(({ href, label, desc, icon: Icon, tone }) => (
            <Link
              key={href}
              href={href}
              className="flex items-center gap-3.5 px-4 py-3.5 transition active:bg-marino/5"
            >
              <span
                className={
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-gradient-to-br text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3)] " +
                  tone
                }
              >
                <Icon size={19} strokeWidth={1.9} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-semibold tracking-[-0.005em] text-negro">
                  {label}
                </p>
                <p className="text-[12.5px] text-gris">{desc}</p>
              </div>
              <ChevronRight size={17} className="shrink-0 text-gris/60" />
            </Link>
          ))}
        </div>
      ))}
    </div>
  );
}
