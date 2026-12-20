import { Pool } from 'pg';
import * as fs from 'fs';
import * as path from 'path';
import { SchoolDataService } from './school-data.service';
import { PhotoProcessingWorker } from '../queue/photo-processing.worker';

/**
 * OWNER RULING 2026-12-20 — photo upload with NO review gate + tenant-wide +
 * a real processing queue.
 *
 *  "jab teacher photo upload karega to wo usko turant dikhegi koi review gate
 *   nahi; agar principal se photo allowed hai to parent upload karega to wo bhi
 *   turant dikhegi; same photo kahi se bhi upload ho across the tenant visible
 *   hogi; upload ke baad queue me jayegi aur crop + beautification + background
 *   removal ke baad profile me self update ho jayegi with new link."
 *
 * Unit-only (mock pool, no live DB). The WORKER tests exercise the REAL sharp
 * pipeline on a tiny generated PNG (background removal is forced OFF so the
 * spec stays fast; the ONNX path is probed separately in `_probe_bg2.js`).
 */

type Row = Record<string, any>;

function mockPool(handlers: Array<(sql: string, params: any[]) => Row[] | undefined>) {
  const calls: Array<{ sql: string; params: any[] }> = [];
  const query = jest.fn(async (sql: string, params: any[] = []) => {
    calls.push({ sql, params });
    for (const h of handlers) {
      const rows = h(sql, params);
      if (rows !== undefined) return { rows, rowCount: rows.length };
    }
    if (sql.includes('FROM roles WHERE key')) return { rows: [{ id: 'role-student' }], rowCount: 1 };
    if (sql.includes('SELECT user_id FROM students')) return { rows: [{ user_id: null }], rowCount: 1 };
    return { rows: [], rowCount: 0 };
  });
  return { query, calls } as any;
}

const SID = '11111111-1111-4111-8111-111111111111';
const teacher = { sub: 't1', role: 'teacher', vendor: null, client: 'c1' } as any;
const parent = { sub: 'pa1', role: 'parent', vendor: null, client: 'c1' } as any;
const student = { sub: 'st1', role: 'student', vendor: null, client: 'c1' } as any;

describe('OWNER RULE 2026-12-20 — photo upload, no review gate', () => {
  let captured: Array<{ sql: string; params: any[] }>;
  let settingEnabled: boolean;

  beforeEach(() => {
    captured = [];
    settingEnabled = true;
  });

  /** A pool mock that answers the photo-upload round trip. */
  function uploadPool() {
    return mockPool([
      (sql) => {
        if (sql.includes('FROM settings')) return [{ value: { enabled: settingEnabled } }];
        return undefined;
      },
      (sql) => {
        if (sql.includes('FROM students WHERE id = $1')) return [{ id: SID, admission_no: 'A1', client_id: 'c1', class_id: 'cls1' }];
        return undefined;
      },
      (sql) => {
        if (sql.includes('JOIN users u ON u.id = $3')) return [{ one: 1 }]; // own-record / ward gate
        return undefined;
      },
      (sql, params) => {
        if (sql.includes('INSERT INTO photo_assets')) {
          captured.push({ sql, params });
          return [{ id: 'ph-1', original_url: 'uploads/a.png', match_key: 'A1', review_status: 'approved', version: 1 }];
        }
        return undefined;
      },
      (sql, params) => {
        if (sql.includes('UPDATE students SET photo_asset_id')) {
          captured.push({ sql, params });
          return [];
        }
        return undefined;
      },
      (sql, params) => {
        if (sql.includes('INSERT INTO photo_jobs')) {
          captured.push({ sql, params });
          return [{ id: 'job-1' }];
        }
        return undefined;
      },
      (sql) => {
        if (sql.includes('INSERT INTO card_events')) return [];
        return undefined;
      },
      (sql) => {
        if (sql.includes('FROM user_classes')) return [{ one: 1 }]; // teacher own-class
        return undefined;
      },
    ]);
  }

  it('a TEACHER upload: 201, reviewStatus approved, profile link set + job queued in ONE request', async () => {
    const pool = uploadPool();
    const svc = new SchoolDataService(pool as unknown as Pool);
    (svc as any).resolveClient = jest.fn().mockResolvedValue('c1');
    (svc as any).saveUpload = jest.fn().mockReturnValue('uploads/a.png');
    const r = await svc.uploadOwnStudentPhoto(teacher, SID, {
      data_base64: Buffer.from('x').toString('base64'), mime: 'image/png', filename: 'a.png',
    } as any);
    expect(r.data.id).toBe('ph-1');
    expect(r.data.reviewStatus).toBe('approved');
    expect(r.data.review_status).toBe('approved');
    expect(r.data.processing).toBe(true);
    expect(r.data.jobId).toBe('job-1');
    expect(r.data.url).toContain('/media/photos/a.png?v=ph-1');
    // profile photo set in the SAME request
    const upd = captured.find((c) => c.sql.includes('UPDATE students SET photo_asset_id'));
    expect(upd).toBeTruthy();
    expect(upd!.params[1]).toBe('ph-1');
    // processing job queued
    const job = captured.find((c) => c.sql.includes('INSERT INTO photo_jobs'));
    expect(job).toBeTruthy();
    expect(job!.params[0]).toBe('ph-1');
    expect(job!.sql).toContain("'queued'");
    // the asset insert itself: review_status approved (no review gate)
    const ins = captured.find((c) => c.sql.includes('INSERT INTO photo_assets'));
    expect(ins!.sql).toContain("'approved'");
  });

  it('a TEACHER upload with an EMPTY body → 400 FILE_REQUIRED (not a 500)', async () => {
    const svc = new SchoolDataService(mockPool([]) as unknown as Pool);
    (svc as any).resolveClient = jest.fn().mockResolvedValue('c1');
    await expect(svc.uploadOwnStudentPhoto(teacher, SID, {} as any))
      .rejects.toMatchObject({ status: 400, response: { code: 'FILE_REQUIRED' } });
  });

  it('parent upload: gate OFF → 403 PHOTO_UPLOAD_DISABLED; gate ON → 201 approved', async () => {
    settingEnabled = false;
    const off = mockPool([(sql) => (sql.includes('FROM settings') ? [{ value: { enabled: false } }] : undefined)]);
    const s1 = new SchoolDataService(off as unknown as Pool);
    (s1 as any).resolveClient = jest.fn().mockResolvedValue('c1');
    await expect(s1.uploadOwnStudentPhoto(parent, SID, { data_base64: 'aGk=', mime: 'image/png', filename: 'a.png' } as any))
      .rejects.toMatchObject({ status: 403, response: { code: 'PHOTO_UPLOAD_DISABLED' } });

    settingEnabled = true;
    const pool = uploadPool();
    const svc = new SchoolDataService(pool as unknown as Pool);
    (svc as any).resolveClient = jest.fn().mockResolvedValue('c1');
    (svc as any).saveUpload = jest.fn().mockReturnValue('uploads/a.png');
    const r = await svc.uploadOwnStudentPhoto(parent, SID, { data_base64: 'aGk=', mime: 'image/png', filename: 'a.png' } as any);
    expect(r.data.reviewStatus).toBe('approved');
    expect(r.data.processing).toBe(true);
  });

  it('a SCHOOL role (teacher/staff) upload is ALLOWED even when the D8 channel is OFF (owner: school-side always allowed)', async () => {
    settingEnabled = false;
    const pool = uploadPool();
    const svc = new SchoolDataService(pool as unknown as Pool);
    (svc as any).resolveClient = jest.fn().mockResolvedValue('c1');
    (svc as any).saveUpload = jest.fn().mockReturnValue('uploads/a.png');
    const r = await svc.uploadOwnStudentPhoto(teacher, SID, { data_base64: 'aGk=', mime: 'image/png', filename: 'a.png' } as any);
    expect(r.data.reviewStatus).toBe('approved');
  });

  it('the roster row carries photoUploaded TRUE + photoUrl once an approved asset exists', async () => {
    const pool = mockPool([
      (sql) => {
        if (sql.includes('FROM students s')) {
          return [{
            id: SID, admission_no: 'A1', full_name: 'Aarav', roll_no: 1, gender: 'M',
            guardian: null, blood_group: null, religion: null, caste: null, subcaste: null,
            boarding: null, house: null, custom_fields: {}, status: 'active',
            class_id: 'cls1', class_name: '10-A', user_id: null, profile_locked_at: null,
            reprint_count: 0, is_reprinted: false, print_release_status: 'not_sent',
            created_at: new Date(), sent_for_printing_at: null, verified_at: null,
            photo_uploaded: true, photo_url: 'uploads/p.png', photo_asset_key: 'ph-1',
            proof_approved: false, delivered_to_school: false, school_receipt_confirmed: false,
            project_id: null, project_name: null, father_name: null, mother_name: null,
            dob: null, parent_mobile: null, address: null, phone: null,
          }];
        }
        return undefined;
      },
    ]);
    const svc = new SchoolDataService(pool as unknown as Pool);
    (svc as any).resolveClient = jest.fn().mockResolvedValue('c1');
    const r = await svc.students({ sub: 'pr1', role: 'school_admin', vendor: null, client: 'c1' } as any, false, false);
    const row = r.data[0];
    expect(row.cardStage.photoUploaded).toBe(true);
    expect(row.cardStage.photoUrl).toContain('/media/photos/p.png?v=ph-1');
  });

  it('GET /school/students/:id/photo-jobs returns the job rows (status/original/processed/error)', async () => {
    const pool = mockPool([
      (sql) => {
        if (sql.includes('FROM students\n')) return [{ id: SID, class_id: 'cls1' }];
        if (sql.includes('SELECT id, class_id FROM students')) return [{ id: SID, class_id: 'cls1' }];
        if (sql.includes('FROM photo_jobs pj')) {
          return [{
            id: 'job-1', status: 'success', attempts: 1, duration_ms: 1200,
            processed_url: 'uploads/out.png', error: null,
            meta: { bg_removed: true, note: 'cropped + beautified + background removed' },
            created_at: new Date(), updated_at: new Date(),
            original_url: 'uploads/a.png', asset_processed_url: 'uploads/out.png', version: 2,
          }];
        }
        return undefined;
      },
    ]);
    const svc = new SchoolDataService(pool as unknown as Pool);
    (svc as any).resolveClient = jest.fn().mockResolvedValue('c1');
    const r = await svc.listPhotoJobs({ sub: 'pr1', role: 'school_admin', vendor: null, client: 'c1' } as any, SID);
    expect(r.data[0].status).toBe('success');
    expect(r.data[0].originalUrl).toContain('/media/photos/a.png');
    expect(r.data[0].processedUrl).toContain('/media/photos/out.png?v=2');
    expect(r.data[0].bgRemoved).toBe(true);
    expect(r.data[0].note).toContain('background removed');
  });
});

describe('OWNER RULE 2026-12-20 — the in-process photo processing worker', () => {
  const PNG_W = 120;
  const PNG_H = 160;
  let pngPath: string;
  let worker: PhotoProcessingWorker;

  beforeAll(() => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const sharp = require('sharp');
    const dir = path.resolve(process.cwd(), 'uploads');
    fs.mkdirSync(dir, { recursive: true });
    pngPath = path.join(dir, 'worker-test-in.png');
    return sharp({
      create: {
        width: PNG_W, height: PNG_H, channels: 3,
        background: { r: 200, g: 60, b: 60 },
      },
    }).png().toFile(pngPath);
  });

  afterAll(() => {
    for (const f of fs.readdirSync(path.resolve(process.cwd(), 'uploads'))) {
      if (f.startsWith('worker-test-')) {
        try { fs.unlinkSync(path.join(path.resolve(process.cwd(), 'uploads'), f)); } catch { /* ignore */ }
      }
    }
  });

  beforeEach(() => {
    worker = new PhotoProcessingWorker({ query: jest.fn() } as unknown as Pool);
  });

  it('claim() flips a queued job to processing and increments attempts', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('UPDATE photo_jobs') ? [{ id: 'job-1', photo_id: 'ph-1', attempts: 1 }] : undefined),
    ]);
    const w = new PhotoProcessingWorker(pool as unknown as Pool);
    const job = await w.claim();
    expect(job).toEqual({ id: 'job-1', photo_id: 'ph-1', attempts: 1 });
    const claimSql = pool.calls.find((c) => c.sql.includes('UPDATE photo_jobs'))!.sql;
    expect(claimSql).toContain("'processing'");
    expect(claimSql).toContain('attempts = attempts + 1');
  });

  it('queued → processing → success: real sharp crop+beautify writes a new file, processed_url + version bump, profile URL new', async () => {
    const pool = mockPool([
      (sql) => {
        if (sql.includes('SELECT id, client_id, original_url, processed_url FROM photo_assets')) {
          return [{ id: 'ph-1', client_id: 'c1', original_url: 'uploads/worker-test-in.png', processed_url: null }];
        }
        return undefined;
      },
      (sql) => {
        if (sql.includes('UPDATE photo_assets')) return [{ version: 2 }];
        return undefined;
      },
      (sql) => {
        if (sql.includes('UPDATE students')) return [];
        return undefined;
      },
      (sql) => {
        if (sql.includes('UPDATE photo_jobs')) return [];
        return undefined;
      },
      (sql) => {
        if (sql.includes('SELECT id, client_id FROM students WHERE photo_asset_id')) return [];
        return undefined;
      },
      (sql) => {
        if (sql.includes('INSERT INTO card_events')) return [];
        return undefined;
      },
    ]);
    const w = new PhotoProcessingWorker(pool as unknown as Pool);
    const result = await w.processJob(
      { id: 'job-1', photo_id: 'ph-1', attempts: 1 },
      { backgroundRemoval: false },
    );
    expect(result.bgRemoved).toBe(false);
    expect(result.processedUrl).toMatch(/^uploads\/[0-9a-f-]+\.png$/);
    expect(result.durationMs).toBeGreaterThan(0);
    // the processed file really exists and is a real PNG (sharp wrote it)
    const abs = path.resolve(process.cwd(), result.processedUrl);
    expect(fs.existsSync(abs)).toBe(true);
    // processed_url + version bump in the DB
    const upd = pool.calls.find((c) => c.sql.includes('UPDATE photo_assets'))!;
    expect(upd.params[1]).toBe(result.processedUrl);
    // the worker also re-points the student row (profile photo = new link)
    const st = pool.calls.find((c) => c.sql.includes('UPDATE students'));
    expect(st).toBeTruthy();
    // cleanup
    try { fs.unlinkSync(abs); } catch { /* ignore */ }
  });

  it('queued → failed (attempts exhausted): status failed, processed_url left untouched (original photo stays)', async () => {
    const pool = mockPool([
      (sql) => {
        if (sql.includes('SELECT id, client_id, original_url, processed_url FROM photo_assets')) {
          return [{ id: 'ph-1', client_id: 'c1', original_url: 'uploads/does-not-exist.png', processed_url: null }];
        }
        return undefined;
      },
      (sql) => {
        if (sql.includes('UPDATE photo_jobs')) return [];
        return undefined;
      },
      (sql) => {
        if (sql.includes('UPDATE photo_assets')) return [];
        return undefined;
      },
      (sql) => {
        if (sql.includes('SELECT id, client_id FROM students WHERE photo_asset_id')) return [];
        return undefined;
      },
    ]);
    const w = new PhotoProcessingWorker(pool as unknown as Pool);
    const res = await w.processClaimed(
      { id: 'job-1', photo_id: 'ph-1', attempts: 3 },
      { backgroundRemoval: false },
    );
    expect(res).toBeNull();
    const jobUpd = pool.calls.find((c) => c.sql.includes('UPDATE photo_jobs'))!;
    expect(jobUpd.params[1]).toBe('failed'); // exhausted → failed
    expect(jobUpd.params[2]).toMatch(/missing/i);
    // the ASSET is NOT repointed / processed_url NOT changed on failure
    const assetUpd = pool.calls.find((c) => c.sql.includes('UPDATE photo_assets'));
    expect(assetUpd).toBeTruthy();
    expect(assetUpd!.params[1]).toBe('failed'); // ai_status only; processed_url untouched (COALESCE in worker)
  });

  it('a non-exhausted failure is requeued (status queued) for a retry', async () => {
    const pool = mockPool([
      (sql) => {
        if (sql.includes('SELECT id, client_id, original_url, processed_url FROM photo_assets')) {
          return [{ id: 'ph-1', client_id: 'c1', original_url: 'uploads/does-not-exist.png', processed_url: null }];
        }
        return undefined;
      },
      (sql) => {
        if (sql.includes('UPDATE photo_jobs')) return [];
        return undefined;
      },
      (sql) => {
        if (sql.includes('UPDATE photo_assets')) return [];
        return undefined;
      },
      (sql) => {
        if (sql.includes('SELECT id, client_id FROM students WHERE photo_asset_id')) return [];
        return undefined;
      },
    ]);
    const w = new PhotoProcessingWorker(pool as unknown as Pool);
    const res = await w.processClaimed(
      { id: 'job-1', photo_id: 'ph-1', attempts: 1 },
      { backgroundRemoval: false },
    );
    expect(res).toBeNull();
    const jobUpd = pool.calls.find((c) => c.sql.includes('UPDATE photo_jobs'))!;
    expect(jobUpd.params[1]).toBe('queued'); // still has attempts left
  });
});
