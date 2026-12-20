import QRCode from 'qrcode';

/**
 * Minimal dependency-free PDF writer for the student ID-card "Digital Copy".
 * PRS §15.4: front with institution seal + a dynamic watermark such as
 * "Digital Copy - For Verification Only". No PDF library is bundled, so we
 * emit a small, valid, UNCOMPRESSED single-page PDF (Helvetica) — the text
 * stays greppable in the stream, which the e2e test asserts on.
 */

/** Escape a string for a PDF literal string + keep it ASCII (WinAnsi-safe). */
function pdfText(s: string): string {
  return String(s ?? '')
    .replace(/[^\x20-\x7E]/g, '?') // non-ASCII (e.g. Devanagari) → placeholder
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

/** Rough Helvetica width factor (avg glyph ~0.5em) → centre a string. */
function centre(text: string, size: number, pageWidth: number): number {
  const w = String(text).length * size * 0.5;
  return Math.max(40, (pageWidth - w) / 2);
}

export interface IdCardPdfField {
  /** Form Settings key (the card header already draws admno/name/cls/rollNo). */
  key?: string;
  label: string;
  value: string | null;
}

export interface IdCardPdfFields {
  institution: string;
  name: string;
  admissionNo: string;
  classLabel: string;
  validTill: string;
  watermark?: string;
  /** The design the card is composed from — its name is printed under the header. */
  designName?: string | null;
  /** The design's background colour (#RRGGBB) — drives the band + frame colour. */
  designColor?: string | null;
  /** The Form Settings `show:true` fields (label + value) — the card data block. */
  fields?: IdCardPdfField[];
  /** An embeddable JPEG (DCTDecode); null → the honest "PHOTO MISSING" box. */
  photo?: Buffer | null;
  /** The card's verification link — rendered as a REAL QR matrix. */
  qrData?: string | null;
}

const PAGE_W = 595; // A4 @72dpi
const PAGE_H = 842;
const DEFAULT_BAND = '#1A237E';

/** '#RRGGBB' → [r,g,b] in 0..1 (falls back to the default band colour). */
function rgbOf(hex: string | null | undefined): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex ?? '').trim());
  const n = parseInt(m ? m[1] : DEFAULT_BAND.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function rgbOp(rgb: [number, number, number]): string {
  return rgb.map((v) => v.toFixed(3)).join(' ');
}

function fillRect(x: number, y: number, w: number, h: number, rgb: [number, number, number]): string {
  return `${rgbOp(rgb)} rg\n${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re\nf`;
}

function strokeRect(
  x: number, y: number, w: number, h: number, rgb: [number, number, number], lineWidth = 1,
): string {
  return `${rgbOp(rgb)} RG\n${lineWidth} w\n${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re\nS`;
}

/** One self-contained text object (BT…ET) at an absolute position. */
function textOp(
  s: string, size: number, x: number, y: number, rgb: [number, number, number] = [0, 0, 0],
): string {
  return `BT\n${rgbOp(rgb)} rg\n/F1 ${size} Tf\n1 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)} Tm\n(${pdfText(s)}) Tj\nET`;
}

/** A REAL QR matrix (qrcode's synchronous `create`) drawn as filled squares. */
function qrMatrixOps(data: string, x: number, y: number, size: number): string[] {
  const qr = QRCode.create(String(data), { errorCorrectionLevel: 'M', margin: 0 });
  const n = qr.modules.size;
  const cell = size / n;
  const ops: string[] = ['0 g'];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (!qr.modules.data[r * n + c]) continue;
      // PDF's origin is bottom-left; QR rows run top-down → flip.
      ops.push(
        `${(x + c * cell).toFixed(2)} ${(y + (n - 1 - r) * cell).toFixed(2)} `
        + `${cell.toFixed(2)} ${cell.toFixed(2)} re`,
      );
    }
  }
  ops.push('f');
  return ops;
}

/** JPEG dimensions from the SOF marker (null when the buffer is not a JPEG). */
function jpegSize(buf: Buffer): { w: number; h: number } | null {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xff) { i += 1; continue; }
    const marker = buf[i + 1];
    const len = buf.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
    }
    i += 2 + len;
  }
  return null;
}

/**
 * Build the student's "Digital Copy" as a REAL ID-card page (PRS §15.4):
 * the design band colour, the photo box (or an honest PHOTO MISSING box), a
 * scannable QR of the verification link, and the Form Settings `show:true`
 * fields laid out two-column — the same data the in-app card preview renders.
 * The stream stays uncompressed so the text layer is greppable, and the writer
 * stays dependency-light/synchronous (acceptance §8.1: 10k PDFs < 8s).
 */
export function buildIdCardPdf(f: IdCardPdfFields): Buffer {
  const watermark = f.watermark || 'Digital Copy - For Verification Only';
  const band = rgbOf(f.designColor);
  const white: [number, number, number] = [1, 1, 1];
  const grey: [number, number, number] = [0.35, 0.35, 0.35];
  const ops: string[] = [];

  // ── header: institution + the design name + the watermark ──────────────
  ops.push(textOp(f.institution, 16, centre(f.institution, 16, PAGE_W), 786));
  const sub = [f.designName ? `Design: ${f.designName}` : null, watermark]
    .filter(Boolean)
    .join('   |   ');
  ops.push(textOp(sub, 9, centre(sub, 9, PAGE_W), 768, grey));

  // ── the card itself: frame + design band ──────────────────────────────
  ops.push(strokeRect(40, 575, 515, 178, band, 1.6));
  ops.push(fillRect(40, 723, 515, 30, band));
  ops.push(textOp('STUDENT IDENTITY CARD', 11, 54, 733, white));

  // ── photo box: embedded JPEG, else the honest PHOTO MISSING box ───────
  const img = f.photo ? jpegSize(f.photo) : null;
  const PHOTO_X = 56;
  const PHOTO_Y = 598;
  const PHOTO_W = 76;
  const PHOTO_H = 96;
  if (img && f.photo) {
    ops.push(`q\n${PHOTO_W} 0 0 ${PHOTO_H} ${PHOTO_X} ${PHOTO_Y} cm\n/Im0 Do\nQ`);
  } else {
    ops.push(strokeRect(PHOTO_X, PHOTO_Y, PHOTO_W, PHOTO_H, grey, 1));
    ops.push(textOp('PHOTO', 8, PHOTO_X + 14, PHOTO_Y + 50, grey));
    ops.push(textOp('MISSING', 7, PHOTO_X + 12, PHOTO_Y + 38, grey));
  }

  // ── the card's identity block ─────────────────────────────────────────
  const tx = 145;
  ops.push(textOp(f.name, 13, tx, 700, band));
  ops.push(textOp(`Admission No: ${f.admissionNo || '-'}`, 9, tx, 682));
  ops.push(textOp(`Class: ${f.classLabel || '-'}`, 9, tx, 668));
  ops.push(textOp(`Valid Till: ${f.validTill || '-'}`, 9, tx, 654));

  // ── QR: a real matrix of the verification link ────────────────────────
  const qrData = f.qrData ? String(f.qrData) : '';
  if (qrData) {
    try {
      const QR_X = 470;
      const QR_Y = 586;
      ops.push(...qrMatrixOps(qrData, QR_X, QR_Y, 74));
      ops.push(textOp('Scan to verify', 6.5, QR_X - 4, QR_Y - 10, grey));
    } catch { /* un-encodable data → no QR (never a fake one) */ }
  }

  // ── data block: the Form Settings show:true fields, two columns ───────
  const drawn = new Set(['admno', 'name', 'cls', 'rollNo', 'photo']);
  const list = (f.fields ?? []).filter((x) => !x.key || !drawn.has(x.key));
  const perCol = Math.ceil(list.length / 2) || 1;
  list.forEach((x, i) => {
    const col = i < perCol ? 0 : 1;
    const row = i % perCol;
    const x0 = col === 0 ? 48 : 310;
    const y0 = 545 - row * 13;
    const raw = x.value === null || x.value === undefined ? '' : String(x.value);
    ops.push(textOp(`${x.label}: ${raw.trim() === '' ? '-' : raw}`, 8, x0, y0));
  });

  ops.push(textOp(
    `Generated ${new Date().toISOString().slice(0, 10)}  ·  ${watermark}`,
    7, 40, 60, grey,
  ));

  const content = ops.join('\n');
  const objects: string[] = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] `
      + `/Resources << /Font << /F1 5 0 R >>${img ? ' /XObject << /Im0 6 0 R >>' : ''} >> `
      + `/Contents 4 0 R >>`,
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  if (img && f.photo) {
    objects.push(
      `<< /Type /XObject /Subtype /Image /Width ${img.w} /Height ${img.h} `
        + `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode `
        + `/Length ${f.photo.length} >>\nstream\n${f.photo.toString('latin1')}\nendstream`,
    );
  }
  return writePdf(objects);
}

/** Assemble a multi-object PDF from body strings (shared xref writer). */
function writePdf(objects: string[]): Buffer {
  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) pdf += `${String(off).padStart(10, '0')} 00000 n \n`;
  pdf +=
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\n` +
    `startxref\n${xrefStart}\n%%EOF`;
  return Buffer.from(pdf, 'latin1');
}

export interface IdCardBatchCard {
  name: string;
  admissionNo: string;
  classLabel: string;
  rollNo: string;
  validTill: string;
}

export interface IdCardBatchFields {
  institution: string;
  className?: string;
  cards: IdCardBatchCard[];
  watermark?: string;
}

/** Card grid geometry (2×2 per A4 page). */
const GRID_COLS = 2;
const GRID_ROWS = 2;
const CARD_W = 252;
const CARD_H = 190;
const CARD_GAP_X = 10;
const CARD_GAP_Y = 10;
const MARGIN = 30;
const HEADER_TOP = 800;
const CARDS_TOP = 726;

function rect(x: number, y: number, w: number, h: number): string {
  return `0.45 g\n0.45 0.45 0.45 RG\n${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re\nS`;
}

function textAt(s: string, size: number, x: number, y: number, grey = false): string {
  const g = grey ? '0.55 g' : '0 g';
  return `${g}\n/F1 ${size} Tf\n1 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)} Tm\n(${pdfText(s)}) Tj`;
}

/** One card's text block inside its grid cell (top-left at bx,by). */
function cardBlock(c: IdCardBatchCard, bx: number, by: number): string {
  const ops: string[] = [rect(bx, by - CARD_H, CARD_W, CARD_H)];
  const tx = bx + 14;
  ops.push(textAt(c.name, 12, tx, by - 26));
  ops.push(textAt(`Admission No: ${c.admissionNo}`, 9, tx, by - 50));
  ops.push(textAt(`Class: ${c.classLabel}`, 9, tx, by - 72));
  ops.push(textAt(`Roll No: ${c.rollNo}`, 9, tx, by - 94));
  ops.push(textAt(`Valid Till: ${c.validTill}`, 9, tx, by - 116));
  return ops.join('\n');
}

/**
 * Build a PROOF-READING batch PDF: one card per student, laid out 2×2 per
 * A4 page, with a class header + watermark on every page.
 */
export function buildIdCardBatchPdf(f: IdCardBatchFields): Buffer {
  const watermark = f.watermark || 'PROOF COPY - For Verification Only';
  const className = f.className ? `Class: ${f.className}` : '';
  const perPage = GRID_COLS * GRID_ROWS;
  const totalPages = Math.max(1, Math.ceil(f.cards.length / perPage));

  const contents: string[] = [];
  for (let pi = 0; pi < totalPages; pi++) {
    const ops: string[] = ['BT', '/F1 10 Tf', '0 0 0 RG'];
    const ix = centre(f.institution, 15, PAGE_W).toFixed(1);
    ops.push(textAt(f.institution, 15, Number(ix), HEADER_TOP));
    const wx = centre(watermark, 10, PAGE_W).toFixed(1);
    ops.push(textAt(watermark, 10, Number(wx), HEADER_TOP - 20, true));
    if (className) {
      const cx = centre(className, 11, PAGE_W).toFixed(1);
      ops.push(textAt(className, 11, Number(cx), HEADER_TOP - 40));
    }
    for (let k = 0; k < perPage; k++) {
      const idx = pi * perPage + k;
      if (idx >= f.cards.length) break;
      const col = k % GRID_COLS;
      const row = Math.floor(k / GRID_COLS);
      const bx = MARGIN + col * (CARD_W + CARD_GAP_X);
      const by = CARDS_TOP - row * (CARD_H + CARD_GAP_Y);
      ops.push(cardBlock(f.cards[idx], bx, by));
    }
    ops.push('ET');
    contents.push(ops.join('\n'));
  }

  const fontObj = 3 + 2 * totalPages;
  const objects: string[] = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${Array.from({ length: totalPages }, (_, i) => `${3 + 2 * i} 0 R`).join(' ')}] /Count ${totalPages} >>`,
  ];
  for (let i = 0; i < totalPages; i++) {
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 ${fontObj} 0 R >> >> /Contents ${4 + 2 * i} 0 R >>`,
    );
    objects.push(`<< /Length ${contents[i].length} >>\nstream\n${contents[i]}\nendstream`);
  }
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  return writePdf(objects);
}

export interface IdCardSection {
  className?: string;
  cards: IdCardBatchCard[];
}

export interface IdCardClassesFields {
  institution: string;
  sections: IdCardSection[];
  watermark?: string;
}

/**
 * Build a CLASS-WISE proof-reading PDF: each class section starts on a fresh
 * page (its own header), cards laid out 2×2. Principal's "all classes,
 * class-wise" download.
 */
export function buildIdCardClassesPdf(f: IdCardClassesFields): Buffer {
  const watermark = f.watermark || 'PROOF COPY - For Verification Only';
  const perPage = GRID_COLS * GRID_ROWS;
  // Flatten sections into pages; each section's cards fill whole pages (a
  // class may span multiple pages, next class starts on a new page).
  const pagePlan: Array<{ className?: string; cards: IdCardBatchCard[] }> = [];
  for (const s of f.sections) {
    if (!s.cards.length) continue;
    const n = Math.ceil(s.cards.length / perPage);
    for (let i = 0; i < n; i++) {
      pagePlan.push({
        className: s.className,
        cards: s.cards.slice(i * perPage, (i + 1) * perPage),
      });
    }
  }
  const totalPages = Math.max(1, pagePlan.length);

  const contents: string[] = [];
  for (let pi = 0; pi < totalPages; pi++) {
    const page = pagePlan[pi];
    const ops: string[] = ['BT', '/F1 10 Tf', '0 0 0 RG'];
    const ix = centre(f.institution, 15, PAGE_W).toFixed(1);
    ops.push(textAt(f.institution, 15, Number(ix), HEADER_TOP));
    const wx = centre(watermark, 10, PAGE_W).toFixed(1);
    ops.push(textAt(watermark, 10, Number(wx), HEADER_TOP - 20, true));
    if (page.className) {
      const cx = centre(`Class: ${page.className}`, 11, PAGE_W).toFixed(1);
      ops.push(textAt(`Class: ${page.className}`, 11, Number(cx), HEADER_TOP - 40));
    }
    page.cards.forEach((c, k) => {
      const col = k % GRID_COLS;
      const row = Math.floor(k / GRID_COLS);
      const bx = MARGIN + col * (CARD_W + CARD_GAP_X);
      const by = CARDS_TOP - row * (CARD_H + CARD_GAP_Y);
      ops.push(cardBlock(c, bx, by));
    });
    ops.push('ET');
    contents.push(ops.join('\n'));
  }

  const fontObj = 3 + 2 * totalPages;
  const objects: string[] = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${Array.from({ length: totalPages }, (_, i) => `${3 + 2 * i} 0 R`).join(' ')}] /Count ${totalPages} >>`,
  ];
  for (let i = 0; i < totalPages; i++) {
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 ${fontObj} 0 R >> >> /Contents ${4 + 2 * i} 0 R >>`,
    );
    objects.push(`<< /Length ${contents[i].length} >>\nstream\n${contents[i]}\nendstream`);
  }
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  return writePdf(objects);
}
