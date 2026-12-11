/** A table report as a real .pdf download (A4 landscape). Each page is drawn on a canvas and placed in the
 *  file as a picture, so any script the browser can show (Amharic names included) prints correctly and no
 *  PDF library or embedded font is needed. */

export type PdfColumn = { label: string; right?: boolean };
export type PdfReport = {
  file: string;
  /** Gym and branch, above the title. */
  owner: string;
  title: string;
  /** Section and period. */
  subtitle: string;
  columns: PdfColumn[];
  rows: string[][];
  /** The closing totals line, one cell per column. */
  totals?: string[];
};

const W = 842; // A4 landscape, in points
const H = 595;
const SCALE = 2;
const SIDE = 28;
const BOTTOM = 30;
const PAD = 5;
const LINE = 10.5;
const FONT = "Arial, 'Noto Sans Ethiopic', Nyala, sans-serif";
const INK = "#0f1b2d";
const MUTED = "#5b6b82";
const TEAL = "#0f766e";

const font = (size: number, bold = false) => `${bold ? "700" : "400"} ${size}px ${FONT}`;

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const joined = line ? `${line} ${word}` : word;
    if (ctx.measureText(joined).width <= width) {
      line = joined;
      continue;
    }
    if (line) lines.push(line);
    line = "";
    // a word wider than its column is cut where it has to be
    for (const ch of word) {
      if (line && ctx.measureText(line + ch).width > width) {
        lines.push(line);
        line = ch;
      } else line += ch;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

/** Each column's width: what its text asks for, shared out fairly when the page is too narrow. */
function widths(ctx: CanvasRenderingContext2D, report: PdfReport): number[] {
  const room = W - SIDE * 2;
  const want = report.columns.map((c, i) => {
    ctx.font = font(7.5, true);
    const longest = Math.max(0, ...c.label.toUpperCase().split(" ").map((w) => ctx.measureText(w).width));
    const heading = ctx.measureText(c.label.toUpperCase()).width;
    ctx.font = font(8.5);
    const body = Math.max(0, ...report.rows.slice(0, 300).map((r) => ctx.measureText(r[i]).width));
    ctx.font = font(8.5, true);
    const total = ctx.measureText(report.totals?.[i] ?? "").width;
    return { full: Math.max(heading, body, total) + PAD * 2 + 1, least: Math.min(Math.max(longest, total, 34) + PAD * 2 + 1, 130) };
  });
  const full = want.reduce((n, w) => n + w.full, 0);
  if (full <= room) return want.map((w) => (w.full / full) * room);
  const least = want.reduce((n, w) => n + w.least, 0);
  if (least >= room) return want.map((w) => (w.least / least) * room);
  const share = (room - least) / want.reduce((n, w) => n + Math.max(0, w.full - w.least), 0);
  return want.map((w) => w.least + Math.max(0, w.full - w.least) * share);
}

type Row = { cells: string[][]; height: number; total?: boolean };

async function drawPages(report: PdfReport): Promise<Uint8Array[]> {
  const canvas = document.createElement("canvas");
  canvas.width = W * SCALE;
  canvas.height = H * SCALE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser cannot draw the PDF.");
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  const cols = widths(ctx, report);

  const lay = (cells: string[], bold: boolean, size: number): Row => {
    ctx.font = font(size, bold);
    const wrapped = cells.map((c, i) => wrap(ctx, c, cols[i] - PAD * 2));
    return { cells: wrapped, height: Math.max(...wrapped.map((l) => l.length)) * LINE + 8 };
  };
  const head = lay(report.columns.map((c) => c.label.toUpperCase()), true, 7.5);
  const body = report.rows.map((r) => lay(r, false, 8.5));
  if (report.totals) body.push({ ...lay(report.totals, true, 8.5), total: true });

  const top = (page: number) => (page === 0 ? 96 : 44);
  const pages: Row[][] = [[]];
  let y = top(0) + head.height;
  for (const row of body) {
    if (y + row.height > H - BOTTOM && pages[pages.length - 1].length) {
      pages.push([]);
      y = top(pages.length - 1) + head.height;
    }
    pages[pages.length - 1].push(row);
    y += row.height;
  }

  const made = new Date().toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const out: Uint8Array[] = [];
  for (let p = 0; p < pages.length; p++) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    const band = ctx.createLinearGradient(0, 0, W, 0);
    band.addColorStop(0, TEAL);
    band.addColorStop(0.6, "#1d4ed8");
    band.addColorStop(1, "#7c3aed");
    ctx.fillStyle = band;
    ctx.fillRect(0, 0, W, 6);

    if (p === 0) {
      ctx.fillStyle = TEAL;
      ctx.font = font(9, true);
      ctx.fillText(report.owner.toUpperCase(), SIDE, 24);
      ctx.fillStyle = INK;
      ctx.font = font(20, true);
      ctx.fillText(report.title, SIDE, 38);
      ctx.fillStyle = MUTED;
      ctx.font = font(9.5);
      ctx.fillText(report.subtitle, SIDE, 66);
      ctx.textAlign = "right";
      ctx.fillText(`${report.rows.length} ${report.rows.length === 1 ? "row" : "rows"}`, W - SIDE, 38);
      ctx.fillText(`Generated ${made}`, W - SIDE, 66);
      ctx.textAlign = "left";
    } else {
      ctx.fillStyle = MUTED;
      ctx.font = font(9, true);
      ctx.fillText(`${report.owner} · ${report.title} · ${report.subtitle}`, SIDE, 22);
    }

    const line = (row: Row, at: number, fill: string | null, color: string, bold: boolean, size: number) => {
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fillRect(SIDE, at, W - SIDE * 2, row.height);
      }
      ctx.fillStyle = color;
      ctx.font = font(size, bold);
      let x = SIDE;
      row.cells.forEach((lines, i) => {
        const right = report.columns[i].right;
        ctx.textAlign = right ? "right" : "left";
        lines.forEach((t, n) => ctx.fillText(t, right ? x + cols[i] - PAD : x + PAD, at + 5 + n * LINE));
        x += cols[i];
      });
      ctx.textAlign = "left";
    };

    let at = top(p);
    line(head, at, TEAL, "#ffffff", true, 7.5);
    at += head.height;
    pages[p].forEach((row, i) => {
      line(row, at, row.total ? "#d5efea" : i % 2 ? "#f4f7fb" : null, INK, Boolean(row.total), 8.5);
      at += row.height;
      ctx.fillStyle = "#dde4ee";
      ctx.fillRect(SIDE, at - 0.5, W - SIDE * 2, 0.5);
    });
    if (!body.length) {
      ctx.fillStyle = MUTED;
      ctx.font = font(10);
      ctx.fillText("Nothing recorded for this report.", SIDE + PAD, at + 14);
    }

    ctx.fillStyle = MUTED;
    ctx.font = font(8);
    ctx.fillText("AuraFit · Apex Solution", SIDE, H - 20);
    ctx.textAlign = "right";
    ctx.fillText(`Page ${p + 1} of ${pages.length}`, W - SIDE, H - 20);

    const data = atob(canvas.toDataURL("image/jpeg", 0.9).split(",")[1]);
    out.push(Uint8Array.from(data, (c) => c.charCodeAt(0)));
    await new Promise((r) => setTimeout(r)); // let the button show that it is working
  }
  return out;
}

/** The pages, as pictures, wrapped in the smallest valid PDF. */
function assemble(images: Uint8Array[]): Blob {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (chunk: string | Uint8Array) => {
    const bytes = typeof chunk === "string" ? enc.encode(chunk) : chunk;
    parts.push(bytes);
    length += bytes.length;
  };
  const object = (id: number, dict: string, stream?: Uint8Array) => {
    offsets[id] = length;
    push(`${id} 0 obj\n${dict}\n`);
    if (stream) {
      push("stream\n");
      push(stream);
      push("\nendstream\n");
    }
    push("endobj\n");
  };
  push("%PDF-1.4\n");
  const first = (i: number) => 3 + i * 3; // page, its drawing commands, its picture
  object(1, "<< /Type /Catalog /Pages 2 0 R >>");
  object(2, `<< /Type /Pages /Count ${images.length} /Kids [${images.map((_, i) => `${first(i)} 0 R`).join(" ")}] >>`);
  images.forEach((image, i) => {
    const id = first(i);
    const draw = enc.encode(`q ${W} 0 0 ${H} 0 0 cm /P Do Q`);
    object(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Contents ${id + 1} 0 R /Resources << /XObject << /P ${id + 2} 0 R >> >> >>`);
    object(id + 1, `<< /Length ${draw.length} >>`, draw);
    object(id + 2, `<< /Type /XObject /Subtype /Image /Width ${W * SCALE} /Height ${H * SCALE} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.length} >>`, image);
  });
  const start = length;
  const count = offsets.length;
  push(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for (let id = 1; id < count; id++) push(`${String(offsets[id]).padStart(10, "0")} 00000 n \n`);
  push(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`);
  return new Blob(parts as BlobPart[], { type: "application/pdf" });
}

export async function pdfBlob(report: PdfReport): Promise<Blob> {
  return assemble(await drawPages(report));
}

export async function downloadPdf(report: PdfReport) {
  const url = URL.createObjectURL(await pdfBlob(report));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${report.file}.pdf`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
