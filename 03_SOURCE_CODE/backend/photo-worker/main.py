"""FastAPI warm inference service for the async AI photo queue (C20/C33/C3).

FastAPI `POST /process` accepts `{ photo_id, original_path }` (absolute path
to the stored original) and returns `{ processed_url, quality, error? }`.

The whole point of this service: models load ONCE at startup (insightface /
rembg / bisenet warm) and are never re-loaded per request. The BullMQ worker
calls this over HTTP so the heavy ML stack stays warm across the whole batch.

Quality gate (C33): `quality='review'` when the result hits the no-face /
multi-face path on the original — a fully processed photo that still needs a
human second look is still saved and returned (review is a hint, not a
rejection).
"""

import os
import uuid
from typing import Optional

import cv2
import numpy as np
from fastapi import FastAPI
from pydantic import BaseModel

# Import-safe headless core — see README: importing this module does NOT fire
# the interactive UI (create_ui() is guarded under `if __name__ == "__main__"`).
import ai_studio_core as core

UPLOAD_DIR = os.environ.get("UPLOAD_DIR", os.path.abspath("uploads"))
os.makedirs(UPLOAD_DIR, exist_ok=True)

app = FastAPI(title="EdumID AI photo worker", version="1.0.0")

# WorkerContext pool — models warm here, loaded once, shared across requests.
_wctx = None


class ProcessRequest(BaseModel):
    photo_id: str
    original_path: str  # absolute path to the stored original


@app.on_event("startup")
def warm_models():
    """Load insightface / rembg / bisenet once at startup — never per-request."""
    global _wctx
    core.init_sessions()          # FaceAnalysis + MediaPipe + rembg + cv2.dnn.Net
    _wctx = core._build_worker_context()   # full WorkerContext pool (CONCURRENT_WORKERS)
    core._get_haar_cascade()      # warm the haar cascade for the quality gate


@app.get("/health")
def health():
    return {"status": "ok", "warmed": _wctx is not None}


def _quality_gate(img_bgr) -> str:
    """C33 quality gate — `review` on the no-face / multi-face path.

    Fully self-contained: detects faces on the ORIGINAL with the warmed haar
    cascade. 0 faces or more than 1 face → `review` (still processed + saved);
    exactly 1 face → `ok`. Any measurement error falls back to `ok` so a
    broken cascade never rejects a photo outright.
    """
    try:
        cascade = core._get_haar_cascade()
        if cascade is None:
            return "ok"
        gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
        faces = cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5, minSize=(40, 40))
        n = len(faces)
        if n == 0 or n > 1:
            return "review"
        return "ok"
    except Exception:
        return "ok"


@app.post("/process")
def process(req: ProcessRequest):
    """Process one stored original. Models are warm — no load happens here."""
    photo_id = req.photo_id
    original_path = req.original_path

    img_bgr = cv2.imread(original_path)
    if img_bgr is None:
        return {"processed_url": None, "quality": "error",
                "error": f"could not read original: {original_path}"}

    try:
        result_rgb = core.auto_process_image(img_bgr, wctx=_wctx, path=original_path)
    except Exception as exc:
        return {"processed_url": None, "quality": "error",
                "error": f"processing failed: {exc}"}

    out_name = f"{uuid.uuid4().hex}.jpg"
    out_path = os.path.join(UPLOAD_DIR, out_name)
    try:
        core.auto_save_jpeg(np.ascontiguousarray(result_rgb), out_path, quality=90)
    except Exception:
        cv2.imwrite(out_path, cv2.cvtColor(result_rgb, cv2.COLOR_RGB2BGR))   # 1024×1024 RGB JPEG fallback

    return {
        "processed_url": out_path,
        "photo_id": photo_id,
        "quality": _quality_gate(img_bgr),
        "error": None,
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host=os.environ.get("HOST", "127.0.0.1"),
                port=int(os.environ.get("PHOTO_AI_SERVICE_PORT", "8000")))
