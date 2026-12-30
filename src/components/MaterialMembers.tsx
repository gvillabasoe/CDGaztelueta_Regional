import { PlayerAvatar } from "@/components/PlayerAvatar";
import type { MaterialMember } from "@/lib/material";

// Fotografía y mote de cada integrante de un grupo.
export function MaterialMembers({ members }: { members: MaterialMember[] }) {
  if (members.length === 0)
    return <p className="text-[13px] text-gris">Sin jugadores asignados.</p>;
  return (
    <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
      {members.map((m) => (
        <li key={m.id} className="flex min-w-0 flex-col items-center gap-1.5 text-center">
          <PlayerAvatar photo={m.photo} firstName={m.firstName} lastName={m.lastName} size={52} />
          <span className="w-full break-words text-[12.5px] font-medium leading-tight text-negro">
            {m.name}
          </span>
        </li>
      ))}
    </ul>
  );
}
