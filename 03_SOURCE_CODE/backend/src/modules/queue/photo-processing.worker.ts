import {
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { Pool } from 'pg';
import { spawn } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { randomUUID } from 'crypto';
import { DB_POOL } from '../db/db.module';

/**
 * IN-PROCESS photo processing worker (owner ruling 2026-12-20).
 *
 * "upload ke baad queue me jayegi aur crop + beautification + background
 *  removal ke baad profile me self update ho jayegi with new link."
 *
 * Why not BullMQ? The existing BullMQ lane (`PhotoQueueProcessor`) needs Redis
 * AND the external Python AI service (`photo-worker/` FastAPI) — neither runs on
 * a normal school deployment. This worker is the default lane and needs NOTHING
 * outside the Node process:
 *
 *   photo_jobs(status='queued')  →  claim  →  sharp: crop 3:4 (content-aware,
 *   head-biased) + normalise/modulate/sharpen  →  local ONNX background removal
 *   (`@imgly/background-removal-node`, CPU, no network, no data leaves the box)
 *   →  write a NEW file under uploads/  →  photo_assets.processed_url +
 *   version+1  →  photo_jobs.status='success'  →  card_events row.
 *
 * The photo URL every API returns is built from `processed_url` + `version`, so
 * the new link appears on the roster / card-payload / parent / student profile
 * the moment this row flips — no second write to `students` is needed (the
 * upload already set `students.photo_asset_id`).
 *
 * Failure policy (honest): a failed job NEVER deletes the original and never
 * blanks `processed_url`; the surfaces fall back to `original_url`, so the photo
 * the user just uploaded stays visible. Retries stop at PHOTO_JOB_MAX_ATTEMPTS
 * (default 3), then the row is `failed` with its error text.
 *
 * Background removal runs in a CHILD process on purpose: `@imgly` bundles its
 * own sharp 0.32 build, and loading two libvips instances into one process
 * segfaults on Windows (verified 2026-12-20). The child is also crash-isolated.
 *
 * Disabled under jest (NODE_ENV=test) and when PHOTO_WORKER=off; `runOnce()` /
 * `processJob()` stay callable so the specs exercise the REAL pipeline.
 */
export interface ClaimedJob {
  id: string;
  photo_id: string;
  attempts: number;
}

export interface ProcessOptions {
  /** Force background removal off (the unit spec uses this: real sharp, no ONNX). */
  backgroundRemoval?: boolean;
  /** Hard timeout for the ONNX child process. */
  bgTimeoutMs?: number;
}

export interface ProcessResult {
  processedUrl: string;
  bgRemoved: boolean;
  note: string;
  durationMs: number;
}

const MAX_ATTEMPTS = Number(process.env.PHOTO_JOB_MAX_ATTEMPTS ?? 3);
const POLL_MS = Number(process.env.PHOTO_WORKER_POLL_MS ?? 2000);
/** ID-card photo box is 3:4 portrait; 600x800 keeps a 300dpi-printable card. */
const OUT_W = 600;
const OUT_H = 800;

/** The ONNX helper script (written once next to node_modules so `require` works). */
const BG_SCRIPT = String.raw`
const fs = require('fs');
(async () => {
  const [inPath, outPath] = process.argv.slice(2);
  const png = fs.readFileSync(inPath);
  const { removeBackground } = require('@imgly/background-removal-node');
  const blob = await removeBackground(
    new Blob([png], { type: 'image/png' }),
    { model: process.env.PHOTO_BG_MODEL || 'small' },
  );
  const buf = Buffer.from(await blob.arrayBuffer());
  fs.writeFileSync(outPath, buf);
  process.stdout.write(JSON.stringify({ ok: true, bytes: buf.length }));
})().catch((e) => {
  process.stdout.write(JSON.stringify({ ok: false, error: String((e && e.message) || e) }));
  process.exit(3);
});
`;

@Injectable()
export class PhotoProcessingWorker implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger(PhotoProcessingWorker.name);
  private timer?: NodeJS.Timeout;
  private busy = false;

  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  onModuleInit(): void {
    if (process.env.NODE_ENV === 'test' || process.env.PHOTO_WORKER === 'off') {
      this.log.log('photo processing worker disabled (NODE_ENV=test / PHOTO_WORKER=off)');
      return;
    }
    this.timer = setInterval(() => {
      void this.tick();
    }, POLL_MS);
    // Never keep the process alive just for the poll timer.
    this.timer.unref?.();
    this.log.log(`photo processing worker polling every ${POLL_MS}ms (max ${MAX_ATTEMPTS} attempts)`);
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  /** One poll: process at most one queued job. Never throws. */
  async tick(): Promise<number> {
    if (this.busy) return 0;
    this.busy = true;
    try {
      return await this.runOnce();
    } catch (err) {
      this.log.warn(`photo worker tick failed: ${(err as Error)?.message}`);
      return 0;
    } finally {
      this.busy = false;
    }
  }

  /** Claim + process ONE queued job. Returns 1 when a job was handled. */
  async runOnce(opts: ProcessOptions = {}): Promise<number> {
    const job = await this.claim();
    if (!job) return 0;
    await this.processClaimed(job, opts);
    return 1;
  }

  /**
   * Atomically take the oldest queued row (no double-processing across polls).
   * Public: the spec calls it directly to assert the claim SQL (status →
   * 'processing', attempts + 1) without running the whole pipeline.
   */
  async claim(): Promise<ClaimedJob | null> {
    const r = await this.pool.query(
      `UPDATE photo_jobs
          SET status = 'processing', attempts = attempts + 1, updated_at = now()
        WHERE id = (
          SELECT id FROM photo_jobs WHERE status = 'queued'
           ORDER BY created_at ASC LIMIT 1 FOR UPDATE SKIP LOCKED
        )
        RETURNING id, photo_id, attempts`,
    );
    const row = r.rows[0];
    return row ? { id: row.id, photo_id: row.photo_id, attempts: Number(row.attempts) } : null;
  }

  /**
   * The whole pipeline for one claimed job. Success → processed file + new
   * version + success row; failure → retry (attempts left) or a failed row,
   * with the original photo left untouched.
   */
  async processClaimed(job: ClaimedJob, opts: ProcessOptions = {}): Promise<ProcessResult | null> {
    const t0 = Date.now();
    try {
      const result = await this.processJob(job, opts);
      await this.pool.query(
        `UPDATE photo_jobs
            SET status = 'success', processed_url = $2, duration_ms = $3, error = NULL,
                meta = $4::jsonb, updated_at = now()
          WHERE id = $1`,
        [job.id, result.processedUrl, result.durationMs,
         JSON.stringify({ bg_removed: result.bgRemoved, note: result.note })],
      );
      await this.recordCardEvent(job.photo_id, 'processed',
        `photo processed (${result.durationMs}ms) — ${result.note}`,
        { bg_removed: result.bgRemoved, processed_url: result.processedUrl });
      return result;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const exhausted = job.attempts >= MAX_ATTEMPTS;
      await this.pool.query(
        `UPDATE photo_jobs
            SET status = $2, error = $3, duration_ms = $4, meta = $5::jsonb, updated_at = now()
          WHERE id = $1`,
        [job.id, exhausted ? 'failed' : 'queued', msg, Date.now() - t0,
         JSON.stringify({ bg_removed: false, note: msg })],
      );
      // The photo itself is NOT touched: processed_url keeps whatever it had
      // (the original on a first attempt), so the user's photo never disappears.
      await this.pool.query(
        `UPDATE photo_assets SET ai_status = $2, ai_error = $3, updated_at = now() WHERE id = $1`,
        [job.photo_id, exhausted ? 'failed' : 'queued', msg],
      ).catch(() => undefined);
      await this.recordCardEvent(job.photo_id, exhausted ? 'processing_failed' : 'processing_retry',
        `photo processing ${exhausted ? 'failed' : 'will retry'}: ${msg}`,
        { attempt: job.attempts, error: msg });
      this.log.warn(`photo job ${job.id} (attempt ${job.attempts}) ${exhausted ? 'failed' : 'requeued'}: ${msg}`);
      return null;
    }
  }

  /** Crop + beautify + (optional) background removal + write the new file. */
  async processJob(job: ClaimedJob, opts: ProcessOptions = {}): Promise<ProcessResult> {
    const t0 = Date.now();
    // sharp is required lazily: the module is a native dependency and the rest
    // of the API (auth, roster, cards) must boot even if it failed to install.
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const sharp = require('sharp');

    const pa = await this.pool.query(
      `SELECT id, client_id, original_url, processed_url FROM photo_assets WHERE id = $1`,
      [job.photo_id],
    );
    const asset = pa.rows[0];
    if (!asset) throw new Error(`photo asset ${job.photo_id} not found`);
    const absIn = this.absolutePath(String(asset.original_url ?? ''));
    if (!absIn || !fs.existsSync(absIn)) {
      throw new Error(`original file missing for photo ${job.photo_id}`);
    }

    // 1) CROP — 3:4 portrait (ID-card box). `attention` is sharp's content-aware
    //    crop: it keeps the region with the most detail, which for a portrait is
    //    the face; a flat image falls back to a top-biased north crop.
    // 2) BEAUTIFY — clamp the histogram, then lift brightness/saturation a touch
    //    and sharpen. Deliberately mild: an ID card must still look like the child.
    let buf: Buffer = await sharp(absIn, { failOn: 'none' })
      .rotate()
      .resize(OUT_W, OUT_H, { fit: 'cover', position: sharp.strategy.attention })
      .normalise({ lower: 1, upper: 99 })
      .modulate({ brightness: 1.05, saturation: 1.08 })
      .sharpen({ sigma: 0.8 })
      .png()
      .toBuffer();

    // 3) BACKGROUND REMOVAL — local ONNX (CPU). Runs in a child process; on any
    //    failure the job still SUCCEEDS with the beautified crop and says so.
    let bgRemoved = false;
    let note = 'cropped + beautified';
    const wantBg = opts.backgroundRemoval !== false && process.env.PHOTO_BG_REMOVAL !== 'off';
    if (wantBg) {
      const tmpIn = path.join(this.uploadsDir(), `.bg-in-${randomUUID()}.png`);
      const tmpOut = path.join(this.uploadsDir(), `.bg-out-${randomUUID()}.png`);
      try {
        fs.writeFileSync(tmpIn, buf);
        await this.removeBackgroundChild(tmpIn, tmpOut, opts.bgTimeoutMs);
        const cut = fs.readFileSync(tmpOut);
        // Flatten the transparent cut-out onto white so the card photo box has a
        // printable background, then re-fit to the 3:4 box.
        buf = await sharp(cut)
          .resize(OUT_W, OUT_H, { fit: 'cover', position: 'north' })
          .flatten({ background: '#ffffff' })
          .png()
          .toBuffer();
        bgRemoved = true;
        note = 'cropped + beautified + background removed';
      } catch (err) {
        note = `cropped + beautified (background removal unavailable: ${(err as Error)?.message ?? 'unknown'})`;
        this.log.warn(`bg removal skipped for photo ${job.photo_id}: ${(err as Error)?.message}`);
      } finally {
        for (const p of [tmpIn, tmpOut]) {
          try { if (fs.existsSync(p)) fs.unlinkSync(p); } catch { /* best effort */ }
        }
      }
    } else {
      note = 'cropped + beautified (background removal disabled)';
    }

    // 4) A NEW file name = a NEW link. Never overwrite the original (C33).
    const relPath = `uploads/${randomUUID()}.png`;
    fs.writeFileSync(path.join(this.uploadsDir(), path.basename(relPath)), buf);

    // 5) Point the asset at the processed file and bump the version (the URL
    //    carries ?v=<version>, so every surface refreshes immediately).
    await this.pool.query(
      `UPDATE photo_assets
          SET processed_url = $2, ai_status = 'success', ai_error = NULL,
              version = version + 1, updated_at = now()
        WHERE id = $1`,
      [job.photo_id, relPath],
    );
    // 6) The student row already references this asset (set at upload); make it
    //    true even for an asset created by the vendor lane.
    await this.pool.query(
      `UPDATE students SET photo_asset_id = $1, updated_at = now()
        WHERE photo_asset_id = $1`,
      [job.photo_id],
    ).catch(() => undefined);

    return { processedUrl: relPath, bgRemoved, note, durationMs: Date.now() - t0 };
  }

  /** Spawn the isolated ONNX child; rejects on non-zero exit / timeout. */
  private removeBackgroundChild(inAbs: string, outAbs: string, timeoutMs = 180_000): Promise<void> {
    const dir = path.join(process.cwd(), '.photo-worker');
    fs.mkdirSync(dir, { recursive: true });
    const script = path.join(dir, 'bg-remove.cjs');
    if (!fs.existsSync(script)) fs.writeFileSync(script, BG_SCRIPT);
    return new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [script, inAbs, outAbs], {
        cwd: process.cwd(),
        env: process.env,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      let out = '';
      let errOut = '';
      const timer = setTimeout(() => {
        child.kill();
        reject(new Error(`background removal timed out after ${timeoutMs}ms`));
      }, timeoutMs);
      timer.unref?.();
      child.stdout?.on('data', (d) => { out += String(d); });
      child.stderr?.on('data', (d) => { errOut += String(d); });
      child.on('error', (e) => { clearTimeout(timer); reject(e); });
      child.on('close', (code) => {
        clearTimeout(timer);
        if (code === 0 && fs.existsSync(outAbs)) return resolve();
        let reason = `exit ${code}`;
        try {
          const parsed = JSON.parse(out.trim().split('\n').pop() || '{}');
          if (parsed?.error) reason = String(parsed.error);
        } catch { /* not json */ }
        reject(new Error(reason || errOut.trim() || 'background removal failed'));
      });
    });
  }

  private uploadsDir(): string {
    const dir = path.resolve(process.cwd(), 'uploads');
    fs.mkdirSync(dir, { recursive: true });
    return dir;
  }

  private absolutePath(rel: string): string | null {
    if (!rel) return null;
    if (path.isAbsolute(rel)) return rel;
    const clean = rel.replace(/^local:\/\//, '').replace(/^demo\//, '');
    return path.resolve(process.cwd(), clean.startsWith('uploads/') ? clean : path.join('uploads', clean));
  }

  /**
   * Append ONE card event for the photo's student (same table/pattern as
   * CardEventsService; written directly so the worker needs no extra module).
   * Best effort — a history failure must never fail the job.
   */
  private async recordCardEvent(
    photoId: string,
    status: string,
    note: string,
    meta: Record<string, unknown>,
  ): Promise<void> {
    try {
      const st = await this.pool.query(
        `SELECT id, client_id FROM students WHERE photo_asset_id = $1 LIMIT 1`,
        [photoId],
      );
      const row = st.rows[0];
      if (!row) return;
      await this.pool.query(
        `INSERT INTO card_events (student_id, client_id, stage, status, actor_id, note, meta)
         VALUES ($1, $2, 'photo', $3, NULL, $4, $5::jsonb)`,
        [row.id, row.client_id, status, note, JSON.stringify({ photo_id: photoId, ...meta })],
      );
    } catch {
      /* history is best effort (pre-0071 DB has no meta column) */
    }
  }
}
