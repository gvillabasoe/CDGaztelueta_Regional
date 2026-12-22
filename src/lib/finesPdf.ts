import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";

// PDF mensual de multas, pensado para compartir por WhatsApp y leerse en el
// móvil: página estrecha (420 pt), letra grande, pocos datos y colores claros.
// No es una exportación de tabla: es un documento preparado para los jugadores.

export type PdfFineItem = {
  concept: string;
  amount: number;
  paid: number;
  pending: number;
};
export type PdfPerson = {
  name: string;
  staff: boolean;
  items: PdfFineItem[];
  total: number;
  paid: number;
  pending: number;
};
export type FinesPdfInput = {
  club: string; // CD GAZTELUETA
  period: string; // DICIEMBRE 2026
  people: PdfPerson[];
  forgivenTotal: number;
  generatedAt: string; // texto ya formateado
  crest?: { bytes: Uint8Array; mime: string } | null;
};

const W = 420;
const H = 740;
const M = 22;
const BOTTOM = 46;

const MARINO = rgb(0.086, 0.137, 0.247);
const DORADO = rgb(0.886, 0.761, 0.325);
const GRIS = rgb(0.42, 0.44, 0.49);
const NEGRO = rgb(0.1, 0.1, 0.1);
const VERDE = rgb(0.082, 0.502, 0.239);
const VERDE_BG = rgb(0.863, 0.988, 0.906);
const ROJO = rgb(0.725, 0.11, 0.11);
const ROJO_BG = rgb(0.996, 0.949, 0.949);
const ROJO_BORDE = rgb(0.996, 0.792, 0.792);

export const euroText = (n: number) => {
  const r = Math.round(n * 100) / 100;
  const t = Number.isInteger(r) ? String(r) : r.toFixed(2).replace(".", ",");
  return `${t} €`;
};

// Las fuentes estándar solo codifican WinAnsi: los caracteres no soportados se
// sustituyen para que un nombre raro nunca rompa la generación.
function safe(font: PDFFont, text: string): string {
  const ok = (ch: string) => {
    try {
      font.widthOfTextAtSize(ch, 10);
      return true;
    } catch {
      return false;
    }
  };
  const extra: Record<string, string> = { Ł: "L", ł: "l", Đ: "D", đ: "d", Ø: "O", ø: "o", ẞ: "SS" };
  let out = "";
  for (const ch of text.normalize("NFC")) {
    if (ok(ch)) out += ch;
    else if (extra[ch]) out += extra[ch];
    else {
      // Quita la tilde/diacrítico (Ż → Z); si aun así no cabe, «?».
      const base = ch.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      out += base && ok(base) ? base : "?";
    }
  }
  return out;
}

function roundedPath(w: number, h: number, r: number) {
  return `M ${r} 0 L ${w - r} 0 Q ${w} 0 ${w} ${r} L ${w} ${h - r} Q ${w} ${h} ${w - r} ${h} L ${r} ${h} Q 0 ${h} 0 ${h - r} L 0 ${r} Q 0 0 ${r} 0 Z`;
}

export async function buildFinesPdf(input: FinesPdfInput): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`${input.club} – Multas ${input.period}`);
  doc.setAuthor(input.club);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  let crestImg: Awaited<ReturnType<PDFDocument["embedPng"]>> | null = null;
  if (input.crest) {
    try {
      crestImg = /png/i.test(input.crest.mime)
        ? await doc.embedPng(input.crest.bytes)
        : await doc.embedJpg(input.crest.bytes);
    } catch {
      crestImg = null; // sin escudo si el formato no se puede incrustar
    }
  }

  const pending = input.people
    .filter((p) => p.pending > 0.004)
    .sort((a, b) => a.name.localeCompare(b.name, "es", { sensitivity: "base" }));
  const paidAll = input.people
    .filter((p) => p.pending <= 0.004 && p.total > 0)
    .sort((a, b) => a.name.localeCompare(b.name, "es", { sensitivity: "base" }));
  const totalGen = input.people.reduce((s, p) => s + p.total, 0);
  const totalPaid = input.people.reduce((s, p) => s + p.paid, 0);
  const totalPend = input.people.reduce((s, p) => s + p.pending, 0);

  let page!: PDFPage;
  let y = 0;
  const pages: PDFPage[] = [];

  const txt = (
    text: string,
    x: number,
    yy: number,
    size: number,
    f: PDFFont = font,
    color = NEGRO,
  ) => page.drawText(safe(f, text), { x, y: yy, size, font: f, color });
  const widthOf = (text: string, size: number, f: PDFFont = font) =>
    f.widthOfTextAtSize(safe(f, text), size);
  const rtxt = (text: string, xRight: number, yy: number, size: number, f: PDFFont = font, color = NEGRO) =>
    txt(text, xRight - widthOf(text, size, f), yy, size, f, color);

  const rrect = (x: number, yTop: number, w: number, h: number, r: number, fill: ReturnType<typeof rgb>, border?: ReturnType<typeof rgb>) =>
    page.drawSvgPath(roundedPath(w, h, r), {
      x,
      y: yTop,
      color: fill,
      borderColor: border,
      borderWidth: border ? 1 : 0,
    });

  function newPage(first: boolean) {
    page = doc.addPage([W, H]);
    pages.push(page);
    if (first) {
      page.drawRectangle({ x: 0, y: H - 104, width: W, height: 104, color: MARINO });
      let tx = M;
      if (crestImg) {
        rrect(M, H - 20, 64, 64, 14, rgb(1, 1, 1));
        const dims = crestImg.scaleToFit(54, 54);
        page.drawImage(crestImg, {
          x: M + 5 + (54 - dims.width) / 2,
          y: H - 20 - 64 + 5 + (54 - dims.height) / 2,
          width: dims.width,
          height: dims.height,
        });
        tx = M + 78;
      }
      txt(input.club, tx, H - 52, 24, bold, rgb(1, 1, 1));
      txt(`MULTAS – ${input.period}`, tx, H - 76, 14, bold, DORADO);
      y = H - 104 - 20;
    } else {
      page.drawRectangle({ x: 0, y: H - 38, width: W, height: 38, color: MARINO });
      txt(`${input.club} · MULTAS – ${input.period}`, M, H - 24, 11, bold, rgb(1, 1, 1));
      y = H - 38 - 18;
    }
  }
  const ensure = (h: number) => {
    if (y - h < BOTTOM) newPage(false);
  };

  function pill(label: string, color: ReturnType<typeof rgb>, bg: ReturnType<typeof rgb>) {
    ensure(40);
    const w = widthOf(label, 11, bold) + 24;
    rrect(M, y, w, 22, 11, bg);
    txt(label, M + 12, y - 15, 11, bold, color);
    y -= 22 + 12;
  }

  function wrap(text: string, size: number, f: PDFFont, maxW: number): string[] {
    const words = safe(f, text).split(/\s+/);
    const lines: string[] = [];
    let cur = "";
    for (const w of words) {
      const t = cur ? `${cur} ${w}` : w;
      if (f.widthOfTextAtSize(t, size) <= maxW) cur = t;
      else {
        if (cur) lines.push(cur);
        cur = w;
      }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  // ── Primera página: cabecera y resumen ───────────────────────────────────
  newPage(true);
  const gap = 8;
  const bw = (W - 2 * M - 2 * gap) / 3;
  const kpis: [string, number, ReturnType<typeof rgb>, ReturnType<typeof rgb>][] = [
    ["TOTAL GENERADO", totalGen, MARINO, rgb(0.906, 0.922, 0.949)],
    ["TOTAL PAGADO", totalPaid, VERDE, VERDE_BG],
    ["TOTAL PENDIENTE", totalPend, ROJO, ROJO_BG],
  ];
  kpis.forEach(([label, val, col, bg], i) => {
    const x = M + i * (bw + gap);
    rrect(x, y, bw, 64, 14, bg);
    txt(label, x + 10, y - 20, 8.5, bold, col);
    txt(euroText(val), x + 10, y - 47, val >= 1000 ? 17 : 21, bold, col);
  });
  y -= 64 + 22;

  // ── PENDIENTES ───────────────────────────────────────────────────────────
  if (pending.length > 0) {
    pill(`PENDIENTES · ${pending.length}`, ROJO, rgb(0.996, 0.886, 0.886));
    const MAX_ROWS = 16; // una persona con muchas multas se reparte en varias tarjetas
    for (const p of pending) {
      const open = p.items.filter((i) => i.pending > 0.004);
      const rowH = (i: PdfFineItem) => (i.paid > 0.004 ? 36 : 24);
      const chunks: PdfFineItem[][] = [];
      for (let k = 0; k < open.length; k += MAX_ROWS) chunks.push(open.slice(k, k + MAX_ROWS));
      chunks.forEach((chunk, ci) => {
        const last = ci === chunks.length - 1;
        const headH = 40;
        const footH = last ? 40 : 10;
        const rowsH = chunk.reduce((s2, i) => s2 + rowH(i), 0);
        const cardH = headH + rowsH + footH;
        ensure(cardH + 14);
        // Tarjeta completa (fondo + borde) dibujada ANTES del texto.
        rrect(M, y, W - 2 * M, cardH, 14, ROJO_BG, ROJO_BORDE);
        const title = ci === 0 ? p.name : `${p.name} (continuación)`;
        txt(title, M + 14, y - 26, 15, bold, NEGRO);
        if (p.staff && ci === 0) {
          const nw = widthOf(title, 15, bold);
          txt("ENTRENADOR", M + 14 + nw + 8, y - 25, 8, bold, GRIS);
        }
        let yy = y - headH;
        for (const it of chunk) {
          const label = it.concept.length > 34 ? it.concept.slice(0, 33) + "…" : it.concept;
          txt("•", M + 16, yy - 14, 12, bold, ROJO);
          txt(label, M + 30, yy - 14, 12.5, font, NEGRO);
          rtxt(euroText(it.pending), W - M - 16, yy - 14, 13, bold, ROJO);
          if (it.paid > 0.004)
            txt(`Multa de ${euroText(it.amount)} · pagados ${euroText(it.paid)}`, M + 30, yy - 28, 9, font, GRIS);
          yy -= rowH(it);
        }
        if (last) {
          page.drawLine({
            start: { x: M + 14, y: yy + 2 },
            end: { x: W - M - 14, y: yy + 2 },
            thickness: 0.8,
            color: ROJO_BORDE,
          });
          txt("TOTAL PENDIENTE", M + 14, yy - 22, 10.5, bold, ROJO);
          rtxt(euroText(p.pending), W - M - 16, yy - 24, 16, bold, ROJO);
        }
        y -= cardH + 12;
      });
    }
  }

  // ── PAGADOS ──────────────────────────────────────────────────────────────
  if (paidAll.length > 0) {
    y -= 4;
    pill(`PAGADOS · ${paidAll.length}`, VERDE, rgb(0.8, 0.953, 0.847));
    for (const p of paidAll) {
      ensure(42);
      rrect(M, y, W - 2 * M, 36, 12, VERDE_BG);
      // Marca de verificación dibujada (la fuente estándar no incluye «✓»).
      page.drawCircle({ x: M + 20, y: y - 18, size: 9, color: VERDE });
      page.drawLine({ start: { x: M + 15.5, y: y - 18 }, end: { x: M + 19, y: y - 21.5 }, thickness: 2, color: rgb(1, 1, 1) });
      page.drawLine({ start: { x: M + 19, y: y - 21.5 }, end: { x: M + 25, y: y - 14 }, thickness: 2, color: rgb(1, 1, 1) });
      txt(p.name, M + 38, y - 22, 12.5, bold, NEGRO);
      rtxt("PAGADO", W - M - 12, y - 22, 10.5, bold, VERDE);
      y -= 36 + 7;
    }
  }

  if (pending.length === 0 && paidAll.length === 0) {
    ensure(60);
    txt("No hay multas registradas en este mes.", M, y - 20, 13, font, GRIS);
    y -= 50;
  }

  // ── Cierre ───────────────────────────────────────────────────────────────
  ensure(130);
  y -= 8;
  rrect(M, y, W - 2 * M, 54, 16, ROJO_BG, ROJO_BORDE);
  txt("Total pendiente del equipo", M + 16, y - 22, 11, bold, ROJO);
  rtxt(euroText(totalPend), W - M - 16, y - 38, 24, bold, ROJO);
  y -= 54 + 16;
  const note = "Consulta el detalle actualizado de tus multas en la aplicación del CD Gaztelueta.";
  for (const line of wrap(note, 10.5, font, W - 2 * M)) {
    txt(line, M, y - 10, 10.5, font, GRIS);
    y -= 14;
  }
  if (input.forgivenTotal > 0.004) {
    y -= 4;
    for (const line of wrap(`Multas perdonadas este mes: ${euroText(input.forgivenTotal)} (no cuentan como deuda).`, 9.5, font, W - 2 * M)) {
      txt(line, M, y - 10, 9.5, font, GRIS);
      y -= 13;
    }
  }
  y -= 6;
  txt(`Generado el ${input.generatedAt}`, M, y - 10, 9, font, GRIS);

  // Numeración de páginas
  pages.forEach((pg, i) => {
    const t = `${i + 1}/${pages.length}`;
    pg.drawText(t, {
      x: W - M - font.widthOfTextAtSize(t, 9),
      y: 20,
      size: 9,
      font,
      color: GRIS,
    });
  });

  return doc.save();
}
