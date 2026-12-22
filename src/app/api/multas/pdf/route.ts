import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { finesForMonth, paidOfFine, pendingOfFine } from "@/lib/queries";
import { buildFinesPdf, type PdfPerson } from "@/lib/finesPdf";
import { madridParts, monthName } from "@/lib/madrid";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

// PDF del resumen mensual de multas. SOLO entrenadores (se comprueba aquí, en
// el servidor). Usa los mismos datos y funciones que la pantalla de Multas, de
// modo que los importes coinciden exactamente.
export async function GET(req: Request) {
  const session = await getSession();
  if (!session || session.role !== "COACH")
    return new NextResponse("No autorizado", { status: 401 });

  const url = new URL(req.url);
  const nowM = madridParts();
  const year = parseInt(url.searchParams.get("y") ?? "", 10) || nowM.year;
  const m = parseInt(url.searchParams.get("m") ?? "", 10);
  const month = m >= 1 && m <= 12 ? m : nowM.month;
  if (year < 2000 || year > 2100)
    return new NextResponse("Año no válido", { status: 400 });

  try {
    const fines = await finesForMonth(year, month - 1);

    // Agrupación por miembro (jugador o cuerpo técnico), igual que la pantalla.
    const map = new Map<string, PdfPerson>();
    let forgivenTotal = 0;
    for (const f of fines) {
      const key = f.playerId ? `p:${f.playerId}` : f.staffUserId ? `s:${f.staffUserId}` : null;
      if (!key) continue;
      if (f.forgiven) {
        // Las perdonadas no cuentan como deuda ni como generadas.
        forgivenTotal += f.amount;
        continue;
      }
      let person = map.get(key);
      if (!person) {
        const name = f.player
          ? `${f.player.firstName} ${f.player.lastName}`
          : f.staffUser?.displayName?.trim() || f.staffUser?.username || "Sin nombre";
        person = { name, staff: !f.playerId, items: [], total: 0, paid: 0, pending: 0 };
        map.set(key, person);
      }
      const paid = paidOfFine(f);
      const pending = pendingOfFine(f);
      person.items.push({ concept: f.concept, amount: f.amount, paid, pending });
      person.total += f.amount;
      person.paid += paid;
      person.pending += pending;
    }

    const tp = await prisma.teamProfile
      .findUnique({
        where: { id: 1 },
        select: { name: true, crestData: true, crestMime: true },
      })
      .catch(() => null);
    const crest =
      tp?.crestData && tp.crestMime
        ? { bytes: new Uint8Array(tp.crestData), mime: tp.crestMime }
        : null;

    const bytes = await buildFinesPdf({
      club: (tp?.name || "CD Gaztelueta").toUpperCase(),
      period: `${monthName(month).toUpperCase()} ${year}`,
      people: Array.from(map.values()),
      forgivenTotal,
      generatedAt: `${String(nowM.day).padStart(2, "0")}/${String(nowM.month).padStart(2, "0")}/${nowM.year}`,
      crest,
    });

    const file = `multas-${monthName(month)}-${year}.pdf`;
    return new Response(bytes, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${file}"; filename*=UTF-8''${encodeURIComponent(file)}`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("pdf multas", err);
    return new NextResponse("No se ha podido generar el PDF", { status: 500 });
  }
}
