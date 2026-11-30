# EdumID photo AI queue — async processing + warm inference worker

Async AI photo queue (PRS §17, C20/C29/C33/C3). The BullMQ producer enqueues
each photo; the BullMQ worker POSTs it to the warm FastAPI Python worker
(`photo-worker/`), which loads the heavy ML stack ONCE at startup and keeps it
warm across the whole batch. This decouples photo ingestion from AI inference
and turns the whole thing into a producer/worker pipeline.

## Architecture

```
POST /photos/bulk ─┐
POST /photos/:id ──┤
                   ├─ PhotoQueueService (Producer)
                   │    - BullMQ producer when REDIS_URL is configured
                   │    - NoopPhotoQueue otherwise (hermetic e2e / dev)
                   ▼
              Redis  (BullMQ, M4/C20)
                   │
                   ▼
              PhotoQueueProcessor (Worker lane)
                   │  - school-hours gate (off hours → backoff, C3)
                   │  - 24×7 record via photo_jobs rows
                   ▼
              PhotoAiClient  ── HTTP ──▶  photo-worker/ FastAPI (C20/C33/C3)
                                          loads models ONCE at startup, keeps
                                          them warm across the whole batch
                   ▼
              photo_assets.ai_status = success → processed_url (C20/C33)
```

## HTTP API (single vs bulk)

| Method | Path              | Body                                    | Response                                          |
|--------|-------------------|-----------------------------------------|---------------------------------------------------|
| GET    | `/health`         | —                                       | `{"status":"ok","warmed":true}` (200)             |
| POST   | `/photos`         | `{"original_url"}`                      | `{"id","ai_status"}` (201)                        |
| POST   | `/photos/bulk`    | `{"original_urls": string[]}` (≤ 1000)  | `{"batchId","total","enqueued"}` + rows (201)     |
| PATCH  | `/photos/:id/restore` | —                                   | `{"id","ai_status":"restored","processed_url","version"}` (200) |
| POST   | `/photos/:id/retry`   | —                                   | `{"id","ai_status":"queued"}` (202)               |

- **single vs bulk (C20)** — `/photos` processes one at a time (slow lane);
  `/photos/bulk` enqueues up to 1000 originals at once (fast lane), records a
  `photo_jobs` row per attempt, and exposes progress aggregation (`bulk/status`).
- **restore original (C33/C29)** — points the result back to the untouched
  original, marks the asset `restored`, bumps the version, idempotent (no
  double-bump), and cannot restore mid-processing.
- **retry (C29)** — re-enqueues a failed photo into the slow lane, back to
  queued.

## Python service (C20/C33/C3)

```
POST /process   {"photo_id","original_path" (abs)}  →  { processed_url, quality, error? }
GET  /health                                        →  { status:"ok", warmed:true }
```

Models load ONCE at startup (insightface / rembg / BiSeNet), never per-request.
`quality` (C33): `"review"` on the no-face / multi-face path — the photo is
still fully processed and saved (review is a hint, not a rejection).

See `photo-worker/README.md` for the warm FastAPI inference service.

## Run (host has no pip — bootstrap ensurepip in the venv first)

```bash
cd photo-worker
python -m venv .venv
.venv/bin/python -m ensurepip          # bootstrap pip (host pip is missing)
.venv/bin/pip install -r requirements.txt   # background + notify (heavy ML stack)
UPLOAD_DIR=$(pwd)/uploads .venv/bin/uvicorn main:app --host 127.0.0.1 --port 8000
# warm-up downloads models on first boot; then:
curl http://127.0.0.1:8000/health       # -> {"status":"ok","warmed":true}
```

Env vars: `UPLOAD_DIR` (default `./uploads`), `HOST` (default `127.0.0.1`),
`PHOTO_AI_SERVICE_PORT` (default `8000`).

## Production wiring

The BullMQ producer binds the real AI client only when `REDIS_URL` is set;
otherwise it uses `NoopPhotoQueue` (via `PHOTO_QUEUE_PORT`), so the HTTP path
stays bootable in a dev env without Redis. Point `PHOTO_AI_SERVICE_URL` at
this worker in production.
