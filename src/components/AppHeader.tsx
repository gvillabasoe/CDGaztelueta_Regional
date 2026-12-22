"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { Crest } from "@/components/Crest";
import { detachDeviceFromUser } from "@/lib/pushClient";

export function AppHeader({ roleLabel }: { roleLabel: string }) {
  const router = useRouter();

  async function logout() {
    // Este dispositivo deja de recibir los avisos del usuario que sale.
    await detachDeviceFromUser();
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-20 bg-marino px-4 pb-2.5 pt-[max(env(safe-area-inset-top),0.625rem)] text-beige">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <Crest size={32} />
          <div className="min-w-0 leading-tight">
            <p className="truncate font-brand text-base font-semibold tracking-wide">
              CD Gaztelueta
            </p>
            <p className="text-[10px] uppercase tracking-[0.2em] text-dorado">
              {roleLabel}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={logout}
          aria-label="Cerrar sesión"
          className="shrink-0 rounded-full p-2 text-beige/80 transition active:scale-95 hover:bg-blanco/10 hover:text-beige"
        >
          <LogOut size={19} />
        </button>
      </div>
    </header>
  );
}
