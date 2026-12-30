import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";

// PDF mensual de multas, pensado para compartir por WhatsApp: una hoja A4 con
// una tabla compacta (quién debe, por qué y cuánto). Solo pasa a una segunda
// página si no cabe con una letra legible.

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
  crest?: { bytes: Uint8Array; mime: string } | null;
};

const W = 595.28; // A4
const H = 841.89;
const M = 28;
const BOTTOM = 30;
const HEADER = 62;
// Tamaños de letra probados de mayor a menor hasta que todo quepa en una hoja.
const SIZES = [12, 11.5, 11, 10.5, 10, 9.5, 9, 8.5];
const MULTIPAGE_SIZE = 10;

const MARINO = rgb(0.086, 0.137, 0.247);
const DORADO = rgb(0.886, 0.761, 0.325);
const GRIS = rgb(0.42, 0.44, 0.49);
const NEGRO = rgb(0.1, 0.1, 0.1);
const VERDE = rgb(0.082, 0.502, 0.239);
const ROJO = rgb(0.725, 0.11, 0.11);
const ROJO_BG = rgb(0.996, 0.92, 0.92);
const BLANCO = rgb(1, 1, 1);
const FILA = rgb(0.965, 0.969, 0.976);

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

const byName = (a: PdfPerson, b: PdfPerson) =>
  a.name.localeCompare(b.name, "es", { sensitivity: "base" });

// Parte un texto en líneas que caben en el ancho (también palabras muy largas).
function wrap(text: string, size: number, f: PDFFont, maxW: number): string[] {
  const lines: string[] = [];
  let cur = "";
  for (let word of safe(f, text.replace(/\s+/g, " ").trim()).split(" ")) {
    const t = cur ? `${cur} ${word}` : word;
    if (f.widthOfTextAtSize(t, size) <= maxW) {
      cur = t;
      continue;
    }
    if (cur) lines.push(cur);
    while (word.length > 1 && f.widthOfTextAtSize(word, size) > maxW) {
      let n = word.length - 1;
      while (n > 1 && f.widthOfTextAtSize(word.slice(0, n), size) > maxW) n--;
      lines.push(word.slice(0, n));
      word = word.slice(n);
    }
    cur = word;
  }
  if (cur) lines.push(cur);
  return lines;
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

  const pending = input.people.filter((p) => p.pending > 0.004).sort(byName);
  const upToDate = input.people
    .filter((p) => p.pending <= 0.004 && p.total > 0)
    .sort(byName);
  const totalGen = input.people.reduce((s, p) => s + p.total, 0);
  const totalPaid = input.people.reduce((s, p) => s + p.paid, 0);
  const totalPend = input.people.reduce((s, p) => s + p.pending, 0);

  const tableW = W - 2 * M;
  const nameW = tableW * 0.29;
  const amountW = 72;
  const motiveW = tableW - nameW - amountW;

  // Medidas de todo el contenido para un tamaño de letra dado.
  function layout(size: number) {
    const lh = size * 1.22;
    const padY = size * 0.34;
    const rows = pending.map((p) => {
      const name = wrap(p.staff ? `${p.name} (entrenador)` : p.name, size, bold, nameW - 12);
      const motive = wrap(
        p.items
          .filter((i) => i.pending > 0.004)
          .map((i) => `${i.concept} (${euroText(i.pending)})`)
          .join(" · "),
        size,
        font,
        motiveW - 10,
      );
      return { p, name, motive, h: Math.max(name.length, motive.length) * lh + 2 * padY };
    });
    const paidLines = upToDate.length
      ? wrap(upToDate.map((p) => p.name).join(" · "), size - 1, font, tableW)
      : [];
    const headH = size * 2;
    const totalH = size * 2.2;
    const paidH = paidLines.length ? 24 + paidLines.length * (size - 1) * 1.25 : 0;
    const height =
      HEADER + 34 + headH + rows.reduce((s, r) => s + r.h, 0) + totalH + paidH + 24;
    return { size, lh, padY, rows, paidLines, headH, totalH, height };
  }

  const fit = SIZES.map(layout).find((l) => l.height <= H - BOTTOM);
  const L = fit ?? layout(MULTIPAGE_SIZE);
  const size = L.size;

  let page!: PDFPage;
  let y = 0;
  const txt = (text: string, x: number, yy: number, s: number, f: PDFFont = font, color = NEGRO) =>
    page.drawText(safe(f, text), { x, y: yy, size: s, font: f, color });
  const widthOf = (text: string, s: number, f: PDFFont = font) =>
    f.widthOfTextAtSize(safe(f, text), s);
  const rtxt = (text: string, right: number, yy: number, s: number, f: PDFFont = font, color = NEGRO) =>
    txt(text, right - widthOf(text, s, f), yy, s, f, color);
  const rect = (yTop: number, h: number, color: ReturnType<typeof rgb>) =>
    page.drawRectangle({ x: M, y: yTop - h, width: tableW, height: h, color });

  function newPage() {
    page = doc.addPage([W, H]);
    page.drawRectangle({ x: 0, y: H - HEADER, width: W, height: HEADER, color: MARINO });
    page.drawRectangle({ x: 0, y: H - HEADER - 3, width: W, height: 3, color: DORADO });
    let tx = M;
    if (crestImg) {
      const dims = crestImg.scaleToFit(44, 44);
      page.drawRectangle({ x: M, y: H - 55, width: 48, height: 48, color: BLANCO });
      page.drawImage(crestImg, {
        x: M + (48 - dims.width) / 2,
        y: H - 55 + (48 - dims.height) / 2,
        width: dims.width,
        height: dims.height,
      });
      tx = M + 60;
    }
    txt(input.club, tx, H - 30, 19, bold, BLANCO);
    txt(`MULTAS – ${input.period}`, tx, H - 49, 12, bold, DORADO);
    y = H - HEADER - 12;
  }

  function tableHead() {
    rect(y, L.headH, MARINO);
    const base = y - L.headH / 2 - size * 0.34;
    txt("JUGADOR", M + 6, base, size - 1.5, bold, BLANCO);
    txt("MOTIVO DE LAS MULTAS", M + nameW + 4, base, size - 1.5, bold, BLANCO);
    rtxt("PENDIENTE", W - M - 6, base, size - 1.5, bold, BLANCO);
    y -= L.headH;
  }

  newPage();

  // Resumen del mes en una sola línea.
  const summary: [string, number, ReturnType<typeof rgb>][] = [
    ["Total generado", totalGen, MARINO],
    ["Total pagado", totalPaid, VERDE],
    ["Total pendiente", totalPend, ROJO],
  ];
  summary.forEach(([label, val, color], i) => {
    const x = M + (i * tableW) / 3;
    txt(`${label}:`, x, y - 13, 10, font, GRIS);
    txt(euroText(val), x + widthOf(`${label}:`, 10) + 5, y - 13.5, 13, bold, color);
  });
  y -= 24;

  const ensure = (h: number, withHead = false) => {
    if (y - h >= BOTTOM) return;
    newPage();
    if (withHead) tableHead();
  };

  if (pending.length > 0) {
    tableHead();
    L.rows.forEach((r, i) => {
      // Una persona con tantas multas que no cabe en una hoja se continúa.
      const maxLines = Math.floor((H - HEADER - 60 - L.headH - 2 * L.padY) / L.lh);
      const count = Math.max(r.name.length, r.motive.length);
      for (let from = 0; from < count; from += maxLines) {
        const n = Math.min(maxLines, count - from);
        const h = n * L.lh + 2 * L.padY;
        ensure(h, true);
        if (i % 2 === 1) rect(y, h, FILA);
        const first = y - L.padY - size * 0.9;
        const name = from === 0 ? r.name : [`${r.p.name} (cont.)`];
        name.slice(0, n).forEach((line, k) => txt(line, M + 6, first - k * L.lh, size, bold));
        r.motive
          .slice(from, from + n)
          .forEach((line, k) => txt(line, M + nameW + 4, first - k * L.lh, size));
        if (from === 0) rtxt(euroText(r.p.pending), W - M - 6, first, size + 0.5, bold, ROJO);
        y -= h;
      }
    });
    ensure(L.totalH, true);
    rect(y, L.totalH, ROJO_BG);
    const base = y - L.totalH / 2 - size * 0.36;
    txt("TOTAL PENDIENTE", M + 6, base, size + 0.5, bold, ROJO);
    rtxt(euroText(totalPend), W - M - 6, base, size + 2, bold, ROJO);
    y -= L.totalH;
  } else {
    txt(
      upToDate.length ? "No hay pagos pendientes este mes." : "No hay multas registradas en este mes.",
      M,
      y - 18,
      12,
      font,
      GRIS,
    );
    y -= 30;
  }

  if (L.paidLines.length > 0) {
    const lh = (size - 1) * 1.25;
    ensure(24 + lh);
    y -= 18;
    txt("AL CORRIENTE DE PAGO:", M, y, size - 0.5, bold, VERDE);
    y -= 4;
    for (const line of L.paidLines) {
      ensure(lh);
      y -= lh;
      txt(line, M, y, size - 1, font, VERDE);
    }
  }

  ensure(20);
  txt(
    "Consulta el detalle actualizado de tus multas en la aplicación del CD Gaztelueta.",
    M,
    y - 18,
    8.5,
    font,
    GRIS,
  );

  const pages = doc.getPages();
  if (pages.length > 1)
    pages.forEach((pg, i) => {
      const t = `${i + 1}/${pages.length}`;
      pg.drawText(t, { x: W - M - font.widthOfTextAtSize(t, 9), y: 14, size: 9, font, color: GRIS });
    });

  return doc.save();
}
