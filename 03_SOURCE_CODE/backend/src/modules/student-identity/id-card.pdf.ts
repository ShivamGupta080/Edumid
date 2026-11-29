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
