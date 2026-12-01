import { buildIdCardPdf } from './id-card.pdf';

// Acceptance criterion §8.1: PDF generation under 8 seconds for 10,000 records.
// Each student's Digital Copy is one single-page PDF built by buildIdCardPdf.
describe('id-card PDF benchmark (acceptance §8.1: 10k records < 8s)', () => {
  it('builds 10,000 card PDFs in under 8 seconds', () => {
    const N = 10000;
    const start = process.hrtime.bigint();
    let bytes = 0;
    for (let i = 0; i < N; i++) {
      const buf = buildIdCardPdf({
        institution: 'Sunrise Public School',
        name: `Student ${i}`,
        admissionNo: `ADM-${i.toString().padStart(6, '0')}`,
        classLabel: '10-A',
        validTill: '31 Mar 2027',
      });
      bytes += buf.length;
    }
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    // eslint-disable-next-line no-console
    console.log(`[bench] ${N} card PDFs in ${ms.toFixed(1)} ms (${(bytes / 1024 / 1024).toFixed(1)} MiB)`);
    expect(ms).toBeLessThan(8000);
  });
});
