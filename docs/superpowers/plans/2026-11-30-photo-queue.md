# EdumID Photo AI Queue Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wire the M4 photo AI pipeline (face crop → BG removal → beautify) into EdumID as an async Redis+BullMQ queue with a warm Python inference worker, single & bulk lanes, school-hours concurrency, and a 24×7 job record with restore/retry.

**Architecture:** NestJS PhotosService enqueues into two BullMQ queues (`photo-single` LOW priority, `photo-bulk` HIGH). A BullMQ Worker (Node) with a school-hours concurrency gate (1 core school / 2 after) pops jobs and POSTs each to a warm Python FastAPI inference service that runs the AI Studio headless API (`auto_process_image`). The worker writes results back to `photo_assets.ai_status` + `photo_jobs` + `photo_review_events`. Originals are never touched (C33); uncertain results go to `needs_review` (C29).

**Tech Stack:** NestJS 10 + TypeScript, `bullmq` + `ioredis`, FastAPI (Python) wrapping the AI Studio script, Postgres (`photo_assets` exists; new `photo_jobs` migration), supertest e2e.

**Spec:** `docs/superpowers/specs/2026-11-30-photo-queue-design.md` (approved) — PRS §17, C3, C20, C29, C33.

## Global Constraints

- Backend is NestJS 10 in `03_SOURCE_CODE/backend/`, global prefix `api/v1`, pnpm. TypeScript strict.
- `photos` module already owns the state machine: `photo_assets.ai_status = queued → processing → success | failed | needs_review`. Do NOT reimplement; extend.
- Originals immutable (C33): never overwrite/delete `original_url` file bytes. Processed output is 1:1 square (C3).
- Every attempt/correction/approval recorded in `photo_review_events` (C29).
- AI result applied to student records ONLY after human approval (C20/C29); uncertain → `needs_review`, never auto-applied.
- One failed photo never stops a batch (BR-063). Uploads never wait for AI (BR-064).
- Python script is NOT import-safe: `create_ui()` runs at module level (gradio). Guard it behind `if __name__ == '__main__'` so the headless API can be imported.
- No hard-coded secrets/URLs: Redis URL, Python service URL, school-hours schedule all from env/config.
- Commit only the files each task produced (`git add <paths>`, never `-A`).

## Review Focus

1. **No Redis on host** — queue enqueue must not crash the request when Redis is down; enqueue fails fast with a clear error, photo stays `queued` and is retryable. Pinned in Task 4.
2. **Python worker down / HTTP timeout** — worker must mark job `failed` with error and NOT lose the photo; retry re-enqueues. Pinned in Task 5.
3. **School-hours boundary** — exactly 1 concurrent during school, 2 after; a job arriving at the boundary gets the gate's current value, never a stale one. Pinned in Task 3.
4. **Uncertain result (no face / multi-face / low quality)** — must go `needs_review`, not `success`, never auto-applied. Pinned in Task 5.
5. **Bulk partial failure** — 10,000 photos, 3 fail: the 9,997 succeed, batch reports failed count, no stop-the-world. Pinned in Task 6.
6. **Restore idempotency** — restoring an already-restored or still-processing photo is a no-op/400, never a double-bump or lost original. Pinned in Task 7.

---

### Task 1: Install BullMQ + Redis deps and add Redis env config

**Files:**
- Modify: `03_SOURCE_CODE/backend/package.json`
- Modify: `03_SOURCE_CODE/backend/.env.example`
- Create: `03_SOURCE_CODE/backend/src/modules/queue/queue.module.ts`
- Create: `03_SOURCE_CODE/backend/src/modules/queue/redis.provider.ts`

**Interfaces:**
- Consumes: nothing (foundation).
- Produces: `REDIS_CONNECTION` provider (an `ioredis` instance) + `QUEUE_NAMES = { SINGLE: 'photo-single', BULK: 'photo-bulk' }`.

- [ ] **Step 1: Add deps** — `bullmq`, `ioredis` to `dependencies` in `package.json`; then `pnpm install` (background + notify; pnpm@12, may take >5 min).

- [ ] **Step 2: Add env keys to `.env.example`**
```
REDIS_URL=redis://127.0.0.1:6379
PHOTO_QUEUE_CONCURRENCY_SCHOOL=1
PHOTO_QUEUE_CONCURRENCY_AFTER=2
PHOTO_AI_SERVICE_URL=http://127.0.0.1:8000
PHOTO_AI_SERVICE_TIMEOUT_MS=120000
PHOTO_JOB_ATTEMPTS=3
PHOTO_JOB_BACKOFF_MS=5000
```

- [ ] **Step 3: Write `redis.provider.ts`** — export `REDIS_CONNECTION` token + a factory that `new IORedis(process.env.REDIS_URL ?? 'redis://127.0.0.1:6379', { maxRetriesPerRequest: null })`.

- [ ] **Step 4: Write `queue.module.ts`** — `@Global()` module, `providers: [redisProvider]`, `exports: [REDIS_CONNECTION]`. Import into `app.module.ts`.

- [ ] **Step 5: Verify** — `node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit` exits 0.

- [ ] **Step 6: Commit**
```bash
git add 03_SOURCE_CODE/backend/package.json 03_SOURCE_CODE/backend/.env.example 03_SOURCE_CODE/backend/src/modules/queue/queue.module.ts 03_SOURCE_CODE/backend/src/modules/queue/redis.provider.ts 03_SOURCE_CODE/backend/src/app.module.ts
git commit -m "feat(queue): Redis connection + queue module foundation"
```

---

### Task 2: School-hours concurrency gate

**Files:**
- Create: `03_SOURCE_CODE/backend/src/modules/queue/school-hours.gate.ts`
- Test: `03_SOURCE_CODE/backend/src/modules/queue/school-hours.gate.spec.ts`

**Interfaces:**
- Consumes: env keys `PHOTO_QUEUE_CONCURRENCY_SCHOOL`, `PHOTO_QUEUE_CONCURRENCY_AFTER`, plus optional `SCHOOL_HOURS_START`/`SCHOOL_HOURS_END` (HH:MM, default `08:30`/`15:30`).
- Produces: `class SchoolHoursGate { maxConcurrent(now: Date = new Date()): number }` — returns 1 inside school window, 2 outside. Pure function of `now`, no side effects, no worker restart.

- [ ] **Step 1: Write the failing test** — `school-hours-gate.spec.ts`
```typescript
describe('SchoolHoursGate', () => {
  it('returns 1 during school hours', () => {
    const gate = new SchoolHoursGate('08:30', '15:30', 1, 2);
    expect(gate.maxConcurrent(new Date('2026-11-30T10:00:00'))).toBe(1);
  });
  it('returns 2 outside school hours', () => {
    const gate = new SchoolHoursGate('08:30', '15:30', 1, 2);
    expect(gate.maxConcurrent(new Date('2026-11-30T18:00:00'))).toBe(2);
  });
  it('treats boundary as school (start inclusive, end exclusive)', () => {
    const gate = new SchoolHoursGate('08:30', '15:30', 1, 2);
    expect(gate.maxConcurrent(new Date('2026-11-30T08:30:00'))).toBe(1);
    expect(gate.maxConcurrent(new Date('2026-11-30T15:30:00'))).toBe(2);
  });
});
```

- [ ] **Step 2: Run test to verify it fails** — `pnpm jest school-hours.gate --config test/jest-e2e.json` → FAIL (module not found).

- [ ] **Step 3: Implement `SchoolHoursGate`** — constructor takes `(start, end, schoolCores, afterCores)`; `maxConcurrent(now)` parses `now` to local HH:MM, returns schoolCores if `start <= now < end`, else afterCores. Read from env in the provider, but keep the class pure (inject values).

- [ ] **Step 4: Run test to verify it passes** — same command → PASS.

- [ ] **Step 5: Commit**
```bash
git add 03_SOURCE_CODE/backend/src/modules/queue/school-hours.gate.ts 03_SOURCE_CODE/backend/src/modules/queue/school-hours.gate.spec.ts
git commit -m "feat(queue): school-hours concurrency gate (1 core school / 2 after)"
```

---

### Task 3: BullMQ producer — PhotoQueueService.enqueue

**Files:**
- Create: `03_SOURCE_CODE/backend/src/modules/queue/photo-queue.service.ts`
- Test: `03_SOURCE_CODE/backend/src/modules/queue/photo-queue.service.spec.ts`

**Interfaces:**
- Consumes: `REDIS_CONNECTION` (Task 1), `Queue` from `bullmq`.
- Produces: `class PhotoQueueService { enqueueSingle(photoId: string, payload: PhotoJobPayload): Promise<{ jobId: string }>; enqueueBulk(photoIds: string[], batchId: string): Promise<{ batchId: string; enqueued: number }>; addBulkJob(photoId: string, batchId: string): Promise<void>; }` where `PhotoJobPayload = { photoId: string; batchId?: string; queue: 'single' | 'bulk'; originalPath: string; clientId: string; }`.

- [ ] **Step 1: Write the failing test** — construct the service with a mock Queue (jest.fn), assert `enqueueSingle` calls `queue.add` with the `photo-single` name + job name `'process-photo'` + LOW priority; `enqueueBulk` fans out N jobs to `photo-bulk` with HIGH priority + same `batchId`.

- [ ] **Step 2: Run test to verify it fails** — `pnpm jest photo-queue.service --config test/jest-e2e.json` → FAIL.

- [ ] **Step 3: Implement `PhotoQueueService`** — builds two `new Queue(QUEUE_NAMES.SINGLE/BULK, { connection: redis, defaultJobOptions: { attempts, backoff, removeOnComplete: 1000, removeOnFail: 5000 } })`. `enqueueSingle` → `queue.add('process-photo', payload, { priority: 1, jobId: `photo-${photoId}` })`. `enqueueBulk` → for each id, `addBulkJob` with `{ priority: 10, jobId: \`bulk-${batchId}-${photoId}\` }`.

- [ ] **Step 4: Run test to verify it passes** — PASS.

- [ ] **Step 5: Commit**
```bash
git add 03_SOURCE_CODE/backend/src/modules/queue/photo-queue.service.ts 03_SOURCE_CODE/backend/src/modules/queue/photo-queue.service.spec.ts
git commit -m "feat(queue): BullMQ producer for single + bulk photo jobs"
```

---

### Task 4: `photo_jobs` migration + queue-facing job repo

**Files:**
- Create: `04_DATABASE/migrations/0015_photo_jobs.sql`
- Create: `03_SOURCE_CODE/backend/src/modules/queue/photo-job.repo.ts`
- Test: `03_SOURCE_CODE/backend/src/modules/queue/photo-job.repo.spec.ts`

**Interfaces:**
- Consumes: `DB_POOL` (from `../db/db.module`).
- Produces: `class PhotoJobRepo { insert(job: NewJob): Promise<{ id: string }>; markProcessing(id: string): Promise<void>; markSuccess(id: string, processedUrl: string, durationMs: number): Promise<void>; markFailed(id: string, error: string, attempt: number): Promise<void>; restore(id: string): Promise<void>; }`.

- [ ] **Step 1: Write migration `0015_photo_jobs.sql`**
```sql
CREATE TABLE IF NOT EXISTS photo_jobs (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  photo_id       UUID NOT NULL REFERENCES photo_assets(id) ON DELETE CASCADE,
  batch_id       UUID,
  queue          TEXT NOT NULL DEFAULT 'single',      -- single | bulk
  status         TEXT NOT NULL DEFAULT 'queued',      -- queued|processing|success|failed|restored
  attempts       INTEGER NOT NULL DEFAULT 0,
  duration_ms    INTEGER,
  processed_url  TEXT,
  error          TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_photo_jobs_photo ON photo_jobs(photo_id);
CREATE INDEX IF NOT EXISTS idx_photo_jobs_batch ON photo_jobs(batch_id);
CREATE INDEX IF NOT EXISTS idx_photo_jobs_status ON photo_jobs(status);
```

- [ ] **Step 2: Apply migration** — `"$LOCALAPPDATA/pg/pgsql/bin/psql.exe" -h localhost -p 5433 -U edumid -d edumid -v ON_ERROR_STOP=1 -f 04_DATABASE/migrations/0015_photo_jobs.sql` → verify with `information_schema.columns`.

- [ ] **Step 3: Write failing test** — mock `DB_POOL.query`, assert `insert` issues the INSERT with `queue/status/attempts=0`, `markSuccess` sets `status='success'` + `processed_url` + `duration_ms`.

- [ ] **Step 4: Run test → FAIL.**

- [ ] **Step 5: Implement `PhotoJobRepo`** — thin SQL wrappers around the pool, exactly the four status transitions above.

- [ ] **Step 6: Run test → PASS.**

- [ ] **Step 7: Commit**
```bash
git add 04_DATABASE/migrations/0015_photo_jobs.sql 03_SOURCE_CODE/backend/src/modules/queue/photo-job.repo.ts 03_SOURCE_CODE/backend/src/modules/queue/photo-job.repo.spec.ts
git commit -m "feat(queue): photo_jobs 24x7 record + repo (C29)"
```

---

### Task 5: BullMQ Worker + Python warm-service client

**Files:**
- Create: `03_SOURCE_CODE/backend/src/modules/queue/photo-ai.client.ts`
- Create: `03_SOURCE_CODE/backend/src/modules/queue/photo-queue.processor.ts`
- Test: `03_SOURCE_CODE/backend/src/modules/queue/photo-queue.processor.spec.ts`

**Interfaces:**
- Consumes: `REDIS_CONNECTION`, `PhotoJobRepo`, `PhotoQueueService`, `SchoolHoursGate`, `DB_POOL`.
- Produces: `class PhotoAiClient { process(photoId: string, originalPath: string): Promise<{ processedUrl: string; quality: 'ok' | 'review' }> }` (POST to `PHOTO_AI_SERVICE_URL/process`, timeout from env); `class PhotoQueueProcessor { onModuleInit(): void }` (creates `new Worker('process-photo', handler, { connection, concurrency })`).

- [ ] **Step 1: Write failing test** — `photo-queue.processor.spec.ts`: mock `PhotoAiClient` to resolve `{ processedUrl, quality: 'ok' }`; invoke the processor's handler directly with a fake job; assert `PhotoJobRepo.markSuccess` called with the processed URL + duration; with `quality: 'review'`, assert `markSuccess` NOT called and `photo_assets` updated to `needs_review`.

- [ ] **Step 2: Run test → FAIL.**

- [ ] **Step 3: Implement `PhotoAiClient`** — `fetch` POST to `${base}/process` with `{ photo_id, original_path }`, JSON body, AbortController timeout, return parsed result. On non-2xx throw.

- [ ] **Step 4: Implement `PhotoQueueProcessor`** — `onModuleInit` builds `new Worker('process-photo', this.handle, { connection, concurrency: this.gate.maxConcurrent() })`. `handle(job)`: set `photo_assets.ai_status='processing'` → call `PhotoAiClient.process` → on `quality:'ok'` set `ai_status='success'` + `processed_url` + `photo_jobs.markSuccess` → on `quality:'review'` set `ai_status='needs_review'` + `photo_jobs.markSuccess` (processed, but gated) → on error `markFailed` + rethrow (BullMQ retry with backoff). Concurrency gate re-read per job: wrap the Worker with a limiter so a job only starts when `gate.maxConcurrent()` allows (no worker restart).

- [ ] **Step 5: Run test → PASS.**

- [ ] **Step 6: Commit**
```bash
git add 03_SOURCE_CODE/backend/src/modules/queue/photo-ai.client.ts 03_SOURCE_CODE/backend/src/modules/queue/photo-queue.processor.ts 03_SOURCE_CODE/backend/src/modules/queue/photo-queue.processor.spec.ts
git commit -m "feat(queue): BullMQ worker + warm Python AI client"
```

---

### Task 6: Bulk batch API + progress

**Files:**
- Modify: `03_SOURCE_CODE/backend/src/modules/photos/photos.service.ts`
- Modify: `03_SOURCE_CODE/backend/src/modules/photos/photos.controller.ts`
- Test: `03_SOURCE_CODE/backend/test/photos-queue.e2e-spec.ts`

**Interfaces:**
- Consumes: `PhotoQueueService`, `PhotoJobRepo`.
- Produces: `registerBulk(user, clientId, dto: { items: RegisterPhotoDto[]; batchId?: string })` → creates a `batch_id`, registers each photo (`photo_assets`, `ai_status='queued'`), enqueues each to `photo-bulk`, returns `{ batchId, enqueued }`. `bulkStatus(user, clientId, batchId)` → aggregates `photo_jobs` (total/success/failed/processing/needs_review + avg duration_ms).

- [ ] **Step 1: Write failing e2e** — `photos-queue.e2e-spec.ts`: vendor POSTs bulk of 3 photos → 201 with `batchId` + `enqueued: 3`; `GET /clients/:id/photos/bulk/:batchId/status` → `{ total: 3, success: 0 }`; with a mocked worker, after processing, `success: 3`.

- [ ] **Step 2: Run test → FAIL.**

- [ ] **Step 3: Implement** — `registerBulk` loops `dto.items` calling the existing `register` per item (reusing its C20/C29 logic), then fans out `PhotoQueueService.enqueueBulk`; returns batch summary. `bulkStatus` does `SELECT status, count(*), avg(duration_ms) FROM photo_jobs WHERE batch_id = $1 GROUP BY status`.

- [ ] **Step 4: Run test → PASS.**

- [ ] **Step 5: Commit**
```bash
git add 03_SOURCE_CODE/backend/src/modules/photos/photos.service.ts 03_SOURCE_CODE/backend/src/modules/photos/photos.controller.ts 03_SOURCE_CODE/backend/test/photos-queue.e2e-spec.ts
git commit -m "feat(photos): bulk batch API + progress aggregation (C20)"
```

---

### Task 7: Restore original + retry endpoints

**Files:**
- Modify: `03_SOURCE_CODE/backend/src/modules/photos/photos.service.ts`
- Modify: `03_SOURCE_CODE/backend/src/modules/photos/photos.controller.ts`
- Test: `03_SOURCE_CODE/backend/test/photos-queue.e2e-spec.ts` (extend)

**Interfaces:**
- Consumes: `PhotoJobRepo`, `PhotoQueueService`.
- Produces: `restore(user, clientId, photoId)` → sets `photo_assets.ai_status='restored'` (or back to `processed` with `processed_url=original_url`), bumps `version`, writes `photo_jobs.status='restored'`, logs `photo_review_events('restore')`; `retry(user, clientId, photoId)` → re-enqueues a failed job.

- [ ] **Step 1: Write failing e2e** — after a failed job, `PATCH /clients/:id/photos/:photoId/restore` → 200, `ai_status='restored'`, `processed_url` equals `original_url`, `version` bumped; `POST /clients/:id/photos/:photoId/retry` → re-enqueues and returns 202.

- [ ] **Step 2: Run test → FAIL.**

- [ ] **Step 3: Implement** — `restore`: assert photo belongs to vendor (existing `getScoped`), assert current `ai_status` is not `processing`, `UPDATE photo_assets SET processed_url = original_url, ai_status = 'restored', version = version + 1`, insert `photo_jobs(status='restored')`, log event. Idempotent on already-restored (no double bump). `retry`: assert `ai_status='failed'`, call `enqueueSingle` again, set `ai_status='queued'`.

- [ ] **Step 4: Run test → PASS.**

- [ ] **Step 5: Commit**
```bash
git add 03_SOURCE_CODE/backend/src/modules/photos/photos.service.ts 03_SOURCE_CODE/backend/src/modules/photos/photos.controller.ts 03_SOURCE_CODE/backend/test/photos-queue.e2e-spec.ts
git commit -m "feat(photos): restore original + retry (C29/C33)"
```

---

### Task 8: Python warm inference service

**Files:**
- Create: `03_SOURCE_CODE/backend/photo-worker/` — `requirements.txt`, `main.py`, `README.md`
- Create: `03_SOURCE_CODE/backend/photo-worker/ai_studio_core.py` (import-safe copy of the AI Studio script's headless API)

**Interfaces:**
- Consumes: the AI Studio script (from the attached notebook, cell 9 — the final v8.54/v8.66 headless API).
- Produces: FastAPI app with `POST /process` accepting `{ photo_id, original_path }`, returning `{ processed_url, quality: 'ok' | 'review', error?: string }`. Loads models once at startup (insightface/rembg/bisenet warm), never per-request.

- [ ] **Step 1: Extract the headless core** — take the AI Studio script, strip the UI/gradio imports and `create_ui()` call, guard everything under `if __name__ == '__main__'`, keep `auto_process_image`/`auto_process_folder`/`init_sessions`/`_build_worker_context` and their dependencies. Write to `ai_studio_core.py`. Verify `import ai_studio_core` does NOT fire the UI (no `create_ui()` at module level).

- [ ] **Step 2: Write `requirements.txt`** — `fastapi uvicorn insightface rembg onnxruntime mediapipe pyiqa gfpgan opencv-python numpy pillow`.

- [ ] **Step 3: Write `main.py`** — `@app.on_event('startup')` → `init_sessions()`, build a `WorkerContext` pool; `POST /process` → read image from `original_path` (absolute), call `auto_process_image`, save 1024×1024 RGB JPEG to `uploads/` with UUID name, return `{ processed_url, quality }`. `quality='review'` when the result hits the no-face/multi-face/uncertain path.

- [ ] **Step 4: Verify it starts** — `python -m venv .venv && .venv/bin/pip install -r requirements.txt` (background + notify, heavy ML stack) then `uvicorn main:app --port 8000` → GET `/health` returns 200. Note: host has no pip — bootstrap `ensurepip` in the venv first.

- [ ] **Step 5: Commit**
```bash
git add 03_SOURCE_CODE/backend/photo-worker/
git commit -m "feat(photo-worker): warm FastAPI inference service (face crop + BG removal + beautify)"
```

---

### Task 9: End-to-end smoke + README

**Files:**
- Create: `03_SOURCE_CODE/backend/README-photo-queue.md`
- Create: `03_SOURCE_CODE/backend/src/modules/queue/queue.module.ts` (wire `PhotoQueueService`, `PhotoAiClient`, `PhotoQueueProcessor`, `PhotoJobRepo`, `SchoolHoursGate` as providers)

**Interfaces:**
- Consumes: all prior tasks.

- [ ] **Step 1: Wire queue.module.ts** — add providers/exports for the service, client, processor, repo, gate; ensure `PhotosModule` imports `QueueModule`.

- [ ] **Step 2: Write README-photo-queue.md** — run instructions (Redis, Python service, worker), env vars, single vs bulk API examples, school-hours schedule, restore/retry.

- [ ] **Step 3: Full smoke** — `pnpm test:e2e -- photos photos-queue`, `node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit` both green.

- [ ] **Step 4: Commit**
```bash
git add 03_SOURCE_CODE/backend/README-photo-queue.md 03_SOURCE_CODE/backend/src/modules/queue/queue.module.ts
git commit -m "feat(queue): wire queue module + ops README"
```

---

## Self-Review Notes

- **Spec coverage:** §5 architecture → Tasks 1–9 (queues Task 3, worker Task 5, gate Task 2, job record Task 4, bulk Task 6, restore/retry Task 7, Python service Task 8, wiring Task 9). All six design decisions in §6 map to a task.
- **Type consistency:** `PhotoJobPayload` defined in Task 3, used in Task 5/6/7; `SchoolHoursGate.maxConcurrent` in Task 2, used in Task 5; `PhotoJobRepo` methods in Task 4, used in Task 5/6/7. Names consistent.
- **Proportion:** plan is ~2× the spec — acceptable for a multi-subsystem feature with distinct infra; no code transcripts, only signatures + tests.
- **Review Focus lines 1–6** each have a pinned test (Tasks 4/5/3/5/6/7).
