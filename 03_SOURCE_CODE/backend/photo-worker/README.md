# EdumID AI photo worker — warm FastAPI inference service

Async AI photo queue worker (face crop + background removal + beautification,
PRS §17, C20/C33/C3). FastAPI over HTTP so the heavy ML stack loads ONCE at
startup and stays warm across the whole bulk batch — the BullMQ producer calls
this over HTTP, never re-loading models per request.

## Files

- `ai_studio_core.py` — import-safe copy of the AI Studio headless API (the
  interactive Colab notebook, final v8.54/v8.66). The interactive UI
  (`create_ui()`) is guarded under `if __name__ == "__main__"`, and the
  gradio/ipywidgets imports degrade gracefully, so `import ai_studio_core`
  does NOT fire the UI.
- `main.py` — FastAPI app. `on_event("startup")` → `init_sessions()` +
  `_build_worker_context()` (models warm once). `POST /process` → read image
  from `original_path`, call `auto_process_image`, save a 1024×1024 RGB JPEG
  to `uploads/` with a UUID name, return `{ processed_url, quality }`.
- `requirements.txt` — heavy ML stack (background + notify).

## API

| Method | Path        | Body                                  | Response                                            |
|--------|-------------|---------------------------------------|-----------------------------------------------------|
| GET    | `/health`   | —                                     | `{"status":"ok","warmed":true}` (200)               |
| POST   | `/process`  | `{"photo_id","original_path"}` (abs)  | `{"processed_url","photo_id","quality","error"}`    |

`quality` (C33): `"review"` when the original hits the no-face / multi-face
path — the photo is still fully processed and saved (review is a hint, not a
rejection); `"ok"` for exactly one face; `"error"` only if the original can't
be read / processing throws.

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

## Production note

Host has no Redis, so `uvicorn /health` warm-up is statically verified
(import-safe + models-warm-once wiring) but not runtime-verified here — the
ensurepip bootstrap + heavy ML download is deferred to a provisioned env.
