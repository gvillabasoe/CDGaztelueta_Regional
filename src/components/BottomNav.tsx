"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  Trophy,
  CalendarDays,
  Users,
  Wallet,
  MoreHorizontal,
  type LucideIcon,
} from "lucide-react";

type Item = { href: string; label: string; icon: LucideIcon };

// Mismo menú para entrenador y jugador (los permisos se aplican dentro).
const ITEMS: Item[] = [
  { href: "/home", label: "Home", icon: Home },
  { href: "/liga", label: "Liga", icon: Trophy },
  { href: "/planificacion", label: "Planif.", icon: CalendarDays },
  { href: "/equipo", label: "Equipo", icon: Users },
  { href: "/multas", label: "Multas", icon: Wallet },
  { href: "/mas", label: "Más", icon: MoreHorizontal },
];

export function BottomNav({
  fineDebt = false,
  planPending = false,
  votePending = false,
}: {
  fineDebt?: boolean;
  planPending?: boolean;
  votePending?: boolean;
}) {
  const pathname = usePathname();
  return (
    <nav className="pointer-events-none sticky bottom-0 z-20 px-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] pt-2">
      <ul className="glass pointer-events-auto grid grid-cols-6 rounded-[28px] px-1 py-1.5">
        {ITEMS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(href + "/");
          return (
            <li key={href}>
              <Link
                href={href}
                className={
                  "flex flex-col items-center gap-0.5 py-1 text-[10px] font-medium transition active:scale-95 " +
                  (active ? "font-bold text-marino" : "text-gris hover:text-marino")
                }
              >
                <span
                  className={
                    "relative flex h-8 w-12 items-center justify-center rounded-full transition " +
                    (active ? "bg-dorado/25" : "")
                  }
                >
                  <Icon size={19} strokeWidth={active ? 2.4 : 2} />
                  {/* Aviso personal de MULTAS: solo si el usuario tiene deuda. */}
                  {href === "/multas" && fineDebt && (
                    <span
                      role="status"
                      aria-label="Tienes multas pendientes"
                      title="Tienes multas pendientes"
                      className="absolute right-0.5 top-0.5 h-2.5 w-2.5 rounded-full bg-red-600 ring-2 ring-white"
                    />
                  )}
                  {/* Aviso personal de votación: hay una votación abierta que
                      este usuario todavía no ha completado. Lógica
                      independiente de multas y de documentos. */}
                  {href === "/equipo" && votePending && (
                    <span
                      role="status"
                      aria-label="Tienes una votación pendiente de completar"
                      title="Tienes una votación pendiente de completar"
                      className="absolute right-0.5 top-0.5 h-2.5 w-2.5 rounded-full bg-red-600 ring-2 ring-white"
                    />
                  )}
                  {/* Aviso personal de PLANIFICACIÓN: PDF nuevo sin consultar.
                      Lógica independiente del aviso de multas. */}
                  {href === "/planificacion" && planPending && (
                    <span
                      role="status"
                      aria-label="Tienes documentos nuevos de entrenamiento pendientes de consultar"
                      title="Tienes documentos nuevos de entrenamiento pendientes de consultar"
                      className="absolute right-0.5 top-0.5 h-2.5 w-2.5 rounded-full bg-red-600 ring-2 ring-white"
                    />
                  )}
                </span>
                <span className="leading-none">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
