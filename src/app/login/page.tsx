import { Crest } from "@/components/Crest";
import { TeamPhoto } from "@/components/TeamPhoto";
import Link from "next/link";
import { LoginForm } from "./LoginForm";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  return (
    <div className="flex min-h-screen flex-col bg-marino px-6 py-10 text-beige">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center">
        <div className="flex flex-col items-center text-center">
          <div className="rounded-[26px] bg-blanco p-2.5 shadow-float">
            <Crest size={84} />
          </div>
          <h1 className="mt-5 font-display text-[32px] font-bold leading-tight tracking-[-0.028em]">
            CD Gaztelueta
          </h1>
          <p className="mt-1 text-[15px] italic text-beige/90">
            Como en casa, en ningún lado
          </p>
          <p className="mt-1 text-xs uppercase tracking-[0.22em] text-dorado">
            Área privada del equipo
          </p>
        </div>

        <div className="mt-7">
          <TeamPhoto />
        </div>

        <div className="card mt-6 p-5 text-negro shadow-float">
          <p className="eyebrow mb-3">Iniciar sesión</p>
          <LoginForm />
        </div>

        <p className="mt-4 text-center text-sm text-beige/80">
          ¿Eres jugador y aún no tienes cuenta?{" "}
          <Link href="/registro" className="font-semibold text-dorado underline">
            Crear cuenta
          </Link>
        </p>
      </div>
    </div>
  );
}
