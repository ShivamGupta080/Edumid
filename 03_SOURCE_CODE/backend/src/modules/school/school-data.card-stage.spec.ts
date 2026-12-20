import { Pool } from 'pg';
import { SchoolDataService } from './school-data.service';

/**
 * Per-student ID-card stage (C28 honest) — `students()` roster must expose
 * cardStage from REAL sources only:
 *   • dataComplete      — core card fields present (name + roll + admission)
 *   • photoUploaded     — an approved photo_asset matched to the student
 *   • sentForPrinting   — students.print_release_status = 'sent'
 *   • proofApproved     — DERIVED (Phase 2): a locked/printed design proof
 *                         revision for the class's project (real source)
 *   • deliveredToSchool     — DERIVED (G2): the class project's print order
 *                             shipment delivered (real source)
 *   • schoolReceiptConfirmed — DERIVED (G2): receipt acknowledgement by the
 *                             school (confirm_full/confirm_partial/distribute
 *                             /receipt row) — DISTINCT from delivery, real source
 * productionCompleted has no per-student source → absent, never fabricated.
 */
describe('SchoolDataService — per-student card stage (C28)', () => {
  let service: SchoolDataService;
  let pool: { query: jest.Mock };

  const principal = { sub: 'u-p', role: 'school_admin', vendor: null, client: 'c1' } as any;

  beforeEach(() => {
    pool = { query: jest.fn() };
    pool.query.mockImplementation((sql: string) => {
      if (sql.includes('LEFT JOIN classes c')) {
        return Promise.resolve({
          rows: [
            {
              id: 's1', admission_no: 'A1', full_name: 'Rahul Kumar', roll_no: 3,
              status: 'active', class_id: 'cls1', class_name: 'Class 1st',
              print_release_status: 'sent', gender: 'M', guardian: 'G', blood_group: 'B+',
              photo_uploaded: true, proof_approved: true,
              photo_url: 'uploads/p1.png', photo_asset_key: 'ph-1',
              delivered_to_school: true, school_receipt_confirmed: true,
            },
            {
              id: 's2', admission_no: 'A2', full_name: 'Meena Devi', roll_no: null,
              status: 'active', class_id: null, class_name: null,
              print_release_status: 'not_sent', gender: '', guardian: '', blood_group: '',
              photo_uploaded: false, proof_approved: false,
              delivered_to_school: true, school_receipt_confirmed: false,
            },
          ],
        });
      }
      return Promise.resolve({ rows: [], rowCount: 0 });
    });
    service = new SchoolDataService(pool as unknown as Pool);
    (service as any).resolveReadCampuses = jest.fn().mockResolvedValue(['c1']);
    (service as any).campusFilter = jest.fn().mockReturnValue({ clause: '', params: ['c1'] });
  });

  it('exposes honest per-student cardStage from real sources', async () => {
    const r = await service.students(principal, false);
    const [a, b] = r.data as Array<{ cardStage: Record<string, unknown> }>;

    // s1: data complete, photo approved, released, proof locked,
    //     delivered AND receipt confirmed.
    expect(a.cardStage).toEqual({
      dataComplete: true,
      photoUploaded: true,
      // Owner ruling 2026-12-20 — the live photo link travels with the row
      // (`?v=<photoId>` cache-bust), so an upload is visible immediately.
      photoUrl: expect.stringContaining('/media/photos/p1.png?v=ph-1'),
      sentForPrinting: true,
      proofApproved: true,
      deliveredToSchool: true,
      schoolReceiptConfirmed: true,
    });
    // s2: roll_no missing → data incomplete; no photo; not released; no proof;
    //     delivered to school but NOT yet receipt-confirmed (G2 distinct states).
    expect(b.cardStage).toEqual({
      dataComplete: false,
      photoUploaded: false,
      photoUrl: null,
      sentForPrinting: false,
      proofApproved: false,
      deliveredToSchool: true,
      schoolReceiptConfirmed: false,
    });
  });

  it('derives proof & delivery & receipt per student, never fabricates production (C28)', async () => {
    const r = await service.students(principal, false);
    const row = (r.data as Array<{ cardStage: Record<string, unknown> }>)[0];
    // Phase 2 + G2: proof, delivered and receipt are present and boolean
    // (derived from real class→project sources — design_proof_revisions +
    // shipments + delivery_receipts).
    expect(typeof row.cardStage.proofApproved).toBe('boolean');
    expect(typeof row.cardStage.deliveredToSchool).toBe('boolean');
    expect(typeof row.cardStage.schoolReceiptConfirmed).toBe('boolean');
    // No per-student production source → key is absent, never invented.
    expect(row.cardStage).not.toHaveProperty('productionCompleted');
  });

  it('G7: derivation SQL scopes single-student shipments to that student only', async () => {
    await service.students(principal, false);
    // The students() roster query must scope shipments by student: a batch /
    // client shipment (student_id NULL) covers the whole class, while a
    // single-student shipment (student_id = s.id) covers only that student.
    const rosterSql = pool.query.mock.calls
      .map((c) => String(c[0]))
      .find((s) => s.includes('LEFT JOIN classes c'));
    expect(rosterSql).toBeDefined();
    const g7 = '(sh.student_id IS NULL OR sh.student_id = s.id)';
    // Appears in BOTH the delivered_to_school and school_receipt_confirmed
    // EXISTS subqueries (2 occurrences in the students() query).
    expect(rosterSql!.split(g7).length - 1).toBe(2);
  });
});
