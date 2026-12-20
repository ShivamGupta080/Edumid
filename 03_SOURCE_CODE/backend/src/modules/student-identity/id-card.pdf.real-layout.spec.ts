import { buildIdCardPdf, IdCardPdfField } from './id-card.pdf';

/**
 * OWNER AUDIT 2026-12-20 — P1-2: `GET /student/id-card/pdf` returned a 1 KB
 * TEXT SHEET (school / "STUDENT IDENTITY CARD" / Name / Adm / Class) instead of
 * the card layout the principal's proof PDF renders. The builder now emits the
 * REAL card: design band colour, photo box (or PHOTO MISSING), a scannable QR
 * and the Form Settings `show:true` field block.
 *
 * Pins: valid PDF magic, > 5 KB, the student name, the design name, the PHOTO
 * marker and valid_till all present in the (uncompressed) text layer.
 */
describe('buildIdCardPdf — real card layout (P1-2)', () => {
  const FIELDS: IdCardPdfField[] = [
    { key: 'admno', label: 'Admission No', value: 'DEMOADM001' },
    { key: 'name', label: 'Student Name', value: 'Aarav Sharma' },
    { key: 'cls', label: 'Class', value: 'Class 10-A' },
    { key: 'rollNo', label: 'Roll No', value: '1' },
    { key: 'gender', label: 'Gender', value: 'Male' },
    { key: 'dob', label: 'Date of Birth', value: '15/05/2014' },
    { key: 'blood', label: 'Blood Group', value: 'O+' },
    { key: 'father', label: 'Father Name', value: 'Rajesh Sharma' },
    { key: 'mother', label: 'Mother Name', value: 'Neha Sharma' },
    { key: 'pphone', label: 'Parent Phone', value: '9876500004' },
    { key: 'mother_mobile', label: 'Mother Mobile', value: '9876500005' },
    { key: 'address', label: 'Address', value: '12 MG Road, Pune' },
    { key: 'religion', label: 'Religion', value: 'Hindu' },
    { key: 'caste', label: 'Caste', value: 'General' },
    { key: 'subcaste', label: 'Sub Caste', value: '—' },
    { key: 'session', label: 'Session', value: '2026-27' },
    { key: 'house', label: 'House', value: 'Red' },
    { key: 'busRoute', label: 'Bus Route', value: 'Route 5' },
    { key: 'busNo', label: 'Bus No', value: 'KL-01' },
    { key: 'transport', label: 'Transport', value: 'Van' },
    { key: 'board', label: 'Boarding', value: 'Day' },
    { key: 'rfid', label: 'RFID', value: 'RF-1' },
    { key: 'email', label: 'Email', value: null },
    { key: 'aadhaar', label: 'Aadhaar', value: null },
  ];

  const build = () => buildIdCardPdf({
    institution: 'Sunrise Public School',
    name: 'Aarav Sharma',
    admissionNo: 'DEMOADM001',
    classLabel: 'Class 10-A',
    validTill: '31 Mar 2027',
    designName: 'Navy Gold Classic',
    designColor: '#1A237E',
    fields: FIELDS,
    photo: null,
    qrData: '/api/verify-card/eyJzaWQiOiJhYmMifQ.sig',
  });

  it('is a valid PDF with the real card layout, not a text sheet', () => {
    const pdf = build();
    const text = pdf.toString('latin1');

    expect(text.slice(0, 8)).toBe('%PDF-1.4');
    expect(pdf.length).toBeGreaterThan(5000);

    // the student + the design the card is composed from
    expect(text).toContain('Aarav Sharma');
    expect(text).toContain('Design: Navy Gold Classic');
    // the photo box marker (no approved photo → honest PHOTO / MISSING)
    expect(text).toContain('PHOTO');
    expect(text).toContain('MISSING');
    // validity + the watermark (§15.4)
    expect(text).toContain('Valid Till: 31 Mar 2027');
    expect(text).toContain('Digital Copy - For Verification Only');
    // the Form Settings data block is on the page
    expect(text).toContain('Father Name: Rajesh Sharma');
    expect(text).toContain('Address: 12 MG Road, Pune');
    // a blank optional field renders an honest dash, never a made-up value
    expect(text).toContain('Aadhaar: -');
    // the design band is drawn in the design colour
    expect(text).toContain('0.102 0.137 0.494 rg');
  });

  it('draws a real QR matrix for the verification link (never a fake box)', () => {
    const text = build().toString('latin1');
    // the QR is drawn as many filled squares — a text-only sheet has none
    const rects = (text.match(/ re\n/g) ?? []).length;
    expect(rects).toBeGreaterThan(50);
    expect(text).toContain('Scan to verify');
  });

  it('a non-JPEG photo falls back to the PHOTO MISSING box (no broken image)', () => {
    const text = buildIdCardPdf({
      institution: 'Sunrise Public School',
      name: 'Aarav Sharma',
      admissionNo: 'DEMOADM001',
      classLabel: 'Class 10-A',
      validTill: '',
      photo: Buffer.from('not-a-jpeg'),
      qrData: null,
    }).toString('latin1');
    expect(text).toContain('PHOTO');
    expect(text).toContain('Valid Till: -');
  });
});
