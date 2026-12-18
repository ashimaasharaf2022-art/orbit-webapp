/**
 * Formatted PDF export with no extra libraries (A4, Helvetica).
 * Builds real .pdf files: branded header, key/value blocks, tables with wrapped text, repeated table
 * headers across pages, totals and "Page x of y" footers. Used for payslips, attendance and reports.
 *
 * The built-in PDF fonts cover Latin text only, so "₹" is written as "Rs." and other scripts as "?".
 */

export type PdfCell = string | number | null | undefined;
export type PdfColumn = { label: string; width?: number; align?: "left" | "right" | "center" };
export type PdfBlock =
  | { type: "heading"; text: string }
  | { type: "text"; text: string; muted?: boolean }
  | { type: "kv"; rows: [string, PdfCell][]; columns?: 1 | 2 }
  | { type: "table"; columns: PdfColumn[]; rows: PdfCell[][]; totals?: PdfCell[] }
  | { type: "total"; label: string; value: string }
  | { type: "spacer"; size?: number };
export type PdfDoc = { title: string; subtitle?: string; company?: string; landscape?: boolean; blocks: PdfBlock[]; footerNote?: string };

// Glyph widths (1/1000 em) for ASCII 32..126 from the standard Helvetica / Helvetica-Bold metrics.
const W_REG = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
const W_BOLD = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];
const WIN: Record<string, number> = { "€": 0x80, "‚": 0x82, "„": 0x84, "…": 0x85, "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94, "•": 0x95, "–": 0x96, "—": 0x97, "™": 0x99, "·": 0xb7, "×": 0xd7 };

/** Converts text to WinAnsi codes the standard fonts can show. */
function toWin(s: string): number[] {
  const out: number[] = [];
  for (const ch of s.replace(/₹\s?/g, "Rs. ").replace(/[\u00A0\u2009\u202F]/g, " ").replace(/\r?\n|\t/g, " ")) {
    const c = ch.codePointAt(0)!;
    if (c >= 32 && c <= 126) out.push(c);
    else if (WIN[ch] !== undefined) out.push(WIN[ch]);
    else if (c >= 0xa0 && c <= 0xff) out.push(c);
    else if (out[out.length - 1] !== 63) out.push(63); // unsupported script -> one "?"
  }
  return out;
}
const charW = (c: number, bold: boolean) => (c >= 32 && c <= 126 ? (bold ? W_BOLD : W_REG)[c - 32] : c === 0x97 ? 1000 : 556);
const textW = (s: string, size: number, bold = false) => toWin(s).reduce((a, c) => a + charW(c, bold), 0) * size / 1000;
const esc = (s: string) => toWin(s).map(c => c === 40 || c === 41 || c === 92 ? "\\" + String.fromCharCode(c) : c > 126 ? "\\" + c.toString(8).padStart(3, "0") : String.fromCharCode(c)).join("");

/** Splits text into lines that fit `width`; long words are broken. */
function wrap(s: string, width: number, size: number, bold = false): string[] {
  const lines: string[] = [];
  for (const para of String(s ?? "").split(/\r?\n/)) {
    let line = "";
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const tryLine = line ? `${line} ${word}` : word;
      if (textW(tryLine, size, bold) <= width) { line = tryLine; continue; }
      if (line) lines.push(line);
      let w = word;
      while (textW(w, size, bold) > width && w.length > 1) {
        let cut = w.length - 1; while (cut > 1 && textW(w.slice(0, cut), size, bold) > width) cut--;
        lines.push(w.slice(0, cut)); w = w.slice(cut);
      }
      line = w;
    }
    lines.push(line);
  }
  return lines.length ? lines : [""];
}

const BRAND = "0.122 0.424 0.706"; // #1F6CB4
const fmt = (v: PdfCell) => (v === null || v === undefined ? "" : typeof v === "number" ? v.toLocaleString("en-IN", { maximumFractionDigits: 2 }) : String(v));

export function buildPdf(doc: PdfDoc): Blob {
  const landscape = doc.landscape ?? doc.blocks.some(b => b.type === "table" && b.columns.length > 7);
  const PW = landscape ? 842 : 595, PH = landscape ? 595 : 842, M = 36, CW = PW - 2 * M, BOTTOM = 48;
  const pages: string[][] = [];
  let ops: string[] = [], y = 0;

  const text = (x: number, yy: number, s: string, size: number, bold = false, color = "0.15 0.2 0.25") =>
    ops.push(`BT ${color} rg /${bold ? "F2" : "F1"} ${size} Tf ${x.toFixed(2)} ${yy.toFixed(2)} Td (${esc(s)}) Tj ET`);
  const rect = (x: number, yy: number, w: number, h: number, fill: string) => ops.push(`${fill} rg ${x.toFixed(2)} ${yy.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
  const line = (x1: number, y1: number, x2: number, y2: number, color = "0.85 0.9 0.95", w = 0.6) => ops.push(`${color} RG ${w} w ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);

  const newPage = () => {
    ops = []; pages.push(ops);
    const first = pages.length === 1;
    const h = first ? 70 : 34;
    rect(0, PH - h, PW, h, BRAND);
    if (first) {
      text(M, PH - 30, doc.title, 18, true, "1 1 1");
      const sub = [doc.company, doc.subtitle].filter(Boolean).join("  ·  ");
      if (sub) text(M, PH - 50, sub, 10, false, "0.88 0.93 0.98");
      const gen = `Generated ${new Date().toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true })}`;
      text(PW - M - textW(gen, 8), PH - 50, gen, 8, false, "0.88 0.93 0.98");
    } else text(M, PH - 22, doc.title, 11, true, "1 1 1");
    y = PH - h - 22;
  };
  const ensure = (need: number) => { if (y - need < BOTTOM) { newPage(); return true; } return false; };

  newPage();
  for (const b of doc.blocks) {
    if (b.type === "spacer") { y -= b.size ?? 10; continue; }
    if (b.type === "heading") { ensure(30); y -= 6; text(M, y, b.text, 12, true, BRAND); y -= 6; line(M, y, M + CW, y, BRAND, 0.8); y -= 14; continue; }
    if (b.type === "text") { for (const l of wrap(b.text, CW, 9.5)) { ensure(14); text(M, y, l, 9.5, false, b.muted ? "0.45 0.5 0.55" : "0.15 0.2 0.25"); y -= 13; } y -= 4; continue; }
    if (b.type === "total") {
      ensure(34); rect(M, y - 22, CW, 30, "0.918 0.953 0.984");
      text(M + 10, y - 11, b.label, 11, true, BRAND); text(M + CW - 10 - textW(b.value, 13, true), y - 12, b.value, 13, true, BRAND); y -= 40; continue;
    }
    if (b.type === "kv") {
      const cols = b.columns ?? 2, colW = CW / cols;
      for (let i = 0; i < b.rows.length; i += cols) {
        const chunk = b.rows.slice(i, i + cols);
        const heights = chunk.map(([, v]) => wrap(fmt(v), colW * 0.58 - 8, 9.5).length);
        const extra = (Math.max(...heights) - 1) * 12; ensure(extra + 20);
        chunk.forEach(([k, v], j) => {
          const x = M + j * colW;
          text(x, y, k, 8.5, false, "0.45 0.5 0.55");
          wrap(fmt(v), colW * 0.58 - 8, 9.5).forEach((l, li) => text(x + colW * 0.42, y - li * 12, l, 9.5, true));
        });
        const ruleY = y - extra - 6; line(M, ruleY, M + CW, ruleY); y = ruleY - 13;
      }
      y -= 10; continue;
    }
    // table
    const total = b.columns.reduce((a, c) => a + (c.width ?? 1), 0);
    const widths = b.columns.map(c => (c.width ?? 1) / total * CW);
    const size = b.columns.length > 9 ? 7.5 : 8.5, pad = 4, lh = size + 3;
    const drawHead = () => {
      const lines = b.columns.map((c, i) => wrap(c.label, widths[i] - 2 * pad, size, true));
      const h = Math.max(...lines.map(l => l.length)) * lh + 2 * pad;
      ensure(h + lh + 2 * pad);
      rect(M, y - h + lh - 2, CW, h, BRAND);
      let x = M;
      lines.forEach((ls, i) => { ls.forEach((l, li) => { const a = b.columns[i].align ?? "left"; const tx = a === "right" ? x + widths[i] - pad - textW(l, size, true) : a === "center" ? x + (widths[i] - textW(l, size, true)) / 2 : x + pad; text(tx, y - li * lh, l, size, true, "1 1 1"); }); x += widths[i]; });
      y -= h;
    };
    drawHead();
    const all = b.totals ? [...b.rows, b.totals] : b.rows;
    all.forEach((r, ri) => {
      const isTotal = !!b.totals && ri === all.length - 1;
      const lines = b.columns.map((_, i) => wrap(fmt(r[i]), widths[i] - 2 * pad, size, isTotal));
      const h = Math.max(...lines.map(l => l.length)) * lh + 2 * pad - 2;
      if (ensure(h + 2)) drawHead();
      if (isTotal) rect(M, y - h + lh - 2, CW, h, "0.918 0.953 0.984"); else if (ri % 2 === 1) rect(M, y - h + lh - 2, CW, h, "0.97 0.98 0.99");
      let x = M;
      lines.forEach((ls, i) => { ls.forEach((l, li) => { const a = b.columns[i].align ?? "left"; const tx = a === "right" ? x + widths[i] - pad - textW(l, size, isTotal) : a === "center" ? x + (widths[i] - textW(l, size, isTotal)) / 2 : x + pad; text(tx, y - li * lh, l, size, isTotal); }); x += widths[i]; });
      y -= h; line(M, y + lh - 2, M + CW, y + lh - 2);
    });
    if (!all.length) { ensure(20); text(M + pad, y, "No records.", size, false, "0.45 0.5 0.55"); y -= 16; }
    y -= 12;
  }

  // Footers now that the page count is known.
  pages.forEach((p, i) => {
    ops = p;
    line(M, 32, PW - M, 32);
    if (doc.footerNote) text(M, 20, doc.footerNote, 7.5, false, "0.45 0.5 0.55");
    const pg = `Page ${i + 1} of ${pages.length}`;
    text(PW - M - textW(pg, 7.5), 20, pg, 7.5, false, "0.45 0.5 0.55");
  });

  // Assemble the PDF objects.
  const objs: string[] = [];
  const add = (s: string) => { objs.push(s); return objs.length; };
  const catalog = add(""), pagesObj = add("");
  const f1 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  const f2 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  const kids: number[] = [];
  for (const p of pages) {
    const content = p.join("\n");
    const c = add(`<< /Length ${new TextEncoder().encode(content).length} >>\nstream\n${content}\nendstream`);
    kids.push(add(`<< /Type /Page /Parent ${pagesObj} 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${c} 0 R >>`));
  }
  objs[catalog - 1] = `<< /Type /Catalog /Pages ${pagesObj} 0 R >>`;
  objs[pagesObj - 1] = `<< /Type /Pages /Kids [${kids.map(k => `${k} 0 R`).join(" ")}] /Count ${kids.length} >>`;
  let body = "%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n";
  const offsets: number[] = [];
  // Content is ASCII apart from the binary marker; measure in bytes via latin1.
  const bytesLen = (s: string) => s.length;
  objs.forEach((o, i) => { offsets.push(bytesLen(body)); body += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = bytesLen(body);
  body += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map(o => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R /Info << /Title (${esc(doc.title)}) /Producer (Orbit) >> >>\nstartxref\n${xref}\n%%EOF`;
  const bytes = new Uint8Array(body.length); for (let i = 0; i < body.length; i++) bytes[i] = body.charCodeAt(i) & 0xff;
  return new Blob([bytes], { type: "application/pdf" });
}

export function downloadPdf(fileName: string, doc: PdfDoc) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(buildPdf(doc));
  a.download = /\.pdf$/i.test(fileName) ? fileName : `${fileName}.pdf`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** "₹1,23,456.00" style amounts for PDFs (written as Rs.). */
export const pdfMoney = (n: number | string | null | undefined) => `Rs. ${Number(n ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
