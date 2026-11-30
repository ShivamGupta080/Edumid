# EdumID Photo AI Queue — Design

**Date:** 2026-11-30
**Status:** Approved by owner (Shivam) — 2026-11-30
**Scope:** M4 photo AI queue — single & bulk lanes, Redis + BullMQ, Python inference worker, 24×7 job record, restore/retry.

## 1. Intent & why

A school uploads 1000 clients × 10 photos = **10,000 photos in one shot** (bulk) or one photo at a time (single, by teacher/end-user). Every photo must go through AI (face crop → background removal → beautification) without blocking the API. The user wants:

- Photos **arrive → queue → processed** asynchronously (never block the request).
- **Single uploads = slow lane**, **bulk uploads = instant lane** — two separate queues.
- Bulk shows **processing time**; user can **restore original** or **retry** a photo.
- **1 core during school time, 2 cores after school** (concurrency gate by clock).
- **24×7 record**: which processed, which failed, which not done, before/after, restore — all logged.

## 2. Goals / non-goals / anti-goals

**Goals**
- Two BullMQ queues (`photo-single`, `photo-bulk`) over Redis.
- NestJS service enqueues; a Node worker invokes a **warm Python inference service**.
- Per-job row in a new `photo_jobs` table (queue, status, attempts, duration_ms, error).
- State machine on `photo_assets.ai_status`: `queued → processing → success | failed | needs_review` (already exists).
- School-hours concurrency gate: 1 core in school, 2 after — no worker restart.
- Restore (point back to original, C33) and retry (re-enqueue) endpoints.
- Bulk batch_id → progress + per-photo status.

**Non-goals**
- Not replacing the existing `photos` module state machine — extending it.
- Not building the design-studio/VDP side, orders, finance, proofs.
- Not changing original file bytes ever (C33) — originals stay immutable on disk.

**Anti-goals**
- No per-photo Python subprocess spawn (model cold-start ~30s+ per photo → unusable at 10k).
- No blocking the HTTP request on inference.
- No silently auto-applying an uncertain result (C29: needs_review goes to human).

## 3. Constraints

- NestJS 10 backend, `uploads/` local storage, `photo_assets` table already exists (migration 0002/0003/0011).
- Redis is **not installed** on host (no `redis-cli`, no docker). BullMQ needs a Redis endpoint.
- Python ML stack heavy (insightface/rembg/onnxruntime/mediapipe/pyiqa/gfpgan); host `pip` missing.
- The AI Studio script is **not import-safe**: `create_ui()` runs unconditionally at module level (gradio/ipywidgets). Must be guarded (`if __name__ == '__main__'`) or the headless API imported without firing UI.
- Pipeline headless entrypoints exist: `auto_process_image(img_bgr, overrides, wctx, ctx, path, peer_stats)` and `auto_process_folder(input_dir, output_dir, ...)`.
- M1 = Identity & Tenancy only; photo AI is **M4** — permitted here (photos module already present).

## 4. Approaches considered

**A. Node BullMQ worker → per-job Python subprocess** — REJECTED. Each photo would cold-load models (insightface + rembg + BiSeNet ≈ 30s+), unusable at 10,000 photos.

**B. Node BullMQ worker → warm Python FastAPI service (HTTP)** — CHOSEN. Models load once, stay warm; Node worker POSTs a job, Python processes, returns result path; Node updates DB + BullMQ status. Throughput-viable at 10k.

**C. Python consumes the queue itself (arq/RQ/dramatiq)** — REJECTED. User explicitly wants Redis + BullMQ (Node); mixing a second queue system adds moving parts and loses BullMQ retry/backoff/progress semantics.

## 5. Architecture (approved)

```
Single (teacher/end-user) ─┐
Bulk (vendor/sub-vendor) ──┼─> PhotosService.register/bulkRegister → photo_assets (queued)
                           │              │
                           │   enqueue ──┼──> BullMQ photo-single (LOW) / photo-bulk (HIGH)
                           │              │
                           │   BullMQ Worker (Node) — concurrency gate (school=1, after=2)
                           │              │   POST /process (warm)
                           │              ▼
                           │   Python FastAPI Inference Service (models loaded once)
                           │     auto_process_image() → face crop + BG removal + beautify
                           │              │  writes processed JPEG → uploads/
                           │              ▼
                           │   Node worker → photo_assets.ai_status=success + processed_url
                           │              photo_jobs (duration_ms, attempts, error)
                           │              photo_review_events (attempt log, C29)
                           │              │
   UI polls GET /photos?ai_status=…  ←───┘  progress + per-photo time
   Retry = re-enqueue failed job   |   Restore = processed_url → original (C33)
```

## 6. Design decisions (owner-approved)

1. **BullMQ is the source of truth** for queue/retry/backoff/priority; two separate queues `photo-single` and `photo-bulk`.
2. **Python warm service (FastAPI)** — models load once; no per-photo cold start.
3. **Concurrency gate** computed from a school-hours schedule (`maxConcurrent` = 1 school / 2 after), checked per job; no worker restart.
4. **24×7 record** — new `photo_jobs` table + existing `photo_assets` / `photo_review_events`.
5. **Restore** = set `processed_url` back to `original_url`, bump `version`, keep both files (C33). **Retry** = BullMQ re-enqueue.
6. **Bulk batch_id** → UI progress + per-photo status.
7. **Script made import-safe** — guard `create_ui()` behind `if __name__ == '__main__'` (or headless import path) so the worker can call `auto_process_image()` without firing the UI.

## 7. What's left to the builder

- Redis endpoint provisioning (host has none) — Memurai / redis-windows / WSL / cloud; pick at build time.
- Python env bootstrap (pip install the ML stack, ~43MB BiSeNet weight download).
- Exact school-hours schedule source (config env vs DB) — config env default, DB optional.
- File storage: local `uploads/` now; object-storage swap later behind the same URL contract.

## 8. Verification

- `tsc --noEmit` green; `pnpm test:e2e -- photos` green.
- Queue smoke test: enqueue single + bulk, worker processes, `photo_assets.ai_status` transitions observed, `photo_jobs` row written with duration/attempts.
- Concurrency gate: school-hours config forces 1 concurrent, after-hours 2 (unit test on the gate).
- Restore/retry: restore points back to original, retry re-enqueues and records a new attempt.
- Python service: one real photo → 1024×1024 processed JPEG, original untouched.
