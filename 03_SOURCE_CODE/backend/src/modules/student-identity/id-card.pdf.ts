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

export interface IdCardPdfFields {
  institution: string;
  name: string;
  admissionNo: string;
  classLabel: string;
  validTill: string;
  watermark?: string;
}

const PAGE_W = 595; // A4 @72dpi
const PAGE_H = 842;

/** Build a valid single-page PDF (Buffer) with a centred watermark + fields. */
export function buildIdCardPdf(f: IdCardPdfFields): Buffer {
  const watermark = f.watermark || 'Digital Copy - For Verification Only';
  const lines: Array<{ text: string; size: number; y: number; grey: boolean }> = [
    { text: pdfText(f.institution), size: 16, y: 720, grey: false },
    { text: 'STUDENT IDENTITY CARD', size: 11, y: 696, grey: true },
    { text: `Name: ${pdfText(f.name)}`, size: 13, y: 640, grey: false },
    { text: `Admission No: ${pdfText(f.admissionNo)}`, size: 12, y: 615, grey: false },
    { text: `Class: ${pdfText(f.classLabel)}`, size: 12, y: 590, grey: false },
    { text: `Valid Till: ${pdfText(f.validTill)}`, size: 12, y: 565, grey: false },
    { text: pdfText(watermark), size: 14, y: 470, grey: true },
  ];

  const content =
    'BT\n' +
    '/F1 12 Tf\n' +
    '0 0 0 RG\n' +
    lines
      .map((l) => {
        const x = centre(l.text, l.size, PAGE_W).toFixed(1);
        const g = l.grey ? '0.55 g' : '0 g';
        return `${g}\n/${l.grey ? 'F1' : 'F1'} ${l.size} Tf\n1 0 0 1 ${x} ${l.y} Tm\n(${l.text}) Tj`;
      })
      .join('\n') +
    '\nET';

  const objects: string[] = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>`,
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];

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
