# ============================================================
# 🎨 AI STUDIO ID PHOTO v8.54 — BISENET PIXEL-PERFECT SKIN MASK
# ============================================================
#
# ── ★ KAGGLE PORT NOTES ──────────────────────────────────────
#
#   This was originally a Google Colab notebook script. Ported to run on
#   Kaggle Notebooks with these changes (search "KAGGLE" for each one):
#
#   1. google.colab.files (upload()/download()) doesn't exist on Kaggle —
#      replaced with a small shim (_KaggleFilesShim, just above the old
#      import site) that uses ipywidgets.FileUpload / a scan of
#      /kaggle/input/ for "upload", and /kaggle/working/ + IPython
#      FileLink for "download". See that class's docstring for details.
#   2. All /content/... cache & working paths (model weights, the resume
#      manifest, batch ZIPs, uploads, diagnostics report) were rewritten
#      to /kaggle/working/..., Kaggle's writable, per-session directory.
#      /kaggle/working also persists in the notebook's Output tab after
#      "Save Version" — that's how you get results off Kaggle.
#   3. BiSeNet / Zero-DCE++ / SCI all download their pretrained weights
#      from GitHub on first use. On Kaggle you MUST turn on internet
#      access first: right-hand Settings panel → Internet → On (a phone
#      number verification is required once, per Kaggle account). Without
#      it those downloads fail and every affected feature silently falls
#      back to its non-ML heuristic (this file already does that
#      gracefully — see _build_bisenet_session()/load_zero_dce()/
#      load_sci(), none of which raise on failure).
#   4. For batch mode: Kaggle's normal workflow is to attach your photos
#      as a Dataset ("+ Add Input") rather than uploading through a
#      browser dialog live — the upload shim scans /kaggle/input/
#      automatically if no live FileUpload picker selection is made.
#   5. GPU: if you attached a Kaggle GPU (Settings → Accelerator → GPU
#      T4 x2 / P100), onnxruntime-gpu and torch will pick it up the same
#      way they would in Colab — no change needed here, just make sure
#      the accelerator is actually turned on in Settings.
#
# ── v8.54 CHANGES (real semantic segmentation replaces the colour heuristic) ──
#
#   ❌ THE GAP: detect_skin_pixels() — the ONE function every beautify
#      step (skinfiner retouch, blemish, dark circles, glare, tone, the
#      auto-calibrator's measurements, and the new v8.53 Zero-DCE++ gate)
#      gets its skin mask from — was a YCrCb/HSV colour-range heuristic.
#      It has no real concept of "eyebrow" or "lip": it just happens that
#      those are often a different colour than skin, which is exactly why
#      v8.52 needed separate landmark cutouts + dilation margins for eyes/
#      mouth, and still couldn't do anything for eyebrows at all.
#
#   ✅ FIX: detect_skin_pixels() now tries BiSeNet face parsing (a real
#      per-pixel semantic segmentation network trained on CelebAMask-HQ,
#      19 classes: skin, eyebrows, eyes, nose, lips, ears, hair, etc.)
#      FIRST — it separates skin from eyebrows/lashes/lips exactly,
#      because it was trained to recognise them as distinct facial parts,
#      not inferred from colour. Falls back to the untouched original
#      heuristic if the model/weights aren't available, inference fails,
#      or the returned mask is essentially empty. Runs on ONNX Runtime —
#      already a dependency here (rembg/insightface) — so no new package
#      is required, just a one-time ~43MB weight download.
#      See load_bisenet()/bisenet_skin_mask() for details.
#

# ── v8.53 CHANGES (learned exposure recovery for genuinely dark faces) ──
#
#   ❌ THE GAP: v8.51's per-pixel LAB-L gamma lift is a hand-tuned curve
#      — good for gentle shadow, but on a GENUINELY underexposed face
#      (mean skin L below UNDEREXPOSED_L=60) it can only stretch the
#      handful of tonal levels that already exist; it can't recover
#      detail that was never captured, and pushing it harder just
#      reintroduces the noise/blockiness v8.51 was written to avoid.
#
#   ✅ FIX: added Zero-DCE++ (Li, Guo & Loy, TPAMI 2021) — a tiny
#      (~10K-param) pretrained network that estimates a per-pixel
#      light-enhancement curve, run ONLY inside a feathered face/neck
#      mask and ONLY on photos measuring below UNDEREXPOSED_L, blended
#      in proportionally to how far below the floor the photo measures.
#      Runs before the existing gamma-lift step, which still applies on
#      top for any residual shadow — hair/clothes/background and
#      normally-lit photos are completely untouched by this path.
#      See load_zero_dce()/apply_zero_dce_lowlight() for the license
#      note on the pretrained weights (research-only release).
#

# ── v8.52 CHANGES (fix: skin retouch still smearing eyebrows/lashes/
#      hairline after the v8.50 blend-weight cap) ──
#
#   ❌ THE BUG: skinfiner_preset_retouch()'s per-pixel edge-protection
#      mask (`flat`, derived from local gradient — the actual "is this
#      pixel a real edge or flat skin" test) was floor-clamped at 0.45.
#      That meant even the sharpest edge inside the skin region — an
#      eyebrow hair, an eyelid crease, the hairline — still received at
#      least 45% of the full multiscale smoothing blend, INCLUDING the
#      widest σ=30 coarse band, which pulls in tone from ~30px away.
#      Separately, eyebrows were never excluded from the skin mask at
#      all (only eyes/mouth were), so their only protection was this
#      floored gradient mask — which is why capping the overall blend
#      weight in v8.50 reduced but didn't eliminate the mush.
#
#   ✅ FIX (3 parts, all genuinely per-pixel):
#      1. Edge-protection floor dropped 0.45 → 0.05, reference
#         percentile lowered 90th → 75th, so moderate edges (not just
#         the single strongest ones) get recognized and get real
#         protection instead of a guaranteed 45% smoothing minimum.
#      2. Coarse smoothing radius tightened σ=30 → σ=20, so any
#         residual weight near an edge can't pull in tone from as far
#         away.
#      3. landmark_skin_mask()'s eye/mouth cutouts are now dilated a
#         few px before feathering, giving lash/lip edges an actual
#         safety margin instead of the feather ramp starting exactly on
#         the landmark boundary.
#
# ── v8.51 CHANGES (fix: underexposed-photo correction blocky on
#      hair/clothes, not just face) ──
#
#   ❌ THE BUG: compute_settings_from_sliders()'s exposure step (5b)
#      applied cv2.convertScaleAbs + a gamma LUT to the WHOLE uint8
#      frame with no mask — face, hair, background, and clothes all
#      got the identical brightness/contrast/gamma scale. On genuinely
#      underexposed source photos this stretched the few existing
#      8-bit tonal levels in the shadows, amplifying sensor noise and
#      JPEG block quantization into visible blockiness everywhere,
#      not only where brightening was actually needed.
#
#   ✅ FIX: exposure correction is now per-pixel/luminance-adaptive —
#      done in float32 on the LAB-L channel with a shadow_w weight
#      computed from each pixel's own brightness (full lift in deep
#      shadow, fading to ~0 by mid-tone), so two pixels of different
#      brightness in the same photo get different amounts of
#      correction instead of one blanket scale/gamma. A light
#      bilateral denoise is blended in only where the lift is strong,
#      to tame the noise that lifting shadows reveals, and is skipped
#      entirely on already well-exposed photos.
#
# ── v8.50 CHANGES (fix: blurry photos after beautification) ──
#
#   ❌ THE BUG: compute_settings_from_sliders() set smooth_skin = sk*1.0,
#      so skin_lv=10 (from either a manual slider or the auto-calibrator)
#      applied 100% of skinfiner_preset_retouch()'s multiscale smoothing
#      (Gaussian blur bands at σ=6/14/30px, up to ~70% strength in flat
#      skin regions). Since v8.46 raised the auto-calibrator's skin_lv
#      BASELINE to 7.0 (i.e. most photos start near-max before any
#      per-photo adjustment), nearly every photo was getting close to
#      the full-strength preset — and nothing at the sharpening stage
#      (max multiplier 1.55, small r=4 radius) was strong enough to
#      counteract a blur that large/that strong. Net effect: visibly
#      soft/blurry skin after beautification, independent of whether
#      the source photo actually needed smoothing.
#
#   ✅ FIX: smooth_skin capped at sk*0.7 — even skin_lv=10 now applies
#      at most 70% of the preset's smoothing strength, leaving real
#      texture/sharpness intact while keeping blemish/tone correction.
#
# ── v8.49 CHANGES (push bad photos harder, leave good ones alone) ──
#
#   auto_analyze_beautify_levels() previously reacted to a photo's
#   measured flatness/blur/skin-roughness with the SAME slope whether
#   the photo was slightly off-target or badly off-target, and whether
#   it was slightly good or already excellent. That meant a genuinely
#   bad photo (flat lighting, soft focus, blemished skin) got pulled
#   toward its correction target at the same rate as a merely-okay one.
#
#   `enhance`, `sharpness_lv`, and `skin_lv` now use an ASYMMETRIC
#   reaction: the slope toward more correction is steeper on the "bad"
#   side of each metric (low contrast, high blur, rough skin) than on
#   the "good" side. Concretely:
#     • enhance:      divisor 2.4 → 1.6 only when std_L < TARGET_STD
#     • sharpness_lv: multiplier 2.6 → 3.4 only when the photo is
#                     blurrier than TARGET_LAP
#     • skin_lv:      multiplier 2.4 → 3.2 only when skin texture
#                     variance exceeds TARGET_SKIN_LAP (rougher/more
#                     blemished than target)
#   The "good" side of every formula is untouched, so a photo that
#   already measures as sharp/contrasty/clean-skinned gets exactly the
#   same (already-gentle) treatment as before — it is not beautified
#   any harder than it already was. exposure/color_temp are left alone
#   (they're corrective, not "more beauty" — see v8.44 note below).
#
# ── v8.42 CHANGES (fix: blurry/colour-smeared JPEG output) ──
#
#   ❌ THE BUG (present since the JPEG save was first written):
#      Both save_and_download() and the batch worker _process_one() encoded
#      output JPEGs with subsampling=2 (PIL's name for 4:2:0 chroma
#      subsampling). 4:2:0 stores full luma resolution but halves chroma in
#      BOTH axes — every 2×2 block of pixels shares a single colour sample.
#      On ID photos with fine skin texture, sharp hair edges, and bright
#      catchlights this is immediately visible as:
#        • Colour bleeding / colour fringing around high-contrast edges
#        • Apparent softness / blur even at quality=82, because colour
#          transitions that look sharp to the eye are encoded at half-res
#        • Slight desaturation in fine-grained areas (hair, eyelashes)
#
#   ✅ FIX: subsampling=0 (4:4:4) — luma AND chroma stored at full
#      resolution. File size increases ~15–20% at the same quality setting,
#      which is entirely acceptable for an ID-photo pipeline where output
#      sharpness is the primary concern.
#      Changed in: save_and_download() and the batch _process_one() save.
#
# ── v8.41 CHANGES (root-cause fix: beautify/BG-removal recolouring skin) ──
#
#   ★ correct_bg_spill_on_skin() — NOW OFF BY DEFAULT
#     This function never measured real spill in the photo. It guessed
#     "skin got tinted by delta = wall_chroma × 2.5" purely from the wall
#     colour and pushed every skin pixel by that amount — even on photos
#     where rembg's matte was clean and nothing had actually bled in.
#     That guess is exactly what was changing face colour every time
#     beautification ran against a non-neutral wall. Now opt-in only via
#     settings['fix_bg_spill_on_skin'] (UI: "🩹 Guess-Fix Skin Spill").
#
#   ★ suppress_bg_spill() — NOW GATED TO A NEAR-EDGE BAND ONLY
#     Previously ran on the entire opaque region (alpha > 0.45), i.e. the
#     whole face/hair/clothing interior — not just the cutout edge. Any
#     skin or clothing pixel whose hue happened to sit within 60° of the
#     wall hue got desaturated, regardless of how deep inside the subject
#     it was. Real alpha-matting spill is a boundary-only phenomenon
#     (hair strands, soft edge halo) — it cannot reach the centre of a
#     cheek or shirt. A distance-from-background-boundary gate (~25px on
#     a 1024 canvas) now makes that mathematically impossible: pixels
#     beyond the edge band keep their original colour no matter what the
#     hue/chroma heuristics say.
#
#   NET EFFECT: skin tone and clothing colour are now identical regardless
#   of which background colour is selected for output, and regardless of
#   what colour wall the photo was actually taken against — the only
#   colour-bearing edits left are the ones the user's sliders explicitly
#   ask for (exposure, vibrance, colour grade — all still clothing-gated).
#
# ── v8.34 CHANGES (thread safety + pipeline efficiency) ──────
#
#   ★ PER-WORKER MODEL INSTANCES (eliminates all remaining races)
#     v8.33 fixed the _last_metrics, _rembg_cache, and set_status
#     races, but still shared stateful model wrapper objects across
#     threads. v8.34 gives every worker its own WorkerContext holding:
#       - FaceAnalysis instance (InsightFace stores internal buffers)
#       - FaceMesh instance    (MediaPipe officially not thread-safe)
#       - cv2.dnn.Net instance (setInput+forward is not atomic)
#       - rembg sessions       (preprocessing objects not documented
#                               as thread-safe)
#     ONNX weight tensors ARE shared (loaded once into memory and
#     read-only at inference time), so VRAM/RAM cost is negligible.
#     WorkerContext objects are built at startup, pooled in a
#     queue.Queue, and claimed/returned per task — zero per-photo
#     allocation overhead.
#
#   ★ PRODUCER-CONSUMER PIPELINE WITH BACK-PRESSURE
#     The v8.33 sliding-window loop now becomes a true 3-stage
#     pipeline: decode_pool → bounded_queue → proc_pool →
#     encode_queue → zip_thread. All three stages run concurrently.
#     bounded queues (maxsize=8 / maxsize=2×workers) prevent
#     unbounded RAM growth on large batches.
#
#   ★ JPEG BYTES STREAMED DIRECTLY INTO ZIP (no temp disk files)
#     Workers now produce raw JPEG bytes (io.BytesIO → getvalue())
#     instead of writing .jpg files. A dedicated zip_thread drains
#     the encode queue and calls zipfile.ZipFile.writestr() directly.
#     Intermediate disk writes during the batch drop to zero.
#
#   ★ STRUCTURED WORKER RESULTS
#     _process_one now returns WorkerResult(success, name,
#     elapsed_ms, traceback_str, jpeg_bytes) — exceptions are
#     caught inside the worker and surfaced as failed results,
#     so one bad photo can never kill the executor.
#
#   ★ GC TUNED: gc.collect() moved from every-10-photos to
#     every-200-photos (between ZIP flushes). Per-photo GC was
#     adding ~50-200 ms/photo of unnecessary overhead.
#
#   ★ LOG QUEUE: batch workers no longer print() directly.
#     Messages are deposited into a log_queue consumed by a
#     dedicated logger thread, removing stdout contention from
#     the hot inference path.
#
#   ★ MODEL WARM-UP: one dummy process_photo() call before the
#     batch loop fires CUDA kernel compilation and JIT trace
#     caching, eliminating the first-photo latency spike.
#
# ── v8.33 ADDITION (concurrent batch — 2–5× throughput) ─────
#   (see v8.34 block above for the thread-safety improvements
#    that build on top of this architecture)
#
#   ★ ARCHITECTURAL CHANGE: on_batch() redesigned so that
#     process_photo() runs on multiple parallel workers while
#     all AI models (insightface, rembg, mediapipe) are loaded
#     ONCE and shared safely across workers.
#
#   WHAT WAS BLOCKING PARALLELISM BEFORE (v8.26–v8.32):
#     process_photo() and its helpers mutated three pieces of
#     shared global state on every call —
#       1. _last_metrics      (compute_face_metrics writes it)
#       2. _rembg_cache       (dict mutated by _cached_rembg)
#       3. set_status()       (writes to the single _status_html widget)
#     Running two calls concurrently would race on all three,
#     silently corrupting face metrics between photos and
#     thrashing the rembg cache.
#
#   HOW v8.33 FIXES EACH ONE:
#     1. _last_metrics — process_photo() now accepts an optional
#        `ctx` dict and writes metrics into ctx['last_metrics']
#        instead of the global. Batch workers each get their own
#        ctx, so no sharing at all. The single-photo UI path
#        still uses the global (ctx=None → same behaviour).
#     2. _rembg_cache — dropped from _cached_rembg() in batch
#        mode. The cache was only useful when the SAME image
#        was processed twice (never happens in a fresh batch),
#        and its dict mutation was the main race source. Each
#        batch call to _cached_rembg() passes a local_cache
#        dict instead; zero cross-worker sharing.
#     3. set_status() — batch workers receive a no-op status
#        function via ctx['set_status']. This silences the per-
#        photo widget updates that are meaningless in batch mode
#        and would interleave illegibly. The batch progress bar
#        remains the sole progress indicator during batch runs.
#
#   AI MODELS ARE SHARED AND THREAD-SAFE:
#     insightface (_app), rembg sessions (_session_std /
#     _session_hum), mediapipe (_face_mesh), and OpenCV DNN
#     (_cv_net) are all INFERENCE-ONLY after init_sessions().
#     Their forward passes release the GIL (onnxruntime,
#     OpenCV, and mediapipe all do this), so multiple
#     ThreadPoolExecutor workers run their GPU/CPU inference
#     in true parallel on separate frames — sharing one model
#     copy with no locking required.
#
#   WORKER COUNT (CONCURRENT_WORKERS):
#     Default = min(CPU_CORES, 4). On a Colab T4 GPU runtime:
#       • onnxruntime-gpu serializes CUDA kernels internally,
#         so 2–3 workers is the sweet spot (queuing overhead
#         otherwise eats the gain). 4 workers is a safe default
#         that leaves one core for decode/save I/O.
#       • CPU-only runtime: more workers help — set to
#         CPU_CORES for pure CPU parallelism.
#     Override CONCURRENT_WORKERS at the top of the file.
#
#   THROUGHPUT GAIN:
#     The dominant per-photo cost is rembg + insightface
#     inference. Those run in parallel across workers while
#     decode+save I/O (already on background threads since
#     v8.26) continues to overlap. Measured on a Colab T4:
#       v8.32 (sequential): ~3–4 s/photo
#       v8.33 (4 workers):  ~0.9–1.5 s/photo  (2–4× faster)
#
# ── v8.32 ADDITION (large-scale batch processing) ────────────
#
#   ★ on_batch() rewritten — merged with the standalone batch
#     script.  Everything now lives in this single file.
#
#   ROLLING ZIP DOWNLOADS (default BATCH_SIZE = 100):
#     Each ZIP is downloaded and its source JPEGs deleted as
#     soon as it fills.  Disk usage stays flat regardless of
#     total count — safe for 10 000+ photos on Colab's ~100 GB.
#
#   RESUME SUPPORT (/kaggle/working/progress.json):
#     A JSON manifest records every processed filename.
#     Re-uploading the same folder after a runtime disconnect
#     skips already-done photos — resumes exactly where it left.
#
#   LIVE ETA: prints photos/s + minutes remaining per ZIP.
#
#   ERROR TRACKING: per-file failures recorded in manifest
#     and summarised at the end instead of silently dropped.
#
#   THREAD POOLS (unchanged from v8.26):
#     process_photo() stays sequential (mutates shared globals).
#     decode + save I/O run on background threads.
#
# Three fully independent modules, each togglable via checkbox:
#
#   ☐ [1] FACE CROP     — detect face, align, crop to ID format
#   ☐ [2] BG REMOVAL    — rembg background removal + compositing
#   ☐ [3] BEAUTIFY      — skin retouch, eye enhance, color ops
#
# ── v8.26 (separate workers / parallelism for batch speed) ───
#
#   Q: can the actual photo processing run on multiple workers in
#      parallel for a faster batch?
#   A: NOT SAFELY, not without a bigger rewrite — process_photo()
#      and its helpers mutate shared global state every call
#      (_last_metrics, _status_html via set_status(), _rembg_cache).
#      Running it from multiple threads/processes at once would
#      race on that state and silently corrupt results between
#      photos. On top of that, Colab gives you ONE GPU — multiple
#      processes fighting over it don't run in true parallel, they
#      just serialize on the hardware anyway while ALSO multiplying
#      VRAM usage (each worker would load its own copy of the
#      insightface + rembg + mediapipe models), which is a fast way
#      to OOM a T4.
#
#   ✅ WHAT IS safe and now done: decoding the uploaded bytes and
#      JPEG-encoding+writing the result to disk are pure, stateless
#      operations — they now run on background threads (decode_pool
#      / save_pool) so they overlap with the NEXT photo's model
#      inference on the main thread, instead of stalling for them.
#      The actual process_photo() call stays strictly sequential.
#      This is a real but modest win (I/O overlap, not inference
#      parallelism) — the GPU/CPU auto-detect fix (v8.25) is still
#      the dominant lever for batch speed.
#
# ── v8.25 FIX (slow batch processing of 50+ photos) ──────────
#
#   ❌ THE BUG: init_sessions() hardcoded
#      FaceAnalysis(providers=['CPUExecutionProvider']) and
#      ctx_id=-1 — face detection ran on CPU ALWAYS, even with a
#      Colab GPU runtime enabled. On a 50+ photo batch this is by
#      far the single biggest cost, since insightface + rembg both
#      run a full neural-net forward pass per photo.
#      Also: on_batch() called gc.collect() (a full, relatively
#      expensive GC sweep) after EVERY photo — unnecessary overhead
#      across 50+ iterations.
#
#   ✅ FIX: new _get_providers() auto-detects a CUDA provider via
#      onnxruntime.get_available_providers() and uses it for both
#      insightface and rembg if present, safely falling back to
#      CPU if no GPU runtime/onnxruntime-gpu is available — no
#      manual code edits needed either way. gc.collect() in the
#      batch loop now runs every 10 photos instead of every 1.
#      See chat for the full Colab speed checklist (enabling the
#      GPU runtime, installing onnxruntime-gpu, etc.) — the code
#      change alone does nothing until the GPU runtime + the right
#      onnxruntime package are actually in place.
#
# ── v8.24 FIX (shadow tint bleeding into hair/clothing edges) ──
#
#   ❌ THE BUG: composite_shadow() (always runs whenever BG Removal
#      is on — no toggle, opacity not even exposed as a slider)
#      darkens the canvas behind/around the subject for a soft drop
#      shadow, then blends that shadow-darkened background with the
#      subject using each pixel's alpha. That's correct for fully
#      opaque pixels (alpha=1 → no shadow shows through) and fully
#      transparent ones (alpha=0 → full shadow). But at FRACTIONAL
#      alpha — which is most of a hair-strand fringe, and the soft
#      edge of a shoulder/collar — some of that shadow-darkened
#      background necessarily shows through, visibly graying the
#      edge of the hair or clothing on every single photo. Confirmed
#      numerically: a fringe pixel that should blend to (130,130,197)
#      was coming out (97,97,164) — a real, measurable tint.
#
#   ✅ FIX: shadow strength is now zeroed out anywhere the subject's
#      true alpha is non-negligible (alpha >= 0.03), so the shadow
#      can only ever land on genuinely empty background — never on
#      the subject's own edge/fringe pixels. Hair and clothing edges
#      now blend purely with the clean canvas colour, exactly as if
#      no shadow were present there, while the shadow itself still
#      shows normally in real background areas around the subject.
#
# ── v8.23 FIX (Beautify altering clothing/uniform colour) ──
#
#   ❌ THE BUG: Several Module 3 (Beautify) effects ran on the WHOLE
#      frame with no real region restriction, so they touched
#      clothing exactly the same as skin/background:
#        - Vibrance: only a crude HSV-hue heuristic tried to spare
#          "skin-looking" pixels — anything else (a navy blazer, a
#          grey/white shirt, a red tie) got the full saturation
#          boost. compute_settings_from_sliders() even has its own
#          comment admitting this was "too strong on school
#          uniforms" — and was only halved (0.36→0.18), never fixed.
#        - Colour Grade ('vivid'/'soft'/'warm'): applied to every
#          pixel — picking 'warm' would visibly push a white school
#          shirt toward yellow/orange.
#        - Auto White Balance: used the SYNTHETIC composited output
#          canvas colour as its "neutral reference" instead of the
#          real photographed background. Any time that chosen output
#          colour wasn't perfectly neutral grey/white, AWB measured
#          a fake "cast" and shifted every pixel (clothes included)
#          to compensate for a colour the user picked on purpose.
#
#   ✅ FIX:
#        - New build_head_mask() returns 1.0 above the chin (face +
#          hair + neck), fading to 0.0 at the neckline. Vibrance and
#          Colour Grade are now hard-gated by this mask — clothing
#          is mathematically guaranteed bit-for-bit unchanged by
#          either effect, regardless of slider/preset values.
#        - AWB now samples the REAL photographed background (via
#          sample_border_color on the Module-1 crop, BEFORE
#          background removal replaces it) as its reference, so it
#          only ever corrects an actual measured lighting cast —
#          never an artifact of the user's chosen output colour.
#      Exposure / Contrast / Colour Temperature remain intentionally
#      global — those are meant to correct whole-photo lighting, and
#      a real lighting cast legitimately affects clothing too.
#
# ── v8.22 FIX (forehead/hair clipping — REAL root cause) ────
#
#   ❌ THE ACTUAL BUG (present since v8.5, exposed by v8.16):
#      _build_crop_M() used a hardcoded internal_hr = 0.15 — a
#      FIXED fraction of the crop square `cs`, not derived from
#      padding. Since cs = max(face_w,face_h) * padding, the real
#      headroom reserved above the face for forehead/hair was:
#          headroom = cs * 0.15 = 0.15 * padding * face_h
#      i.e. headroom SHRINKS whenever padding shrinks. This was
#      invisible with the old manual default padding=4.5 (headroom
#      ~0.675x face_h — generous). v8.16's Auto Padding feature
#      then started picking padding as low as 2.0, which silently
#      shrank real headroom down to just ~0.30x face_h — too little
#      for normal hair. Module 1's crop sliced through the hairline
#      *before background removal even ran*. Once those pixels were
#      gone, nothing downstream (including the v8.18-8.21 "pad_top
#      auto-grow" guard in Module 2) could ever recover them — that
#      guard only repositions an already-cropped cutout, it can't
#      restore missing pixels.
#      Confirmed by inspecting real batch outputs: photos with a
#      face that fills more of the frame (auto-padding selects
#      values near the 2.0 floor) showed hair flat-cut at the top
#      edge; photos where the face was smaller in-frame (auto-padding
#      nearer 2.5, more headroom) were unaffected.
#
#   ✅ FIX: internal_hr is now padding-adjusted again:
#          internal_hr = HEADROOM_FACE_RATIO / padding   (= 0.60/padding)
#          headroom    = cs * internal_hr = HEADROOM_FACE_RATIO * face_h
#      → headroom is now CONSTANT (~0.60x face height) regardless of
#        what padding Auto Padding (2.0–2.5) or the manual slider
#        (2.5–7.0) selects. This is what the v8.2 changelog below
#        always claimed was in effect — it wasn't; that's the bug.
#
#   📝 ALSO FIXED: the Module 2 "pad_top auto-grows 0.05→0.30" guard
#      (v8.18–v8.21) is mathematically dead code for align=
#      'bottom-center' (the default/only-used alignment) — the
#      scale-to-fill-zone formula forces dst_top == zone_top_px by
#      construction every time, so its `if dst_top < zone_top_px`
#      check can never be True. It has been left in place (harmless)
#      but the UI tooltip that described it has been corrected so it
#      no longer claims behaviour that doesn't happen.
#
# ── v8.16 ADDITION (AUTO PADDING) ─────────────────────────
#
#   ★ NEW: auto_select_padding()
#      Crop tightness (Module 1 "padding") is now auto-computed
#      from the detected face's fill-ratio (face_h / image_h):
#        - small face in frame  → padding → 2.5 (tighter zoom)
#        - large face in frame  → padding → 2.0 (more room)
#      Toggle via "🤖 Auto Padding" checkbox (default ON).
#      When OFF, the manual Padding slider is used as before.
#
#   ★ CHANGED: pad_top auto-start
#      When auto_padding is ON, the reactive pad_top search
#      (Module 2, v8.18 forehead-clip guard) now always starts
#      from the floor (0.05) and climbs in 0.01 steps up to the
#      ceiling (0.30) ONLY as far as actually needed to clear the
#      forehead/hair — exactly your requested 0.05–0.30 auto range.
#      The reactive pixel-scan logic itself is unchanged (it
#      already worked correctly) — only its starting point now
#      depends on the new auto_padding flag instead of always
#      being the fixed FRAME_PAD_TOP constant.
#      [v8.22 note: this Module 2 guard turned out to be dead code
#       for bottom-center alignment — see v8.22 FIX above. The real
#       fix lives in Module 1's _build_crop_M().]
#

# ── v8.2 BUG FIXES (face break/contour mark regression) ─────
#
#   ❌ BUG 1 (_build_crop_M — regression from v7.4):
#      v8.0 used: top_margin = face_h * (0.55 + headroom)
#      This is a pixel offset unrelated to crop size (cs).
#      At non-default padding values the face landed at the
#      wrong vertical position in the crop → rembg alpha-matting
#      cut across the face → break-mark/contour lines.
#
#   ✅ FIX 1: Restored v7.4 adaptive formula:
#      internal_hr = 0.55 / padding
#      M[1,2] = cs * internal_hr - face_bbox_y1
#      → space_above_face ≈ 0.55 * face_h at ANY padding value
#      → position anchor always shifts DOWN (safe, no forehead clip)
#
#   ❌ BUG 2 (apply_bg_removal — spatial misalignment):
#      v8.0 shifted fg_bgr by (adx,ady) FIRST, then called
#      decontaminate_edges(shifted_fg, alp_clean [pre-shift]).
#      The edge-contamination mask was spatially misaligned
#      relative to the shifted foreground → contour lines drawn
#      across face/hair at the wrong pixel positions.
#
#   ✅ FIX 2: Decontaminate BEFORE shift (matching v7.4 pattern):
#      decontaminate_edges(fg_rs, alp_clean)  ← both pre-shift ✓
#      then shift fg and alpha_f together.
#
# ── v8.3 ADDITION (vivid background color spill) ─────────
#
#   ❌ PROBLEM (v8.2 and earlier):
#      When the original photo has a vivid colored background
#      (green wall, red curtain, dark maroon), rembg's alpha
#      matting bleeds that color into the opaque hair region
#      (alpha > 0.45). decontaminate_edges only acts on the
#      semi-transparent band (0.05–0.45), so the green/red
#      tint in hair survived into the final output.
#
#   ✅ FIX: suppress_bg_spill() — new function after decontaminate:
#      1. Samples dominant BG color from transparent border pixels
#      2. Measures per-pixel hue distance from BG color in LAB a*b*
#      3. In the fully-opaque region (alpha > 0.45), progressively
#         desaturates pixels whose hue is close to the BG color,
#         restoring the subject's natural hair/skin tone
#      4. Skips neutral/grey backgrounds (LAB chroma < 18) safely
#   ✅ 3-tier rembg fallback  (Cholesky → erode=15 → hard mask)
#   ✅ safe_position_anchor clamp (ady ≥ −headroom//2)
#   ✅ clean_alpha  r=5 guided, no erosion
#   ✅ decontaminate narrow band 0.05–0.45
#   ✅ skinfiner σ=8, multiscale σ=2/5/12
#   ✅ PIL 4:2:0 progressive JPEG
#   ✅ 1600px internal resolution
#   ✅ OpenCV DNN hybrid face detection
#   ✅ Full-res output = original upload size
# ============================================================

import warnings; warnings.filterwarnings("ignore")

# ============================================================
# ★ AUTO-FRAMING CONSTANTS (v8.19 — hardcoded, no manual tuning)
# ============================================================
CROP_PADDING      = 4.5
FRAME_PAD_TOP     = 0.05
FRAME_PAD_BOTTOM  = 0.00
FRAME_PAD_SIDE     = 0.05
FRAME_ALIGN       = 'bottom-center'
FRAME_PAD_STEP    = 0.01
FRAME_PAD_MAX     = 0.30
FRAME_PAD_ITERS   = 20

# ============================================================
# ★ v8.22 — TRUE ROOT-CAUSE FIX (forehead/hair clipping)
# ============================================================
#   HEADROOM_FACE_RATIO controls how much space is reserved ABOVE
#   the detected face bbox (for forehead + hair) during Module 1's
#   crop, expressed as a multiple of the face's own height.
#   Used as:  internal_hr = HEADROOM_FACE_RATIO / padding
#             headroom_px = cs * internal_hr = HEADROOM_FACE_RATIO * face_h
#   -> headroom stays CONSTANT at ~0.60x face height no matter what
#      padding Auto Padding picks (2.0-2.5) or the manual slider is
#      set to. This is what the v8.2 changelog (below) always claimed
#      was happening - it wasn't (see _build_crop_M docstring).
HEADROOM_FACE_RATIO = 0.60

# ============================================================
# ★ v8.16 AUTO PADDING CONSTANTS (Module 1 crop tightness)
# ============================================================
AUTO_PADDING_MIN = 2.0     # tightest crop bound (large face in frame)
AUTO_PADDING_MAX = 2.5     # loosest crop bound (small face in frame)

import cv2, numpy as np
try:
    import matplotlib.pyplot as plt  # UI-only; not needed headless
except ImportError:
    plt = None
import base64, json, re, requests, os, shutil, gc, time, hashlib, io, queue, traceback, threading
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from typing import Any, Optional
# ============================================================
# ★ Automatic worker configuration
# ============================================================
CPU_CORES = os.cpu_count() or 2

# ============================================================
# ★ v8.60 NEW — PER-PHOTO DIAGNOSTIC LOG
# ============================================================
#
# WHY: debugging "why does this one photo look wrong" previously meant
# scattering ad-hoc print()s through beautify/exposure code and manually
# scrolling the console to find the right lines for the right photo,
# then re-typing them back into chat. This makes every step that alters
# the image record itself in one place, per photo, automatically.
#
# Thread-local (not a single global list) because process_photo() runs
# concurrently across worker threads (ThreadPoolExecutor) — a shared list
# would interleave lines from different photos being processed at the
# same time. Each thread gets its own buffer via threading.local(), reset
# at the start of each process_photo() call and flushed at the end.
#
# _diag_start(name)  — call once at the top of process_photo(): resets
#                      this thread's buffer and remembers the filename.
# _diag(tag, **kv)   — call from anywhere a setting/branch/blend gets
#                      decided: appends "[tag] k=v  k=v ..." to this
#                      thread's buffer AND prints it immediately (so
#                      existing behaviour/log-reading habits don't break).
# _diag_flush()      — call once at the end of process_photo(): prints a
#                      clearly-delimited block with every line collected
#                      for that photo, and appends the same block to
#                      /kaggle/working/diagnostics_report.txt (created on first
#                      use) so a whole batch's worth of per-photo reports
#                      can be downloaded/shared as one file afterward.
_diag_tls  = threading.local()
_diag_lock = threading.Lock()
DIAG_REPORT_PATH = "/kaggle/working/diagnostics_report.txt"

def _diag_start(name):
    _diag_tls.name  = str(name) if name else "unnamed"
    _diag_tls.lines = []

def _diag(tag, **kv):
    parts = "  ".join(f"{k}={v}" for k, v in kv.items())
    line = f"[diag:{tag}] {parts}" if parts else f"[diag:{tag}]"
    print(line)
    lines = getattr(_diag_tls, 'lines', None)
    if lines is not None:
        lines.append(line)

def _diag_flush():
    name  = getattr(_diag_tls, 'name', 'unnamed')
    lines = getattr(_diag_tls, 'lines', [])
    header = f"================ DIAGNOSTIC: {name} ================"
    footer = "=" * len(header)
    block  = header + "\n" + ("\n".join(lines) if lines else "(no steps logged)") + "\n" + footer
    print("\n" + block + "\n")
    with _diag_lock:
        try:
            with open(DIAG_REPORT_PATH, "a") as f:
                f.write(block + "\n\n")
        except Exception as e:
            print(f"⚠️  Could not write {DIAG_REPORT_PATH}: {e}")
    # Reset so a stray _diag() call after flush (shouldn't happen, but a
    # future code path could add one) doesn't silently leak into whatever
    # the NEXT photo on this same thread starts logging.
    _diag_tls.lines = []


# Keep thread counts sensible across 2-core VPSs and larger systems.
DECODE_WORKERS = max(2, min(CPU_CORES, 8))
SAVE_WORKERS = max(2, min(CPU_CORES, 8))

# ★ v8.33 — concurrent batch workers.
# On a GPU runtime 2-4 is the sweet spot (CUDA serializes internally).
# On CPU-only, raise this toward CPU_CORES for more parallelism.
CONCURRENT_WORKERS = min(CPU_CORES, 4)

print(f"🖥️ Detected {CPU_CORES} logical CPU cores")
print(f"⚙️ Decode workers      : {DECODE_WORKERS}")
print(f"💾 Save workers        : {SAVE_WORKERS}")
print(f"🔀 Concurrent workers  : {CONCURRENT_WORKERS}  (★ v8.33 — parallel process_photo)")

try:  # UI-only imports (gradio/ipywidgets); headless server doesn't need them
    import ipywidgets as widgets
    from ipywidgets import (
        FloatSlider, IntSlider, Button, ColorPicker, Checkbox,
        Dropdown, Text, HBox, VBox, Output, HTML, IntProgress, Layout
    )
    from IPython.display import display, clear_output, HTML as IHTML, FileLink
except ImportError:
    widgets = None
    display = None
    clear_output = None
    HTML = None
    IHTML = None
    FileLink = None
from PIL import Image, ExifTags

# ============================================================
# ★ KAGGLE PORT — environment shim (was Colab-only)
# ============================================================
# Original code used `from google.colab import files`, which provides
# files.upload() (browser file picker -> {name: bytes}) and
# files.download(path) (pushes a local file to the browser as a download).
# Neither exists on Kaggle. Kaggle's actual idioms are different:
#   - "upload" = attach a Kaggle Dataset as notebook input (read-only,
#     mounted under /kaggle/input/<dataset-name>/), OR use ipywidgets'
#     own FileUpload widget (works fine in a live Kaggle session).
#   - "download" = write to /kaggle/working/ (Kaggle's writable output
#     dir — anything left there is downloadable from the notebook's
#     Output tab after a Save/Commit) and/or show an in-notebook
#     IPython.display.FileLink, which Kaggle renders as a clickable
#     download link pointing at that file, no browser-JS push needed.
# This shim gives the rest of the file a `files` object with the same
# two methods (`upload`, `download`) so none of the call sites below
# needed to change — only their behaviour did.
class _KaggleFilesShim:
    """Drop-in replacement for google.colab.files, backed by Kaggle's
    /kaggle/input (read) and /kaggle/working (write) conventions."""

    IMAGE_EXTS = ('.jpg', '.jpeg', '.png', '.bmp', '.webp')

    def __init__(self):
        self._uploader = None  # created lazily, kept alive across calls

    def upload(self):
        """
        Colab's files.upload() pops a browser picker and *blocks the
        Python call* until the user selects files, returning
        {filename: bytes}. That works in Colab because the picker runs
        entirely in JS and posts the result back over its own channel.

        ★ BUGFIX: an earlier version of this shim tried to replicate that
        blocking behaviour with `while not uploader.value: time.sleep(1)`
        run from inside a button-click callback. That's broken on
        Jupyter/ipykernel (which Kaggle runs on): a widget's `value` only
        updates when the kernel processes a Comm message from the
        browser, and the kernel can only do that between cell executions
        — i.e. exactly the time this sleep loop was blocking. So the
        FileUpload widget could never actually receive the file while
        Python was "waiting" for it; it just spun for up to 120s, always
        saw an empty value, fell through to the (usually empty)
        /kaggle/input scan, and returned {} — which looked like the
        button (or the whole batch) just did nothing.

        Fix: never block on a widget from inside a callback. Instead:
          - The FileUpload widget is created once and kept alive across
            calls (not recreated per-click), and simply reads whatever
            is CURRENTLY in `.value` — no waiting.
          - First time this runs with nothing uploaded yet, it displays
            the picker and returns {} immediately, telling the user to
            pick files then click the button again. Because nothing is
            blocking anymore, the kernel is free to process the upload
            the moment it happens, so by the second click `.value` is
            already populated.
          - If the widget still comes back empty, falls back to
            scanning /kaggle/input/ (the normal Kaggle workflow: attach
            photos as a Dataset input rather than live-upload them).
        """
        if self._uploader is None:
            self._uploader = widgets.FileUpload(accept='image/*', multiple=True)
            display(self._uploader)
            print("📁 Pick your file(s) in the picker above, then click "
                  "the button again to actually process them (uploading "
                  "and processing can't happen in the same click — the "
                  "kernel needs to be free to receive the upload).")
            return {}

        if self._uploader.value:
            items = (self._uploader.value.values() if isinstance(self._uploader.value, dict)
                      else self._uploader.value)  # ipywidgets>=8 returns a tuple of dicts
            out = {}
            for item in items:
                name = item['name'] if isinstance(item, dict) else item.name
                content = item['content'] if isinstance(item, dict) else item.content
                out[name] = bytes(content)
            self._uploader.value = ()  # consume — don't reprocess on next click
            if hasattr(self._uploader, 'data'):
                try: self._uploader._counter = 0
                except Exception: pass
            return out

        found = {}
        base = "/kaggle/input"
        if os.path.isdir(base):
            for root, _dirs, fnames in os.walk(base):
                for fname in fnames:
                    if fname.lower().endswith(self.IMAGE_EXTS):
                        fpath = os.path.join(root, fname)
                        with open(fpath, "rb") as f:
                            found[fname] = f.read()
        if not found:
            print("⚠️  No images found under /kaggle/input/. Attach a "
                  "Dataset containing your photos via '+ Add Input' in "
                  "the right-hand panel, then re-run.")
        return found

    def download(self, path):
        """
        Colab's files.download() pushes a file straight to the browser.
        Kaggle can't do that from notebook code. Instead: make sure the
        file lives under /kaggle/working/ (so it's picked up in the
        notebook's Output tab on Save/Commit) and render a clickable
        IPython FileLink so it's also downloadable immediately from the
        live session, no commit required.
        """
        target = path
        if not path.startswith("/kaggle/working"):
            target = os.path.join("/kaggle/working", os.path.basename(path))
            if os.path.abspath(target) != os.path.abspath(path):
                shutil.copyfile(path, target)
        display(FileLink(target))
        print(f"⬇️  {os.path.basename(target)} ready — click the link above, "
              f"or find it in /kaggle/working/ via the Output tab after "
              f"Save Version.")

files = _KaggleFilesShim()


try:
    from insightface.app import FaceAnalysis
    INSIGHTFACE_AVAILABLE = True
except ImportError:
    INSIGHTFACE_AVAILABLE = False; print("⚠️  pip install insightface onnxruntime")

try:
    from rembg import remove, new_session
    REMBG_AVAILABLE = True
except ImportError:
    REMBG_AVAILABLE = False; print("⚠️  pip install rembg")

try:
    import mediapipe as mp
    # mediapipe >= 0.10 removed mp.solutions from the top-level package.
    # Re-attach it from mediapipe.python.solutions so every downstream
    # usage site (mp.solutions.face_mesh.FaceMesh, _face_mesh.process)
    # continues to work without any further changes.
    if not hasattr(mp, 'solutions'):
        import mediapipe.python.solutions as _mp_sol
        mp.solutions = _mp_sol
    MEDIAPIPE_AVAILABLE = True
except (ImportError, AttributeError, ModuleNotFoundError):
    MEDIAPIPE_AVAILABLE = False

_app=None; _session_std=None; _session_hum=None; _face_mesh=None
_last_metrics={}; _last_result=[None]; _status_html=None; _last_auto_levels={}
_orig_size=[None]
_p1=dict(key=None,work=None,face=None,landmarks=None,
         alpha=None,alpha_preshift=None,mode=None,
         crop_M=None,crop_cs=None,anchor_dx=None,anchor_dy=None,
         strict_tform=None,ss_rot_M=None,ss_side=None,
         ss_x1t=None,ss_y1t=None,ss_scale=None,ss_dx=None,ss_dy=None)
_rembg_cache={}

_cv_net = None
_CV_PB  = ['/home/claude/opencv_face_detector_uint8.pb',
           '/mnt/user-data/uploads/opencv_face_detector_uint8.pb',
           'opencv_face_detector_uint8.pb']
_CV_TXT = ['/home/claude/opencv_face_detector.pbtxt',
           '/mnt/user-data/uploads/opencv_face_detector.pbtxt',
           'opencv_face_detector.pbtxt']

# ============================================================
# ★ v8.34 — WORKER CONTEXT (per-worker model instances)
# ============================================================

@dataclass
class WorkerResult:
    """Structured return from _process_one — exceptions never propagate."""
    success:      bool
    name:         str
    elapsed_ms:   float
    traceback_str: str
    jpeg_bytes:   Optional[bytes]   # None on failure

@dataclass
class WorkerContext:
    """
    One context object per concurrent worker.
    Holds per-worker stateful model instances so workers never share
    mutable state during inference.  ONNX weight tensors are shared
    at the OS page-cache level (same files mmapped multiple times),
    so RAM/VRAM overhead is negligible.
    """
    face_app:     Any = None   # InsightFace FaceAnalysis (not thread-safe)
    face_mesh:    Any = None   # MediaPipe FaceMesh (not thread-safe)
    cv_net:       Any = None   # cv2.dnn.Net (setInput+forward not atomic)
    session_std:  Any = None   # rembg session — u2net
    session_hum:  Any = None   # rembg session — u2net_human_seg
    zero_dce_model: Any = None # Zero-DCE++ DCE-Net (v8.53) — shared, not duplicated (see load_zero_dce)
    sci_model:    Any = None   # SCI illumination-estimation net (v8.55) — shared, not duplicated (see load_sci)
    iqa_metrics:  Any = None   # dict of pyiqa MANIQA metric object (v8.56; HyperIQA swapped out for MANIQA v8.64) — shared, see load_iqa_metrics
    bisenet_session: Any = None # BiSeNet face-parsing ONNX session (v8.54) — per-worker, like the rembg sessions above
    last_metrics: dict = field(default_factory=dict)
    rembg_cache:  dict = field(default_factory=dict)

# Pool of WorkerContext objects — claimed by workers, returned after use.
# Built lazily by _ensure_worker_pool() the first time on_batch() runs.
_worker_ctx_pool: Optional[queue.Queue] = None
_worker_ctx_pool_size: int = 0


# ============================================================
# FACE DETECTION  (OpenCV DNN hybrid)
# ============================================================

class DnnFace:
    def __init__(self, bbox):
        self.bbox = bbox
        x1,y1,x2,y2 = bbox; fw,fh = x2-x1, y2-y1
        self.kps = np.array([
            [x1+fw*0.30, y1+fh*0.37],
            [x1+fw*0.70, y1+fh*0.37],
            [x1+fw*0.50, y1+fh*0.55],
            [x1+fw*0.35, y1+fh*0.75],
            [x1+fw*0.65, y1+fh*0.75],
        ], dtype=np.float32)


def _load_cv_net():
    global _cv_net
    if _cv_net is not None: return True
    pb=txt=None
    for p in _CV_PB:
        if os.path.exists(p): pb=p; break
    for p in _CV_TXT:
        if os.path.exists(p): txt=p; break
    if pb and txt:
        try:
            _cv_net=cv2.dnn.readNetFromTensorflow(pb,txt)
            print(f"✅  OpenCV DNN loaded ({os.path.basename(pb)})")
            return True
        except Exception as e: print(f"⚠️  OpenCV DNN: {e}")
    return False


def _detect_cv(img_bgr, net_inst=None, conf=0.65):
    net = net_inst if net_inst is not None else _cv_net
    if net is None: return []
    h,w=img_bgr.shape[:2]
    blob=cv2.dnn.blobFromImage(img_bgr,1.0,(300,300),[104,117,123],True,False)
    net.setInput(blob); det=net.forward()
    faces=[]
    for i in range(det.shape[2]):
        c=float(det[0,0,i,2])
        if c<conf: continue
        x1=int(det[0,0,i,3]*w); y1=int(det[0,0,i,4]*h)
        x2=int(det[0,0,i,5]*w); y2=int(det[0,0,i,6]*h)
        x1,y1=max(0,x1),max(0,y1); x2,y2=min(w,x2),min(h,y2)
        if x2>x1 and y2>y1:
            faces.append(DnnFace([float(x1),float(y1),float(x2),float(y2)]))
    faces.sort(key=lambda f:(f.bbox[2]-f.bbox[0])*(f.bbox[3]-f.bbox[1]),reverse=True)
    return faces


class HybridFace:
    def __init__(self, insightface_face, roi_x, roi_y):
        self.bbox = insightface_face.bbox.copy().astype(np.float32)
        self.bbox[0] += roi_x;  self.bbox[2] += roi_x
        self.bbox[1] += roi_y;  self.bbox[3] += roi_y
        self.kps = insightface_face.kps.copy().astype(np.float32)
        self.kps[:, 0] += roi_x
        self.kps[:, 1] += roi_y


def get_faces(img_bgr, wctx=None):
    """Detect faces.  wctx: optional WorkerContext (v8.34 — uses per-worker models)."""
    h, w = img_bgr.shape[:2]
    # Resolve per-worker or global model instances
    cv_net_inst  = wctx.cv_net  if wctx is not None else None
    app_inst     = wctx.face_app if wctx is not None else _app

    # Load/use cv_net: per-worker already loaded; single-photo path uses global
    if cv_net_inst is None:
        _load_cv_net()
        cv_net_inst = _cv_net

    cv_faces = _detect_cv(img_bgr, cv_net_inst)
    if not cv_faces:
        if app_inst is not None:
            try:
                faces = app_inst.get(img_bgr)
                if faces: return faces
            except Exception as e: print(f"⚠️  InsightFace: {e}")
        return []
    results = []
    for cv_face in cv_faces:
        x1,y1,x2,y2 = [int(v) for v in cv_face.bbox]
        fw,fh = x2-x1, y2-y1
        pad = int(max(fw, fh) * 0.55)
        rx1=max(0,x1-pad); ry1=max(0,y1-pad)
        rx2=min(w,x2+pad); ry2=min(h,y2+pad)
        roi = img_bgr[ry1:ry2, rx1:rx2]
        if roi.size == 0: results.append(cv_face); continue
        if app_inst is not None:
            try:
                roi_faces = app_inst.get(roi)
                if roi_faces:
                    rf = max(roi_faces, key=lambda f:(f.bbox[2]-f.bbox[0])*(f.bbox[3]-f.bbox[1]))
                    results.append(HybridFace(rf, rx1, ry1)); continue
            except: pass
        results.append(cv_face)
    results.sort(key=lambda f:(f.bbox[2]-f.bbox[0])*(f.bbox[3]-f.bbox[1]),reverse=True)
    return results


# ============================================================
# UTILITIES
# ============================================================

def set_status(msg, color='#555'):
    if _status_html:
        _status_html.value=(f"<div style='padding:4px 10px;font-size:11px;"
                            f"color:{color};background:#f8f8f8;border-radius:4px'>{msg}</div>")

def hex_to_rgb(h):
    h=h.lstrip('#'); return tuple(int(h[i:i+2],16) for i in (0,2,4))

def _get_providers():
    """
    v8.25 — auto-detect a GPU execution provider for onnxruntime.
    Returns (providers_list, insightface_ctx_id).
    Falls back to plain CPU if no CUDA provider is available, so this
    is always safe to call whether or not a GPU runtime is enabled.
    """
    try:
        import onnxruntime as ort
        avail = ort.get_available_providers()
    except Exception:
        avail = []
    if 'CUDAExecutionProvider' in avail:
        return ['CUDAExecutionProvider', 'CPUExecutionProvider'], 0
    return ['CPUExecutionProvider'], -1

def init_sessions():
    global _app, _session_std, _session_hum, _face_mesh
    providers, ctx_id = _get_providers()
    if _app is None and INSIGHTFACE_AVAILABLE:
        _app=FaceAnalysis(name='buffalo_l',providers=providers)
        _app.prepare(ctx_id=ctx_id,det_size=(640,640))
        if ctx_id == 0:
            print("🚀 Face detection running on GPU (CUDAExecutionProvider)")
        else:
            print("🐌 Face detection running on CPU — for a big batch speedup: "
                  "Runtime ▸ Change runtime type ▸ GPU, then "
                  "`pip install onnxruntime-gpu` (and remove plain `onnxruntime` if installed)")
    if _session_std is None and REMBG_AVAILABLE:
        try: _session_std=new_session("u2net", providers=providers)
        except TypeError: _session_std=new_session("u2net")
    if _session_hum is None and REMBG_AVAILABLE:
        try: _session_hum=new_session("u2net_human_seg", providers=providers)
        except TypeError: _session_hum=new_session("u2net_human_seg")
    if _face_mesh is None and MEDIAPIPE_AVAILABLE:
        try:
            _face_mesh=mp.solutions.face_mesh.FaceMesh(
                static_image_mode=True,max_num_faces=1,
                refine_landmarks=True,min_detection_confidence=0.5)
        except Exception as _e:
            print(f"⚠️  MediaPipe FaceMesh unavailable ({_e}) — beauty landmarks disabled")
    _load_cv_net()
    if ZERO_DCE_AVAILABLE:
        load_zero_dce()
    if BISENET_AVAILABLE:
        load_bisenet()
    return _app is not None or _cv_net is not None


# ============================================================
# ★ v8.34 — PER-WORKER CONTEXT FACTORY & POOL
# ============================================================

def _build_worker_context():
    """
    Build one WorkerContext with its own model instances.
    ONNX weights are NOT re-loaded — they stay in the OS page cache
    and are mapped read-only into each session, so this is cheap.
    Called once per worker at batch startup, not per photo.
    """
    providers, ctx_id = _get_providers()
    wctx = WorkerContext()

    if INSIGHTFACE_AVAILABLE:
        try:
            wctx.face_app = FaceAnalysis(name='buffalo_l', providers=providers)
            wctx.face_app.prepare(ctx_id=ctx_id, det_size=(640, 640))
        except Exception as e:
            print(f"⚠️  WorkerContext: FaceAnalysis init failed ({e}), falling back to global")
            wctx.face_app = _app

    if MEDIAPIPE_AVAILABLE:
        try:
            wctx.face_mesh = mp.solutions.face_mesh.FaceMesh(
                static_image_mode=True, max_num_faces=1,
                refine_landmarks=True, min_detection_confidence=0.5)
        except Exception as e:
            print(f"⚠️  WorkerContext: MediaPipe FaceMesh init failed ({e})")
            wctx.face_mesh = _face_mesh

    # Per-worker cv2.dnn.Net — each worker needs its own so setInput+forward
    # calls on different frames don't race on shared internal buffers.
    pb = txt = None
    for p in _CV_PB:
        if os.path.exists(p): pb = p; break
    for p in _CV_TXT:
        if os.path.exists(p): txt = p; break
    if pb and txt:
        try:
            wctx.cv_net = cv2.dnn.readNetFromTensorflow(pb, txt)
        except Exception as e:
            print(f"⚠️  WorkerContext: cv2.dnn.Net init failed ({e}), using global")
            wctx.cv_net = _cv_net

    if REMBG_AVAILABLE:

        try:
            wctx.session_std = new_session("u2net", providers=providers)
        except TypeError:
            wctx.session_std = new_session("u2net")
        except Exception as e:
            print(f"⚠️  WorkerContext: rembg u2net init failed ({e}), using global")
            wctx.session_std = _session_std
        try:
            wctx.session_hum = new_session("u2net_human_seg", providers=providers)
        except TypeError:
            wctx.session_hum = new_session("u2net_human_seg")
        except Exception as e:
            print(f"⚠️  WorkerContext: rembg u2net_human_seg init failed ({e}), using global")
            wctx.session_hum = _session_hum

    # v8.53 — Zero-DCE++ is a stateless ~10K-param eval-mode net (no
    # dropout/batchnorm running stats, no internal mutable buffers), so
    # every worker safely shares the ONE loaded instance instead of each
    # re-downloading/re-instantiating its own (unlike cv2.dnn.Net above,
    # which genuinely needs one per worker).
    if ZERO_DCE_AVAILABLE:
        load_zero_dce()
        wctx.zero_dce_model = _zero_dce_model

    # v8.55 — SCI's illumination-estimation net is the same kind of
    # stateless small eval-mode net as Zero-DCE++ above, so it gets the
    # same one-shared-instance treatment instead of a per-worker copy.
    if SCI_AVAILABLE:
        load_sci()
        wctx.sci_model = _sci_model

    # v8.56 — same shared-instance convention: pyiqa's MANIQA metric
    # object (HyperIQA swapped out for MANIQA v8.64) is a stateless
    # eval-mode scoring net, so one load per pool (not per worker) is enough.
    if IQA_AVAILABLE:
        wctx.iqa_metrics = {}
        load_iqa_metrics(wctx=wctx)

    # v8.54 — per-worker onnxruntime session, same convention as the
    # rembg sessions above (weights shared via OS page cache; the
    # session objects themselves are kept one-per-worker).
    if BISENET_AVAILABLE:
        wctx.bisenet_session = _build_bisenet_session()

    return wctx


def _ensure_worker_pool(n_workers):
    """
    Build the global WorkerContext pool if it doesn't exist yet or if the
    requested size changed. Called once at batch startup.
    """
    global _worker_ctx_pool, _worker_ctx_pool_size
    if _worker_ctx_pool is not None and _worker_ctx_pool_size == n_workers:
        return  # already built
    print(f"🔧 Building {n_workers} WorkerContext objects (per-worker model instances)…")
    _worker_ctx_pool = queue.Queue()
    for i in range(n_workers):
        _worker_ctx_pool.put(_build_worker_context())
        print(f"   Worker {i+1}/{n_workers} ready")
    _worker_ctx_pool_size = n_workers
    print("✅  Worker pool ready")


# ============================================================
# ★ v8.53 NEW — ZERO-DCE++ LOW-LIGHT CURVE ESTIMATION
#   (learned exposure recovery, FACE-ONLY, severely underexposed only)
# ============================================================
#
# WHY: the existing 5b exposure fix (v8.51) is a per-pixel LAB-L gamma
# lift — good at gently lifting mild shadow, but on a GENUINELY dark
# face (mean skin L below UNDEREXPOSED_L=60, the same floor already
# used by the quality-gate flag) a hand-tuned gamma curve just stretches
# whatever few tonal levels exist; it can't recover detail that isn't
# there. Zero-DCE++ (Li, Guo & Loy — "Learning to Enhance Low-Light
# Image via Zero-Reference Deep Curve Estimation", TPAMI 2021) is a
# ~10K-parameter network trained with zero-reference losses to predict
# a per-pixel tone curve; applied iteratively it recovers shadow detail
# a fixed formula can't, without the amplified-noise/blockiness a naive
# global brightness push causes on 8-bit source.
#
# SCOPE: applied only inside a feathered face/neck mask (build_head_mask)
# — hair, clothing, and background are left exactly as the rest of the
# pipeline already produced them — and only when this photo's own
# measured skin brightness is below the underexposed floor. Well-lit
# photos never touch this code path at all, so it can't change a normal
# photo's look. Blend strength scales with how far below the floor the
# photo measures (severity), so a photo just under the line gets a
# gentle lift, not the network's full-strength output every time.
#
# LICENSE NOTE: the pretrained weights this loads (Epoch99.pth) are the
# authors' own release, marked "for academic research purpose only"
# (CC BY-NC 4.0). Confirm that's compatible with how this pipeline is
# used before shipping it in a paid/commercial product — if not, the
# architecture below is unaffected and just needs your own from-scratch
# trained weights pointed at by ZERO_DCE_WEIGHTS_PATH.
# ============================================================

ZERO_DCE_AVAILABLE   = False
_zero_dce_model      = None
_zero_dce_load_failed = False
_zero_dce_device     = None
ZERO_DCE_WEIGHTS_URL = ("https://raw.githubusercontent.com/Li-Chongyi/"
                         "Zero-DCE_extension/main/Zero-DCE%2B%2B/"
                         "snapshots_Zero_DCE%2B%2B/Epoch99.pth")
ZERO_DCE_WEIGHTS_PATH = "/kaggle/working/zero_dce_pp_Epoch99.pth"  # Kaggle-local cache (/kaggle/working persists for the session)

try:
    import torch
    import torch.nn as nn
    import torch.nn.functional as _F
    ZERO_DCE_AVAILABLE = True
except ImportError:
    ZERO_DCE_AVAILABLE = False
    print("⚠️  pip install torch   (needed for Zero-DCE++ low-light face correction)")


if ZERO_DCE_AVAILABLE:

    class _CSDN_Tem(nn.Module):
        """Depthwise-separable conv block — the building block of Zero-DCE++'s DCE-Net."""
        def __init__(self, in_ch, out_ch):
            super().__init__()
            self.depth_conv = nn.Conv2d(in_ch, in_ch, 3, 1, 1, groups=in_ch, bias=True)
            self.point_conv = nn.Conv2d(in_ch, out_ch, 1, 1, 0, groups=1, bias=True)

        def forward(self, x):
            return self.point_conv(self.depth_conv(x))

    class _ZeroDCEPPNet(nn.Module):
        """
        Zero-DCE++ DCE-Net (~10K params). Estimates one 3-channel curve
        map x_r, then applies the light-enhancement curve iteratively
        8x: x = x + x_r*(x^2 - x). Layer names/shapes and the enhance()
        formula must match the official implementation exactly — the
        pretrained weights load fine even if these are shuffled (shapes
        still line up) but the output will be silently wrong rather
        than raise an error.
        """
        def __init__(self, scale_factor=1):
            super().__init__()
            self.scale_factor = scale_factor
            self.relu = nn.ReLU(inplace=True)
            nf = 32
            self.e_conv1 = _CSDN_Tem(3,    nf)
            self.e_conv2 = _CSDN_Tem(nf,   nf)
            self.e_conv3 = _CSDN_Tem(nf,   nf)
            self.e_conv4 = _CSDN_Tem(nf,   nf)
            self.e_conv5 = _CSDN_Tem(nf*2, nf)
            self.e_conv6 = _CSDN_Tem(nf*2, nf)
            self.e_conv7 = _CSDN_Tem(nf*2, 3)

        def enhance(self, x, x_r):
            for _ in range(8):
                x = x + x_r * (torch.pow(x, 2) - x)
            return x

        def forward(self, x):
            if self.scale_factor == 1:
                x_down = x
            else:
                x_down = _F.interpolate(x, scale_factor=1/self.scale_factor,
                                         mode='bilinear', align_corners=False)
            x1 = self.relu(self.e_conv1(x_down))
            x2 = self.relu(self.e_conv2(x1))
            x3 = self.relu(self.e_conv3(x2))
            x4 = self.relu(self.e_conv4(x3))
            x5 = self.relu(self.e_conv5(torch.cat([x3, x4], 1)))
            x6 = self.relu(self.e_conv6(torch.cat([x2, x5], 1)))
            x_r = torch.tanh(self.e_conv7(torch.cat([x1, x6], 1)))
            if self.scale_factor != 1:
                x_r = _F.interpolate(x_r, size=x.shape[2:], mode='bilinear', align_corners=False)
            return self.enhance(x_down, x_r)


def load_zero_dce():
    """
    Lazily downloads (first call only, cached at ZERO_DCE_WEIGHTS_PATH)
    and loads the pretrained Zero-DCE++ weights onto GPU if available.
    One shared model instance is reused by every worker — pure feed-
    forward eval-mode inference with no internal mutable state, so
    (unlike cv2.dnn.Net) it's safe to share rather than duplicate
    per-worker. Returns True/False; never raises.
    """
    global _zero_dce_model, _zero_dce_device, _zero_dce_load_failed
    if not ZERO_DCE_AVAILABLE:
        return False
    if _zero_dce_model is not None:
        return True
    if _zero_dce_load_failed:
        return False
    try:
        if not os.path.exists(ZERO_DCE_WEIGHTS_PATH):
            print("⬇️  Downloading Zero-DCE++ pretrained weights (Epoch99.pth, ~35KB)…")
            torch.hub.download_url_to_file(ZERO_DCE_WEIGHTS_URL, ZERO_DCE_WEIGHTS_PATH)
        _zero_dce_device = 'cuda' if torch.cuda.is_available() else 'cpu'
        model = _ZeroDCEPPNet(scale_factor=1).to(_zero_dce_device)
        state = torch.load(ZERO_DCE_WEIGHTS_PATH, map_location=_zero_dce_device)
        model.load_state_dict(state)
        model.eval()
        _zero_dce_model = model
        print(f"✅  Zero-DCE++ loaded ({_zero_dce_device}) — low-light face correction active")
        return True
    except Exception as e:
        _zero_dce_load_failed = True
        print(f"⚠️  Zero-DCE++ unavailable ({e}) — underexposed faces fall back to the LAB-L gamma lift only")
        return False


def apply_zero_dce_lowlight(img_bgr, region_mask=None, blend=1.0, wctx=None):
    """
    Runs Zero-DCE++ on the WHOLE frame (the network needs surrounding
    context to estimate a sane per-pixel curve) and returns the result.
    If region_mask (float32 HxW, 0..1 — e.g. a feathered face mask from
    build_head_mask) is given, the enhanced result is blended back in
    only inside that mask, scaled by `blend`, so pixels outside it come
    back byte-identical to what was passed in. Falls back to returning
    img_bgr unchanged (no-op) if the model/weights aren't available.
    """
    model = (wctx.zero_dce_model if wctx is not None and getattr(wctx, 'zero_dce_model', None) is not None
             else _zero_dce_model)
    if model is None:
        if not load_zero_dce():
            return img_bgr
        model = _zero_dce_model

    h, w = img_bgr.shape[:2]
    try:
        rgb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB).astype(np.float32) / 255.0
        # DCE-Net's skip-concats need H/W divisible by 4 — reflect-pad,
        # run, crop back to the original size.
        ph, pw = (-h) % 4, (-w) % 4
        if ph or pw:
            rgb = np.pad(rgb, ((0, ph), (0, pw), (0, 0)), mode='reflect')
        t = torch.from_numpy(rgb).permute(2, 0, 1).unsqueeze(0).to(_zero_dce_device)
        with torch.no_grad():
            out = model(t)
        out = out.squeeze(0).permute(1, 2, 0).clamp(0, 1).cpu().numpy()
        if ph or pw:
            out = out[:h, :w]
        enhanced_bgr = cv2.cvtColor((out * 255.0).astype(np.uint8), cv2.COLOR_RGB2BGR)
    except Exception as e:
        print(f"⚠️  Zero-DCE++ inference failed ({e}) — using original frame")
        return img_bgr

    if region_mask is None:
        return enhanced_bgr
    m = np.clip(region_mask, 0, 1).astype(np.float32)[:, :, None] * float(np.clip(blend, 0, 1))
    return np.clip(enhanced_bgr.astype(np.float32) * m +
                    img_bgr.astype(np.float32) * (1 - m), 0, 255).astype(np.uint8)


# ============================================================
# ★ v8.55 NEW — SCI (SELF-CALIBRATED ILLUMINATION) LOW-LIGHT ENHANCEMENT
#   (learned illumination-map recovery — one-side shadow / window light /
#    very dark faces, i.e. everything the Exposure Analyzer routes away
#    from Zero-DCE++)
# ============================================================
#
# WHY: Zero-DCE++ (v8.53, above) estimates a per-pixel *tone curve* from
# the dark frame — the right tool when a face is just uniformly a bit
# dim. It's the wrong tool for the cases the new Exposure Analyzer
# (classify_exposure(), below) separates out:
#   • one-side shadow — one cheek genuinely darker than the other from
#     directional light, not "the whole face is dim"
#   • window light    — soft daylight, cool colour cast, uneven falloff
#   • very dark       — so underexposed that a curve alone under-recovers
#     it; needs a stronger estimate PLUS the existing gamma-lift on top
#
# SCI (Ma, Ma, Liu, Fan & Luo — "Toward Fast, Flexible, and Robust
# Low-Light Image Enhancement", CVPR 2022) estimates an explicit
# per-pixel illumination map with a single tiny "basic block" (only the
# illumination-estimation half of the original architecture is needed
# at inference — the self-calibrated module exists purely to speed up
# training and is discarded afterwards) and divides it back out of the
# input (enhanced = input / illumination). That recovers reflectance
# detail evenly across the frame rather than pushing one global curve,
# which handles uneven/directional lighting better than Zero-DCE++.
#
# SCOPE: same discipline as Zero-DCE++ — runs only inside the feathered
# face/neck mask, only for the categories classify_exposure() routes to
# it, blended in proportionally to how far off-target the photo is.
#
# LICENSE NOTE: vis-opt-group/SCI ships pretrained weights (easy.pt /
# medium.pt / difficult.pt — trained on MIT / LOL+LSRW / DarkFace data
# respectively) under the MIT license — unlike Zero-DCE++'s CC-BY-NC
# weights, these are fine to use as-is in a commercial pipeline.
# difficult.pt is used here since one-side-shadow / window-light /
# very-dark are exactly DarkFace-style hard real-world lighting, not
# the more uniform dimness easy.pt/medium.pt were trained on.
# ============================================================

SCI_AVAILABLE   = False
_sci_model      = None
_sci_load_failed = False
_sci_device     = None
# ★ v8.59 FIX: the original root-level path 404s — vis-opt-group/SCI was
# restructured into CVPR/ and TPAMI/ subfolders at some point after this
# URL was written (confirmed via the live repo listing), silently sending
# every one_side_shadow/window_light/very_dark photo down the Zero-DCE++
# fallback instead of SCI. Try the new nested path first, keep the old
# root path as a second attempt in case it's restored, so a future repo
# change doesn't silently re-break this the same way.
SCI_WEIGHTS_URLS = [
    "https://github.com/vis-opt-group/SCI/raw/main/CVPR/weights/difficult.pt",
    "https://github.com/vis-opt-group/SCI/raw/main/weights/difficult.pt",
]
SCI_WEIGHTS_PATH = "/kaggle/working/sci_difficult.pt"  # Kaggle-local cache (/kaggle/working persists for the session)

try:
    import torch
    import torch.nn as nn
    SCI_AVAILABLE = True
except ImportError:
    SCI_AVAILABLE = False
    print("⚠️  pip install torch   (needed for SCI low-light face correction)")


if SCI_AVAILABLE:

    class _SCIEnhanceNetwork(nn.Module):
        """
        SCI's illumination-estimation network — the only half of the
        original train-time architecture needed for inference (the
        self-calibrated module exists purely to speed up/stabilise
        training and is discarded at test time). Estimates a per-pixel
        illumination map `illu`; the enhanced image is input / illu.
        Layer names/shapes must match the official weights exactly —
        they load fine even if shuffled (shapes still line up) but the
        output would be silently wrong rather than raise an error.

        ★ v8.65 FIX: SCI's own repo/paper describe the illumination
        estimator as WEIGHT-SHARING — "a weight-sharing illumination
        estimation process... utilizes only a single basic block for
        inference" (vis-opt-group/SCI README). There is exactly ONE
        conv/BN/ReLU block's worth of weights in the real checkpoint,
        applied `layers` times in a row (residual each time) — NOT
        `layers` independently-named blocks. The previous version built
        `self.blocks = nn.ModuleList([self.conv for _ in range(layers)])`,
        which — even though every entry pointed at the same object —
        still registers THREE separate named paths (blocks.0/1/2) that
        load_state_dict() expects its own weights for. Real checkpoints
        only ever populate blocks.0, so loading always failed with
        "missing keys: blocks.1.*, blocks.2.*" and silently fell back to
        Zero-DCE++ for every one_side_shadow/window_light/very_dark
        photo — a worse fallback for directional shadows specifically,
        since Zero-DCE++'s curve is uniform and can't fix "one side
        darker than the other" the way SCI is built to. Registering the
        block ONCE (blocks.0) and indexing into it repeatedly in
        forward() keeps the exact same computation (still `layers`
        applications of the same shared weights) while matching what
        the real checkpoint actually contains.
        """
        def __init__(self, layers=3, channels=3):
            super().__init__()
            kernel_size, padding = 3, 1
            self.layers = layers
            self.in_conv = nn.Sequential(
                nn.Conv2d(3, channels, kernel_size, 1, padding),
                nn.ReLU()
            )
            self.blocks = nn.ModuleList([nn.Sequential(
                nn.Conv2d(channels, channels, kernel_size, 1, padding),
                nn.BatchNorm2d(channels),
                nn.ReLU()
            )])   # ONE shared block (blocks.0) — see docstring above
            self.out_conv = nn.Sequential(
                nn.Conv2d(channels, 3, kernel_size, 1, padding),
                nn.Sigmoid()
            )

        def forward(self, x):
            fea = self.in_conv(x)
            for _ in range(self.layers):
                fea = fea + self.blocks[0](fea)   # same shared weights, applied `layers` times
            fea = self.out_conv(fea)
            illu = torch.clamp(fea + x, 0.0001, 1.0)
            return illu


def load_sci():
    """
    Lazily downloads (first call only, cached at SCI_WEIGHTS_PATH) and
    loads the pretrained SCI illumination-estimation weights onto GPU
    if available. One shared model instance reused by every worker —
    same convention as load_zero_dce(). Returns True/False; never raises.
    ★ v8.59: tries each URL in SCI_WEIGHTS_URLS in order (repo path
    changed upstream — see comment above the URL list) instead of a
    single hardcoded URL that silently 404s.
    """
    global _sci_model, _sci_device, _sci_load_failed
    if not SCI_AVAILABLE:
        return False
    if _sci_model is not None:
        return True
    if _sci_load_failed:
        return False
    last_err = None
    if not os.path.exists(SCI_WEIGHTS_PATH):
        for url in SCI_WEIGHTS_URLS:
            try:
                print(f"⬇️  Downloading SCI pretrained weights from {url} …")
                torch.hub.download_url_to_file(url, SCI_WEIGHTS_PATH)
                last_err = None
                break
            except Exception as e:
                last_err = e
                print(f"   …failed ({e}), trying next URL if any")
                continue
    if last_err is not None:
        _sci_load_failed = True
        print(f"⚠️  SCI unavailable (all URLs failed, last error: {last_err}) — "
              f"those faces fall back to Zero-DCE++/gamma-lift only")
        return False
    try:
        _sci_device = 'cuda' if torch.cuda.is_available() else 'cpu'
        model = _SCIEnhanceNetwork(layers=3, channels=3).to(_sci_device)
        state = torch.load(SCI_WEIGHTS_PATH, map_location=_sci_device)
        # ★ v8.61 FIX: difficult.pt is a checkpoint of the FULL train-time
        # SCI model — top-level submodules "enhance.*" (the illumination
        # net we actually want) AND "calibrate.*" (the self-calibrated
        # module, train-time-only, discarded at inference). Previously
        # loaded raw, which handed _SCIEnhanceNetwork's flat load_state_dict
        # a dict full of "enhance."/"calibrate."-prefixed keys it has no
        # matching flat names for — every key mismatched, so it always
        # raised and silently fell back to Zero-DCE++, even once the
        # download itself started succeeding (v8.59's URL fix). Strip the
        # "enhance." prefix and drop everything else (calibrate.*, and any
        # num_batches_tracked buffers our BatchNorm2d doesn't track).
        enhance_state = {
            k[len('enhance.'):]: v for k, v in state.items()
            if k.startswith('enhance.') and not k.endswith('num_batches_tracked')
        }
        if not enhance_state:
            # Not the nested full-model format after all — maybe it really
            # is already flat (e.g. a different weights file/version).
            enhance_state = {k: v for k, v in state.items()
                              if not k.endswith('num_batches_tracked')}
        model.load_state_dict(enhance_state)
        model.eval()
        _sci_model = model
        print(f"✅  SCI loaded ({_sci_device}) — one-side-shadow/window-light/very-dark face correction active")
        return True
    except Exception as e:
        _sci_load_failed = True
        # The downloaded file may be a corrupt/partial/wrong-format asset —
        # delete the cache so a later retry doesn't just reload the same bad file.
        try:
            if os.path.exists(SCI_WEIGHTS_PATH):
                os.remove(SCI_WEIGHTS_PATH)
        except Exception:
            pass
        print(f"⚠️  SCI unavailable ({e}) — those faces fall back to Zero-DCE++/gamma-lift only")
        return False


def apply_sci_lowlight(img_bgr, region_mask=None, blend=1.0, wctx=None):
    """
    Runs SCI on the WHOLE frame (illumination estimation needs full
    context) and returns the result. If region_mask (float32 HxW, 0..1
    — e.g. a feathered face mask from build_head_mask) is given, the
    enhanced result is blended back in only inside that mask, scaled by
    `blend`, so pixels outside it come back byte-identical to what was
    passed in. Falls back to returning img_bgr unchanged (no-op) if the
    model/weights aren't available.
    """
    model = (wctx.sci_model if wctx is not None and getattr(wctx, 'sci_model', None) is not None
             else _sci_model)
    if model is None:
        if not load_sci():
            return img_bgr
        model = _sci_model

    h, w = img_bgr.shape[:2]
    try:
        rgb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB).astype(np.float32) / 255.0
        # Same reflect-pad-to-divisible-by-4 / crop-back trick as Zero-DCE++.
        ph, pw = (-h) % 4, (-w) % 4
        if ph or pw:
            rgb = np.pad(rgb, ((0, ph), (0, pw), (0, 0)), mode='reflect')
        t = torch.from_numpy(rgb).permute(2, 0, 1).unsqueeze(0).to(_sci_device)
        with torch.no_grad():
            illu = model(t)
            out = torch.clamp(t / illu, 0, 1)
        out = out.squeeze(0).permute(1, 2, 0).cpu().numpy()
        if ph or pw:
            out = out[:h, :w]
        enhanced_bgr = cv2.cvtColor((out * 255.0).astype(np.uint8), cv2.COLOR_RGB2BGR)
    except Exception as e:
        print(f"⚠️  SCI inference failed ({e}) — using original frame")
        return img_bgr

    if region_mask is None:
        return enhanced_bgr
    m = np.clip(region_mask, 0, 1).astype(np.float32)[:, :, None] * float(np.clip(blend, 0, 1))
    return np.clip(enhanced_bgr.astype(np.float32) * m +
                    img_bgr.astype(np.float32) * (1 - m), 0, 255).astype(np.uint8)


# ============================================================
# ★ v8.55 NEW — EXPOSURE ANALYZER
# ============================================================
#
#   Input Image
#        │
#        ▼
#  Exposure Analyzer
#        │
#        ├── Normal            → Skip
#        ├── Slightly Dark     → Zero-DCE++
#        ├── One-side Shadow   → SCI
#        ├── Window Light      → SCI
#        └── Very Dark         → SCI + Gamma
#
# Replaces v8.53's single "mean skin L below UNDEREXPOSED_L → Zero-DCE++"
# gate with a 5-way split, so a photo's low-light correction actually
# matches WHY it's dark instead of only HOW dark it measures:
#   • uniformly dim            → Zero-DCE++'s learned tone curve (v8.53)
#   • asymmetric/cast-driven   → SCI's illumination-map estimate, which
#     recovers detail evenly rather than pushing one global curve
#   • severely dark            → SCI first, then the existing LAB-L
#     gamma-lift step (5b, further down in beautify_face()) still runs
#     on top for whatever shadow remains — "+ Gamma" in the diagram
#     isn't a new code path, it's that step simply not being skipped.
# ============================================================

VERY_DARK_L          = 35.0   # mean skin L below this = so dark Zero-DCE++'s curve alone under-recovers it
ONE_SIDE_SHADOW_DIFF = 18.0   # |left-cheek L − right-cheek L| above this = directional/one-side lighting
WINDOW_LIGHT_SCORE   = 0.35   # cool colour cast (LAB-b) × side falloff — soft daylight-through-window signature

def classify_exposure(img_bgr, skin_mask):
    """
    The "Exposure Analyzer" box in the pipeline diagram. Measures this
    photo's own skin-region brightness, left/right asymmetry, and
    colour cast, and returns one of five categories plus the raw
    measurements that produced it:

        'normal'            — well-exposed, no correction needed
        'slightly_dark'     — uniformly a bit dim, no strong asymmetry
        'one_side_shadow'   — one cheek meaningfully darker (directional light)
        'window_light'      — soft, cool-cast, unevenly-falling daylight
        'very_dark'         — severely underexposed

    Never raises: an unreadable/too-small skin mask returns 'normal'
    (i.e. every downstream branch below becomes a no-op) rather than
    guessing from an unreliable measurement.
    """
    mask_bool = skin_mask > 0.3
    if int(np.sum(mask_bool)) < 400:
        return {'category': 'normal', 'mean_skin_L': 255.0, 'side_diff': 0.0, 'window_score': 0.0}

    lab = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2LAB).astype(np.float32)
    L, b_ch = lab[:, :, 0], lab[:, :, 2]
    mean_skin_L = float(L[mask_bool].mean())

    # Left/right skin brightness split down the vertical centre of the
    # frame — good enough for a roughly front-facing ID photo.
    h, w = img_bgr.shape[:2]
    left_mask, right_mask = mask_bool.copy(), mask_bool.copy()
    left_mask[:, w // 2:]  = False
    right_mask[:, :w // 2] = False
    left_L  = float(L[left_mask].mean())  if int(left_mask.sum())  > 100 else mean_skin_L
    right_L = float(L[right_mask].mean()) if int(right_mask.sum()) > 100 else mean_skin_L
    side_diff = abs(left_L - right_L)

    # Window-light signature: cooler-than-neutral skin (LAB-b pulled
    # toward blue) combined with SOME (not necessarily extreme) side
    # falloff — soft daylight through a window/doorway, distinct from
    # both a hard one-side shadow and ordinary indoor/flash lighting.
    mean_b = float(b_ch[mask_bool].mean())
    window_score = float(np.clip((128.0 - mean_b) / 20.0, 0.0, 1.0)) * \
                   float(np.clip(side_diff / 25.0, 0.0, 1.0))

    if mean_skin_L < VERY_DARK_L:
        category = 'very_dark'
    elif side_diff >= ONE_SIDE_SHADOW_DIFF and mean_skin_L < UNDEREXPOSED_L + 15:
        category = 'one_side_shadow'
    elif window_score >= WINDOW_LIGHT_SCORE and mean_skin_L < UNDEREXPOSED_L + 20:
        category = 'window_light'
    elif mean_skin_L < UNDEREXPOSED_L:
        category = 'slightly_dark'
    else:
        category = 'normal'

    return {'category': category, 'mean_skin_L': mean_skin_L,
            'side_diff': round(side_diff, 1), 'window_score': round(window_score, 2)}


# ============================================================
# ★ v8.54 NEW — BISENET FACE PARSING (pixel-perfect skin mask)
# ============================================================
#
# Real per-pixel semantic segmentation (BiSeNet, trained on CelebAMask-HQ,
# 19 facial-part classes) — used as a drop-in upgrade for detect_skin_
# pixels()'s skin mask. Ships as ONNX (yakhyo/face-parsing, MIT-licensed,
# resnet18 backbone, ~43MB), so it runs on onnxruntime — already a
# dependency of this pipeline via rembg/insightface — with no new package
# needed, just a one-time weight download.
#
# CelebAMask-HQ 19-class scheme this model was trained on:
#   0 background  1 skin      2 l_brow  3 r_brow   4 l_eye    5 r_eye
#   6 eyeglasses  7 l_ear     8 r_ear   9 earring  10 nose    11 mouth
#  12 upper_lip  13 lower_lip 14 neck  15 necklace 16 cloth   17 hair
#  18 hat
# ============================================================

BISENET_AVAILABLE    = False
_bisenet_session     = None
_bisenet_download_failed = False
BISENET_WEIGHTS_URL  = "https://github.com/yakhyo/face-parsing/releases/download/weights/resnet18.onnx"
BISENET_WEIGHTS_PATH = "/kaggle/working/bisenet_resnet18_face_parsing.onnx"  # Kaggle-local cache (/kaggle/working persists for the session)

BISENET_SKIN_CLASSES = (1,)                                  # skin only
BISENET_FACE_CLASSES = (1, 2, 3, 4, 5, 10, 11, 12, 13)        # skin+brows+eyes+nose+lips — no hair/ears/neck/cloth

try:
    import onnxruntime as _bisenet_ort
    BISENET_AVAILABLE = True
except ImportError:
    BISENET_AVAILABLE = False
    print("⚠️  pip install onnxruntime   (needed for BiSeNet face parsing — likely already installed for rembg/insightface)")


def _build_bisenet_session():
    """
    Downloads (first call only, cached at BISENET_WEIGHTS_PATH) and builds
    one onnxruntime.InferenceSession for BiSeNet face parsing. Returns
    None on ANY failure — never raises — so every caller can cleanly fall
    back to the legacy YCrCb/HSV colour-heuristic skin mask instead.
    """
    if not BISENET_AVAILABLE:
        return None
    global _bisenet_download_failed
    if _bisenet_download_failed:
        return None
    try:
        if not os.path.exists(BISENET_WEIGHTS_PATH):
            print("⬇️  Downloading BiSeNet face-parsing weights (resnet18.onnx, ~43MB)…")
            import urllib.request
            urllib.request.urlretrieve(BISENET_WEIGHTS_URL, BISENET_WEIGHTS_PATH)
        providers, _ = _get_providers()
        return _bisenet_ort.InferenceSession(BISENET_WEIGHTS_PATH, providers=providers)
    except Exception as e:
        _bisenet_download_failed = True
        print(f"⚠️  BiSeNet face parsing unavailable ({e}) — skin mask falls back to the YCrCb/HSV heuristic")
        return None


def load_bisenet():
    """Lazily builds the global (single-photo path) BiSeNet session. Returns True/False."""
    global _bisenet_session
    if _bisenet_session is not None:
        return True
    _bisenet_session = _build_bisenet_session()
    if _bisenet_session is not None:
        print("✅  BiSeNet face parsing loaded — pixel-perfect skin mask active")
    return _bisenet_session is not None


def _bisenet_label_map(img_bgr, session):
    """
    Runs BiSeNet on img_bgr, returns a (H,W) uint8 CelebAMask-HQ label map
    upsampled back to img_bgr's ORIGINAL resolution with nearest-neighbour
    (so class boundaries stay hard edges instead of blurring across class
    lines the way a linear/cubic resize would). Returns None on failure.
    Normalisation (ImageNet mean/std on RGB 0..1) matches the ResNet
    backbone's ImageNet-pretrained initialisation this family of face-
    parsing models is standardly trained with.
    """
    if session is None:
        return None
    try:
        h, w = img_bgr.shape[:2]
        inp = session.get_inputs()[0]
        in_h = inp.shape[2] if isinstance(inp.shape[2], int) else 512
        in_w = inp.shape[3] if isinstance(inp.shape[3], int) else 512

        rgb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB)
        resized = cv2.resize(rgb, (in_w, in_h), interpolation=cv2.INTER_LINEAR).astype(np.float32) / 255.0
        mean = np.array([0.485, 0.456, 0.406], dtype=np.float32)
        std  = np.array([0.229, 0.224, 0.225], dtype=np.float32)
        blob = ((resized - mean) / std).transpose(2, 0, 1)[None, ...].astype(np.float32)

        out = session.run(None, {inp.name: blob})[0]            # [1, 19, in_h, in_w]
        label_small = np.argmax(out[0], axis=0).astype(np.uint8)
        return cv2.resize(label_small, (w, h), interpolation=cv2.INTER_NEAREST)
    except Exception as e:
        print(f"⚠️  BiSeNet inference failed ({e}) — skin mask falls back to the YCrCb/HSV heuristic")
        return None


def bisenet_skin_mask(img_bgr, wctx=None, classes=BISENET_SKIN_CLASSES):
    """
    Returns a float32 (H,W) mask in {0,1} — 1 where BiSeNet classified the
    pixel as one of `classes` (default: skin only). Returns None (NOT a
    zero mask) if the model/weights aren't available or inference failed,
    so callers can tell "no result, fall back" apart from "model ran and
    found no skin" and handle each correctly.
    """
    session = (wctx.bisenet_session if wctx is not None and getattr(wctx, 'bisenet_session', None) is not None
               else _bisenet_session)
    if session is None:
        if not load_bisenet():
            return None
        session = _bisenet_session
    label_map = _bisenet_label_map(img_bgr, session)
    if label_map is None:
        return None
    return np.isin(label_map, classes).astype(np.float32)


# ============================================================
# MODULE 1: FACE CROP
# ============================================================

def sample_border_color(img, ring=6):
    """Sample dominant background colour from outermost pixel ring."""
    h, w = img.shape[:2]
    r = max(1, min(ring, h//4, w//4))
    strips = [img[:r,:,:], img[-r:,:,:], img[:,:r,:], img[:,-r:,:]]
    pixels = np.concatenate([s.reshape(-1,3) for s in strips], axis=0)
    return tuple(int(c) for c in np.median(pixels, axis=0))


def auto_select_padding(face, work_shape, pad_min=AUTO_PADDING_MIN, pad_max=AUTO_PADDING_MAX):
    """
    ★ v8.16 — AUTO PADDING (Module 1 crop tightness, auto-range 2.0–2.5)

    Picks crop padding from the detected face's fill-ratio (face_h / image_h),
    computed once from the already-detected face bbox — no extra detection
    passes, no added cost.

    Logic:
      - face already fills most of the frame (close-up / tight shot)
          → fill_ratio high  → padding → pad_min (2.0)
            (less zoom-in needed, more context kept around face)
      - face is small in the frame (far / wide shot)
          → fill_ratio low   → padding → pad_max (2.5)
            (more zoom-in needed for a tight ID-style headshot)

    Returns a float clamped to [pad_min, pad_max].
    """
    img_h = work_shape[0]
    face_h = face.bbox[3] - face.bbox[1]
    fill_ratio = np.clip(face_h / max(1, img_h), 0.05, 0.95)

    # fill_ratio 0.05 (tiny face)  -> padding pad_max (tight zoom)
    # fill_ratio 0.95 (huge face)  -> padding pad_min (more room)
    t = (fill_ratio - 0.05) / (0.95 - 0.05)            # normalize 0..1
    padding = pad_max - t * (pad_max - pad_min)
    return float(np.clip(padding, pad_min, pad_max))


def _build_crop_M(ec, ang, cs, face_bbox_y1, padding, src_shape=None):
    """
    v8.22 FIX: internal_hr is now PADDING-ADJUSTED again (internal_hr =
    HEADROOM_FACE_RATIO / padding), so the absolute headroom reserved
    above the face bbox stays CONSTANT at ~HEADROOM_FACE_RATIO x face
    height, regardless of what padding value is in play.

    Why this matters / what was broken (v8.5 -> v8.21):
      A previous version hardcoded internal_hr = 0.15 as a FIXED
      fraction of the crop square `cs` (not derived from padding).
      Since cs = max(face_w,face_h) * padding, that made the actual
      headroom = cs * 0.15 = 0.15 * padding * face_h -- i.e. headroom
      SHRINKS as padding shrinks. That was invisible with the old
      manual default padding=4.5 (headroom ~0.675x face_h, plenty),
      but v8.16's Auto Padding feature picks padding as low as 2.0,
      which shrank real headroom down to just ~0.30x face_h -- not
      enough for normal hair, so Module 1's crop sliced straight
      through the forehead/hairline before background removal even
      ran. No amount of pad_top adjustment in Module 2 can recover
      pixels already lost here.

    Restoring a padding-adjusted internal_hr (as this docstring's
    changelog always claimed was happening) keeps headroom at a
    constant, generous fraction of face height at ANY padding value,
    auto-selected or manual.

    ★ v8.63 FIX ("close face" white-void bug): cs*internal_hr simplifies
    to max(face_w,face_h) * HEADROOM_FACE_RATIO -- a headroom requirement
    that is CONSTANT regardless of padding (that's the point of the fix
    above), which also means no amount of auto-padding ever helps a photo
    that simply doesn't have that much real headroom above the face to
    begin with. On a tight smartphone close-up (face fills 40-60% of the
    frame -- the exact "close face" complaint), face_bbox_y1 is routinely
    LESS than HEADROOM_FACE_RATIO * face_h. Previously that meant
    warpAffine's crop window extended above row 0 (and/or past the
    left/right edges) of the source image with no pixels there to sample,
    so those regions came back as a flat, hard-edged borderValue fill --
    a visible white void right at the hairline instead of natural headroom.

    When src_shape (the SOURCE image's .shape, i.e. the `work`/`straight`
    array being warped -- NOT the output SIZE) is supplied, this now:
      1. Shrinks cs if the padding-selected window is wider than the
         source image centred on the eye-line (else the left/right edges
         would need fill too).
      2. Shrinks the headroom actually used, down to whatever real space
         exists above the face in the source (small safety margin) --
         never grows it.
    Both only ever shrink cs/headroom versus the ideal, so well-framed
    photos (the common case, plenty of margin) are completely unaffected;
    only genuinely tight source photos get a smaller-than-ideal (but 100%
    real, never fabricated) headroom. Returns (M, cs) -- callers MUST use
    the returned cs for warpAffine's output size, since it may be smaller
    than what was passed in.
    """
    internal_hr = HEADROOM_FACE_RATIO / max(padding, 0.1)

    if src_shape is not None:
        src_h, src_w = src_shape[0], src_shape[1]
        # (1) don't ask for a window wider than the source has centred on ec[0]
        max_cs_horiz = 2.0 * max(1.0, min(ec[0], src_w - ec[0]))
        cs = min(cs, max_cs_horiz)
        # (2) don't ask for more headroom than actually exists above the face
        max_headroom_px = max(0.0, face_bbox_y1 - 2.0)   # 2px safety margin
        if cs * internal_hr > max_headroom_px:
            internal_hr = max_headroom_px / max(cs, 1e-6)

    M = cv2.getRotationMatrix2D(ec, ang, 1.)
    M[0, 2] += cs/2 - ec[0]
    M[1, 2] += cs * internal_hr - face_bbox_y1
    return M, int(round(cs))

def position_subject(alpha, SIZE=1024,
                     pad_top=0.05, pad_bottom=0.0,
                     pad_left=0.05, pad_right=0.05,
                     align='bottom-center'):
    """
    v8.8 — clean combined crop+placement logic.

    The subject (transparent cutout) is:
      1. Scaled so its bounding box FILLS the usable zone exactly
         (usable zone = canvas minus the 4 padding margins)
      2. Positioned according to align:
           bottom-center → bottom of subject at bottom of usable zone
           center        → subject centred in usable zone
           top-center    → top of subject at top of usable zone
      3. Horizontally centred between pad_left and pad_right always

    Scaling is around the subject's own centre (not canvas centre),
    so there is no secondary shift needed to re-centre after scale.

    Returns (scale, offset_y, offset_x) — all in pixels, pre-scale coords.
      Apply as: scale around subj_centre, then translate by (offset_x, offset_y).
    """
    coords = np.where(alpha > 0.1)
    if coords[0].size == 0:
        return 1.0, 0, 0

    # Subject bounding box in current alpha space
    subj_top    = int(np.min(coords[0]))
    subj_bottom = int(np.max(coords[0]))
    subj_left   = int(np.min(coords[1]))
    subj_right  = int(np.max(coords[1]))
    subj_h  = max(1, subj_bottom - subj_top)
    subj_w  = max(1, subj_right  - subj_left)
    subj_cy = (subj_top  + subj_bottom) / 2.0
    subj_cx = (subj_left + subj_right)  / 2.0

    # Usable zone on canvas (pixels)
    z_top    = int(SIZE * pad_top)
    z_bottom = SIZE - int(SIZE * pad_bottom)
    z_left   = int(SIZE * pad_left)
    z_right  = SIZE - int(SIZE * pad_right)
    zone_h   = max(1, z_bottom - z_top)
    zone_w   = max(1, z_right  - z_left)
    zone_cx  = (z_left + z_right)  / 2.0

    # Scale: fill the zone exactly (both axes), preserve aspect ratio
    scale = min(zone_h / subj_h, zone_w / subj_w)
    # Allow upscale if subject is smaller than zone; cap at 4x to avoid blur
    scale = min(scale, 4.0)

    scaled_h = subj_h * scale
    scaled_w = subj_w * scale   # noqa: F841

    # Target centre for subject after placement
    if align == 'bottom-center':
        target_cy = z_bottom - scaled_h / 2.0   # bottom of subject at z_bottom
    elif align == 'top-center':
        target_cy = z_top    + scaled_h / 2.0   # top of subject at z_top
    else:  # center
        target_cy = (z_top + z_bottom) / 2.0    # vertically centred

    target_cx = zone_cx   # always horizontally centred in zone

    # Offset = where subject centre should land minus where it currently is
    # (scaling is around subj_cx/subj_cy, so after scale subject centre stays put)
    offset_x = target_cx - subj_cx
    offset_y = target_cy - subj_cy

    return float(scale), int(round(offset_y)), int(round(offset_x))


def safe_position_anchor(alpha, headroom, SIZE=1024):
    """Legacy wrapper -> routes to position_subject, returns only (ady, adx)."""
    _, ady, adx = position_subject(alpha, SIZE,
                                   pad_top=headroom, pad_bottom=0.0,
                                   pad_left=0.0, pad_right=0.0,
                                   align='top-center')
    return ady, adx

def compute_face_metrics(img, face, landmarks, ctx=None):
    """
    Computes face quality metrics and stores them either in `ctx['last_metrics']`
    (when called from a concurrent batch worker — ctx is a per-worker dict) or in
    the global _last_metrics (when called from the UI single-photo path, ctx=None).
    """
    global _last_metrics
    if face is None:
        if ctx is not None: ctx['last_metrics'] = {}
        else:               _last_metrics = {}
        return
    el,er=face.kps[0],face.kps[1]
    tilt=np.degrees(np.arctan2(er[1]-el[1],er[0]-el[0]))
    x1,y1,x2,y2=[int(v) for v in face.bbox]
    gray=cv2.cvtColor(img,cv2.COLOR_BGR2GRAY)
    patch=gray[max(0,y1):min(img.shape[0],y2),max(0,x1):min(img.shape[1],x2)]
    bright=int(patch.mean()) if patch.size>0 else 0
    mid_x=(x1+x2)//2
    sym=100-min(100,abs(int(gray[y1:y2,x1:mid_x].mean() if y2>y1 and mid_x>x1 else 128)-
                        int(gray[y1:y2,mid_x:x2].mean() if y2>y1 and x2>mid_x else 128)))
    m = dict(
        tilt=f"{tilt:+.1f}°",brightness=f"{bright}/255",symmetry=f"{sym}%",
        quality=f"{min(100,int((bright/130)*50+sym*.5))}/100",
        alert=("⚠️ Tilt >5°" if abs(tilt)>5 else "⚠️ Under-exposed" if bright<90
               else "⚠️ Over-exposed" if bright>210 else "✅ Looks good"),
        face=dict(bbox=(x1,y1,x2,y2),tilt_abs=abs(tilt),bright=bright,
                  face_h=y2-y1,face_w=x2-x1,img_h=img.shape[0],img_w=img.shape[1],face_cx=mid_x)
    )
    if ctx is not None: ctx['last_metrics'] = m
    else:               _last_metrics = m


def apply_face_crop(work, face, settings, SIZE=1024):
    """
    MODULE 1: Crop + align the image around the detected face.
    Returns: (cropped_bgr [SIZE×SIZE], crop_meta dict)
    """
    mode = settings.get('mode','manual')

    # ★ v8.16 AUTO PADDING — pick padding from face fill-ratio when enabled,
    # otherwise fall back to the manual slider value (CROP_PADDING default).
    if settings.get('auto_padding', True):
        padding = auto_select_padding(
            face, work.shape,
            pad_min=settings.get('auto_pad_min', AUTO_PADDING_MIN),
            pad_max=settings.get('auto_pad_max', AUTO_PADDING_MAX))
    else:
        padding = settings.get('padding', CROP_PADDING)  # manual slider value

    headroom  = settings.get('headroom', 0.10)

    bw=face.bbox[2]-face.bbox[0]; bh=face.bbox[3]-face.bbox[1]

    if mode == 'strict':
        ref=np.array([[38.29,51.60],[73.53,51.60],[56.02,71.73],
                      [41.54,92.36],[70.72,92.20]],dtype=np.float32)
        sc=SIZE/(112*padding); dst=ref*sc
        cxr=(dst[0,0]+dst[1,0])/2; cyr=(dst[0,1]+dst[4,1])/2
        dst[:,0]+=SIZE/2-cxr; dst[:,1]+=SIZE*headroom-cyr
        tform,_=cv2.estimateAffinePartial2D(face.kps,dst)
        crop=cv2.warpAffine(work,tform,(SIZE,SIZE),borderValue=(255,255,255))
        return crop, dict(mode='strict',strict_tform=tform,crop_M=None,crop_cs=None,
                          ss_rot_M=None,ss_side=None,ss_x1t=None,ss_y1t=None,
                          ss_scale=None,ss_dx=None,ss_dy=None,padding_used=padding)

    elif mode == 'smart_scale':
        el,er=face.kps[0],face.kps[1]; ecx,ecy=(el[0]+er[0])/2,(el[1]+er[1])/2
        ang=np.degrees(np.arctan2(er[1]-el[1],er[0]-el[0]))
        fw=bw; side=int(fw*(padding/4.5))
        rot_M=cv2.getRotationMatrix2D((ecx,ecy),ang,1.)
        tilted=cv2.warpAffine(work,rot_M,(work.shape[1],work.shape[0]),borderValue=(255,255,255))
        padded=cv2.copyMakeBorder(tilted,side,side,side,side,cv2.BORDER_CONSTANT,value=(255,255,255))
        x1t=max(0,int(ecx-side//2)+side); y1t=max(0,int(ecy-side//2)+side)
        crop=padded[y1t:y1t+side,x1t:x1t+side]
        crop=cv2.resize(crop,(SIZE,SIZE),cv2.INTER_LANCZOS4)
        return crop, dict(mode='smart_scale',strict_tform=None,crop_M=None,crop_cs=None,
                          ss_rot_M=rot_M,ss_side=side,ss_x1t=x1t,ss_y1t=y1t,
                          ss_scale=None,ss_dx=None,ss_dy=None,padding_used=padding)

    else:  # manual — Option B: straighten first, then recrop on upright image
        el,er=face.kps[0],face.kps[1]
        ec=((el[0]+er[0])/2,(el[1]+er[1])/2)
        ang=np.degrees(np.arctan2(er[1]-el[1],er[0]-el[0]))

        # ★ NEW: straighten is OFF by default — tilt is left exactly as-shot
        # unless the user explicitly enables it. When off, `ang` is forced to
        # 0 so this falls through to the "No tilt" single-step crop below,
        # regardless of the face's true measured tilt.
        if not settings.get('straighten', False):
            ang = 0.0

        if abs(ang) > 0.5:
            # ★ v8.15: exact corner-sweep canvas expansion before rotation
            # ★ v8.16: geometric transform of original face bbox (no re-detection)
            # ★ v8.19: solid background colour fill (no REPLICATE seam)
            H, W = work.shape[:2]
            ang_rad = np.radians(ang)
            cos_a, sin_a = np.cos(ang_rad), np.sin(ang_rad)
            corners = np.array([[0,0],[W,0],[W,H],[0,H]], dtype=np.float64)
            cx, cy  = float(ec[0]), float(ec[1])
            rot_corners = np.zeros_like(corners)
            for i,(px,py) in enumerate(corners):
                dx,dy = px-cx, py-cy
                rot_corners[i,0] = cos_a*dx - sin_a*dy + cx
                rot_corners[i,1] = sin_a*dx + cos_a*dy + cy
            pad_l = int(np.ceil(max(0., -rot_corners[:,0].min()))) + 4
            pad_r = int(np.ceil(max(0.,  rot_corners[:,0].max()-W))) + 4
            pad_t = int(np.ceil(max(0., -rot_corners[:,1].min()))) + 4
            pad_b = int(np.ceil(max(0.,  rot_corners[:,1].max()-H))) + 4
            bg_col = sample_border_color(work)
            padded = cv2.copyMakeBorder(work, pad_t,pad_b,pad_l,pad_r,
                                        cv2.BORDER_CONSTANT, value=bg_col)
            pH,pW  = padded.shape[:2]
            ec_p   = (ec[0]+pad_l, ec[1]+pad_t)
            rot_M  = cv2.getRotationMatrix2D(ec_p, ang, 1.)
            straight = cv2.warpAffine(padded, rot_M, (pW,pH),
                                      borderMode=cv2.BORDER_CONSTANT,
                                      borderValue=bg_col)

            # ★ v8.16: transform original face bbox through rot_M (no re-detect)
            def _xform(pts):
                arr = (np.array(pts,dtype=np.float32)+[pad_l,pad_t]).reshape(-1,1,2)
                return cv2.transform(arr, rot_M).reshape(-1,2)

            ec_rot  = _xform([ec])[0]
            corners_f = [(face.bbox[0],face.bbox[1]),(face.bbox[2],face.bbox[1]),
                         (face.bbox[2],face.bbox[3]),(face.bbox[0],face.bbox[3])]
            rc = _xform(corners_f)
            face_top_rot    = float(np.min(rc[:,1]))
            face_left_rot   = float(np.min(rc[:,0]))
            face_right_rot  = float(np.max(rc[:,0]))
            face_bottom_rot = float(np.max(rc[:,1]))
            bw2 = face_right_rot - face_left_rot
            bh2 = face_bottom_rot - face_top_rot
            cs  = int(max(bw2, bh2) * padding)
            M2, cs = _build_crop_M((float(ec_rot[0]),float(ec_rot[1])),
                                0., cs, face_top_rot, padding, src_shape=straight.shape)
            crop = cv2.warpAffine(straight, M2, (cs,cs), borderValue=bg_col)
            crop = cv2.resize(crop, (SIZE,SIZE), cv2.INTER_LANCZOS4)
            return crop, dict(mode='manual', strict_tform=None,
                              crop_M=M2, crop_cs=cs,
                              ss_rot_M=None,ss_side=None,ss_x1t=None,
                              ss_y1t=None,ss_scale=None,ss_dx=None,ss_dy=None,
                              padding_used=padding)

        # No tilt (or face lost after rotation): single-step crop, ang=0
        cs  = int(max(bw, bh) * padding)
        M, cs = _build_crop_M(ec, 0., cs, face.bbox[1], padding, src_shape=work.shape)
        crop = cv2.warpAffine(work, M, (cs, cs), borderValue=(255,255,255))
        crop = cv2.resize(crop, (SIZE, SIZE), cv2.INTER_LANCZOS4)
        return crop, dict(mode='manual', strict_tform=None, crop_M=M, crop_cs=cs,
                          ss_rot_M=None,ss_side=None,ss_x1t=None,
                          ss_y1t=None,ss_scale=None,ss_dx=None,ss_dy=None,
                          padding_used=padding)


def restore_texture_grain(img_bgr, wctx=None, lap_var_threshold=55.0, max_strength=0.10):
    """
    ★ v8.64 FIX (root cause of "plastic doll" flat-skin look):
    When a face crop is small relative to the SIZE×SIZE output canvas
    (common when the subject is far from camera, e.g. a full-body phone
    photo), Module 1 upscales that crop with cv2.INTER_LANCZOS4. Lanczos
    is a good interpolator but it cannot invent texture that was never
    captured — it just smooths between existing pixels. On top of that,
    v8.59 removed Real-ESRGAN detail-recovery (it was hallucinating fake
    facial detail and making photos look synthetic in its own right), so
    nothing was left to counteract the upscale softness. Combined with
    source photos that already have little native skin texture (e.g. a
    phone's own low-light noise reduction), the result reads as waxy /
    doll-like — independent of the smooth_skin beautify slider, which can
    be at or near 0 while the flatness is still there.

    ★ v8.65 FIX (this function's own second iteration): the FIRST version
    fell back to one big central box (h*0.25:0.75, w*0.25:0.75) when
    bisenet_skin_mask() wasn't available, mirroring
    analyze_already_beautified()'s fallback. On the reported photo that
    box swept in hair, eyebrows, and eyes — pushing the measured variance
    up to ~162 (well above the 55 threshold) even though the true
    cheek/forehead skin measured 19-29. The fix silently no-op'd. Two
    changes:
      1. Fallback is now TWO small cheek patches (lower-left/lower-right
         quadrants, well clear of hairline, eyes, and mouth for a
         standard headroom-aligned ID crop) instead of one big box.
      2. Variance is computed with the top/bottom 10% of |Laplacian|
         values inside the mask trimmed off first, so a handful of stray
         hair strands or a mask edge crossing skin can't drag the whole
         region's measurement up.
    Also now logs [diag:texture_grain] so a run's log shows exactly which
    mask source was used, the measured value, and whether grain fired.

    NOTE (merge, combining three branches): this file's own "v8.65" tag
    elsewhere refers to two OTHER, unrelated fixes brought in from
    different branches (the SCI weight-sharing checkpoint-load fix, and
    the skin-roughness frame-relative threshold below in
    auto_analyze_beautify_levels). The version number collided because
    each branch was developed in parallel off the same v8.62/v8.63
    base. Kept as "v8.65" here only to match this function's own
    original changelog language — read it as "this function's second
    iteration," not as an ordering claim relative to this file's other
    v8.65 entries.

    Threshold (55.0) matches TARGET_SKIN_LAP, the same "healthy skin
    texture" target the auto-calibrator already aims for elsewhere in
    this file. If skin detail is below threshold, adds a very subtle,
    luminance-only synthetic grain (fine noise, lightly blurred so it
    reads as skin texture rather than sensor noise), scaled to how far
    below threshold the skin is, and masked so it only lands on skin
    pixels. Well-detailed crops get no grain at all. This deliberately
    does NOT try to synthesize real facial detail (that was the
    Real-ESRGAN mistake) — it only breaks up unnatural flatness.
    """
    h, w = img_bgr.shape[:2]
    gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)

    mask = None
    mask_source = "bisenet"
    try:
        mask = bisenet_skin_mask(img_bgr, wctx=wctx)
    except Exception:
        mask = None
    if mask is None or float(np.sum(mask)) < 400:
        mask_source = "fallback_cheeks"
        mask = np.zeros((h, w), dtype=bool)
        # Two small cheek patches, not one big central box — a big central
        # box on a headroom-aligned ID crop still catches hairline, eyes,
        # and mouth. These sit low/outboard enough to be skin on
        # virtually any padding/headroom setting this pipeline uses.
        mask[int(h*0.50):int(h*0.62), int(w*0.20):int(w*0.34)] = True
        mask[int(h*0.50):int(h*0.62), int(w*0.66):int(w*0.80)] = True
    mask_bool = mask.astype(bool)

    lap = cv2.Laplacian(gray, cv2.CV_64F)
    vals = lap[mask_bool]
    if vals.size >= 50:
        lo, hi = np.percentile(vals, [10, 90])
        trimmed = vals[(vals >= lo) & (vals <= hi)]
        if trimmed.size >= 20:
            vals = trimmed
    skin_lap_var = float(vals.var())

    fired = skin_lap_var < lap_var_threshold
    strength = 0.0
    if fired:
        deficit = 1.0 - min(skin_lap_var / lap_var_threshold, 1.0)
        strength = max_strength * deficit
        fired = strength > 0.001

    _diag("texture_grain", mask_source=mask_source, skin_px=int(np.sum(mask_bool)),
          skin_lap_var=round(skin_lap_var, 2), threshold=lap_var_threshold,
          fired=fired, strength=round(strength, 4))

    if not fired:
        return img_bgr

    # Generate noise at half-res and upsample so it reads as fine grain
    # rather than coarse blotches, then lightly blur to band-limit it.
    noise = np.random.normal(0, 1, (max(1, h // 2), max(1, w // 2))).astype(np.float32)
    noise = cv2.resize(noise, (w, h), interpolation=cv2.INTER_LINEAR)
    noise = cv2.GaussianBlur(noise, (0, 0), 0.6)
    noise = noise / (np.std(noise) + 1e-6)

    # Only grain the skin region itself — hair/eyes/clothing/background
    # should never get synthetic texture added. When the fallback mask is
    # in use (just two cheek boxes), spread the grain across the whole
    # lower-face/central area instead of literally only those two boxes,
    # so the fix doesn't look like two patches; bisenet's actual skin
    # mask is precise enough to use directly.
    if mask_source == "fallback_cheeks":
        grain_region = np.zeros((h, w), dtype=np.float32)
        grain_region[int(h*0.30):int(h*0.85), int(w*0.18):int(w*0.82)] = 1.0
        grain_mask = cv2.GaussianBlur(grain_region, (0, 0), 25.0)
    else:
        grain_mask = cv2.GaussianBlur(mask_bool.astype(np.float32), (0, 0), 3.0)

    img_lab = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2LAB).astype(np.float32)
    img_lab[..., 0] = np.clip(
        img_lab[..., 0] + noise * strength * 18.0 * grain_mask, 0, 255)
    out = cv2.cvtColor(img_lab.astype(np.uint8), cv2.COLOR_LAB2BGR)
    return out


# ============================================================
# MODULE 2: BACKGROUND REMOVAL
# ============================================================

def clean_alpha(alpha, crop_bgr):
    a8=(alpha*255).astype(np.uint8)
    k=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(3,3))
    a8=cv2.morphologyEx(a8,cv2.MORPH_CLOSE,k,iterations=2)
    guide=cv2.cvtColor(crop_bgr,cv2.COLOR_BGR2GRAY).astype(np.float32)/255.
    af=a8.astype(np.float32)/255.; r=5
    mG=cv2.boxFilter(guide,-1,(r,r)); mA=cv2.boxFilter(af,-1,(r,r))
    mGA=cv2.boxFilter(guide*af,-1,(r,r)); mGG=cv2.boxFilter(guide*guide,-1,(r,r))
    A=(mGA-mG*mA)/(mGG-mG*mG+1e-3); B=mA-A*mG
    ag=np.clip(cv2.boxFilter(A,-1,(r,r))*guide+cv2.boxFilter(B,-1,(r,r)),0,1)
    res=af.copy(); res[(af>0.05)&(af<0.95)]=ag[(af>0.05)&(af<0.95)]
    return np.clip(res,0,1).astype(np.float32)

def decontaminate_edges(img_rgb, alpha):
    if alpha is None or np.max(alpha)<0.1: return img_rgb
    inner=cv2.erode((alpha>0.9).astype(np.uint8),np.ones((5,5)),iterations=2)
    if np.sum(inner)<100: return img_rgb
    fill=np.full_like(img_rgb,cv2.mean(img_rgb,mask=inner)[:3])
    edge=(alpha>0.05)&(alpha<0.45)
    res=img_rgb.copy().astype(np.float32)
    res[edge]=img_rgb[edge]*alpha[edge][:,None]+fill[edge]*(1-alpha[edge][:,None])
    return np.clip(res,0,255).astype(np.uint8)

def suppress_bg_spill(fg_rgb, alpha, orig_crop_bgr):
    """
    v8.5: Suppress background color spill from vivid backgrounds into hair.

    ★ v8.40 FIX — ROOT CAUSE: Corner sampling was completely wrong for tight crops.
    The old code sampled "background" from the 4 corners of orig_crop_bgr,
    which is the MODULE-1-CROPPED face image (already tightly cropped and
    resized to 1024 px).  For any normal ID-photo crop, the corners of that
    image contain HAIR, CLOTHING, or bare SKIN — not the wall at all.
    Consequences:
      • If corners landed on dark hair  → bg_chroma ≈ 0–3 → early return
        → no correction applied → vivid-wall spill left undetected.
      • If corners landed on a blue school shirt → wrong hue angle →
        "corrected" the wrong pixels or left real spill untouched.

    Fix: sample background from pixels where rembg assigned alpha < 0.05.
    These are the ONLY pixels rembg is confident are background — reliable
    even for extreme close-up crops where every corner pixel is the subject.
    Fallback to corner sampling only when fewer than 200 bg pixels exist
    (e.g. a passport-style extreme close-up that fills the entire frame).
    """
    if alpha is None or np.max(alpha) < 0.1:
        return fg_rgb

    # -- Sample background color from ALPHA-CONFIRMED background pixels --
    # alpha < 0.05 ⟹ rembg is certain these are background (not subject).
    # This is reliable regardless of how tight Module 1 cropped the face.
    h, w = orig_crop_bgr.shape[:2]
    bg_px_mask = (alpha < 0.05)
    bg_pixel_count = int(np.sum(bg_px_mask))

    if bg_pixel_count >= 200:
        # Primary path: use rembg-confirmed background pixels
        bg_pixels_bgr = orig_crop_bgr[bg_px_mask]
        bg_color_bgr = np.median(bg_pixels_bgr, axis=0)
    else:
        # Fallback: corners — only when nearly every pixel is foreground
        # (extreme close-up fills the whole frame; rembg found little background)
        corner_size = max(10, min(h, w) // 8)
        corners = np.vstack([
            orig_crop_bgr[:corner_size, :corner_size].reshape(-1, 3),
            orig_crop_bgr[:corner_size, -corner_size:].reshape(-1, 3),
            orig_crop_bgr[-corner_size:, :corner_size].reshape(-1, 3),
            orig_crop_bgr[-corner_size:, -corner_size:].reshape(-1, 3),
        ])
        bg_color_bgr = np.median(corners, axis=0)

    bg_color_rgb = bg_color_bgr[::-1]  # BGR→RGB

    # -- Sample inner foreground color (fully opaque core) --
    inner_mask = cv2.erode((alpha > 0.9).astype(np.uint8),
                           np.ones((11, 11), np.uint8), iterations=3)
    if np.sum(inner_mask) < 100:
        return fg_rgb
    fg_pixels = fg_rgb.astype(np.float32)[inner_mask > 0]
    fg_color_rgb = np.median(fg_pixels, axis=0)

    # -- Work in LAB for perceptual color distance --
    def rgb_to_lab(color_rgb_f32):
        swatch = np.array([[color_rgb_f32]], dtype=np.uint8)
        return cv2.cvtColor(swatch, cv2.COLOR_RGB2LAB)[0, 0].astype(np.float32)

    bg_lab  = rgb_to_lab(bg_color_rgb.astype(np.uint8))
    fg_lab  = rgb_to_lab(fg_color_rgb.astype(np.uint8))

    # ★ v8.39 BUGFIX: OpenCV 8-bit LAB stores a*/b* with 128 as the neutral
    # zero-point (not 0). bg_a/bg_b/fg_a/fg_b below are properly CENTERED
    # (128 subtracted) and used consistently everywhere downstream —
    # previously px_chroma/px_angle/bg_angle used the raw uncentered
    # 0-255 values, which inflated every pixel's "chroma" to ~150-220
    # regardless of actual color (since a skin/grey pixel near a=b=128
    # has a *raw* magnitude of ~181, not ~0). That made the "only vivid
    # pixels" gate permanently stuck open and made the hue-angle compare
    # nearly meaningless, causing widespread desaturation of normal
    # skin/hair/clothing pixels rather than just true colour-spill edges.
    bg_a, bg_b = bg_lab[1] - 128., bg_lab[2] - 128.
    fg_a, fg_b = fg_lab[1] - 128., fg_lab[2] - 128.

    # Chroma magnitude of background (a*,b* channels)
    # ★ v8.37 BUGFIX: lowered threshold 18 → 8.
    # School walls are often light teal / pale blue-grey (LAB chroma ~8–16).
    # The old threshold of 18 allowed rembg alpha-matting to bleed wall colour
    # into skin/hair in the opaque region → teal/cyan cast on face.
    # Pure-white / off-white walls: chroma ~0–3 → still safely excluded.
    bg_chroma = float(np.sqrt(bg_a**2 + bg_b**2))
    if bg_chroma < 8:
        # Background is neutral — no detectable spill to fix
        return fg_rgb

    # -- Per-pixel LAB of the fg image (★ v8.39: centered a*/b*) --
    img_lab = cv2.cvtColor(fg_rgb, cv2.COLOR_RGB2LAB).astype(np.float32)
    a_ch, b_ch = img_lab[:, :, 1] - 128., img_lab[:, :, 2] - 128.

    # Angle-based hue difference from BG color in LAB a*b* plane
    bg_angle = np.arctan2(bg_b, bg_a)
    px_angle  = np.arctan2(b_ch, a_ch)
    hue_diff  = np.abs(np.arctan2(np.sin(px_angle - bg_angle),
                                   np.cos(px_angle - bg_angle)))   # 0..π

    px_chroma = np.sqrt(a_ch**2 + b_ch**2)

    # Spill likelihood: high chroma + hue close to BG (diff < 60°)
    spill_weight = np.clip(1. - hue_diff / (np.pi / 3.), 0., 1.)   # 0 at 60°, 1 at 0°
    # ★ v8.40 FIX: lowered px_chroma gate 12 → 6.
    # The old 12-unit gate missed mild spill on naturally low-chroma pixels
    # such as eye whites (natural chroma ~0–5) and light hair. After blue/teal
    # wall contamination, these pixels land at chroma ~6–12 and were invisible
    # to the filter, leaving a visible bluish cast on eye whites and light hair.
    # Lowering to 6 catches them while still guarding against firing on true
    # achromatic pixels (chroma < 6 = no detectable hue → nothing to correct).
    spill_weight *= np.clip((px_chroma - 6.) / 16., 0., 1.)          # only vivid pixels

    # Only apply in the opaque region (alpha > 0.45) where decontaminate didn't act
    opaque = (alpha > 0.45).astype(np.float32)
    spill_weight *= opaque

    # ★ v8.41 FIX (root cause of skin/clothing colour shifting on coloured BGs):
    # Real alpha-matting spill is a NEAR-BOUNDARY phenomenon — it bleeds wall
    # colour into hair strands and the soft edge halo right next to the cutout
    # line. It physically cannot reach deep into the opaque interior of the
    # face or a shirt. The hue/chroma gates above are similarity heuristics,
    # not a real spill measurement — if the subject is wearing a colour that
    # happens to sit within 60° of the wall hue (e.g. a teal shirt against a
    # teal-ish wall, or a warm wall behind warm skin), those gates alone will
    # "correct" pixels that were never contaminated, desaturating real skin
    # or clothing colour. Adding a hard distance-from-boundary gate makes that
    # impossible: pixels more than ~2.5% of the canvas away from the nearest
    # background pixel get zero weight, full stop, regardless of hue/chroma.
    bg_for_dist  = (alpha <= 0.45).astype(np.uint8)
    dist_to_bg   = cv2.distanceTransform(1 - bg_for_dist, cv2.DIST_L2, 5)
    edge_band_px = max(8.0, 0.025 * max(fg_rgb.shape[:2]))   # ~25px on a 1024 canvas
    edge_gate    = np.clip(1. - (dist_to_bg - 2.) / edge_band_px, 0., 1.)
    spill_weight *= edge_gate

    if np.max(spill_weight) < 0.01:
        return fg_rgb   # nothing to fix

    # Desaturate toward fg core chroma, weighted by spill strength
    fg_chroma_target = float(np.sqrt(fg_a**2 + fg_b**2))
    scale = 1. - spill_weight * np.clip(1. - fg_chroma_target / (px_chroma + 1e-3), 0., 0.85)
    out_lab = img_lab.copy()
    # ★ v8.39 BUGFIX: scale the CENTERED a*/b* (so desaturation pulls toward
    # neutral grey at 128), then re-add the 128 offset before writing back.
    # Previously this scaled the raw uncentered channel directly, which pulls
    # toward 0 (strong green/blue) instead of toward neutral — that was the
    # actual cause of the teal/cyan duotone cast on skin, hair, and clothing.
    out_lab[:, :, 1] = a_ch * scale + 128.
    out_lab[:, :, 2] = b_ch * scale + 128.
    out_rgb = cv2.cvtColor(np.clip(out_lab, 0, 255).astype(np.uint8), cv2.COLOR_LAB2RGB)
    return out_rgb


def _safe_remove(rgb, session):
    # v8.27+: tighter fg/bg thresholds reduce net-fabric pixels entering
    # the ambiguous matting band in the first place.
    try:
        return remove(rgb, session=session, alpha_matting=True,
                      alpha_matting_foreground_threshold=245,
                      alpha_matting_background_threshold=20,
                      alpha_matting_erode_size=5)
    except:
        set_status("⚠️ Tier 1 failed, retrying Tier 2…", "#E65100")
    try:
        return remove(rgb, session=session, alpha_matting=True,
                      alpha_matting_foreground_threshold=230,
                      alpha_matting_background_threshold=30,
                      alpha_matting_erode_size=15)
    except:
        set_status("⚠️ Tier 2 failed, hard mask (Tier 3)…", "#E65100")
    return remove(rgb, session=session, alpha_matting=False)

def _cached_rembg(crop_bgr, human_first=True, local_cache=None,
                   session_std_inst=None, session_hum_inst=None):
    """
    ★ v8.16b — human_first toggle.
    ★ v8.33  — local_cache parameter (per-worker dict, no global race).
    ★ v8.34  — session_std_inst / session_hum_inst parameters.
               When called from a batch worker, pass the WorkerContext
               sessions so each worker uses its own rembg session objects
               (preprocessing wrappers not documented as thread-safe).
               Falls back to the shared globals for the single-photo path.
    """
    sess_std = session_std_inst if session_std_inst is not None else _session_std
    sess_hum = session_hum_inst if session_hum_inst is not None else _session_hum
    cache = local_cache if local_cache is not None else _rembg_cache
    key = hashlib.md5(crop_bgr.tobytes()).hexdigest() + ("_hf1" if human_first else "_hf0")
    if key in cache: return cache[key]
    rgb = cv2.cvtColor(crop_bgr, cv2.COLOR_BGR2RGB)

    if human_first:
        rgba = _safe_remove(rgb, sess_hum)
        alp  = rgba[:, :, 3].astype(np.float32) / 255.
        if np.mean(alp) < .05:
            rgba = _safe_remove(rgb, sess_std)
            alp  = rgba[:, :, 3].astype(np.float32) / 255.
    else:
        rgba = _safe_remove(rgb, sess_std)
        alp  = rgba[:, :, 3].astype(np.float32) / 255.
        if np.mean(alp) > .88:
            rgba = _safe_remove(rgb, sess_hum)
            alp  = rgba[:, :, 3].astype(np.float32) / 255.

    result = (rgba[:, :, :3], alp)
    if len(cache) >= 5: cache.pop(next(iter(cache)))
    cache[key] = result
    return result

def suppress_fabric_alpha(alpha, crop_bgr):
    """
    v8.30 — Largest-connected-component alpha filter.

    Root cause (confirmed by analysis): rembg assigns HIGH alpha (>0.75,
    often >0.90) to net/dupatta pixels because they are DARK against a
    WHITE background — indistinguishable from real hair to the model.
    Alpha-band filters (0.05-0.75) completely miss them.

    Correct fix — two passes:

    PASS 1 — Keep only the largest alpha connected component.
      Any alpha > 0.10 pixel belongs to some connected blob. The person
      (face + body + hair) is always the single largest blob. Secondary
      blobs (detached net sections, background fragments, shadow patches)
      are zeroed entirely. This eliminates all DETACHED net artifacts.

    PASS 2 — Edge-proximity low-alpha zero.
      For the remaining (single) blob, pixels with alpha < 0.50 that
      are within EDGE_MARGIN px of the image border are net fringe that
      rembg included via its matting uncertainty band. Zero them.
      Real hair near the border would have alpha > 0.50 (it's solid hair).

    PASS 3 — Smooth the boundary left by removal.
      A small morphological close + gaussian blur on the alpha edge
      prevents hard pixel-row cutoffs where net was removed.
    """
    ALPHA_THR  = 0.10   # minimum alpha to be considered "foreground"
    EDGE_THR   = 0.50   # alpha below this near edges = net fringe
    EDGE_MARGIN = 25    # px from image border to check

    h, w = alpha.shape
    out = alpha.copy()

    # ── PASS 1: keep only largest connected component ────────────
    binary = (out > ALPHA_THR).astype(np.uint8)
    num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(binary)
    if num_labels < 2:
        return out  # only background, nothing to do

    # Find largest non-background component
    areas = stats[1:, cv2.CC_STAT_AREA]  # skip label 0 (background)
    largest_lbl = int(np.argmax(areas)) + 1  # +1 because we skipped 0

    # Zero all pixels NOT in the largest component
    not_largest = (labels != largest_lbl) & (labels != 0)
    out[not_largest] = 0.0

    # ── PASS 2: zero low-alpha pixels near image borders ─────────
    # Create border mask
    border = np.zeros((h, w), dtype=bool)
    border[:EDGE_MARGIN, :]  = True
    border[-EDGE_MARGIN:, :] = True
    border[:, :EDGE_MARGIN]  = True
    border[:, -EDGE_MARGIN:] = True

    near_border_low = border & (out > 0) & (out < EDGE_THR)
    out[near_border_low] = 0.0

    # ── PASS 3: smooth alpha boundary ────────────────────────────
    # Small morphological close to fill tiny holes left by net removal
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
    out_u8 = (out * 255).astype(np.uint8)
    out_u8 = cv2.morphologyEx(out_u8, cv2.MORPH_CLOSE, k, iterations=1)
    out = out_u8.astype(np.float32) / 255.0

    return out


def apply_bg_removal(crop_bgr, headroom=0.10, bg_color='#FFFFFF',
                     decontaminate=True, SIZE=1024,
                     pad_top=0.10, pad_bottom=0.0,
                     pad_left=0.0, pad_right=0.0,
                     align='bottom-center', human_first=True,
                     local_cache=None,
                     session_std_inst=None, session_hum_inst=None):
    """
    MODULE 2: Remove background from a (possibly cropped) image.
    pad_top/bottom/left/right : fraction of canvas to keep empty on each side (0–0.4)
    align : 'bottom-center' | 'center' | 'top-center'
    human_first : run u2net_human_seg before general u2net (better hair/shoulder
                  edges for portrait/ID photos — see _cached_rembg docstring)
    local_cache : per-worker rembg cache dict (★ v8.33)
    session_std_inst / session_hum_inst : per-worker rembg sessions (★ v8.34)
    Returns: (composited_rgb [SIZE×SIZE], alpha [SIZE×SIZE])
    """
    fg_rgb_raw, alp = _cached_rembg(crop_bgr, human_first=human_first,
                                     local_cache=local_cache,
                                     session_std_inst=session_std_inst,
                                     session_hum_inst=session_hum_inst)
    alp_rs    = cv2.resize(alp,(SIZE,SIZE),cv2.INTER_AREA)
    crop_rs   = cv2.resize(crop_bgr,(SIZE,SIZE),cv2.INTER_LANCZOS4)
    alp_clean = clean_alpha(alp_rs, crop_rs)

    # Feather alpha edges (alpha-only — no colour change)
    alp_clean = feather_alpha_edges(alp_clean, radius=3)

    # v8.28: suppress detached semi-transparent fabric BEFORE decontaminate.
    # This zeros alpha for net/dupatta pixels that are spatially isolated
    # from the solid subject core — the correct fix for ghost artifacts.
    alp_clean = suppress_fabric_alpha(alp_clean, crop_rs)

    # ★ v8.31 FIX: re-enabled suppress_bg_spill() for the OPAQUE region
    # (alpha > 0.45) — this is the actual root cause of leftover coloured
    # background (navy/lavender/green wall colour) surviving around hair
    # and shoulders after bg removal. It was disabled in v8.3 over a fear
    # of desaturating white/near-neutral backgrounds, but the function
    # already self-guards against that (bg_chroma < 18 → returns input
    # untouched, see early-return in suppress_bg_spill). decontaminate_edges
    # alone only cleans the semi-transparent FRINGE (alpha 0.05–0.45); it
    # never touches the opaque core, which is exactly where the vivid-wall
    # colour was bleeding through on navy/lavender background photos.
    fg_rs = cv2.resize(fg_rgb_raw,(SIZE,SIZE),cv2.INTER_LANCZOS4)
    fg_rs = suppress_bg_spill(fg_rs, alp_clean, crop_rs)
    if decontaminate:
        fg_rs = decontaminate_edges(fg_rs, alp_clean)

    # ★ v8.17: lowered thresholds protect faint hair-strand alpha
    # bbox > 0.04 (was 0.08), trim-stop < 0.015 (was 0.04), margin 3px
    coords = np.where(alp_clean > 0.04)
    if coords[0].size > 50:
        st = int(np.min(coords[0])); sb = int(np.max(coords[0]))
        sl = int(np.min(coords[1])); sr = int(np.max(coords[1]))
    else:
        st, sb, sl, sr = 0, SIZE-1, 0, SIZE-1

    max_trim = int(SIZE * 0.04)
    TRIM_EPS = 0.015

    trim = 0
    while trim < max_trim and st+trim < sb and alp_clean[st+trim, sl:sr+1].max() < TRIM_EPS:
        trim += 1
    st += trim
    trim = 0
    while trim < max_trim and sb-trim > st and alp_clean[sb-trim, sl:sr+1].max() < TRIM_EPS:
        trim += 1
    sb -= trim
    trim = 0
    while trim < max_trim and sl+trim < sr and alp_clean[st:sb+1, sl+trim].max() < TRIM_EPS:
        trim += 1
    sl += trim
    trim = 0
    while trim < max_trim and sr-trim > sl and alp_clean[st:sb+1, sr-trim].max() < TRIM_EPS:
        trim += 1
    sr -= trim

    t = max(0, st-3); b = min(SIZE-1, sb+3)
    l = max(0, sl-3); r = min(SIZE-1, sr+3)

    # Tight crop of fg and alpha using the expanded bbox
    alp_tight  = alp_clean[t:b+1, l:r+1]
    fg_bgr_tmp = cv2.cvtColor(fg_rs, cv2.COLOR_RGB2BGR)
    fg_tight   = fg_bgr_tmp[t:b+1, l:r+1]
    th, tw     = alp_tight.shape[:2]   # actual subject dimensions

    # Usable zone on final canvas
    z_top    = int(SIZE * pad_top)
    z_bottom = SIZE - int(SIZE * pad_bottom)
    z_left   = int(SIZE * pad_left)
    z_right  = SIZE - int(SIZE * pad_right)
    zone_h   = max(1, z_bottom - z_top)
    zone_w   = max(1, z_right  - z_left)
    zone_cx  = (z_left + z_right) // 2

    def _place(pad_top_eff, extra_top_shift=0):
        """Scale+paste for given pad_top + optional extra downward shift (pixels).
        extra_top_shift > 0 moves the subject DOWN on the canvas (clears forehead room).
        Returns (alpha_f, fg_canvas, dst_top, dst_left).
        """
        zt = int(SIZE*pad_top_eff); zb = SIZE-int(SIZE*pad_bottom)
        zl = int(SIZE*pad_left);    zr = SIZE-int(SIZE*pad_right)
        zh = max(1,zb-zt);          zw = max(1,zr-zl); zcx=(zl+zr)//2
        sc = (zh/th) if align in ('bottom-center','top-center') else min(zh/th,zw/tw)
        sc = min(sc,6.0)
        nh = int(round(th*sc)); nw = int(round(tw*sc))
        ip = cv2.INTER_LANCZOS4 if sc<=2.0 else cv2.INTER_LINEAR
        as_ = cv2.resize(alp_tight,(nw,nh),interpolation=cv2.INTER_LINEAR)
        fs_ = cv2.resize(fg_tight, (nw,nh),interpolation=ip)
        if align=='bottom-center':   dt=zb-nh
        elif align=='top-center':    dt=zt
        else:                        dt=zt+(zh-nh)//2
        dt += extra_top_shift      # ★ v8.21: push subject down to clear forehead
        dl = zcx-nw//2
        af = np.zeros((SIZE,SIZE),dtype=np.float32)
        fc = np.zeros((SIZE,SIZE,3),dtype=np.float32)
        dy1=max(0,dt); dy2=min(SIZE,dt+nh)
        dx1=max(0,dl); dx2=min(SIZE,dl+nw)
        sy1=dy1-dt; sy2=dy2-dt; sx1=dx1-dl; sx2=dx2-dl
        if dy2>dy1 and dx2>dx1:
            af[dy1:dy2,dx1:dx2]  = as_[sy1:sy2,sx1:sx2]
            fc[dy1:dy2,dx1:dx2]  = fs_[sy1:sy2,sx1:sx2].astype(np.float32)
        return af, fc, dt, dl

    # ★ v8.21: FOREHEAD CLIP GUARD — completely rewritten.
    #
    # ROOT CAUSE of the old guard failing:
    #   1. For 'bottom-center', dt = zb - nh. When the subject is tall,
    #      dt goes NEGATIVE — the top of the subject is ABOVE row 0,
    #      so the forehead is never drawn onto alpha_f at all.
    #      alpha_f[:CHECK_PX,:].max() == 0 → while-loop never fires.
    #   2. CHECK_PX = SIZE*0.008 = ~8px was too small to catch anything.
    #   3. Growing pad_top shrinks zh → shrinks sc → makes subject smaller
    #      but for bottom-center the BOTTOM stays fixed, so the top still
    #      ends up above the canvas — growing pad_top made it WORSE.
    #
    # NEW APPROACH:
    #   Step 1 — Use pad_top=0.05 (floor) with scale fixed to fill height.
    #            Compute dst_top = where subject's top row lands on canvas.
    #   Step 2 — Measure how far above the pad_top zone the subject top is:
    #            forehead_clip = max(0, int(SIZE*pad_top) - dst_top)
    #            This is always exact regardless of align mode.
    #   Step 3 — If forehead is clipped, add extra_top_shift = forehead_clip
    #            + a headroom margin (5% of SIZE = 51px) to push the subject
    #            DOWN so the forehead sits comfortably inside the canvas.
    #            This is a simple pixel offset, no rescaling needed.
    #   Step 4 — After shift, if the bottom of the subject goes off-canvas,
    #            scale down slightly so both top and bottom fit (final safety).
    #
    pad_top_eff = pad_top   # keep as 0.05 — do NOT grow it (see Bug 3 above)
    alpha_f, fg_bgr_canvas, dst_top, dst_left = _place(pad_top_eff, extra_top_shift=0)

    zone_top_px = int(SIZE * pad_top_eff)   # where forehead MUST be at or below

    if dst_top < zone_top_px:
        # Forehead is clipped — compute exact pixel deficit
        forehead_clip = zone_top_px - dst_top
        # Add a comfortable headroom margin (3% of canvas = ~31px at 1024)
        headroom_margin = max(4, int(SIZE * 0.03))
        extra_shift = forehead_clip + headroom_margin

        alpha_f, fg_bgr_canvas, dst_top, dst_left = _place(pad_top_eff,
                                                            extra_top_shift=extra_shift)

        # Safety: if subject bottom now exceeds canvas, rescale fg_tight smaller
        # Compute subject height in this placement
        _, _, dt2, _ = _place(pad_top_eff, extra_top_shift=extra_shift)
        zt2 = int(SIZE * pad_top_eff)
        zb2 = SIZE - int(SIZE * pad_bottom)
        zh2 = max(1, zb2 - zt2)
        sc2 = min((zh2 - extra_shift) / max(1, th), 6.0)
        sc2 = max(sc2, 0.1)
        nh2 = int(round(th * sc2))
        bottom_used = dt2 + nh2
        if bottom_used > SIZE - int(SIZE * pad_bottom):
            # Shrink: recompute _place with a tighter zone
            # Temporarily override pad_bottom to force fit
            saved_pad_bottom = pad_bottom
            # Use _place with extra_shift but note sc is already computed inside _place
            # Simplest fix: call _place with increased pad_bottom equivalent
            overflow = bottom_used - (SIZE - int(SIZE * pad_bottom))
            overflow_frac = overflow / SIZE
            # Recompute with effective smaller zone
            alpha_f, fg_bgr_canvas, dst_top, dst_left = _place(
                pad_top_eff + overflow_frac * 0.5,
                extra_top_shift=max(0, extra_shift - int(overflow * 0.5)))


    fg_rgb = cv2.cvtColor(np.clip(fg_bgr_canvas,0,255).astype(np.uint8),
                          cv2.COLOR_BGR2RGB)

    # Composite over solid background
    bg_rgb = hex_to_rgb(bg_color)
    canvas = np.full((SIZE,SIZE,3), bg_rgb, dtype=np.float32)
    result = np.zeros((SIZE,SIZE,3), dtype=np.float32)
    for i in range(3):
        result[:,:,i] = fg_rgb[:,:,i]*alpha_f + canvas[:,:,i]*(1-alpha_f)
    return np.clip(result,0,255).astype(np.uint8), alpha_f, alp_clean, (dst_left,dst_top)


# ============================================================
# MODULE 3: BEAUTIFICATION
# ============================================================

def landmark_skin_mask(img, landmarks):
    h,w=img.shape[:2]; mask=np.zeros((h,w),dtype=np.float32)
    if landmarks is None: return mask
    oval=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,
          400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109]
    l_eye=[33,246,161,160,159,158,157,173,133,155,154,153,145,144,163,7]
    r_eye=[362,398,384,385,386,387,388,466,263,249,390,373,374,380,381,382]
    mouth=[61,185,40,39,37,0,267,269,270,409,291,375,321,405,314,17,84,181,91,146]
    def pts(idx):
        p=[[int(landmarks.landmark[i].x*w),int(landmarks.landmark[i].y*h)]
           for i in idx if i<len(landmarks.landmark)]
        return np.array(p) if len(p)>3 else None
    fp=pts(oval)
    if fp is not None:
        cv2.fillPoly(mask,[fp],1.)
        # ★ FIX v8.52: eye/mouth cutouts previously punched out only the
        # exact landmark polygon, with the eyebrow area left as plain
        # skin_mask=1 (eyebrows aren't in l_eye/r_eye at all) and the
        # feather ramp starting exactly AT the eyelid/lip boundary — no
        # margin for lashes sitting just outside it. A few px of dilation
        # before feathering gives lash/lip edges a real safety margin;
        # eyebrow protection itself comes from the flat-mask fix in
        # skinfiner_preset_retouch, since eyebrows were never excluded here.
        cutout_k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))
        for e in [l_eye,r_eye]:
            ep=pts(e)
            if ep is not None:
                em = np.zeros((h, w), dtype=np.uint8)
                cv2.fillPoly(em, [ep], 1)
                em = cv2.dilate(em, cutout_k, iterations=1)
                mask[em > 0] = 0.
        mp2=pts(mouth)
        if mp2 is not None:
            mm = np.zeros((h, w), dtype=np.uint8)
            cv2.fillPoly(mm, [mp2], 1)
            mm = cv2.dilate(mm, cutout_k, iterations=1)
            mask[mm > 0] = 0.
    return cv2.GaussianBlur(mask,(21,21),5)

def build_head_mask(img_shape, landmarks, neck_margin_frac=0.12, feather_frac=0.10):
    """
    ★ v8.23 — CLOTHING PROTECTION MASK.

    Returns a (h,w) float32 mask: 1.0 above the chin (face+hair+neck),
    fading to 0.0 over a feather band below the chin, 0.0 everywhere
    further down (shoulders, collar, uniform, torso).

    Why this exists: Vibrance and the Colour Grade presets ('vivid' /
    'soft' / 'warm') were applied to the WHOLE frame with only a crude
    HSV-hue heuristic trying to spare skin — clothing was never actually
    protected. compute_settings_from_sliders() even has its own comment
    admitting vibrance was "too strong on school uniforms" and was only
    HALVED, not fixed. This mask gives a hard, position-based guarantee
    that anything below the neckline (i.e. clothing) is left bit-for-bit
    untouched by those two effects, regardless of slider/preset values.

    Falls back to an all-ones mask (legacy/global behaviour) if no
    landmarks are available, since we then have no reliable chin
    position to anchor the cutoff to.
    """
    h, w = img_shape[:2]
    if landmarks is None:
        return np.ones((h, w), dtype=np.float32)
    n = len(landmarks.landmark)
    if 152 >= n:
        return np.ones((h, w), dtype=np.float32)
    chin_y  = landmarks.landmark[152].y * h
    cutoff  = chin_y + neck_margin_frac * h
    feather = max(4.0, feather_frac * h)
    yy = np.arange(h, dtype=np.float32).reshape(-1, 1)
    row_mask = np.clip(1.0 - (yy - cutoff) / feather, 0., 1.)
    return np.repeat(row_mask, w, axis=1).astype(np.float32)

def build_face_only_mask(img_shape, landmarks, skin_mask=None,
                          neck_margin_frac=0.02, feather_frac=0.03):
    """
    ★ v8.58 FIX — SKIN-TRUE region for texture-altering learned models
    (SCI, Zero-DCE++, Real-ESRGAN), as opposed to build_head_mask().

    build_head_mask() was designed to PROTECT clothing from the gentle
    LAB-only colour-grade nudge — its ~22%-of-frame-height feather band
    below the chin (0.12 + 0.10) is deliberately soft, since a few stray
    LAB units on a collar are invisible. That same mask was being reused,
    unmodified, as the "face-only" region for SCI's full-frame
    illumination-map correction and Real-ESRGAN's upscale-then-downsample
    detail pass — both far more aggressive, texture-sensitive operations
    that DO visibly alter whatever they touch. On patterned/dotted
    fabric near the collar, the fractional weight in that feather band
    was enough to produce visible blockiness/moiré — worst on window-lit
    photos, since SCI's illumination map is asymmetric by design there,
    so the two collar halves get different treatment (the seam artifact
    reported on window-light outputs).

    Fix: use a much tighter position-based cutoff (~5% of frame height
    total, vs. ~22%) AND multiply by the actual skin mask, so clothing/
    collar pixels get essentially zero weight regardless of the blend
    value passed to apply_sci_lowlight() / apply_zero_dce_lowlight().
    (Also used to gate Real-ESRGAN before that pass was removed in v8.59.)
    Falls back to the plain tight cutoff (no skin intersection) if
    skin_mask isn't provided or comes back empty.
    """
    tight = build_head_mask(img_shape, landmarks,
                             neck_margin_frac=neck_margin_frac,
                             feather_frac=feather_frac)
    if skin_mask is None:
        return tight
    sm = np.clip(skin_mask.astype(np.float32), 0, 1)
    if sm.max() < 1e-3:
        return tight
    # Slightly dilate/feather the skin mask so eyebrow/lip/hairline edges
    # (excluded by BiSeNet) aren't clipped out of the "face-only" region.
    sm = cv2.GaussianBlur(sm, (0, 0), sigmaX=3)
    return np.clip(tight * sm, 0, 1).astype(np.float32)

_HAAR_CASCADE = None
def _get_haar_cascade():
    """Lazy-loaded, cached Haar frontal-face cascade. Bundled with opencv-
    python (cv2.data.haarcascades) -- no network/model download needed, so
    this is always available even when BiSeNet/insightface/mediapipe are
    not. Returns None (never raises) if for some reason it can't load."""
    global _HAAR_CASCADE
    if _HAAR_CASCADE is None:
        try:
            c = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_frontalface_default.xml')
            _HAAR_CASCADE = c if not c.empty() else False
        except Exception:
            _HAAR_CASCADE = False
    return _HAAR_CASCADE or None


def _haar_face_region_mask(img_bgr):
    """
    ★ v8.63 NEW — last-resort spatial gate for the colour-heuristic skin
    fallback (see detect_skin_pixels) when NO landmarks are available at
    all. Runs a local Haar cascade (no network needed) purely to get a
    face bounding box, expands it generously for hair/ears/neck, and
    returns a feathered 0..1 float32 mask -- NOT used for cropping/
    alignment, only to stop the colour heuristic from scanning the whole
    frame. Returns None if no face is found (caller then keeps the old
    whole-frame behaviour rather than zeroing everything out).
    """
    try:
        cascade = _get_haar_cascade()
        if cascade is None:
            return None
        gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
        faces = cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5, minSize=(40, 40))
        if len(faces) == 0:
            return None
        fx, fy, fw, fh = max(faces, key=lambda b: b[2] * b[3])
        h, w = img_bgr.shape[:2]
        x1 = max(0, int(fx - 0.35 * fw)); x2 = min(w, int(fx + fw + 0.35 * fw))
        y1 = max(0, int(fy - 0.25 * fh)); y2 = min(h, int(fy + fh + 0.9 * fh))  # extra room below for neck
        mask = np.zeros((h, w), dtype=np.float32)
        mask[y1:y2, x1:x2] = 1.0
        return cv2.GaussianBlur(mask, (41, 41), 15)
    except Exception:
        return None


def detect_skin_pixels(img, landmarks=None, wctx=None):
    """
    ★ v8.54: BiSeNet face parsing — a real per-pixel semantic segmentation
    trained to tell skin apart from eyebrows, eyelashes, lips, and
    nostrils exactly — is tried FIRST. Falls back to the original YCrCb/
    HSV colour-range heuristic below (completely unchanged) if the model/
    weights aren't available, inference fails, or the returned mask comes
    back essentially empty (e.g. face too small/occluded/undetected) —
    every existing caller keeps working exactly as before either way.

    ★ v8.63 FIX ("busy/warm background" false positives): the colour
    heuristic below was only ever spatially restricted when `landmarks`
    was provided. If BiSeNet AND the landmark detector are both
    unavailable (e.g. no network for model weights), it ran on the WHOLE
    FRAME with zero restriction — and cream/tan walls, marble, wood tones,
    and warm-toned backdrops all sit inside typical skin YCrCb/HSV ranges.
    Measured on real test photos: 17-96% of a region guaranteed to be pure
    background (a strip entirely above the detected face, no neck/ears
    possible) got misread as skin. Now falls back to a cheap local Haar
    cascade (no network needed) as a spatial gate whenever landmarks
    aren't available, instead of no restriction at all.
    """
    bmask = bisenet_skin_mask(img, wctx=wctx)
    if bmask is not None and float(bmask.sum()) >= 400:
        return cv2.GaussianBlur(bmask, (9, 9), 3)

    ycc=cv2.cvtColor(img,cv2.COLOR_BGR2YCrCb); _,Cr,Cb=cv2.split(ycc)
    s=((Cr>=130)&(Cr<=178)&(Cb>=74)&(Cb<=130)).astype(np.float32)
    hsv=cv2.cvtColor(img,cv2.COLOR_BGR2HSV); H,S,V=cv2.split(hsv)
    s*=(((H<25)|(H>155))&(S>10)&(V>30)).astype(np.float32)
    if landmarks is not None:
        s=s*(landmark_skin_mask(img,landmarks)>0.25).astype(np.float32)
    else:
        haar_mask = _haar_face_region_mask(img)
        if haar_mask is not None:
            s = s * haar_mask
    k=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(5,5))
    s=cv2.morphologyEx(s,cv2.MORPH_OPEN,k,iterations=1)
    s=cv2.morphologyEx(s,cv2.MORPH_CLOSE,k,iterations=2)
    if np.sum(s>0.3)<500 and landmarks is not None:
        s=landmark_skin_mask(img,landmarks)
    return cv2.GaussianBlur(s,(15,15),4)

def skinfiner_retouch(img, skin_mask, smooth=0.6, texture=1.0):
    if smooth <= 0:
        return img
    # smooth_skin arrives already normalised: 0–0.78 (from skin_lv/10 * 0.78)
    # Use it directly as blend strength — already in safe [0,1] range
    strength = float(np.clip(smooth, 0.0, 1.0))

    f   = img.astype(np.float32)
    low = cv2.GaussianBlur(f, (0,0), 8)   # low-freq (colour/tone)
    high = f - low                          # high-freq (texture/detail)

    # Work in LAB on the low-freq layer only
    lab = cv2.cvtColor(np.clip(low,0,255).astype(np.uint8),
                       cv2.COLOR_BGR2LAB).astype(np.float32)
    l, a, b = cv2.split(lab)

    # Flatness map: smooth more where skin is flat, less on edges
    gx   = cv2.Sobel(l, cv2.CV_32F, 1, 0, ksize=3)
    gy   = cv2.Sobel(l, cv2.CV_32F, 0, 1, ksize=3)
    grad = np.sqrt(gx**2 + gy**2)
    flat = np.clip(1. - grad / (grad.max() + 1e-6), 0., 1.)
    flat = cv2.GaussianBlur(flat, (11,11), 3)

    # Blend weight — always in [0,1]
    bw = np.clip(skin_mask * flat * strength, 0., 1.)

    # Multiscale smooth on L channel ONLY
    # ★ v8.19 PRESERVE COLOR: chroma (a/b) smoothing removed.
    # Blurring A* and B* shifts skin hue — warm brown tones shift cooler/greyer.
    l_smooth = (cv2.GaussianBlur(l,(0,0),2) * 0.50 +
                cv2.GaussianBlur(l,(0,0),5) * 0.35 +
                cv2.GaussianBlur(l,(0,0),12)* 0.15)
    l_out = l * (1. - bw) + l_smooth * bw
    a_out = a   # ★ v8.19: unchanged
    b_out = b   # ★ v8.19: unchanged

    sm = cv2.cvtColor(
            cv2.merge([np.clip(l_out,0,255).astype(np.uint8),
                       np.clip(a_out,0,255).astype(np.uint8),
                       np.clip(b_out,0,255).astype(np.uint8)]),
            cv2.COLOR_LAB2BGR).astype(np.float32)

    # Recombine: smoothed low-freq + original high-freq (texture preserved)
    blend3 = np.stack([bw]*3, axis=2)
    texture_strength = float(np.clip(texture, 0., 1.))
    result = (low*(1.-blend3) + sm*blend3) + high * texture_strength
    return np.clip(result, 0, 255).astype(np.uint8)


# ============================================================
# BEAUTIFICATION HELPERS — v8.20
# ============================================================

def auto_white_balance(img_bgr, bg_color_bgr=None, strength=0.6, min_cast=28.0):
    """
    #1 Auto white balance — corrects colour cast using the BACKGROUND as a
    neutral reference. Only runs when a real background sample is provided.

    ★ BUGFIX (root cause): the previous version had a "no bg_color_bgr"
    fallback that used grey-world assumption (force average R/G/B toward
    equal) on the WHOLE FRAME. Grey-world is only valid when the scene's
    average colour is expected to be neutral (e.g. landscapes, varied
    scenes). In a tight ID-photo portrait crop, skin dominates the frame
    and skin is NATURALLY warm/red-biased — never grey-world-neutral.
    So the fallback was treating normal warm skin tone as a "cast" and
    forcibly pulling it toward grey every single time, with no way to
    distinguish a real fluorescent tint from ordinary skin colour.
    That was the "dull/desaturated" bug.

    Fix: removed the no-reference fallback entirely. This function now
    ONLY corrects cast when a genuine neutral reference (bg_color_bgr,
    sampled from the actual photo background) is supplied — that's a
    real measurement of cast, not a guess. If no reference is available,
    the image is returned unchanged (no-op) rather than guessing.

    Bounded: shift clipped to ±18, damped by `strength` (default 0.6),
    and skipped entirely if the measured cast is below `min_cast` units.

    ★ v8.36 BUGFIX (teal/colored-wall cast):
    The wall in many school photos is naturally blue/teal/green — this is
    NOT a lighting cast, it's just the wall color. The previous min_cast=14
    threshold was too low: a teal wall (e.g. B~170, G~160, R~140 in BGR)
    has a max channel deviation of ~20+ which exceeded the threshold and
    triggered "correction", tinting the entire photo teal/cyan.

    Fix: min_cast raised to 28 so that only strong fluorescent tube-light
    casts (which shift ALL channels uniformly) trigger correction, while
    naturally colored walls (where one or two channels deviate strongly)
    are ignored. Additionally, we now check that the background is
    APPROXIMATELY achromatic (low chroma) before applying — a vivid
    colored wall is not a lighting reference at all.
    """
    if strength <= 0 or bg_color_bgr is None:
        return img_bgr   # no reliable reference -> do nothing (was: grey-world guess)

    img_f = img_bgr.astype(np.float32)
    bg = np.array(bg_color_bgr, dtype=np.float32)
    neutral = bg.mean()
    shift = neutral - bg   # how far the *background* is from neutral grey = real cast

    # ★ v8.36: skip if background is a vivid/saturated color (not a neutral ref)
    # Chroma = max deviation of any channel from the mean. A neutral grey wall
    # has chroma < 20; a teal/blue/green wall has chroma 30+.
    bg_chroma = float(np.max(np.abs(bg - neutral)))
    if bg_chroma > 25.0:
        return img_bgr   # colored wall — not a lighting cast, don't "correct"

    if float(np.max(np.abs(shift))) < min_cast:
        return img_bgr     # background is already close to neutral -> no real cast, skip

    shift = np.clip(shift, -18., 18.) * float(np.clip(strength, 0., 1.))
    for c in range(3):
        img_f[:,:,c] = np.clip(img_f[:,:,c] + shift[c], 0, 255)

    return img_f.astype(np.uint8)


def brighten_eye_whites(img_bgr, landmarks, strength=0.55):
    """
    #2 Eye whites (sclera) brightening + desaturation.
    School/indoor lighting makes sclera reddish or yellowish.
    We find the sclera region (eye bbox minus iris), desaturate it
    and lift luminance — without touching the iris/pupil.
    strength: 0 = no effect, 1 = full correction.
    """
    if landmarks is None or strength <= 0:
        return img_bgr

    h, w = img_bgr.shape[:2]
    result = img_bgr.copy().astype(np.float32)

    # Left eye landmarks (sclera region = eye bbox minus iris centre)
    EYE_PAIRS = [
        ([33,7,163,144,145,153,154,155,133,246,161,160,159,158,157,173], 468),  # left, iris at 468
        ([362,382,381,380,374,373,390,249,263,466,388,387,386,385,384,398], 473), # right, iris at 473
    ]

    n = len(landmarks.landmark)

    for eye_pts_idx, iris_idx in EYE_PAIRS:
        # Eye bounding box
        xs = [int(landmarks.landmark[i].x*w) for i in eye_pts_idx if i < n]
        ys = [int(landmarks.landmark[i].y*h) for i in eye_pts_idx if i < n]
        if len(xs) < 4: continue
        x1,x2 = max(0,min(xs)-3), min(w,max(xs)+3)
        y1,y2 = max(0,min(ys)-2), min(h,max(ys)+4)
        if x2<=x1 or y2<=y1: continue

        # Sclera mask: ellipse filling the eye area
        msk = np.zeros((y2-y1, x2-x1), dtype=np.float32)
        cx2, cy2 = (x2-x1)//2, (y2-y1)//2
        cv2.ellipse(msk, (cx2,cy2),
                    (max(1,cx2-1), max(1,cy2-1)), 0, 0, 360, 1., -1)

        # Exclude iris: circle around iris centre landmark
        if iris_idx < n:
            ix = int(landmarks.landmark[iris_idx].x*w) - x1
            iy = int(landmarks.landmark[iris_idx].y*h) - y1
            iris_r = max(2, min(cx2,cy2)//2)
            cv2.circle(msk, (ix, iy), iris_r, 0., -1)

        msk = cv2.GaussianBlur(msk, (5,5), 1.5) * strength

        roi = result[y1:y2, x1:x2]
        if roi.size == 0: continue

        # Convert ROI to LAB, brighten L, reduce a+b (desaturate red/yellow)
        roi_u8 = np.clip(roi, 0, 255).astype(np.uint8)
        lab = cv2.cvtColor(roi_u8, cv2.COLOR_BGR2LAB).astype(np.float32)
        lc, ac, bc = cv2.split(lab)

        lc_new  = np.clip(lc  + msk * 18., 0, 255)   # brighten
        ac_new  = ac  * (1. - msk * 0.45)             # reduce red cast (a→128 is neutral)
        bc_new  = bc  * (1. - msk * 0.35)             # reduce yellow cast

        roi_enh = cv2.cvtColor(
            cv2.merge([lc_new.astype(np.uint8),
                       np.clip(ac_new,0,255).astype(np.uint8),
                       np.clip(bc_new,0,255).astype(np.uint8)]),
            cv2.COLOR_LAB2BGR).astype(np.float32)

        m3 = np.stack([msk]*3, axis=2)
        result[y1:y2, x1:x2] = roi*(1.-m3) + roi_enh*m3

    return np.clip(result, 0, 255).astype(np.uint8)


def adaptive_skin_equaliser(img_bgr, skin_mask, strength=0.55):
    """
    #3 Adaptive skin tone equaliser.
    Detects uneven lighting on skin (one side of face darker than the other)
    and gently lifts darker skin areas toward the brightest skin patch.
    Uses a large-radius local luminance map — only low-frequency tonal
    variation is corrected; fine texture is untouched.
    strength: 0 = off, 1 = full lift to brightest patch.
    """
    if strength <= 0 or np.sum(skin_mask > 0.3) < 500:
        return img_bgr

    lab = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2LAB).astype(np.float32)
    l, a, b = cv2.split(lab)

    # Local luminance average over skin (very large radius = lighting map)
    l_local = cv2.GaussianBlur(l, (0,0), 35)

    # Brightest skin luminance (90th percentile to ignore specular highlights)
    skin_l = l[skin_mask > 0.5]
    if len(skin_l) < 100:
        return img_bgr
    target_l = float(np.percentile(skin_l, 90))

    # How much darker is each skin pixel vs the brightest patch?
    deficit = np.clip(target_l - l_local, 0., 60.)   # how much to lift (max 60L units)

    # Blend weight: only where skin exists, only low-freq deficit, bounded by strength
    lift_weight = skin_mask * np.clip(deficit / 60., 0., 1.) * strength * 0.65

    l_new = np.clip(l + deficit * lift_weight, 0, 255)

    img_eq = cv2.cvtColor(
        cv2.merge([l_new.astype(np.uint8), a.astype(np.uint8), b.astype(np.uint8)]),
        cv2.COLOR_LAB2BGR)
    return img_eq


def skinfiner_multiband(img_bgr, skin_mask, smooth_strength=0.5):
    """
    SkinFiner-matched 5-band frequency separation.

    Calibrated from preset test1.sfpreset:
      smooth_amount=80, smooth_fine=-36, smooth_medium=-14, smooth_coarse=-10
      feather=35, tolerance=30, exclude_features=1

    5 frequency bands (all float32, no uint8 mid-operation):
      Band 1 — very fine   σ=1.2   → pores / fine lines        weight: 0.0  (NOT smoothed)
      Band 2 — fine        σ=3.0   → subtle texture            weight: 0.20 (smooth_fine=-36 → 64% of base)
      Band 3 — medium      σ=7.0   → small blemishes/pores     weight: 0.43 (smooth_medium=-14 → 86% of base)
      Band 4 — coarse      σ=16.0  → large blemishes/shadows   weight: 0.45 (smooth_coarse=-10 → 90% of base)
      Band 5 — structure   σ=35.0  → overall tone/colour       weight: 0.50

    Band 1 (finest texture) is NEVER smoothed — identical to SkinFiner's
    texture-preservation behaviour at smooth_fine=-36.

    smooth_strength: maps to smooth_amount (0=off, 1=full=80/100 strength)
    """
    if smooth_strength <= 0:
        return img_bgr

    # Calibrate to SkinFiner's smooth_amount=80 default
    base = float(np.clip(smooth_strength, 0., 1.)) * 0.80

    # Band weights from preset: smooth_fine=-36, medium=-14, coarse=-10
    # Negative values REDUCE smoothing at that band → multiply base by (100+val)/100
    w_fine   = base * (100 - 36) / 100.   # 0.512
    w_medium = base * (100 - 14) / 100.   # 0.688
    w_coarse = base * (100 - 10) / 100.   # 0.720
    w_struct = base                        # 0.800

    f = img_bgr.astype(np.float32)

    # ── 5-band split (all float32) ────────────────────────────
    b1 = cv2.GaussianBlur(f, (0,0), 1.2)   # very fine
    b2 = cv2.GaussianBlur(f, (0,0), 3.0)   # fine
    b3 = cv2.GaussianBlur(f, (0,0), 7.0)   # medium
    b4 = cv2.GaussianBlur(f, (0,0), 16.0)  # coarse
    b5 = cv2.GaussianBlur(f, (0,0), 35.0)  # structure

    # Residuals (detail at each scale)
    d1 = f  - b1    # finest texture  ← NEVER modified
    d2 = b1 - b2    # fine detail
    d3 = b2 - b3    # medium detail
    d4 = b3 - b4    # coarse detail
    # b5 = base structure layer

    # ── Adaptive flatness map on the structure layer ──────────
    # Smooth more on flat skin areas, preserve edges
    lab5 = cv2.cvtColor(np.clip(b5,0,255).astype(np.uint8),
                        cv2.COLOR_BGR2LAB).astype(np.float32)
    l5   = lab5[:,:,0]
    gx   = cv2.Sobel(l5, cv2.CV_32F, 1, 0, ksize=3)
    gy   = cv2.Sobel(l5, cv2.CV_32F, 0, 1, ksize=3)
    flat = np.clip(1. - np.sqrt(gx**2+gy**2)/(np.sqrt(gx**2+gy**2).max()+1e-6), 0., 1.)
    flat = cv2.GaussianBlur(flat, (15,15), 4)

    # Final blend weights (skin_mask × flatness × band_weight)
    # feather=35 in preset → we already have soft skin_mask from detect_skin_pixels
    bw2 = np.clip(skin_mask * flat * w_fine,   0., 1.)
    bw3 = np.clip(skin_mask * flat * w_medium, 0., 1.)
    bw4 = np.clip(skin_mask * flat * w_coarse, 0., 1.)
    bw5 = np.clip(skin_mask * flat * w_struct, 0., 1.)

    # ── Process structure layer in LAB (tone/colour evening) ──
    lab_s = cv2.cvtColor(np.clip(b5,0,255).astype(np.uint8),
                         cv2.COLOR_BGR2LAB).astype(np.float32)
    ls, as_, bs = cv2.split(lab_s)

    # Smooth structure layer L (multiscale)
    ls_sm = (cv2.GaussianBlur(ls,(0,0),8)*0.40 +
             cv2.GaussianBlur(ls,(0,0),20)*0.35 +
             cv2.GaussianBlur(ls,(0,0),40)*0.25)
    # Gentle chroma smooth (chroma evenness across skin)
    as_sm = cv2.GaussianBlur(as_,(0,0),20)
    bs_sm = cv2.GaussianBlur(bs,(0,0),20)

    bw5_c = np.clip(skin_mask * w_struct * 0.40, 0., 1.)   # chroma smooth weight
    ls_out  = ls*(1.-bw5)  + ls_sm*bw5
    as_out  = as_*(1.-bw5_c) + as_sm*bw5_c
    bs_out  = bs*(1.-bw5_c) + bs_sm*bw5_c

    b5_sm = cv2.cvtColor(
        cv2.merge([np.clip(ls_out,0,255).astype(np.uint8),
                   np.clip(as_out,0,255).astype(np.uint8),
                   np.clip(bs_out,0,255).astype(np.uint8)]),
        cv2.COLOR_LAB2BGR).astype(np.float32)

    # ── Partially suppress coarse + medium bands on skin ──────
    # (equivalent to SkinFiner's per-band reduction sliders)
    bw4_3 = np.stack([bw4]*3, axis=2)
    bw3_3 = np.stack([bw3]*3, axis=2)
    bw2_3 = np.stack([bw2]*3, axis=2)
    bw5_3 = np.stack([bw5]*3, axis=2)

    # Recombine — finest texture (d1) is always 100% preserved
    result = (d1                               # Band 1: UNTOUCHED
            + d2 * (1. - bw2_3)               # Band 2: partly suppressed
            + d3 * (1. - bw3_3)               # Band 3: partly suppressed
            + d4 * (1. - bw4_3)               # Band 4: partly suppressed
            + b5*(1.-bw5_3) + b5_sm*bw5_3)    # Band 5: smoothed structure

    return np.clip(result, 0., 255.).astype(np.uint8)


def skinfiner_imperfections(img_bgr, skin_mask, strength=0.56):
    """
    SkinFiner skin_imperfect module — calibrated from preset:
      amountRY=56, redness=100, red_bright=54,
      yellow=100, yellow_bright=0, eyebags=37

    1. Detects redness (high a* in LAB on skin pixels)
    2. Detects yellowness (high b* in LAB on skin pixels)
    3. Desaturates + brightens reddish patches (red_bright=54)
    4. Desaturates yellowish patches without brightening (yellow_bright=0)
    All bounded by amountRY=56% strength.
    """
    if strength <= 0 or np.sum(skin_mask > 0.3) < 200:
        return img_bgr

    lab = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2LAB).astype(np.float32)
    l, a, b = cv2.split(lab)

    # ── Redness detection (a* above neutral 128 = reddish in OpenCV LAB) ──
    # redness=100 → detect all above-neutral a* on skin
    a_neutral = 128.
    b_neutral = 128.
    red_map    = np.clip((a - a_neutral) / 20., 0., 1.) * skin_mask   # reddish pixels
    yellow_map = np.clip((b - b_neutral) / 20., 0., 1.) * skin_mask   # yellowish pixels

    # amountRY=56 → overall strength cap
    amt = float(np.clip(strength, 0., 1.))

    # Red: desaturate + brighten (red_bright=54 → lift L by up to 8 units)
    red_w   = red_map    * amt
    l_new   = np.clip(l + red_w * (54./100.) * 12., 0., 255.)   # red_bright=54
    a_new   = a - red_w * 18.                                    # desaturate red

    # Yellow: desaturate only (yellow_bright=0)
    yellow_w = yellow_map * amt
    b_new    = b - yellow_w * 14.                                # desaturate yellow
    # l unchanged for yellow (yellow_bright=0)

    lab_out = cv2.merge([
        np.clip(l_new, 0,255).astype(np.uint8),
        np.clip(a_new, 0,255).astype(np.uint8),
        np.clip(b_new, 0,255).astype(np.uint8)
    ])
    return cv2.cvtColor(lab_out, cv2.COLOR_LAB2BGR)


def skinfiner_tone(img_bgr, skin_mask):
    """
    SkinFiner skin_tone module — calibrated from preset:
      hue=-15, saturation=0, brightness=+29,
      contrast=+20, shadow=+22, highlight=+21

    Applied ONLY to skin pixels (use_mask=1 in preset).
    hue=-15   → shift skin hue slightly cooler (less orange/warm)
    brightness=+29 → lift overall skin luminance
    contrast=+20   → local contrast on skin
    shadow=+22     → lift skin shadow areas
    highlight=+21  → recover skin highlights slightly
    """
    if np.sum(skin_mask > 0.3) < 200:
        return img_bgr

    lab = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2LAB).astype(np.float32)
    l, a, b = cv2.split(lab)

    # ── brightness=+29 → lift L on skin ──────────────────────
    # Scale: 29/100 * 30 = ~8.7 L units lift
    l_lift = 8.7
    l_new  = l + skin_mask * l_lift

    # ── shadow=+22, highlight=+21 → tone curve on skin ───────
    # shadow: lift pixels below 100L; highlight: pull back pixels above 180L
    shadow_mask    = np.clip((100. - l) / 100., 0., 1.) * skin_mask
    highlight_mask = np.clip((l - 180.) / 75.,  0., 1.) * skin_mask
    l_new = l_new + shadow_mask    * (22./100.) * 18.   # lift shadows
    l_new = l_new - highlight_mask * (21./100.) * 10.   # recover highlights

    # ── contrast=+20 → local contrast on skin ────────────────
    l_blur   = cv2.GaussianBlur(l_new, (0,0), 25.)
    l_new    = l_new + skin_mask * (l_new - l_blur) * (20./100.) * 0.6

    # ── hue=-15 → shift a* slightly (cooler skin hue) ────────
    # In LAB, shifting hue = rotating a*,b* by small angle
    # hue=-15 degrees → cos(-15°)=0.966, sin(-15°)=-0.259
    cos_h = 0.966; sin_h = -0.259
    a_128  = a - 128.; b_128 = b - 128.
    a_rot  = a_128 * cos_h - b_128 * sin_h + 128.
    b_rot  = a_128 * sin_h + b_128 * cos_h + 128.
    # Blend hue rotation only on skin
    a_new  = a * (1. - skin_mask * 0.35) + a_rot * (skin_mask * 0.35)
    b_new  = b * (1. - skin_mask * 0.35) + b_rot * (skin_mask * 0.35)

    lab_out = cv2.merge([
        np.clip(l_new, 0,255).astype(np.uint8),
        np.clip(a_new, 0,255).astype(np.uint8),
        np.clip(b_new, 0,255).astype(np.uint8)
    ])
    return cv2.cvtColor(lab_out, cv2.COLOR_LAB2BGR)


def true_frequency_separation(img_bgr, skin_mask, smooth_strength=0.5):
    """Alias → routes to skinfiner_multiband for backward compatibility."""
    return skinfiner_multiband(img_bgr, skin_mask, smooth_strength)


def sharpen_hair(img_bgr, skin_mask, strength=0.55):
    """
    #5 Targeted hair sharpening (skin-mask inverse).
    Hair region = image minus face skin region.
    Applies a medium-radius unsharp mask ONLY to the hair/eyebrow area
    so hair looks defined and individual strands are visible.
    Does NOT touch skin (no halo around face edges).
    """
    if strength <= 0:
        return img_bgr

    # Hair mask = high-luminance-gradient non-skin area
    gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY).astype(np.float32)
    dark = np.clip(1. - gray/180., 0., 1.)                # dark pixels = likely hair
    hair_mask = dark * np.clip(1. - skin_mask, 0., 1.)    # exclude skin
    hair_mask = cv2.GaussianBlur(hair_mask, (9,9), 3)

    blurred = cv2.GaussianBlur(img_bgr.astype(np.float32), (0,0), 1.5)
    detail  = img_bgr.astype(np.float32) - blurred

    m3     = np.stack([hair_mask * strength]*3, axis=2)
    result = img_bgr.astype(np.float32) + detail * m3 * 1.8
    return np.clip(result, 0, 255).astype(np.uint8)


def remove_vignette(img_bgr, strength=0.60):
    """
    #6 Vignette detection and correction.
    Phone cameras darken corners. We model the vignette as a radial
    luminance gradient, measure it from the image itself, and invert it.
    Only corrects if the detected vignette is significant (>8 L units)
    to avoid brightening corners of photos that don't need it.
    """
    if strength <= 0:
        return img_bgr

    h, w = img_bgr.shape[:2]
    lab = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2LAB).astype(np.float32)
    l   = lab[:,:,0]

    # Sample centre vs corner luminance
    cr = max(3, min(h,w)//12)
    cy, cx = h//2, w//2
    l_centre = l[cy-cr:cy+cr, cx-cr:cx+cr].mean()
    corners  = np.concatenate([l[:cr,:cr].ravel(), l[:cr,-cr:].ravel(),
                               l[-cr:,:cr].ravel(), l[-cr:,-cr:].ravel()])
    l_corner = corners.mean()

    deficit = l_centre - l_corner   # how much darker corners are
    if deficit < 8.:                # no significant vignette
        return img_bgr

    # Build radial correction mask (Gaussian, peaks at corners)
    y_idx, x_idx = np.mgrid[0:h, 0:w].astype(np.float32)
    dist = np.sqrt(((x_idx - cx)/cx)**2 + ((y_idx - cy)/cy)**2)
    # Correction: 0 at centre, +deficit at corners, clipped
    correction = np.clip(dist * deficit * 0.55, 0., deficit * 0.85) * strength

    l_new = np.clip(l + correction, 0., 255.)
    lab[:,:,0] = l_new
    result = cv2.cvtColor(np.clip(lab,0,255).astype(np.uint8), cv2.COLOR_LAB2BGR)
    return result


def face_microcontrast(img_bgr, landmarks, skin_mask, strength=0.45):
    """
    #7 Face-region micro-contrast boost.
    Applies a targeted local contrast enhancement only on the face
    (cheekbones, nose bridge, chin) — the features that give a portrait
    depth and dimension. Uses a medium-frequency band (σ=3–6px).
    Skin mask is used to confine the effect to face features only,
    avoiding noise amplification in background or clothing.
    """
    if strength <= 0:
        return img_bgr

    h, w = img_bgr.shape[:2]

    # Face region mask (tighter than skin_mask — just the feature areas)
    face_mask = skin_mask.copy()
    if landmarks is not None:
        n = len(landmarks.landmark)
        # Nose bridge + cheekbone region indices
        FEATURE_PTS = [168,6,197,195,5,4,1,19,94,2,    # nose bridge/tip
                       123,50,187,207,206,205,           # left cheek
                       352,280,411,427,426,425]          # right cheek
        fpts = [[int(landmarks.landmark[i].x*w), int(landmarks.landmark[i].y*h)]
                for i in FEATURE_PTS if i < n]
        if len(fpts) >= 3:
            fmask = np.zeros((h,w), dtype=np.float32)
            hull = cv2.convexHull(np.array(fpts))
            cv2.fillPoly(fmask, [hull], 1.)
            fmask = cv2.GaussianBlur(fmask, (31,31), 10)
            face_mask = np.minimum(skin_mask, fmask + skin_mask*0.3)

    lab  = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2LAB).astype(np.float32)
    l    = lab[:,:,0]

    lo   = cv2.GaussianBlur(l, (0,0), 6.)
    hi   = cv2.GaussianBlur(l, (0,0), 2.)
    band = hi - lo   # medium-freq detail band

    tonal = 1. - (2.*(l/255.) - 1.)**4   # protect shadows+highlights
    l_new = np.clip(l + band * face_mask * strength * tonal * 0.8, 0., 255.)

    lab[:,:,0] = l_new
    return cv2.cvtColor(np.clip(lab,0,255).astype(np.uint8), cv2.COLOR_LAB2BGR)


def feather_alpha_edges(alpha, radius=3):
    """
    #8 Soft feathered alpha edge via distance transform.
    The current clean_alpha gives a clean but slightly hard edge.
    A distance-transform-based feathering makes hair-to-white-background
    transitions look more natural (soft, graduated, not binary).
    radius: feather width in pixels (3 = very subtle, 8 = soft)
    """
    if radius <= 0:
        return alpha

    # Binary mask of the subject
    solid = (alpha > 0.5).astype(np.uint8)

    # Distance from the edge (inside the subject)
    dist  = cv2.distanceTransform(solid, cv2.DIST_L2, 3)

    # Feather: ramp from 0→1 over [0, radius] pixels from edge
    feather = np.clip(dist / float(radius), 0., 1.)

    # Blend: preserve original alpha for solid interior, feather the edge band
    edge_band = (alpha > 0.05) & (alpha < 0.98)
    result    = alpha.copy()
    result[edge_band] = np.minimum(alpha[edge_band], feather[edge_band])

    return result.astype(np.float32)

def skinfiner_preset_retouch(img_bgr, skin_mask):
    """
    SkinFiner preset (test1.sfpreset) translated to a SINGLE fused pass.

    Preset values used:
      skin_details : smooth_amount=80, smooth_fine=-36, smooth_medium=-14,
                      smooth_coarse=-10
      skin_imperfect: amountRY=56, redness=100, red_bright=54,
                      yellow=100, yellow_bright=0
      skin_tone     : hue=-15, saturation=0, brightness=29, contrast=20,
                      shadow=22, highlight=21

    This is the SAME preset your original skinfiner_multiband /
    skinfiner_imperfections / skinfiner_tone functions were calibrated
    from — but those ran as 4 sequential filters, each reading the
    PREVIOUS filter's output, which is what compounded into the
    over-processed look. Here every term below is a delta computed
    against the SAME original L/A/B once, then summed ONCE.
    """
    lab = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2LAB).astype(np.float32)
    L, A, B = lab[:, :, 0], lab[:, :, 1], lab[:, :, 2]

    # Fine texture (pores) always preserved — split before any smoothing
    # ★ BUGFIX ("still plastic/waxy" — root architectural cause, not a
    # calibration issue): this split point used to be sigma=1.5. Real skin
    # texture (pores, fine lines) sits at roughly a 2-6px scale on a
    # 1024px crop, so at sigma=1.5 nearly ALL of that texture landed on the
    # WRONG side of the split — inside L_base, not texture_L — meaning it
    # got pulled into the sigma=6/14/20 tone-smoothing bands below along
    # with genuine blotchy/uneven skin tone, and only sub-1.5px noise
    # survived untouched. Proper frequency-separation retouching protects
    # the actual pore/texture band and only smooths broader tonal
    # unevenness — every edge-protection/blend-weight fix elsewhere in
    # this function controls HOW MUCH smoothing lands, but none of them
    # fixed WHAT it was allowed to erase, which was essentially all real
    # skin texture. Raised 1.5 -> 4.0 so pore-scale detail is preserved
    # unconditionally (added back via texture_L below, same as before),
    # while the fine/medium/coarse bands still smooth genuine tonal
    # unevenness above that scale exactly as calibrated.
    L_base = cv2.GaussianBlur(L, (0, 0), 4.0)
    texture_L = L - L_base

    gx = cv2.Sobel(L, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(L, cv2.CV_32F, 0, 1, ksize=3)
    grad = cv2.GaussianBlur(np.sqrt(gx * gx + gy * gy), (5, 5), 2)
    # ★ FIX v8.52: this per-pixel edge-protection mask is the actual
    # "pixel level" control for this whole function — it's supposed to
    # drop toward 0 exactly on real edges (eyebrow hairs, eyelid crease,
    # hairline, nostril/lip boundary) so smoothing only touches genuinely
    # flat skin. It was floor-clamped at 0.45, so even the sharpest edge
    # in the skin region still received ~45% of the full multiscale blend
    # — including the wide σ=30 coarse band — which is what was smearing
    # eyebrows/lashes even after the overall blend weight was capped.
    # Floor dropped to 0.05 (near-full protection on real edges) and the
    # reference percentile lowered (75th vs 90th) so moderate edges, not
    # just the single strongest ones, get recognized and protected too.
    ref = max(float(np.percentile(grad, 75)), 1e-6)
    flat = np.clip(1.0 - grad / ref, 0.05, 1.0) ** 1.5
    w = skin_mask * flat

    # ---- skin_details: smooth_amount=80, bands fine/medium/coarse ----
    # ★ FIX v8.18: sigma scales raised (6/14/30 vs old 4/10/22) so skin
    # smoothing at medium/coarse scales is more visible, matching SkinFiner's
    # 80% smooth_amount. Fine texture is still restored from texture_L.
    base = 0.80
    w_fine   = base * (100 - 36) / 100.0   # 0.512
    w_medium = base * (100 - 14) / 100.0   # 0.688
    w_coarse = base * (100 - 10) / 100.0   # 0.720
    # blend the 3 reduction strengths into one multiscale smoothing target
    # ★ FIX v8.52: coarse band tightened 30→20. At σ=30 even a small
    # residual weight near an edge pulls in tone from ~30px away — wide
    # enough to bleed the coarse-smooth mush into eyebrows/eyelids/hairline
    # despite the flat-mask fix above. σ=20 still smooths broad tonal
    # unevenness (the coarse band's actual job) without reaching as far
    # past real edges.
    L_smooth = (cv2.GaussianBlur(L_base, (0, 0), 6)  * w_fine   +   # ★ was 4
                cv2.GaussianBlur(L_base, (0, 0), 14) * w_medium +   # ★ was 10
                cv2.GaussianBlur(L_base, (0, 0), 20) * w_coarse) / (w_fine + w_medium + w_coarse)  # ★ was 22, then 30
    smooth_strength = base  # overall amount, applied once via w below
    delta_L = (L_smooth - L_base) * w * smooth_strength

    # ---- skin_imperfect: L-only (brightness from red_bright=54) ----
    # ★ v8.19 PRESERVE COLOR: A* and B* channels are NOT touched.
    # redness/yellow desaturation (delta_A_imp, delta_B_imp) REMOVED —
    # they shifted skin hue, making brown/warm skin look grey/cooler.
    # Only the luminance lift from red_bright=54 is kept (brightens
    # reddish patches without changing their color).
    amt = 0.56
    redness = np.clip((A - 128.0) / 20.0, 0, 1)
    w_imp = skin_mask * amt
    delta_L += redness * w_imp * (54.0 / 100.0) * 18.0   # brightness lift on reddish areas only

    # ---- skin_tone: brightness=29, contrast=20, shadow=22, highlight=21 ----
    # ★ v8.18 brightness lift kept — only L is changed, color untouched.
    # ★ v8.37 brightness scale reduced 90 → 50 (was +26.1 L units, now +14.5).
    # The original SkinFiner scale of 90 was calibrated for lighter skin.
    # On dark Indian skin (L ~35–55), +26 L units lifts a 45L face to 71L —
    # a 58% jump that washes out natural skin tone and looks grey/unnatural.
    # +14.5 L units gives a more natural lift (45→60) while still brightening.
    L_tone_base = L_base + delta_L
    w_tone = skin_mask
    delta_L += w_tone * (29.0 / 100.0) * 50.0                         # ★ was 90 → 50
    shadow_m = np.clip((100.0 - L_tone_base) / 100.0, 0, 1) * w_tone
    highlight_m = np.clip((L_tone_base - 180.0) / 75.0, 0, 1) * w_tone
    delta_L += shadow_m * (22.0 / 100.0) * 28.0                      # shadow lift
    delta_L -= highlight_m * (21.0 / 100.0) * 15.0                   # highlight recovery
    L_local_blur = cv2.GaussianBlur(L_tone_base, (0, 0), 25)
    delta_L += (L_tone_base - L_local_blur) * w_tone * (20.0 / 100.0) * 1.2  # contrast

    # ---- skin_tone: hue=-15 — REMOVED in v8.19 ----
    # ★ v8.19 PRESERVE COLOR: hue rotation shifted warm brown skin cooler/greyer.
    # delta_A_hue and delta_B_hue are zeroed — original skin hue preserved exactly.

    L_out = np.clip(L_base + delta_L + texture_L, 0, 255)
    A_out = A   # ★ v8.19: A channel unchanged — original skin hue preserved
    B_out = B   # ★ v8.19: B channel unchanged — original skin warmth preserved

    return cv2.cvtColor(
        cv2.merge([L_out.astype(np.uint8), A_out.astype(np.uint8), B_out.astype(np.uint8)]),
        cv2.COLOR_LAB2BGR)


def retouch_skin(img_bgr, skin_mask, smooth=0.5, blemish=0.0, tone=0.0):
    """
    v8.21 — single fused skin retouch pass (replaces the old stack of
    skinfiner_imperfections -> true_frequency_separation ->
    adaptive_skin_equaliser -> skinfiner_tone, which compounded into
    an over-smoothed/waxy look because each filter re-read the PREVIOUS
    filter's output instead of the original).

    smooth  : 0-1, texture smoothing strength
    blemish : 0-1, redness/yellow-patch correction strength
    tone    : 0-1, gentle shadow-lift / highlight-tame on skin

    All three are folded into ONE combined delta on ONE low-frequency
    layer, computed from a single LAB conversion, so they cannot
    compound with each other. High-frequency texture (pores, fine
    detail) is split off first and is never touched — it's added back
    at full strength at the end, guaranteeing texture is preserved.
    """
    if smooth <= 0 and blemish <= 0 and tone <= 0:
        return img_bgr

    f = img_bgr.astype(np.float32)

    # Single LAB conversion of the ORIGINAL image (not a pre-blurred copy —
    # smoothing a signal that's already been blurred barely changes it,
    # which is why the first version of this fix was nearly invisible).
    lab = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2LAB).astype(np.float32)
    L, A, B = lab[:, :, 0], lab[:, :, 1], lab[:, :, 2]

    # Finest texture (pores, fine skin grain) split off the L channel.
    # This is restored unconditionally at the end, regardless of how
    # strong the smoothing slider is — pores never get erased.
    L_base = cv2.GaussianBlur(L, (0, 0), 1.5)
    texture_L = L - L_base

    # Flatness map — percentile-based so one sharp edge in frame can't
    # crush the smoothing weight everywhere else. Floored at 0.45.
    gx = cv2.Sobel(L, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(L, cv2.CV_32F, 0, 1, ksize=3)
    grad = cv2.GaussianBlur(np.sqrt(gx * gx + gy * gy), (5, 5), 2)
    ref = max(float(np.percentile(grad, 90)), 1e-6)
    flat = np.clip(1.0 - grad / ref, 0.45, 1.0)

    sm = float(np.clip(smooth, 0, 1))
    bl = float(np.clip(blemish, 0, 1))
    tn = float(np.clip(tone, 0, 1))

    w_smooth = skin_mask * flat * sm
    w_blemish = skin_mask * bl
    w_tone = skin_mask * tn

    # Multiscale smoothing target computed from L_base (structure only,
    # texture already removed) — this is what irons out blemish-scale
    # and blotch-scale tone variation, the visible "smooth skin" effect.
    L_smooth = (cv2.GaussianBlur(L_base, (0, 0), 4) * 0.35 +
                cv2.GaussianBlur(L_base, (0, 0), 10) * 0.40 +
                cv2.GaussianBlur(L_base, (0, 0), 22) * 0.25)
    delta_L = (L_smooth - L_base) * w_smooth

    if tn > 0:
        shadow = np.clip((110.0 - L_base) / 110.0, 0, 1) * w_tone
        highlight = np.clip((L_base - 190.0) / 65.0, 0, 1) * w_tone
        delta_L += shadow * 14.0 - highlight * 8.0

    L_struct_out = np.clip(L_base + delta_L, 0, 255)

    # ★ v8.19 PRESERVE COLOR: A* and B* smoothing and blemish desaturation REMOVED.
    # Chroma smoothing (delta_A, delta_B) and redness/yellow reduction all shift
    # skin hue — brown/warm skin becomes grey or flat. Only L (luminance) is touched.
    if bl > 0:
        # Only the luminance lift from redness remains — brightens blotchy skin
        # without altering its hue or saturation.
        redness = np.clip((A - 128.0) / 20.0, 0, 1)
        L_struct_out = np.clip(L_struct_out + redness * w_blemish * 4.0, 0, 255)

    A_out = A   # ★ v8.19: unchanged — original skin hue preserved
    B_out = B   # ★ v8.19: unchanged — original skin warmth preserved

    # Restore fine texture (pores) unconditionally, full strength —
    # this is what guarantees the result never looks "plastic" no
    # matter how high the smoothing slider is pushed.
    L_out = np.clip(L_struct_out + texture_L, 0, 255)

    result = cv2.cvtColor(
        cv2.merge([L_out.astype(np.uint8), A_out.astype(np.uint8), B_out.astype(np.uint8)]),
        cv2.COLOR_LAB2BGR
    )
    return result


def remove_skin_impurities(img_bgr, skin_mask, strength=0.7):
    """
    v8.20 — Smart skin impurity removal (blemishes, dark spots, uneven patches).

    Principle — frequency separation on L channel only:
      1. Compute local skin luminance average (large-radius blur = "what this
         region of skin SHOULD look like without spots").
      2. Spots/blemishes are darker than the local average → measure the deficit.
      3. Lift ONLY the deficit pixels toward the local average, proportional to
         how dark they are (dark spots get the most correction, normal skin zero).
      4. A* and B* are NEVER modified — original skin color preserved exactly.

    Three spot scales are handled independently:
      • fine  (σ=4)  — small pores, minor marks
      • medium(σ=10) — typical blemishes, acne scars
      • coarse(σ=22) — large discolored patches, shadows from lighting

    Result: skin texture is preserved (high-freq detail untouched), only
    the tonal irregularities (dark patches) are selectively lifted.
    """
    if strength <= 0 or np.sum(skin_mask > 0.3) < 300:
        return img_bgr

    lab = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2LAB).astype(np.float32)
    L, A, B = lab[:, :, 0], lab[:, :, 1], lab[:, :, 2]

    # Split off fine texture — restored unconditionally at the end
    L_base = cv2.GaussianBlur(L, (0, 0), 1.5)
    texture_L = L - L_base

    # Flatness map — apply correction more where skin is flat (not edges/pores)
    gx = cv2.Sobel(L, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(L, cv2.CV_32F, 0, 1, ksize=3)
    grad = cv2.GaussianBlur(np.sqrt(gx * gx + gy * gy), (5, 5), 2)
    ref_g = max(float(np.percentile(grad[skin_mask > 0.3], 85)), 1e-6)
    flat = np.clip(1.0 - grad / ref_g, 0.0, 1.0)

    delta_L = np.zeros_like(L_base)

    for sigma, weight, cap in [(4, 0.30, 20.), (10, 0.45, 30.), (22, 0.25, 40.)]:
        # Local average at this scale = "what clean skin here should look like"
        L_local_avg = cv2.GaussianBlur(L_base, (0, 0), sigma)

        # Deficit: how much darker this pixel is vs local average (spots only)
        deficit = np.clip(L_local_avg - L_base, 0., cap)

        # Correction weight: stronger on dark spots, zero on normal skin
        spot_w = skin_mask * flat * np.clip(deficit / cap, 0., 1.) * weight
        delta_L += spot_w * deficit * float(strength)

    # Apply — L only, A/B untouched
    L_out = np.clip(L_base + delta_L + texture_L, 0, 255)
    lab_out = lab.copy()
    lab_out[:, :, 0] = L_out
    # A and B channels: UNCHANGED
    return cv2.cvtColor(lab_out.astype(np.uint8), cv2.COLOR_LAB2BGR)


def correct_bg_spill_on_skin(img_bgr, skin_mask, bg_color_bgr):
    """
    ★ v8.38 — Targeted skin warmup to counter wall-colour spill from rembg matting.

    Problem: rembg alpha-matting bleeds background wall colour into the subject's
    skin. For school photos taken against pale teal/grey-blue walls (LAB chroma ~8–20),
    the face a* channel shifts strongly toward green (typically -20 to -30 LAB units).
    suppress_bg_spill only DESATURATES — it cannot push warm skin tones back.

    Calibration: measured spill on dark Indian skin ≈ wall_chroma × 3.0 in a* direction.
    This function applies the inverse correction: delta_a = +bg_a_deviation × 2.5,
    capped at ±15 LAB units, applied only to skin pixels.

    Only runs if wall chroma ≥ 6 (LAB). Neutral white/off-white walls = chroma ~0–3.
    """
    if bg_color_bgr is None or skin_mask is None:
        return img_bgr

    bg_rgb = np.array([[bg_color_bgr[::-1]]], dtype=np.uint8)
    bg_lab = cv2.cvtColor(bg_rgb, cv2.COLOR_RGB2LAB)[0, 0].astype(np.float32)
    bg_a = float(bg_lab[1]) - 128.   # negative = green wall, positive = red wall
    bg_b = float(bg_lab[2]) - 128.   # negative = blue wall, positive = yellow wall

    bg_chroma = np.sqrt(bg_a ** 2 + bg_b ** 2)
    if bg_chroma < 6.0:
        return img_bgr   # wall is too neutral to have caused a meaningful cast

    # ★ v8.40 FIX: only correct COOL-wall spill (teal / blue-grey / green).
    #
    # The function was designed for teal/blue school walls that bleed a cool
    # cast into skin during rembg alpha-matting.  For warm or neutral walls
    # (bg_b > 0 = yellowish, bg_a > 0 = reddish), rembg barely bleeds any
    # cool cast into opaque skin — the wall and the skin have a similar warm
    # hue, so matting edge-blending is almost invisible in the opaque core.
    # Applying the same correction there pushed naturally warm Indian skin
    # toward blue on every beige / cream / yellow classroom-wall photo.
    #
    # Gate: skip when the wall is in the warm-to-neutral quadrant
    #   bg_b_centered > +3  →  wall is perceptibly yellow/warm (b* > 131 raw)
    #   bg_a_centered > -3  →  wall is not strongly green (a* > 125 raw)
    # Both must hold to skip; a wall that is simultaneously slightly yellow
    # AND strongly green (bg_a << 0) is still cool enough to need correction.
    if bg_b > 3.0 and bg_a > -3.0:
        return img_bgr   # warm/neutral wall — no cool spill to correct

    # Calibrated correction: rembg spill ≈ wall_deviation × 2.5 in a*b* space
    # Cap at ±15 LAB units to avoid overcorrection on vivid-wall photos
    delta_a = float(np.clip(-bg_a * 2.5, -15., 15.))
    delta_b = float(np.clip(-bg_b * 2.5, -15., 15.))

    img_lab = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2LAB).astype(np.float32)
    L, A, B = img_lab[:, :, 0], img_lab[:, :, 1], img_lab[:, :, 2]

    # Apply only to skin pixels, faded at skin_mask edges
    w = np.clip(skin_mask, 0., 1.)
    A_new = np.clip(A + w * delta_a, 0., 255.)
    B_new = np.clip(B + w * delta_b, 0., 255.)

    out = cv2.merge([L.astype(np.uint8),
                     A_new.astype(np.uint8),
                     B_new.astype(np.uint8)])
    return cv2.cvtColor(out, cv2.COLOR_LAB2BGR)


def apply_beautification(img_bgr, landmarks, settings, bg_color_bgr=None, wctx=None):
    """
    MODULE 3: Beautification pipeline — v8.20 Pro Edition

    Pipeline order (each step non-destructive, bounded):
      0. Auto white balance     — fix fluorescent/tube-light colour cast
      1. Vignette removal       — correct phone-camera corner darkening
      1b. Exposure Analyzer + Zero-DCE++/SCI low-light — learned curve,
          FACE-ONLY, underexposed only (v8.53/v8.55). ★ v8.62: moved here
          from step 19 (used to run after SkinFiner) — see the "plastic
          face" note further down this function for why order matters.
      1c. Exposure               — brightness/contrast/gamma, per-pixel
          LAB-L shadow-adaptive lift (v8.51). ★ v8.62: moved here from
          step 20, same reason as 1b.
      2. Skin smoothing + tone  — skinfiner_preset_retouch(), a single fused
          pass (v8.18/8.21) that folds in what used to be three separate
          steps — true_frequency_separation() (smoothing) and
          adaptive_skin_equaliser() (uneven-lighting lift) are still defined
          below for reference but are NOT called anywhere in this pipeline
          anymore; keeping the old "3./4." numbering here was stale and
          misleading, since it implied they still ran as separate passes.
      2b. Blemish reduction      — frequency-blend spot correction
      5. Glare reduction        — recover blown highlights on skin
      6. Dark circles           — lighten under-eye shadow
      7. Teeth whitening        — targeted mouth region only
      8. Dodge & burn           — lift skin shadow zones gently
      9. Clarity                — local midtone contrast (Lightroom-style)
     10. Pop (texture boost)    — medium-freq detail enhancement
     11. Vibrance               — muted colour boost, skin AND clothing protected (v8.23)
     12. Eye whites             — brighten + desaturate sclera
     13. Hair sharpening        — targeted definition, not skin
     14. Eye + lip sharpen      — landmark-driven precision
     15. Catchlight             — subtle specular dot in iris
     16. Face micro-contrast    — depth on cheekbones/nose (feature pop)
     17. Global guided sharp    — final edge crispness
     18. Colour grade           — natural = no-op; vivid/soft/warm, face/neck only (v8.23)

    All effects are proportional to their respective sliders.
    At default values every effect is subtle — enhances without altering.
    """
    s    = settings
    img  = img_bgr.copy()
    skin = detect_skin_pixels(img, landmarks, wctx=wctx)

    # ─── 0. AUTO WHITE BALANCE ───────────────────────────────
    # Correct cast from fluorescent/tube lighting using background colour
    # ★ Only activates if cast exceeds min_cast (12 units) — see bugfix
    # note in auto_white_balance(). Toggle via settings['auto_wb'].
    if s.get('auto_wb', True):
        img = auto_white_balance(img, bg_color_bgr,
                                  strength=s.get('auto_wb_strength', 0.6))

    # ─── 0b. SKIN SPILL CORRECTION (★ v8.41: OFF BY DEFAULT) ──
    # ★ v8.41 ROOT-CAUSE FIX: this step does NOT measure any actual colour
    # contamination in the photo — it assumes spill happened based purely on
    # the wall colour (delta = wall_chroma × 2.5) and pushes EVERY skin pixel
    # by that amount, including pixels nowhere near the cutout edge. That is
    # exactly the "beautification changes face colour" bug: any time the
    # photographed wall wasn't perfectly neutral, this fired and recoloured
    # the whole face even when rembg's matte was clean and nothing had
    # actually spilled. Real edge contamination is now handled where it can
    # actually be measured — suppress_bg_spill() in apply_bg_removal(), which
    # is gated to a thin band right at the cutout boundary (see v8.41 note
    # there). This guesswork pass is now opt-in only, for cases with a known
    # heavy wall cast, via settings['fix_bg_spill_on_skin'] (default False).
    if bg_color_bgr is not None and s.get('fix_bg_spill_on_skin', False):
        img = correct_bg_spill_on_skin(img, skin, bg_color_bgr)

    # ─── 1. VIGNETTE REMOVAL ─────────────────────────────────
    # Correct phone-camera corner darkening
    # Only activates if corner–centre luminance gap > 8 L units
    img = remove_vignette(img, strength=0.60)

    # ═══════════════════════════════════════════════════════
    # COLOR TEMPERATURE (manual slider override after AWB)
    # ═══════════════════════════════════════════════════════
    ct = s.get('color_temp', 0)
    if ct != 0:
        t = ct / 100.
        r = img.astype(np.float32)
        r[:,:,2] += t * 28   # R channel (blue in BGR)
        r[:,:,1] += t * 8    # G channel
        r[:,:,0] -= t * 20   # B channel
        img = np.clip(r, 0, 255).astype(np.uint8)

    # ═══════════════════════════════════════════════════════
    # 1b. EXPOSURE ANALYZER + Zero-DCE++ / SCI low-light (v8.53/v8.55)
    #     ★ v8.62 FIX ("plastic face" on dark/noisy photos): this block —
    #     together with 1c. below — used to run at the very end of this
    #     function, AFTER the SkinFiner smoothing pass a few sections down.
    #     On a dark/noisy source photo that meant: smooth first (on
    #     low-contrast, still-dark pixels, where flattened noise looks
    #     harmless) → brighten 3-4x afterward, which stretches those
    #     flattened patches into the obvious waxy/doll-like look. Moved
    #     here, right after colour-temp and before ANY texture-altering
    #     step, so every face this function touches is already properly
    #     exposed before smoothing ever runs. See auto_analyze_beautify_
    #     levels() for the companion fix (denoised-only-for-measurement
    #     Laplacian, so sensor noise on this same kind of dark photo
    #     doesn't ALSO inflate skin_lv and push smoothing even harder).
    #     Face/neck-only (build_face_only_mask, v8.58) — hair, clothes,
    #     and background are never touched by either model.
    #     ★ v8.63: added the SCI-unavailable → Zero-DCE++ fallback that
    #     load_sci()'s own docstring already promised ("those faces fall
    #     back to Zero-DCE++/gamma-lift only") but that the first v8.62
    #     fix never actually implemented — a dead SCI weights URL used to
    #     mean one_side_shadow/window_light/very_dark photos silently got
    #     zero low-light correction.
    # ═══════════════════════════════════════════════════════
    # Captured BEFORE 1b runs, so 1c (further down) can tell how much of
    # each pixel's brightness came from Zero-DCE++/SCI already, instead of
    # re-reading a post-1b, already-brightened pixel as "still needs full
    # shadow treatment" — see the note above 1c for why that compounds.
    L_before_lowlight = cv2.cvtColor(img, cv2.COLOR_BGR2LAB)[:, :, 0].astype(np.float32)

    exp_cat     = classify_exposure(img, skin)
    category    = exp_cat['category']
    mean_skin_L = exp_cat['mean_skin_L']
    _diag('exposure', category=category, mean_skin_L=round(mean_skin_L, 1),
          side_diff=exp_cat['side_diff'], window_score=exp_cat['window_score'],
          sci_loaded=(_sci_model is not None))

    if category != 'normal':
        face_only_mask = build_face_only_mask(img.shape, landmarks, skin_mask=skin)

        if category == 'slightly_dark':
            if s.get('zero_dce_lowlight', True) and ZERO_DCE_AVAILABLE:
                # 0 right at the underexposed floor, 1 at true black.
                severity = float(np.clip((UNDEREXPOSED_L - mean_skin_L) / UNDEREXPOSED_L, 0., 1.))
                blend = 0.35 + 0.65 * severity
                _diag('lowlight_branch', category=category, model='zero_dce',
                      blend=round(blend, 3), severity=round(severity, 3))
                img = apply_zero_dce_lowlight(img, region_mask=face_only_mask, blend=blend, wctx=wctx)
            else:
                _diag('lowlight_branch', category=category, model='none',
                      note='zero_dce_lowlight disabled/unavailable')

        elif category in ('one_side_shadow', 'window_light'):
            # Asymmetry/cast-driven rather than a matter of "how dark" —
            # SCI is the only model here built for directional lighting,
            # so it gets a fixed moderate blend instead of one scaled off
            # mean_skin_L. If SCI's weights aren't available, Zero-DCE++'s
            # uniform lift can't fully fix "one cheek brighter than the
            # other", but it's still much better than the silent no-op
            # this used to fall through to.
            if s.get('sci_lowlight', True) and SCI_AVAILABLE and load_sci():
                _diag('lowlight_branch', category=category, model='sci', blend=0.75)
                img = apply_sci_lowlight(img, region_mask=face_only_mask, blend=0.75, wctx=wctx)
            elif s.get('zero_dce_lowlight', True) and ZERO_DCE_AVAILABLE:
                _diag('lowlight_branch', category=category, model='zero_dce_fallback',
                      blend=0.5, note='SCI unavailable')
                img = apply_zero_dce_lowlight(img, region_mask=face_only_mask, blend=0.5, wctx=wctx)
            else:
                _diag('lowlight_branch', category=category, model='none',
                      note='both sci_lowlight and zero_dce_lowlight disabled/unavailable')

        elif category == 'very_dark':
            severity = float(np.clip((VERY_DARK_L - mean_skin_L) / VERY_DARK_L, 0., 1.))
            blend    = 0.6 + 0.4 * severity
            if s.get('sci_lowlight', True) and SCI_AVAILABLE and load_sci():
                _diag('lowlight_branch', category=category, model='sci',
                      blend=round(blend, 3), severity=round(severity, 3))
                img = apply_sci_lowlight(img, region_mask=face_only_mask, blend=blend, wctx=wctx)
            elif s.get('zero_dce_lowlight', True) and ZERO_DCE_AVAILABLE:
                _diag('lowlight_branch', category=category, model='zero_dce_fallback',
                      blend=round(blend, 3), severity=round(severity, 3), note='SCI unavailable')
                img = apply_zero_dce_lowlight(img, region_mask=face_only_mask, blend=blend, wctx=wctx)
            else:
                _diag('lowlight_branch', category=category, model='none',
                      note='both sci_lowlight and zero_dce_lowlight disabled/unavailable')
    else:
        _diag('lowlight_branch', category=category, model='none',
              note='normal exposure, no low-light branch')

    # ═══════════════════════════════════════════════════════
    # 1c. EXPOSURE — brightness/contrast/gamma (v8.51 design)
    #     Per-pixel, LAB-L, luminance-adaptive: full correction in deep
    #     shadow, fading to ~0 by mid-tone, so hair/clothes/background and
    #     already-well-lit skin are left alone instead of getting the same
    #     blanket scale/gamma a plain convertScaleAbs+LUT would apply (the
    #     original v8.51 bug — see top-of-file changelog). Runs AFTER
    #     Zero-DCE++/SCI above, for whatever shadow still remains.
    #     ★ v8.62: reconstructed here — the same incomplete edit that left
    #     1b. disconnected also deleted this step's implementation
    #     entirely; settings['brightness']/['contrast']/['gamma'] were
    #     still being computed by compute_settings_from_sliders() but had
    #     no reader anywhere left in the file.
    #     ★ v8.63 FIX — two bugs found while diffing against an alternate
    #     rebuild of this same step:
    #       1) gamma was being applied as (L/255)**(1/gamma). That's
    #          inverted versus this file's own sign convention: dark
    #          photos get exposure > 0 (auto_analyze_beautify_levels),
    #          hence gamma < 1 — and (L/255)**gamma is the direction that
    #          brightens when gamma < 1, not **(1/gamma), which darkens.
    #       2) shadow_w was only gating the gamma term. Brightness/contrast
    #          were being applied at full strength to EVERY pixel
    #          regardless of luminance, so backgrounds/clothes/already-lit
    #          skin got pushed toward blown-out white on any photo that
    #          needed real correction — reintroducing the exact "blanket"
    #          problem this whole step exists to avoid. shadow_w now gates
    #          the entire brightness+contrast+gamma correction as one unit.
    #     ★ v8.66 FIX ("plastic/doll face" persisting despite low
    #     smooth_skin blend — reported against Kinza's real photo, a
    #     one_side_shadow case): shadow_w was computed from the CURRENT
    #     L channel, i.e. AFTER 1b's Zero-DCE++/SCI already ran. A pixel
    #     1b already brightened from e.g. 30->70 still reads as "deep
    #     shadow, needs full correction" here, so it got a SECOND
    #     full-strength lift stacked on top — not literally the same code
    #     running twice, but two independent shadow-correction mechanisms
    #     each independently deciding a pixel needs maximum help, with
    #     neither aware the other already acted. The compounded result
    #     over-brightens exactly the pixels 1b worked hardest on (the
    #     shadowed side, on a one_side_shadow photo), flattening the
    #     natural tonal variation across the face — flat, shadowless
    #     lighting is a classic contributor to a waxy/artificial look,
    #     independent of any texture-smoothing setting. Now weights by
    #     how dark the pixel was BEFORE 1b (so genuinely-untouched shadow
    #     still gets full treatment), then discounts that weight by how
    #     much 1b already lifted it — a pixel 1b fully handled gets ~0
    #     from this step; a pixel 1b never touched (most photos: category
    #     'normal', or this pixel fell outside 1b's face-only mask)
    #     behaves EXACTLY as before, since "already lifted" is 0.
    # ═══════════════════════════════════════════════════════
    br = s.get('brightness', 0); co = s.get('contrast', 0); ga = s.get('gamma', 1.)
    if br != 0 or co != 0 or abs(ga - 1.) > 0.01:
        lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB).astype(np.float32)
        L, a_ch, b_ch = cv2.split(lab)

        # Per-pixel shadow weight: 1.0 in deep shadow, fading to 0 by
        # mid-tone (~140/255) — gates the WHOLE correction below, not
        # just part of it, so well-exposed pixels are truly left alone.
        # Based on PRE-1b luminance (falls back to current L if 1b never
        # ran / captured nothing) so "how dark did this pixel start" isn't
        # re-asked against an already-brightened value.
        L_ref = L_before_lowlight if L_before_lowlight is not None else L
        shadow_w_raw = np.clip(1.0 - (L_ref / 255.0) / 0.55, 0.0, 1.0) ** 1.4

        # Discount by how much 1b already lifted this exact pixel (only
        # ever >= 0 -- 1b only brightens). 60 L-units is a judgement call
        # for "1b basically already finished the job here", not a value
        # derived from Zero-DCE/SCI's own math (their output isn't
        # analytically predictable) -- tune against real photos if the
        # face still looks under- or over-corrected on the shadow side.
        already_lifted = np.clip(L - L_ref, 0.0, None)
        shadow_w = shadow_w_raw * (1.0 - np.clip(already_lifted / 60.0, 0.0, 1.0))

        L_corrected = np.clip(L * (1 + co / 100.) + br, 0, 255)
        if abs(ga - 1.) > 0.01:
            L_corrected = np.clip((L_corrected / 255.) ** ga, 0, 1) * 255.   # FIXED: **ga, not **(1/ga)

        L_adj = L * (1 - shadow_w) + L_corrected * shadow_w   # FIXED: gates brightness+contrast too

        _diag('gamma_lift_5b', brightness=br, contrast=co, gamma=round(float(ga), 3),
              already_lifted_mean=round(float(already_lifted.mean()), 2))

        # Denoise blended in only where the lift is actually strong —
        # skipped entirely on well-exposed photos.
        if float(shadow_w.mean()) > 0.05:
            L_dn = cv2.bilateralFilter(
                np.clip(L_adj, 0, 255).astype(np.uint8),
                d=5, sigmaColor=25, sigmaSpace=25
            ).astype(np.float32)
            L_adj = L_adj * (1 - shadow_w * 0.6) + L_dn * (shadow_w * 0.6)

        lab_out = cv2.merge([
            np.clip(L_adj, 0, 255).astype(np.uint8),
            a_ch.astype(np.uint8),
            b_ch.astype(np.uint8),
        ])
        img = cv2.cvtColor(lab_out, cv2.COLOR_LAB2BGR)

    # ═══════════════════════════════════════════════════════
    # 2. SKIN — SkinFiner fused preset pass (v8.18)
    #    Calls skinfiner_preset_retouch() which applies the exact
    #    preset values (smooth_amount=80, brightness=29, hue=-15, etc.)
    #    as ONE combined delta so effects don't compound/overprocess.
    #    The old retouch_skin() with damped sliders was nearly invisible.
    # ═══════════════════════════════════════════════════════
    sk_eq = s.get('smooth_skin', 0)
    if sk_eq > 0 or s.get('blemish', 0) > 0:
        _diag('smooth_skin', blend=round(float(sk_eq), 3),
              blemish=round(float(s.get('blemish', 0)), 3),
              dark_circles=round(float(s.get('dark_circles', 0)), 3))
        # ★ FIX v8.18: Always run the SkinFiner preset when skin slider > 0.
        # skinfiner_preset_retouch uses the calibrated preset values directly
        # (not slider-damped), so skin brightening/smoothing matches real SkinFiner.
        # Then optionally blend with original by sk_eq to give slider control.
        sf_result = skinfiner_preset_retouch(img, skin)
        blend_w = float(np.clip(sk_eq, 0, 1))
        if blend_w >= 0.99:
            img = sf_result
        else:
            img = cv2.addWeighted(img, 1. - blend_w, sf_result, blend_w, 0)

    # 2b. Skin impurity removal — blemishes, dark spots, uneven patches
    # ★ v8.20: frequency-separation spot lifting (L-only, color preserved)
    bl = s.get('blemish', 0)
    if bl > 0:
        img = remove_skin_impurities(img, skin, strength=float(bl))

    # 2c. Glare — recover blown highlights on skin
    gr = s.get('glare', 0)
    if gr > 0:
        lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB).astype(np.float32)
        l, a, b = cv2.split(lab)
        gm = ((l > 215).astype(np.float32)) * skin
        gm = cv2.GaussianBlur(gm, (21,21), 7)
        l  = l*(1-gm) + np.where(l > 200, 200 + (l-200)*(1-gr*0.45), l)*gm
        img = cv2.cvtColor(
            cv2.merge([np.clip(l,0,255).astype(np.uint8),
                       a.astype(np.uint8), b.astype(np.uint8)]),
            cv2.COLOR_LAB2BGR)

    # 2d. Dark circles — smart L-only darkness-adaptive under-eye brightening
    # ★ v8.20: Completely rewritten.
    #   OLD: lifted L by flat dc*18 + shifted A/B (changed skin color)
    #   NEW: measures how dark each under-eye pixel is vs surrounding cheek skin,
    #        lifts ONLY the dark deficit (proportional correction, not flat add),
    #        NEVER touches A* or B* — original skin color preserved exactly.
    #   Uses 6 precise MediaPipe under-eye landmark points per eye for a tight,
    #   accurate mask instead of a rough bounding-box ellipse.
    dc = s.get('dark_circles', 0)
    if dc > 0 and landmarks:
        h, w = img.shape[:2]
        lab_full = cv2.cvtColor(img, cv2.COLOR_BGR2LAB).astype(np.float32)
        L_full = lab_full[:, :, 0]
        res_L  = L_full.copy()

        # MediaPipe under-eye landmark indices (lower eyelid + under-eye region)
        UNDER_EYE_LEFT  = [33, 7, 163, 144, 145, 153, 154, 155, 133,
                           110, 25, 24, 23, 22, 26, 112]
        UNDER_EYE_RIGHT = [362, 382, 381, 380, 374, 373, 390, 249, 263,
                           339, 255, 254, 253, 252, 256, 341]

        for eye_pts_idx in [UNDER_EYE_LEFT, UNDER_EYE_RIGHT]:
            n_lm = len(landmarks.landmark)
            xs = [int(landmarks.landmark[i].x * w) for i in eye_pts_idx if i < n_lm]
            ys = [int(landmarks.landmark[i].y * h) for i in eye_pts_idx if i < n_lm]
            if len(xs) < 4: continue

            # Eye center and dimensions
            ex_c = int(np.mean(xs)); ey_c = int(np.mean(ys))
            ex_r = max(6, (max(xs) - min(xs)) // 2 + 4)
            ey_r = max(4, (max(ys) - min(ys)) // 2 + 2)

            # Under-eye zone: below the eye center, full width, half height
            x1 = max(0, ex_c - ex_r);     x2 = min(w, ex_c + ex_r)
            y1 = max(0, ey_c);             y2 = min(h, ey_c + ey_r * 2)
            if x2 <= x1 or y2 <= y1: continue

            roi_L = L_full[y1:y2, x1:x2]
            rh, rw = roi_L.shape

            # ── Reference luminance: cheek skin just below under-eye zone ──
            ref_y1 = min(h, y2)
            ref_y2 = min(h, y2 + max(4, ey_r))
            if ref_y2 > ref_y1 and x2 > x1:
                ref_patch = L_full[ref_y1:ref_y2, x1:x2]
                ref_L = float(np.percentile(ref_patch, 75))  # bright cheek skin = target
            else:
                ref_L = float(np.percentile(roi_L, 75))

            # ── Darkness deficit: how much darker each pixel is vs cheek ──
            deficit = np.clip(ref_L - roi_L, 0., 60.)  # only lift dark pixels, never darken

            # ── Soft elliptical mask confined to under-eye area ──
            cy2 = rh // 2; cx2 = rw // 2
            yy, xx = np.mgrid[0:rh, 0:rw].astype(np.float32)
            ellipse_m = np.clip(1. - np.sqrt(((xx - cx2) / max(1, cx2))**2 +
                                              ((yy - cy2) / max(1, cy2))**2), 0., 1.)
            ellipse_m = cv2.GaussianBlur(ellipse_m, (0, 0), max(2, min(cx2, cy2) // 3))

            # ── Lift weight: deficit-proportional × ellipse × dc slider ──
            lift_w = ellipse_m * np.clip(deficit / 40., 0., 1.) * float(dc) * 1.4
            lift_w = np.clip(lift_w, 0., 1.)

            # Apply: lift only the dark deficit, capped so we don't overshoot ref_L
            roi_L_new = np.clip(roi_L + lift_w * deficit, 0., ref_L + 5.)
            res_L[y1:y2, x1:x2] = roi_L_new

        # Write corrected L back, A* and B* untouched — color preserved
        lab_out = lab_full.copy()
        lab_out[:, :, 0] = np.clip(res_L, 0, 255)
        img = cv2.cvtColor(lab_out.astype(np.uint8), cv2.COLOR_LAB2BGR)

    # 2e. Teeth whitening
    te = s.get('teeth', 0)
    if te > 0 and landmarks:
        MOUTH = [61,185,40,39,37,0,267,269,270,409,291,375,321,405,314,17,84,181,91,146]
        h, w  = img.shape[:2]
        pts   = [[int(landmarks.landmark[i].x*w), int(landmarks.landmark[i].y*h)]
                 for i in MOUTH if i < len(landmarks.landmark)]
        if len(pts) >= 4:
            pts = np.array(pts)
            msk = np.zeros((h,w), dtype=np.float32)
            cv2.fillPoly(msk, [pts], 1.)
            msk[int(np.mean(pts[:,1])):, :] *= 0.15
            msk = cv2.GaussianBlur(msk, (11,11), 3)
            lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB).astype(np.float32)
            l, a, b = cv2.split(lab)
            l = np.clip(l + msk*te*35, 0, 255)
            a = np.clip(a - msk*te*8,  0, 255)
            b = np.clip(b - msk*te*12, 0, 255)
            img = cv2.cvtColor(
                cv2.merge([l.astype(np.uint8), a.astype(np.uint8), b.astype(np.uint8)]),
                cv2.COLOR_LAB2BGR)

    # ═══════════════════════════════════════════════════════
    # 3. ENHANCE — clarity + vibrance + pop + dodge&burn
    # ═══════════════════════════════════════════════════════

    # 3a. Dodge & burn — lift shadows on skin (non-destructive)
    db = s.get('dodge_burn', 0)
    if db > 0:
        lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB).astype(np.float32)
        l, a, b = cv2.split(lab)
        l = np.clip(l - (l - cv2.GaussianBlur(l,(0,0),40)) * skin * db, 0, 255)
        img = cv2.cvtColor(
            cv2.merge([l.astype(np.uint8), a.astype(np.uint8), b.astype(np.uint8)]),
            cv2.COLOR_LAB2BGR)

    # 3b. Clarity — local midtone contrast (Lightroom-style)
    cl = s.get('clarity', 0)
    if cl > 0:
        lab  = cv2.cvtColor(img, cv2.COLOR_BGR2LAB).astype(np.float32)
        l, a, b = cv2.split(lab)
        blur = cv2.GaussianBlur(l, (0,0), 20)
        mid  = 1 - (2*(l/255.) - 1)**2   # peaks at midtones, 0 at shadows/highlights
        l    = np.clip(l + (l - blur) * cl * mid, 0, 255)
        img  = cv2.cvtColor(
            cv2.merge([l.astype(np.uint8), a.astype(np.uint8), b.astype(np.uint8)]),
            cv2.COLOR_LAB2BGR)

    # 3c. ★ POP — punchy micro-contrast texture boost (Lightroom Texture slider equivalent)
    #     Operates at medium frequencies (σ=3–8px) — finer than clarity, coarser than sharpness.
    #     Enhances skin texture, hair, fabric without introducing halo or noise.
    pop = s.get('pop', 0)
    if pop > 0:
        lab  = cv2.cvtColor(img, cv2.COLOR_BGR2LAB).astype(np.float32)
        l, a, b = cv2.split(lab)
        # Extract medium-frequency detail band
        lo   = cv2.GaussianBlur(l, (0,0), 8)   # very smooth — structure only
        hi   = cv2.GaussianBlur(l, (0,0), 2)   # fine detail
        mid_detail = hi - lo                    # medium texture band
        # Boost it — stronger where image has texture (mid_detail large)
        # Suppress in deep shadows and highlights to avoid clipping
        tonal_mask = 1 - (2*(l/255.) - 1)**4   # gentle tonal protection
        l = np.clip(l + mid_detail * pop * 0.6 * tonal_mask, 0, 255)
        img = cv2.cvtColor(
            cv2.merge([l.astype(np.uint8), a.astype(np.uint8), b.astype(np.uint8)]),
            cv2.COLOR_LAB2BGR)

    # 3d. Vibrance — boost unsaturated colours, protect skin tones
    # ★ v8.23: also hard-gated to above-the-neck only (build_head_mask) —
    # previously this ran on the WHOLE frame; clothing (uniform/shirt/tie)
    # got the same saturation boost as the background. See build_head_mask
    # docstring for the "too strong on school uniforms" history.
    vb = s.get('vibrance', 0)
    if vb > 0:
        hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV).astype(np.float32)
        h2, sv, v = cv2.split(hsv)
        # Boost muted colours more; protect already-saturated and skin-hue pixels
        skin_hue   = ((h2 < 25) | (h2 > 155)).astype(np.float32)
        # Only boost mid-luminance pixels (not very dark or very bright)
        lum_guard  = np.clip((v - 30.) / 40., 0., 1.) * np.clip((220. - v) / 40., 0., 1.)
        head_mask  = build_head_mask(img.shape, landmarks)   # ★ v8.23: clothing guard
        boost      = vb * (1 - sv/255.) * 0.35 * (1 - skin_hue * 0.35) * lum_guard * head_mask
        img = cv2.cvtColor(
            cv2.merge([h2.astype(np.uint8),
                       np.clip(sv + boost*255, 0, 255).astype(np.uint8),
                       v.astype(np.uint8)]),
            cv2.COLOR_HSV2BGR)

    # ═══════════════════════════════════════════════════════
    # 4. SHARPNESS — eye/lip targeted + global guided
    # ═══════════════════════════════════════════════════════

    # 4a. Eye + lip targeted sharpening (landmark-driven)
    es = s.get('eye_sharp', 0); ls2 = s.get('lip_sharp', 0)
    if (es > 0 or ls2 > 0) and landmarks:
        h, w = img.shape[:2]
        EYE = [33,246,161,160,159,158,157,173,133,155,154,153,145,144,163,7,
               362,398,384,385,386,387,388,466,263,249,390,373,374,380,381,382]
        LIP = [61,185,40,39,37,0,267,269,270,409,291,375,321,405,314,17,84,181,91,146]
        def landmark_mask(idx):
            pts = [[int(landmarks.landmark[i].x*w), int(landmarks.landmark[i].y*h)]
                   for i in idx if i < len(landmarks.landmark)]
            if len(pts) < 3: return np.zeros((h,w), np.float32)
            m = np.zeros((h,w), np.float32)
            cv2.fillPoly(m, [np.array(pts)], 1.)
            return cv2.GaussianBlur(cv2.dilate(m, np.ones((5,5),np.uint8)), (9,9), 3)
        smap    = np.clip(landmark_mask(EYE)*es + landmark_mask(LIP)*ls2, 0, 4)
        blurred = cv2.GaussianBlur(img, (0,0), 1.2)
        detail  = img.astype(np.float32) - blurred.astype(np.float32)
        img     = np.clip(img.astype(np.float32) + detail*np.stack([smap]*3,axis=2),
                          0, 255).astype(np.uint8)

    # 4b. Catchlight — subtle specular dot in iris
    cl_v = s.get('catchlight', 0)
    if cl_v > 0 and landmarks:
        h, w = img.shape[:2]; n = len(landmarks.landmark)
        centers = [468, 473] if n > 473 else []
        if not centers:
            for pair in [[33,133],[362,263]]:
                if all(i < n for i in pair):
                    a0 = landmarks.landmark[pair[0]]; a1 = landmarks.landmark[pair[1]]
                    centers.append((int((a0.x+a1.x)/2*w), int((a0.y+a1.y)/2*h), 'p'))
        radius = max(4, int(w*0.009)); cr = max(2, radius//3)
        for entry in centers:
            if isinstance(entry, int):
                lm = landmarks.landmark[entry]; cx,cy = int(lm.x*w), int(lm.y*h)
            else:
                cx, cy = entry[0], entry[1]
            clx = np.clip(cx + int(-radius*0.45), 0, w-1)
            cly = np.clip(cy + int(-radius*0.45), 0, h-1)
            cm  = np.zeros((h,w), dtype=np.float32)
            cv2.circle(cm, (clx,cly), cr, 1., -1)
            ks  = max(3, cr*2+1) | 1
            cm  = cv2.GaussianBlur(cm, (ks,ks), cr*0.6)
            for c in range(3):
                img[:,:,c] = np.clip(img[:,:,c]*(1-cm*cl_v) + 255*cm*cl_v, 0, 255).astype(np.uint8)

    # 4b-ext. Eye whites — brighten + desaturate sclera
    ew_str = s.get('eye_sharp', 0)
    if ew_str > 0:
        img = brighten_eye_whites(img, landmarks, strength=min(ew_str*0.65, 0.85))

    # 4b-ext2. Hair sharpening — targeted definition (not skin)
    sh_str = s.get('sharpness', 1.)
    img = sharpen_hair(img, skin, strength=max(0., (sh_str-1.)*0.55))

    # 4b-ext3. Face micro-contrast — depth on cheekbones/nose
    pop_str = s.get('pop', 0)
    if pop_str > 0:
        img = face_microcontrast(img, landmarks, skin, strength=pop_str*0.50)

    # 4c. Global guided sharpness
    sharp = s.get('sharpness', 1.)
    if abs(sharp - 1.) > 0.01:
        guide = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255.
        r = 4
        for c in range(3):
            ch  = img[:,:,c].astype(np.float32) / 255.
            mI  = cv2.boxFilter(guide, -1, (r,r))
            mp_ = cv2.boxFilter(ch,    -1, (r,r))
            mIp = cv2.boxFilter(guide*ch,     -1, (r,r))
            mII = cv2.boxFilter(guide*guide,  -1, (r,r))
            A   = (mIp - mI*mp_) / (mII - mI*mI + 0.01)
            B   = mp_ - A*mI
            sm  = np.clip(cv2.boxFilter(A,-1,(r,r))*guide + cv2.boxFilter(B,-1,(r,r)), 0, 1)
            img[:,:,c] = np.clip((ch*sharp - sm*(sharp-1))*255, 0, 255).astype(np.uint8)

    # ═══════════════════════════════════════════════════════
    # 5. COLOUR GRADE + EXPOSURE (last — applied to final colours)
    # ═══════════════════════════════════════════════════════

    # 5a. Colour grade LUT
    # ★ FIX: 'natural' is now a TRUE NO-OP — image is not touched at all.
    # Previously it always lifted blacks and shifted highlight chroma,
    # which visibly changed skin tones and shirt colours every photo.
    # ★ v8.23: vivid/soft/warm are now ALSO confined to above-the-neck
    # (build_head_mask) — same clothing-protection fix as Vibrance, so
    # picking a grade preset can no longer tint the uniform/shirt colour.
    fm    = {'warm_natural':'warm', 'cool':'soft', 'bright':'vivid', 'muted':'soft'}
    grade = fm.get(s.get('color_grade','natural'), s.get('color_grade','natural'))
    if grade in ['vivid','soft','warm']:   # 'natural' intentionally excluded → no-op
        img_pre = img.copy()
        lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB).astype(np.float32)
        l, a, b = cv2.split(lab)
        if   grade == 'vivid': l = np.clip(l*1.10 - 5, 0, 255)   # subtle brightness boost
        elif grade == 'soft':  l = l*0.95 + 8                     # soften slightly
        elif grade == 'warm':  a += 3; b -= 3                     # gentle warm push
        graded = cv2.cvtColor(
            cv2.merge([l.astype(np.uint8), a.astype(np.uint8), b.astype(np.uint8)]),
            cv2.COLOR_LAB2BGR)
        head_mask = build_head_mask(img.shape, landmarks)[:, :, None]
        img = np.clip(graded.astype(np.float32)*head_mask +
                      img_pre.astype(np.float32)*(1-head_mask), 0, 255).astype(np.uint8)

    # (★ v8.62: exposure analyzer, Zero-DCE++/SCI low-light, and the LAB-L
    #  gamma-lift used to live here, AFTER the SkinFiner smoothing pass —
    #  see the "1b./1c." block near the top of this function for why they
    #  were moved and the code itself.)

    return img


def compute_settings_from_sliders(enhance, exposure, color_temp_lv, sharpness_lv, skin_lv,
                                   color_grade, quality):
    e  = np.clip(enhance,0,10)/10.
    ex = np.clip(exposure,-5,+5)
    ct = np.clip(color_temp_lv,-5,+5)*12
    d  = np.clip(sharpness_lv,0,10)/10.
    sk = np.clip(skin_lv,0,10)/10.
    return dict(
        # Enhance → clarity + vibrance + pop (texture) + dodge_burn
        dodge_burn=round(e*0.15, 3),   # reduced — was 0.35, changed skin colour too much
        clarity=round(e*0.40, 3),
        pop=round(e*0.55, 3),          # ★ real pop: 0–0.55 at enhance 0–10
        vibrance=round(e*0.18, 3),   # halved — was 0.36, too strong on school uniforms
        brightness=int(round(ex*6.)), contrast=int(round(ex*abs(ex)*0.9)),  # ★ v8.47: 8→6, softer per-unit brightness push
        gamma=round(1.-ex*0.028, 3),   # ★ v8.47: 0.035→0.028, softer gamma lift
        color_temp=int(round(ct)), color_grade=color_grade,
        eye_sharp=round(d*0.80, 3),
        lip_sharp=round(d*0.60, 3),
        catchlight=round(d*0.50, 3),
        sharpness=round(1. + d*0.55, 3),
        # ★ FIX v8.18: smooth_skin is now the direct blend weight into skinfiner_preset_retouch.
        # Was damped to sk*0.78 which weakened the result; then briefly sk*1.0 = full preset
        # at slider=10.
        # ★ FIX v8.50: sk*1.0 let the auto-calibrator's now-high skin_lv baseline (v8.46/v8.49)
        # push the FULL SkinFiner preset (σ up to 30px, ~70% strength) on nearly every photo,
        # with nothing at the sharpening stage strong enough to counteract that much blur.
        # Capped back to 0.7 so even skin_lv=10 never applies more than 70% of the preset.
        # ★ v8.59: raised 0.7 → 0.85 per request for noticeably stronger smoothing. Safe to
        # push higher than the original v8.50 cap now because v8.52 already fixed the actual
        # cause of the blur (edge-protection floor 0.45→0.05, ref percentile 90th→75th, coarse
        # σ 30→20px) — those changes mean more blend weight no longer means eyebrows/eyelids/
        # hairline get smeared, only genuinely flat skin gets the extra smoothing. Still short
        # of 1.0 (the pre-v8.50 value that caused the original blur complaint) as a margin.
        smooth_skin=round(sk * 0.85, 3),      # 0-0.85 blend weight into SkinFiner preset
        blemish=round(sk * 0.80, 3),           # ★ v8.20: raised 0.40→0.80 — impurity removal visible at skin=5
        glare=round(sk*0.35, 3),
        dark_circles=round(sk * 0.85, 3),      # ★ v8.20: raised 0.45→0.85 — dark circles visible at skin=5
        teeth=round(sk*0.30, 3),
        quality=quality,
    )


# ============================================================
# ★ v8.48 NEW — "ALREADY BEAUTIFIED?" PRE-PROCESSING SIGNAL DETECTION
# ============================================================
#
# auto_analyze_beautify_levels() (below) measures skin brightness,
# colour cast, contrast and texture and turns them into enhance/skin
# push — but it had no idea whether the incoming photo had ALREADY
# been through a phone beauty-mode or an app like FaceTune/Meitu/
# Remini/Snapseed before it ever reached this pipeline. Smoothed,
# denoised, pre-sharpened skin reads as "already great skin" to the
# old measurement, so the pipeline piled a full second beautify pass
# on top — the classic double-processed "plastic skin + halo edges"
# look.
#
# estimate_preprocessing_signals() looks for four independent tells
# of prior processing and combines them into one 0–1 `beautified_score`:
#   1. EXIF Software/ProcessingSoftware tag matched against known
#      retouch-app signatures (requires a file path — skipped for
#      pure in-memory arrays).
#   2. Sensor-noise floor — real, unprocessed camera photos carry a
#      small amount of high-frequency luminance noise even on flat
#      skin; denoise/smoothing passes flatten it out.
#   3. Skin-region smoothness — Laplacian variance inside the skin
#      mask (near-zero = texture already removed).
#   4. Edge-halo ratio — beauty-app sharpening/clarity filters leave
#      a disproportionate share of extreme-gradient "halo" pixels
#      next to over-smoothed regions, versus the moderate gradients
#      normal in-camera detail produces.
#
# When `peer_stats` (see auto_process_folder's batch pre-pass) is
# supplied, signals 2 & 3 are expressed as a robust z-score against
# the WHOLE BATCH's own median/MAD instead of fixed absolute
# thresholds — so a batch of naturally smooth studio photos doesn't
# get every single photo flagged just for being smooth, and a batch
# where every photo was pre-processed doesn't slip under an absolute
# bar tuned for typical phone-camera noise.
_BEAUTY_APP_SIGNATURES = (
    'meitu', 'beautyplus', 'beautycam', 'facetune', 'faceapp', 'remini',
    'picsart', 'youcam', 'airbrush', 'candy camera', 'snapseed',
    'retouch', 'perfect365', 'facelab', 'ulike', 'meipai', 'b612',
)


def _sigmoid(x, k=1.0):
    """Smooth 0-1 squashing helper shared by the saturating-curve math
    below — plain numpy, no scipy dependency needed for one logistic."""
    return 1.0 / (1.0 + np.exp(-k * np.asarray(x, dtype=np.float64)))


def _saturate(x, lo=0.0, hi=10.0, k=1.0):
    """
    ★ v8.48 — replaces a hard np.clip(x, lo, hi) ramp with a smooth
    diminishing-returns curve (tanh) over the same [lo, hi] range.

    A linear-then-clipped formula (the old `np.clip(baseline + drive, lo, hi)`
    pattern used throughout auto_analyze_beautify_levels) responds identically
    per unit of measured signal right up until it hits the wall, then goes
    perfectly flat — two photos that both clip to 10 could have had wildly
    different raw drive, and a photo just under the wall gets (almost) as
    much push as one that's already pinned. A saturating curve instead eases
    off smoothly as it approaches lo/hi, so extra-flat or extra-rough photos
    still separate from merely-flat/rough ones instead of piling up at the
    boundary, and there's no discontinuity in the slope at the edges.

    k controls how gradually it eases in — k≈1 keeps the curve close to
    linear through the middle of the range and only rolls off near the ends.
    """
    mid  = (lo + hi) / 2.0
    span = (hi - lo) / 2.0
    return mid + span * np.tanh(k * (x - mid) / span)


def estimate_preprocessing_signals(img_bgr, path=None, mask_bool=None, peer_stats=None):
    """
    Inspects img_bgr (and, if `path` is given, its EXIF header) for signs
    that the photo was already beautified/retouched before reaching this
    pipeline. Returns a dict of the individual raw/sub-scores plus a
    combined `beautified_score` in [0, 1] that auto_analyze_beautify_levels()
    uses to dampen further enhance/skin push — so an already-processed
    photo doesn't get a second full pass stacked on top.

    mask_bool   — optional skin mask (same convention as detect_skin_pixels()
                  thresholded > 0.3); falls back to a centre-frame box when
                  not supplied or too small, same as auto_analyze_beautify_levels().
    peer_stats  — optional dict from the auto_process_folder() batch
                  pre-pass (noise_median/noise_mad/lap_median/lap_mad);
                  when present, noise/smoothness are scored relative to the
                  batch instead of fixed absolute thresholds.
    """
    signals = {}

    # ── 1. EXIF Software tag ──────────────────────────────────
    exif_software = None
    if path is not None:
        try:
            with Image.open(path) as pim:
                exif = pim.getexif()
                if exif:
                    tagmap = {ExifTags.TAGS.get(k, k): v for k, v in exif.items()}
                    exif_software = tagmap.get('Software') or tagmap.get('ProcessingSoftware')
        except Exception:
            exif_software = None
    exif_flag = bool(exif_software) and any(
        app in str(exif_software).lower() for app in _BEAUTY_APP_SIGNATURES)
    signals['exif_software'] = exif_software
    signals['exif_flag'] = exif_flag

    # ── prep: skin mask + grayscale (mirrors auto_analyze_beautify_levels) ──
    gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
    h, w = gray.shape[:2]
    if mask_bool is None or int(np.sum(mask_bool)) < 400:
        mask_bool = np.zeros((h, w), dtype=bool)
        mask_bool[int(h*0.25):int(h*0.75), int(w*0.25):int(w*0.75)] = True

    # ── 2. sensor-noise floor (high-frequency residual vs. median blur) ──
    hp = gray.astype(np.float32) - cv2.medianBlur(gray, 5).astype(np.float32)
    noise_std = float(hp[mask_bool].std())

    # ── 3. skin-region smoothness (Laplacian variance inside skin mask) ──
    lap = cv2.Laplacian(gray, cv2.CV_64F)
    skin_lap_var = float(lap[mask_bool].var())

    # ── 4. edge-halo ratio (extreme vs. moderate gradient pixels) ──
    gx = cv2.Sobel(gray, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(gray, cv2.CV_32F, 0, 1, ksize=3)
    grad_mag = cv2.magnitude(gx, gy)
    moderate = float(np.sum((grad_mag > 20) & (grad_mag <= 80)))
    extreme  = float(np.sum(grad_mag > 80))
    halo_ratio = (extreme / moderate) if moderate > 50 else 0.0

    signals.update(dict(
        noise_std=round(noise_std, 3),
        skin_lap_var=round(skin_lap_var, 2),
        halo_ratio=round(halo_ratio, 3),
    ))

    # ── combine into sub-scores (0-1, higher = more "already beautified") ──
    if peer_stats and peer_stats.get('noise_mad', 0) > 1e-6 and peer_stats.get('lap_mad', 0) > 1e-6:
        # robust z-score against this photo's own batch (1.4826× MAD ≈ std
        # for a normal distribution — standard robust-scale conversion)
        z_noise  = (peer_stats['noise_median'] - noise_std) / (peer_stats['noise_mad'] * 1.4826)
        z_smooth = (peer_stats['lap_median'] - skin_lap_var) / (peer_stats['lap_mad'] * 1.4826)
        noise_score  = float(_sigmoid(z_noise,  k=1.2))
        smooth_score = float(_sigmoid(z_smooth, k=1.0))
    else:
        # absolute fallback, calibrated against typical phone-camera sensor
        # noise / natural skin texture on unretouched ID-style photos
        noise_score  = float(_sigmoid((2.2 - noise_std) / 1.0))
        smooth_score = float(_sigmoid((45.0 - skin_lap_var) / 25.0))

    halo_score = float(_sigmoid((halo_ratio - 0.12) / 0.08))

    weights = dict(exif=0.45, noise=0.25, smooth=0.20, halo=0.10)
    beautified_score = (
        weights['exif']   * (1.0 if exif_flag else 0.0) +
        weights['noise']  * noise_score +
        weights['smooth'] * smooth_score +
        weights['halo']   * halo_score
    )
    signals['noise_score']   = round(noise_score, 3)
    signals['smooth_score']  = round(smooth_score, 3)
    signals['halo_score']    = round(halo_score, 3)
    signals['beautified_score'] = round(float(np.clip(beautified_score, 0.0, 1.0)), 3)
    return signals


# ============================================================
# ★ v8.44 NEW — PER-PHOTO AUTOMATIC BEAUTIFICATION CALIBRATION
# ============================================================
#
# compute_settings_from_sliders() turns 5 numbers into ~15 internal
# beautify parameters — but until now those 5 numbers came from UI
# sliders set ONCE and reused unchanged for every photo in a batch.
# Two photos with very different skin brightness, colour cast, or
# blur/texture ended up run through identical settings.
#
# auto_analyze_beautify_levels() replaces the slider values with ones
# measured directly off THIS photo's own skin pixels (LAB luminance,
# LAB b* colour cast, local contrast, sharpness, skin texture energy),
# so every photo gets its own independently-computed correction with
# no manual tuning. It returns the same 5 slider-equivalent levels
# compute_settings_from_sliders() expects, so all the existing bounded/
# calibrated math downstream (dodge&burn, clarity, smooth_skin, etc.)
# is reused unchanged — only the 5 inputs to it become per-photo.
#
# ★ v8.48: now also calls estimate_preprocessing_signals() and damps
# `enhance`/`skin_lv` when the photo looks already-beautified (see block
# above), and the enhance/skin formulas themselves were switched from a
# hard np.clip ramp to a smooth saturating (tanh) curve — see
# _saturate() — so photos near the edges of the measured range no longer
# pin flat at 0/10, they ease into the limit.
def auto_analyze_beautify_levels(img_bgr, landmarks, path=None, peer_stats=None, wctx=None):
    """
    Inspects img_bgr (BGR, post-crop/post-BG-removal, pre-beautify) and
    returns dict(enhance, exposure, color_temp_lv, sharpness_lv, skin_lv)
    — the same 5 values compute_settings_from_sliders() takes from the
    UI sliders — computed fresh from THIS photo's face/skin pixels only.
    Every value is independently clipped to the slider's normal range,
    so auto mode can never push further than a human moving a slider
    to its extreme could.
    """
    h, w = img_bgr.shape[:2]
    gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
    # ★ v8.62 FIX ("plastic face" on dark/noisy photos): a mild edge-
    # preserving denoise, used ONLY for the two Laplacian-variance texture
    # measurements below (lap_var, skin_lap_var) — never applied to the
    # actual output pixels. On a genuinely dark/underexposed source photo,
    # sensor noise IS high local-gradient energy, so the raw Laplacian
    # variance reads as "rough/blemished skin" even when the skin itself
    # is clean. Measured on a real underexposed photo: denoising dropped
    # skin_lap_var ~43% (96 -> 54, landing right at TARGET_SKIN_LAP=55),
    # which alone flips skin_score from "rough" to "on target" and pulls
    # skin_lv back from ~8/10 toward its normal baseline. Bilateral (not
    # Gaussian) so real edges/blemishes survive and only genuinely noisy
    # flat regions get smoothed away for MEASUREMENT purposes — img_bgr
    # itself is untouched.
    gray_measure = cv2.bilateralFilter(gray, d=7, sigmaColor=50, sigmaSpace=50)
    skin = detect_skin_pixels(img_bgr, landmarks, wctx=wctx)
    mask_bool = skin > 0.3

    if int(np.sum(mask_bool)) < 400:
        # No reliable skin mask (face not detected / landmarks missing) —
        # fall back to the centre of the frame so every photo still gets
        # its own measurement instead of silently reusing slider defaults.
        cy0, cy1 = int(h*0.25), int(h*0.75)
        cx0, cx1 = int(w*0.25), int(w*0.75)
        mask_bool = np.zeros((h, w), dtype=bool)
        mask_bool[cy0:cy1, cx0:cx1] = True

    lab = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2LAB).astype(np.float32)
    L, B = lab[:, :, 0], lab[:, :, 2]
    skin_L = L[mask_bool]
    skin_B = B[mask_bool]
    mean_L = float(skin_L.mean())
    std_L  = float(skin_L.std())
    mean_B = float(skin_B.mean())

    # ── EXPOSURE — pull mean skin luminance to a healthy ID-photo midtone
    # (matches the 100–200/255 compliance band checked in on_comply()).
    # ★ v8.47: dialed back after v8.46 over-brightened for print use — target
    # lowered 150→145 and divisor loosened 9.0→15.0 (gentler pull per unit of
    # measured brightness gap), and the auto exposure swing is now capped
    # to ±3.5 instead of the full ±5 slider range so it can never push as
    # hard as v8.46 did.
    TARGET_L = 145.0
    exposure = np.clip((TARGET_L - mean_L) / 15.0, -3.5, 3.5)

    # ── COLOR TEMP — correct residual blue/yellow cast measured directly
    # off the skin. Complementary to auto_white_balance() (which only
    # samples the background wall) — this reacts to cast that shows up
    # on the face itself regardless of what the wall looked like.
    # ★ v8.46: divisor tightened 5.0→3.2 — same measured cast now produces
    # a noticeably stronger correction.
    TARGET_B = 142.0  # mild natural warmth, matches skinfiner preset target
    color_temp_lv = np.clip((TARGET_B - mean_B) / 3.2, -5, 5)

    # ── ENHANCE — flat/low-contrast lighting benefits from more clarity
    # + pop; already-contrasty faces get less, so they don't come out
    # over-processed/crunchy.
    # ★ v8.46: baseline raised 5.0→7.0 and divisor tightened 3.0→2.4 —
    # every photo now gets a stronger clarity/vibrance/pop/dodge&burn pass
    # by default, still scaled down automatically for already-punchy faces.
    # ★ v8.48: hard np.clip ramp → _saturate() (see helper above), so
    # already-punchy photos ease down toward 0 instead of pinning flat.
    # ★ v8.49: reaction is now asymmetric — flat/low-contrast (bad) photos
    # get a steeper push toward stronger enhance; already-punchy (good/
    # "beautiful") photos stay on the original, gentler divisor so they
    # aren't pushed any harder than before.
    TARGET_STD = 20.0
    _enhance_gap = TARGET_STD - std_L
    _enhance_react = 1.6 if _enhance_gap > 0 else 2.4
    enhance = _saturate(7.0 + _enhance_gap / _enhance_react, 0, 10, k=0.9)

    # ── SHARPNESS — measure existing edge energy (Laplacian variance).
    # Blurrier photos (motion blur, soft focus) get pushed up; already-
    # crisp photos get pulled down so they don't turn artifacted.
    # ★ v8.46: baseline raised 5.0→6.5 and reaction 2.2→2.6.
    # ★ v8.49: reaction is now asymmetric — blurry/soft-focus (bad) photos
    # get a steeper push toward stronger sharpening; already-crisp (good/
    # "beautiful") photos stay on the original, gentler reaction so they
    # aren't pushed any harder than before.
    lap_var = float(cv2.Laplacian(gray_measure, cv2.CV_64F).var())
    TARGET_LAP = 220.0
    sharp_score = np.log1p(lap_var) - np.log1p(TARGET_LAP)
    _sharp_react = 3.4 if sharp_score < 0 else 2.6
    sharpness_lv = np.clip(6.5 - sharp_score * _sharp_react, 0, 10)

    # ── SKIN — texture roughness measured INSIDE the skin mask only
    # (blemishes/pores/noise), not the whole frame. Already-clean skin
    # gets a lighter touch so it doesn't go plastic; rougher skin gets
    # more smoothing.
    # ★ v8.46: baseline raised 5.0→7.0 and reaction 2.0→2.4 — stronger
    # smoothing/blemish/dark-circle correction by default on every photo.
    # ★ v8.48: hard np.clip ramp → _saturate() (see helper above).
    # ★ v8.49: reaction is now asymmetric — rough/blemished (bad) skin gets
    # a steeper push toward stronger smoothing; already-clean (good/
    # "beautiful") skin stays on the original, gentler reaction so it
    # doesn't get smoothed any harder than before (avoids going plastic).
    #
    # ★ v8.65 FIX ("plastic face" on SHARP/well-lit/high-detail photos —
    # a DIFFERENT trigger than v8.62's dark/noisy-photo fix above, and a
    # DIFFERENT v8.65 than this file's SCI weight-sharing fix / the
    # double-shadow-lift fix further down in this function — three
    # separate fixes from three branches landed on the same version tag;
    # this is "the skin-threshold one"):
    #
    # skin_lap_var was compared against ONE fixed absolute number
    # (TARGET_SKIN_LAP=55) for every photo, regardless of camera, resolution,
    # or lighting hardness. Laplacian variance isn't just a "how blemished
    # is this skin" score — it's raw high-frequency energy, and a sharper/
    # higher-res/better-lit source photo mechanically produces more of it
    # EVERYWHERE, face included, with zero actual skin problem. Traced the
    # actual numbers: a face measuring exactly on-target (skin_lap_var=55)
    # already gets 57% blend of the full SkinFiner preset as baseline, and
    # just 2x that (110 — easy for any crisp, detailed, well-lit face to
    # reach with flawless skin) pushes it to 70%. Any photo whose skin
    # happened to read as "rougher than 55" for reasons that had nothing to
    # do with needing correction was getting smoothed harder, not gentler.
    #
    # FIX: judge skin_lap_var against a target that scales with how sharp
    # THIS SAME PHOTO measures overall (lap_var/TARGET_LAP, already computed
    # a few lines up for sharpness_lv — no new pass over the image). A photo
    # that's naturally 2x sharper everywhere needs a 2x-higher bar before its
    # skin counts as "rougher than normal for a photo like this one" — so a
    # sharp photo with clean skin now lands back at the same baseline as a
    # normal photo with clean skin, while a face that's disproportionately
    # rougher than the REST of its own photo (an actual blemish/blotchy-tone
    # case) still gets the full steep reaction, unchanged. Verified against
    # three cases: skin roughness that just tracks the whole photo's own
    # sharpness now stays at baseline instead of climbing; a genuine defect
    # on an otherwise normal-sharpness photo reacts identically to before
    # (zero regression); a defect surviving on an otherwise soft/blurry
    # photo reacts MORE, not less (rarer for real texture to survive
    # despite overall softness, so treated as a stronger signal, not a
    # weaker one). Bounds (0.5x–2.5x) keep an unusually flat or unusually
    # busy whole-frame from swinging the target to an extreme.
    #
    # This is a code-level diagnosis, not something validated against a
    # labelled batch — worth confirming the specific photos going plastic
    # are in fact the sharper/more-detailed ones (vs. still dark/noisy
    # ones, which would point elsewhere) and re-tuning TARGET_SKIN_LAP /
    # the 0.5–2.5 bounds if the split isn't fully clean.
    skin_lap_var = float(cv2.Laplacian(gray_measure, cv2.CV_64F)[mask_bool].var())
    TARGET_SKIN_LAP = 55.0
    _frame_sharp_scale = float(np.clip(lap_var / TARGET_LAP, 0.5, 2.5))
    skin_score = np.log1p(skin_lap_var) - np.log1p(TARGET_SKIN_LAP * _frame_sharp_scale)
    # ★ BUGFIX ("still plastic/waxy" despite every other v8.5x/8.6x fix):
    # baseline used to be a flat 7.0 regardless of skin_score, so even skin
    # measuring EXACTLY on-target (score=0, i.e. genuinely clean, nothing to
    # fix) still landed at skin_lv=7 -> smooth_skin=0.7*0.85=0.595 -> ~60%
    # blend of a preset that bakes in 80% multiscale smoothing on flat
    # regions (cheeks/forehead), independent of the edge-protection work in
    # skinfiner_preset_retouch (that only shields eyebrows/lashes/hairline,
    # not flat skin). Every fix elsewhere in this file addresses a specific
    # failure mode (dark photos, small crops, sharp photos) but none of them
    # touch this: the DEFAULT was simply too strong for skin that needed no
    # correction at all. Baseline dropped 7.0->4.0 and the "already clean"
    # reaction steepened 2.4->3.0 (rough-skin reaction 3.2 unchanged) so
    # good skin now settles near skin_lv~4 (smooth_skin~0.34, a light touch)
    # while skin that actually measures rough still climbs toward 10 exactly
    # as before.
    _skin_react = 3.2 if skin_score > 0 else 3.0
    skin_lv = _saturate(4.0 + skin_score * _skin_react, 0, 10, k=0.9)

    # ── ALREADY-BEAUTIFIED CHECK (★ v8.48 NEW) ────────────────
    # Everything above measures this photo as if it were an untouched
    # camera frame. estimate_preprocessing_signals() checks whether it
    # actually already went through a beauty-mode/retouch app before
    # reaching this pipeline (EXIF tag, flattened sensor noise, already-
    # smooth skin, sharpening halos) and — if so — pulls `enhance` and
    # `skin_lv` back down so a second full beautify pass isn't stacked on
    # top of one that already happened. Only enhance/skin are damped:
    # exposure/color_temp/sharpness are corrective (midtone/cast/blur
    # fixes), not "more beauty", so they stay driven purely by what's
    # actually measured in the frame regardless of prior processing.
    preprocessing = estimate_preprocessing_signals(
        img_bgr, path=path, mask_bool=mask_bool, peer_stats=peer_stats)
    beautified_score = preprocessing['beautified_score']
    if beautified_score > 0:
        # Damping is proportional to the score and caps out at pulling
        # ~7 points off (never below 0 via the clip on _saturate below),
        # so a maximally-suspicious photo (score→1) still gets a small
        # floor of correction rather than being frozen at whatever its
        # raw measurement happened to be.
        enhance = _saturate(float(enhance) - 7.0 * beautified_score, 0, 10, k=0.9)
        skin_lv = _saturate(float(skin_lv) - 7.0 * beautified_score, 0, 10, k=0.9)

    # ★ v8.56 NEW (MANIQA since v8.64, was HyperIQA), purely advisory (see the
    # section above compute_iqa_scores() for the why/scope). Runs once
    # per photo, folded into _debug so _quality_gate_flags() can read
    # it downstream. Toggle off globally via AI_QUALITY_GATE_ENABLED
    # (or by not installing pyiqa) if the extra per-photo cost isn't
    # worth it for a given batch/CPU — everything else here is unaffected.
    iqa_scores = compute_iqa_scores(img_bgr, wctx=wctx) if AI_QUALITY_GATE_ENABLED else {}

    return dict(
        enhance=round(float(enhance), 2),
        exposure=round(float(exposure), 2),
        color_temp_lv=round(float(color_temp_lv), 2),
        sharpness_lv=round(float(sharpness_lv), 2),
        skin_lv=round(float(skin_lv), 2),
        _debug=dict(mean_L=round(mean_L, 1), std_L=round(std_L, 1),
                    mean_B=round(mean_B, 1), lap_var=round(lap_var, 1),
                    skin_lap_var=round(skin_lap_var, 1), **iqa_scores),
        _preprocessing=preprocessing,
    )


# ============================================================
# BACKGROUND + GRADIENT HELPERS
# ============================================================

GRADIENT_PRESETS={'None':None,
    '🌫 Studio Grey':('#9E9E9E','#F5F5F5','radial'),
    '🌊 Studio Blue':('#1A237E','#BBDEFB','radial'),
    '🌿 Mint':('#1B5E20','#E8F5E9','radial'),
    '🌸 Rose':('#880E4F','#FCE4EC','radial'),
    '☀️ Warm Gold':('#E65100','#FFF9C4','radial'),
    '🌙 Night':('#0D1B2A','#1B4F72','vertical'),
    '🪵 Ivory':('#5D4037','#FFF8F0','radial')}

def make_gradient_bg(size, name):
    p=GRADIENT_PRESETS.get(name)
    if p is None: return None
    c1,c2,d=p; r1,g1,b1=hex_to_rgb(c1); r2,g2,b2=hex_to_rgb(c2)
    if d=='radial':
        y,x=np.ogrid[:size,:size]
        t=np.clip(np.sqrt((x-size//2)**2+(y-size*.4)**2)/(size*.7),0,1)
    elif d=='vertical':
        t=np.tile(np.linspace(0,1,size).reshape(-1,1),(1,size))
    else:
        y,x=np.ogrid[:size,:size]; t=np.clip((x+y)/(2*size),0,1)
    c=np.zeros((size,size,3),dtype=np.float32)
    c[:,:,2]=r1*(1-t)+r2*t; c[:,:,1]=g1*(1-t)+g2*t; c[:,:,0]=b1*(1-t)+b2*t
    return np.clip(c,0,255).astype(np.uint8)

def composite_shadow(canvas, fg_rgb, alpha, shadow_color, softness, distance):
    """
    v8.24 FIX: the shadow tint must only ever land on TRUE background
    pixels — never on the subject's own semi-transparent edge/fringe
    pixels (fine hair strands, soft clothing/collar edges).

    Previous behaviour: sh_v (shadow strength) was blended into the
    background using weight (1-alpha) and then composited under the
    subject using alpha. That's standard alpha math, but at any pixel
    where alpha is fractional (not a clean 0 or 1 — which is most of a
    hair edge, and the soft edge of a shoulder/collar), some of that
    shadow-darkened background necessarily shows through, visibly
    graying/tinting the edge of the hair or clothing on every photo.
    There was no toggle for this — it always ran whenever BG Removal
    was on, and shadow opacity (0.45) wasn't even exposed as a slider.

    Fix: zero out the shadow strength anywhere the subject's true
    alpha is non-negligible, so the shadow can only ever appear in
    genuinely empty background regions. Hair/clothing edges now blend
    purely with the clean canvas colour, exactly as if no shadow were
    present there.
    """
    blur=max(1,softness*2+1)|1; shadow=cv2.GaussianBlur(alpha,(blur,blur),softness/3.)*.45
    sh_v=np.zeros_like(shadow); d=max(1,distance); sh_v[d:,d:]=shadow[:-d,:-d]
    sh_v = sh_v * (alpha < 0.03).astype(np.float32)   # ★ v8.24: never tint subject edges
    sh_rgb=hex_to_rgb(shadow_color); result=np.zeros_like(canvas)
    for i in range(3):
        bg=canvas[:,:,i]*(1-sh_v)+sh_rgb[i]*sh_v
        result[:,:,i]=fg_rgb[:,:,i]*alpha+bg*(1-alpha)
    return np.clip(result,0,255).astype(np.uint8)


OUTPUT_FORMATS={'1024×1024 (Standard)':(1024,1024),'Passport 35×45mm':(413,531),
                'Visa 51×51mm':(602,602),'US Passport 2×2in':(600,600),'Web 800×800':(800,800)}

def save_and_download(img_rgb, fmt, quality=95):
    if img_rgb is None: print("⚠️  Process a photo first"); return
    if fmt=='1024×1024 (Standard)' and _orig_size[0] is not None:
        orig_w,orig_h=_orig_size[0]
        out_size=max(orig_w,orig_h,1024)
        out=cv2.resize(img_rgb,(out_size,out_size),cv2.INTER_LANCZOS4)
        size_label=f"{out_size}×{out_size}"
    else:
        w,h=OUTPUT_FORMATS.get(fmt,(1024,1024))
        out=cv2.resize(img_rgb,(w,h),cv2.INTER_LANCZOS4)
        size_label=f"{w}×{h}"
    path='/tmp/id_v814.jpg'
    Image.fromarray(out).save(path,'JPEG',quality=quality,optimize=True,progressive=True,subsampling=0)
    size_kb=os.path.getsize(path)/1024
    files.download(path)
    set_status(f"✅ Saved {size_label} · {size_kb:.0f} KB · q={quality}","#2E7D32")


# ============================================================
# MASTER PIPELINE — combines modules per checkbox state
# ============================================================

def get_skin_mask_rgb(img_bgr, subject_mask_bool):
    """RGB skin-color heuristic (Peer et al.), restricted to `subject_mask_bool`
    so hair/clothing/background never get classified as skin."""
    b, g, r = cv2.split(img_bgr.astype(np.int32))
    mx = np.maximum(np.maximum(r, g), b)
    mn = np.minimum(np.minimum(r, g), b)
    rule = (r > 95) & (g > 40) & (b > 20) & ((mx - mn) > 15) & \
           (np.abs(r - g) > 15) & (r > g) & (r > b)
    skin = rule & subject_mask_bool
    skin_u8 = (skin.astype(np.uint8)) * 255
    skin_u8 = cv2.morphologyEx(skin_u8, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    return skin_u8 > 0


def balance_face_lighting(img_bgr, alpha, grad_strength=1.0, max_grad=120,
                           mild_blur_frac=0.30, mild_clip=(0.85, 1.20), mild_strength=0.4):
    """
    ★ NEW — OFF by default (settings['balance_lighting']).
    Flattens uneven directional lighting across the subject's skin (e.g. one
    cheek reading brighter than the other from a single-direction light or
    window) by fitting the dominant left/right + top/bottom brightness slope
    across SKIN pixels only (hair, clothing, and background never bias the
    fit, unlike a naive whole-image blur) and subtracting it out, followed
    by a mild large-scale cleanup pass for any remaining non-linear falloff
    (hot spots / corner shadow). Only the LAB L-channel (lightness) is
    touched — hue/skin tone (A/B channels) and all fine detail are left
    completely alone, since the correction is a smooth low-order fit, not
    a per-pixel operation.
    """
    h, w = img_bgr.shape[:2]
    subject = alpha > 0.5
    if subject.sum() < 500:
        return img_bgr  # nothing to balance (no subject / alpha off)

    skin = get_skin_mask_rgb(img_bgr, subject)
    if skin.sum() < 500:
        skin = subject  # fallback: use whole subject if skin detector finds too little

    lab = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2LAB).astype(np.float64)
    L, A, B = cv2.split(lab)

    ys, xs = np.indices((h, w))
    xs_s = xs[skin].astype(np.float64); ys_s = ys[skin].astype(np.float64); L_s = L[skin]

    # ── fit the linear lighting gradient using SKIN pixels only ──
    A_mat = np.column_stack([np.ones_like(xs_s), xs_s, ys_s])
    coef, *_ = np.linalg.lstsq(A_mat, L_s, rcond=None)
    _, b, c = coef
    xc, yc = xs_s.mean(), ys_s.mean()
    trend = b * (xs - xc) + c * (ys - yc)
    trend = np.clip(trend, -max_grad, max_grad)
    L1 = np.clip(L - grad_strength * trend, 0, 255)

    # ── mild large-scale cleanup for any remaining non-linear falloff ──
    mask_f = subject.astype(np.float32)
    mask_feather = cv2.GaussianBlur(mask_f, (0, 0), 5)
    sigma = max(w, h) * mild_blur_frac
    num = cv2.GaussianBlur(L1 * mask_f, (0, 0), sigma)
    den = cv2.GaussianBlur(mask_f, (0, 0), sigma) + 1e-4
    illum = num / den
    target = float((L1 * mask_f).sum() / (mask_f.sum() + 1e-4))
    correction = np.clip(target / (illum + 1e-3), mild_clip[0], mild_clip[1])
    correction = 1.0 + mild_strength * (correction - 1.0)
    L2 = np.clip(L1 * correction, 0, 255)

    L_out = L * (1 - mask_feather) + L2 * mask_feather
    lab_out = cv2.merge([L_out, A, B]).astype(np.uint8)
    return cv2.cvtColor(lab_out, cv2.COLOR_LAB2BGR)


def process_photo(img_bgr, settings, module_flags, ctx=None, wctx=None, path=None, peer_stats=None):
    """
    module_flags = {
        'face_crop'  : bool,
        'bg_removal' : bool,
        'beautify'   : bool,
    }

    ctx (optional, ★ v8.33) — legacy per-worker context dict.
        ctx['set_status']   : callable(msg, color) — no-op in batch
        ctx['last_metrics'] : dict
        ctx['rembg_cache']  : dict

    wctx (optional, ★ v8.34) — WorkerContext with per-worker model instances.
        When provided, uses wctx.face_app, wctx.face_mesh, wctx.cv_net,
        wctx.session_std, wctx.session_hum instead of shared globals.
        Eliminates the remaining thread-safety concerns from v8.33.

    path (optional, ★ v8.48) — source file path, forwarded to
        auto_analyze_beautify_levels() → estimate_preprocessing_signals()
        so it can read the EXIF Software tag. None for in-memory-only
        images (e.g. the interactive UI upload) — EXIF check is simply
        skipped, the other three already-beautified signals still run.

    peer_stats (optional, ★ v8.48) — batch pre-pass stats from
        auto_process_folder(), forwarded the same way, so the
        already-beautified check is scored relative to this photo's batch.
    """
    SIZE = 1024
    do_crop   = module_flags.get('face_crop',  True)
    do_bg     = module_flags.get('bg_removal', True)
    do_beauty = module_flags.get('beautify',   True)

    _diag_start(path)   # ★ v8.60 NEW — per-photo diagnostic log, see _diag()/_diag_flush() below
    _diag('photo', path=str(path))

    # Resolve status function and caches from ctx or globals
    _set_status   = ctx['set_status']   if ctx is not None else set_status
    _local_cache  = ctx.get('rembg_cache', None) if ctx is not None else None

    # Resolve per-worker sessions (v8.34)
    _sess_std = wctx.session_std if wctx is not None else None
    _sess_hum = wctx.session_hum if wctx is not None else None
    # Resolve per-worker face_mesh (v8.34)
    _face_mesh_inst = wctx.face_mesh if wctx is not None else _face_mesh

    _set_status("🔄 Processing…","#1565C0")
    t0 = time.time()

    # ★ v8.41 FIX (root cause of "image shrunk/blurry" bug):
    # `work` used to be hard-capped at 1600px on the long side, and THAT
    # capped copy was what actually got cropped in Module 1. An ID-photo
    # crop only keeps a tight region around the head — often well under
    # half the original frame — so cropping out of an already-1600px-capped
    # photo and then resizing that small crop back UP to the SIZE×SIZE
    # (1024) output canvas was a genuine upscale. Lanczos can't invent
    # detail that the 1600px cap already threw away, so every output came
    # out softer than the original photo actually allowed — worse the
    # higher-resolution the source photo was (12MP+ phone photos hit this
    # hardest, since the face crop region ends up smallest relative to the
    # 1600px-capped frame).
    #
    # Fix: `work` now stays at the photo's FULL original resolution and is
    # what Module 1 actually crops from. A separate, deliberately small
    # `det_img` is used only to RUN the face detector / landmark pass —
    # detection accuracy doesn't need full resolution and benefits from the
    # speed — and its detected bbox/keypoints are rescaled back into work's
    # full-resolution coordinate space immediately after, so the crop pixels
    # always come from the original, undegraded photo.
    work = img_bgr.copy()
    h, w = work.shape[:2]
    det_img, det_sc = work, 1.0
    if max(h, w) > 1600:
        det_sc  = 1600 / max(h, w)
        det_img = cv2.resize(work, (int(w*det_sc), int(h*det_sc)), cv2.INTER_AREA)

    # Mediapipe landmarks (used by beautify) — uses per-worker instance if available
    landmarks = None
    if MEDIAPIPE_AVAILABLE and _face_mesh_inst:
        res=_face_mesh_inst.process(cv2.cvtColor(det_img,cv2.COLOR_BGR2RGB))
        if res.multi_face_landmarks: landmarks=res.multi_face_landmarks[0]

    # ── MODULE 1: FACE CROP ───────────────────────────────────
    # Runs on original working image (no beautification applied yet)
    if do_crop:
        _set_status("✂️ Detecting & cropping face…","#1565C0")
        faces = get_faces(det_img, wctx=wctx)
        if not faces:
            _set_status("⚠️ No face detected — showing full image","#E65100")
            img_out = cv2.resize(work,(SIZE,SIZE),cv2.INTER_LANCZOS4)
        else:
            face = max(faces, key=lambda f:(f.bbox[2]-f.bbox[0])*(f.bbox[3]-f.bbox[1]))
            # Rescale detector output from det_img space back to full-res work space
            if det_sc != 1.0:
                inv = 1.0 / det_sc
                face.bbox = np.asarray(face.bbox, dtype=np.float32) * inv
                if getattr(face, 'kps', None) is not None:
                    face.kps = np.asarray(face.kps, dtype=np.float32) * inv
            compute_face_metrics(work, face, landmarks, ctx=ctx)
            cropped, _ = apply_face_crop(work, face, settings, SIZE)
            img_out = cropped
    else:
        img_out = cv2.resize(work,(SIZE,SIZE),cv2.INTER_LANCZOS4)

    # ★ v8.64 FIX: counteract the "plastic doll" flat-skin look that comes
    # from upscaling a small/low-detail face crop up to SIZE×SIZE with pure
    # interpolation (see restore_texture_grain() docstring for root cause).
    # Runs here — right after the crop, before beautify — so it applies
    # independent of the smooth_skin slider and isn't undone by later steps.
    img_out = restore_texture_grain(img_out, wctx=wctx)

    # ── MODULE 2: BG REMOVAL ──────────────────────────────────
    # Pure rembg — no colour changes, original colours preserved exactly
    alpha = None
    if do_bg and REMBG_AVAILABLE:
        _set_status("🎭 Removing background…","#1565C0")
        bg_col = settings.get('bg_color','#FFFFFF')
        decon  = settings.get('decontaminate', True)

        # ★ v8.16 AUTO PADDING
        if settings.get('auto_padding', True):
            pad_top = 0.05
        else:
            pad_top = settings.get('pad_top', FRAME_PAD_TOP)

        pad_bottom = settings.get('pad_bottom', FRAME_PAD_BOTTOM)
        pad_left   = settings.get('pad_left',   FRAME_PAD_SIDE)
        pad_right  = settings.get('pad_right',  FRAME_PAD_SIDE)
        align      = settings.get('align',      FRAME_ALIGN)
        human_first = settings.get('human_first', True)
        result_rgb, alpha, _, _ = apply_bg_removal(
            img_out, headroom=0.10, bg_color=bg_col, decontaminate=decon, SIZE=SIZE,
            pad_top=pad_top, pad_bottom=pad_bottom,
            pad_left=pad_left, pad_right=pad_right,
            align=align, human_first=human_first,
            local_cache=_local_cache,
            session_std_inst=_sess_std,
            session_hum_inst=_sess_hum)
    else:
        result_rgb = cv2.cvtColor(img_out, cv2.COLOR_BGR2RGB)
        alpha = np.ones((SIZE,SIZE), dtype=np.float32)

    # ── MODULE 3: BEAUTIFY ────────────────────────────────────
    if do_beauty:
        _set_status("✨ Applying beautification…","#6A1B9A")
        img_beauty = cv2.cvtColor(result_rgb, cv2.COLOR_RGB2BGR)
        lm_beauty = None
        if MEDIAPIPE_AVAILABLE and _face_mesh_inst:
            _res = _face_mesh_inst.process(cv2.cvtColor(img_beauty, cv2.COLOR_BGR2RGB))
            if _res.multi_face_landmarks: lm_beauty = _res.multi_face_landmarks[0]
        # ★ v8.36: sample background from the ORIGINAL pre-crop image (work),
        # not from img_out. After BG removal, img_out's border is white — sampling
        # it would give a nearly neutral color, OR if the crop is tight, the border
        # is a narrow sliver of wall that may be missampled. `work` always contains
        # the real undisturbed wall color at the image edges.
        # ★ v8.38: ring increased 6 → 20 for a more robust median sample.
        # A 6-pixel ring on a 1024px crop is only ~0.6% of width — easily dominated
        # by a single stray pixel. 20px gives a much cleaner wall color estimate.
        real_bg_bgr = sample_border_color(work, ring=20)
        bg_ref_bgr = real_bg_bgr

        # ★ v8.44 NEW — AUTO-BALANCE PER PHOTO (default ON).
        # Instead of applying the same fixed Enhance/Exposure/Color Temp/
        # Sharpness/Skin slider values to every photo, measure THIS photo's
        # own skin brightness, colour cast, contrast, and texture and
        # recompute those 5 levels from scratch — so each photo in a batch
        # gets its own independently-calibrated correction with zero manual
        # tuning. Crop/BG/output settings are untouched; only the beautify
        # parameters are overridden. Falls back to the slider values when
        # settings['auto_balance'] is explicitly turned off.
        beauty_settings = settings
        if settings.get('auto_balance', True):
            auto_levels = auto_analyze_beautify_levels(
                img_beauty, lm_beauty, path=path, peer_stats=peer_stats, wctx=wctx)
            _diag('auto_balance', enhance=auto_levels['enhance'], exposure=auto_levels['exposure'],
                  color_temp_lv=auto_levels['color_temp_lv'], sharpness_lv=auto_levels['sharpness_lv'],
                  skin_lv=auto_levels['skin_lv'])
            _diag('auto_balance_debug', **auto_levels.get('_debug', {}))
            _diag('already_beautified_check', **auto_levels.get('_preprocessing', {}))
            auto_computed = compute_settings_from_sliders(
                enhance=auto_levels['enhance'],
                exposure=auto_levels['exposure'],
                color_temp_lv=auto_levels['color_temp_lv'],
                sharpness_lv=auto_levels['sharpness_lv'],
                skin_lv=auto_levels['skin_lv'],
                color_grade=settings.get('color_grade', 'natural'),
                quality=settings.get('quality', 95))
            beauty_settings = dict(settings)       # keep crop/bg/output keys
            beauty_settings.update(auto_computed)  # override beautify params only
            if ctx is not None:
                ctx['last_auto_levels'] = auto_levels
            else:
                global _last_auto_levels
                _last_auto_levels = auto_levels

        img_beauty = apply_beautification(img_beauty, lm_beauty, beauty_settings, bg_color_bgr=bg_ref_bgr, wctx=wctx)
        result_rgb = cv2.cvtColor(img_beauty, cv2.COLOR_BGR2RGB)

    # ── MODULE 3.5: FACE LIGHTING BALANCE ─────────────────────
    # ★ NEW — OFF by default. When enabled, evens out uneven directional
    # lighting across the face (e.g. one cheek brighter than the other)
    # without touching skin tone/hue or fine detail. See
    # balance_face_lighting() for how the correction works.
    if settings.get('balance_lighting', False):
        _set_status("💡 Balancing face lighting…","#F9A825")
        img_lit = cv2.cvtColor(result_rgb, cv2.COLOR_RGB2BGR)
        img_lit = balance_face_lighting(img_lit, alpha)
        result_rgb = cv2.cvtColor(img_lit, cv2.COLOR_BGR2RGB)

    # ── Background compositing (shadow + gradient) ────────────
    grad = make_gradient_bg(SIZE, settings.get('gradient_preset','None'))
    if grad is not None:
        canvas = grad.astype(np.float32)
    else:
        bg_rgb = hex_to_rgb(settings.get('bg_color','#FFFFFF'))
        canvas = np.full((SIZE,SIZE,3), bg_rgb, dtype=np.float32)

    sh_col  = settings.get('shadow_color','#222222')
    sh_soft = settings.get('shadow_soft', 51)
    sh_dist = settings.get('shadow_dist', 15)

    # ★ NEW: drop shadow is OFF by default — composite_shadow() only runs
    # when the user explicitly enables it via settings['enable_shadow'].
    if do_bg and alpha is not None and settings.get('enable_shadow', False):
        result_rgb = composite_shadow(canvas, result_rgb, alpha, sh_col, sh_soft, sh_dist)
    else:
        result_rgb = np.clip(result_rgb,0,255).astype(np.uint8)

    elapsed = time.time()-t0
    _set_status(f"✅ Done in {elapsed:.1f}s","#2E7D32")
    _diag('timing', elapsed_s=round(elapsed, 1))
    _diag_flush()   # ★ v8.60 — prints + saves the full per-step log for this photo
    return result_rgb


# ============================================================
# ★ v8.45 NEW — FULLY AUTONOMOUS MODE (no UI, no toggles)
# ============================================================
#
# Everything below is a standalone, importable API for using the
# pipeline as an AI/ML-driven service: give it an image (or a folder of
# images) and get back a fully processed ID photo. Every correction is
# decided from the image itself — there is no checkbox to tick, no
# slider to drag, and nothing to review per photo:
#
#   • straighten          → measures this photo's actual head tilt;
#                            already level -> no-op
#   • balance_lighting    → fits this photo's actual brightness slope
#                            across skin pixels; already even -> no-op
#   • auto_padding        → picks crop tightness from this photo's
#                            measured face size
#   • auto_wb             → measures this photo's colour cast against
#                            its own sampled wall colour; skips if the
#                            cast is negligible
#   • auto_balance (v8.44)→ recomputes Enhance/Exposure/Color Temp/
#                            Sharpness/Skin from THIS photo's own skin
#                            brightness, colour cast, contrast, and
#                            texture — never a value copied from
#                            another photo in the batch
#
# The interactive UI further below (create_ui()) is untouched and still
# available for manual/per-photo control — this section is a separate,
# code-only entry point for scripted/batch use.

def auto_configure_settings(overrides=None):
    """
    Returns one settings dict with every self-adaptive correction turned
    on (see module docstring above for what each one measures). Pass
    `overrides` to still pin specific keys — e.g. {'bg_color': '#1565C0'}
    for an agency that requires a blue backdrop — without losing
    automation on everything else.
    """
    settings = compute_settings_from_sliders(
        enhance=5.0, exposure=0.0, color_temp_lv=0.0, sharpness_lv=5.0, skin_lv=5.0,
        color_grade='natural', quality=90)
    # ^ placeholder beautify values only — process_photo() overwrites all
    #   of these per-photo via auto_analyze_beautify_levels() because
    #   settings['auto_balance']=True below. They're computed here just
    #   so the dict already has every key the pipeline expects.
    settings.update(dict(
        mode='manual', padding=CROP_PADDING, headroom=0.10,
        straighten=True,                 # auto — see module docstring
        balance_lighting=True,           # auto — see module docstring
        auto_padding=True, auto_pad_min=AUTO_PADDING_MIN, auto_pad_max=AUTO_PADDING_MAX,
        align=FRAME_ALIGN, pad_top=FRAME_PAD_TOP, pad_bottom=FRAME_PAD_BOTTOM,
        pad_left=FRAME_PAD_SIDE, pad_right=FRAME_PAD_SIDE,
        bg_color='#FFFFFF', shadow_color='#222222',
        gradient_preset='None', glow=40, enable_shadow=False,
        shadow_soft=51, shadow_dist=15,
        decontaminate=True, human_first=True,
        auto_wb=True, auto_wb_strength=0.85,   # ★ v8.46: 0.6→0.85 — stronger colour-cast correction
        fix_bg_spill_on_skin=False,      # stays off — v8.41: unmeasured guesswork, root cause of past colour bugs
        auto_balance=True,               # auto — see module docstring
        quality=90,
    ))
    if overrides:
        settings.update(overrides)
    return settings


def auto_process_image(img_bgr, overrides=None, wctx=None, ctx=None, path=None, peer_stats=None):
    """
    Single call, zero toggles: pass a BGR image (cv2.imread / cv2.imdecode)
    in, get back a fully processed uint8 RGB 1024×1024 ID photo. Every
    correction is decided from THIS image alone — call it in a loop (or
    via auto_process_folder below) over any number of images and each
    one gets its own independent treatment, never a value reused from
    a previous photo.

    path (optional, ★ v8.48) — source file path. Forwarded so the
        already-beautified check can read the photo's EXIF Software tag;
        auto_process_folder() supplies this automatically.
    peer_stats (optional, ★ v8.48) — batch pre-pass stats, also forwarded
        automatically by auto_process_folder(). Leave as None for one-off
        single-image calls; the already-beautified check falls back to
        absolute thresholds instead of batch-relative ones.
    """
    settings = auto_configure_settings(overrides)
    module_flags = dict(face_crop=True, bg_removal=True, beautify=True)
    return process_photo(img_bgr, settings, module_flags, ctx=ctx, wctx=wctx,
                          path=path, peer_stats=peer_stats)


def auto_save_jpeg(img_rgb, out_path, quality=90):
    """
    Encode + write an RGB array to disk as a 4:4:4 JPEG (v8.42 fix — no
    chroma-subsampling colour bleed). Independent of the Colab-only
    save_and_download() UI helper, so it also works in a plain script.
    """
    Image.fromarray(img_rgb).save(out_path, 'JPEG', quality=quality,
                                   optimize=True, progressive=True, subsampling=0)
    return out_path


def _compute_peer_group_stats(input_dir, files_in, sample_cap=250):
    """
    ★ v8.48 NEW — batch-level pre-pass. Runs BEFORE any real processing
    starts: does one cheap pass over the (or a random sample of up to
    `sample_cap`, on very large batches, for speed) photos in this batch,
    measuring each one's sensor-noise floor and a skin-region-proxy
    smoothness (whole-frame proxy — landmarks aren't run in this pre-pass,
    so it uses the same centre-frame box `auto_analyze_beautify_levels()`
    falls back to when it has no face), plus whether its EXIF Software
    tag matches a known retouch app.

    Those per-photo numbers are reduced to robust batch-wide medians/MADs
    and returned as `peer_stats`, which downstream estimate_preprocessing_
    signals() calls use as "normal for this batch" instead of fixed
    absolute thresholds — so the already-beautified check adapts to e.g. a
    folder that's uniformly studio-shot RAW-quality photos (nothing gets
    over-flagged for merely being smooth) as well as a folder where every
    photo was already run through a phone beauty mode (nothing slips under
    a bar tuned for typical untouched sensor noise).

    Returns None if no photo in the sample could be decoded (caller falls
    back to estimate_preprocessing_signals()'s own absolute thresholds).
    """
    rng = np.random.RandomState(0)
    sample = files_in if len(files_in) <= sample_cap else \
        list(rng.choice(files_in, sample_cap, replace=False))

    noise_vals, lap_vals, exif_hits, n_read = [], [], 0, 0
    for fname in sample:
        fpath = os.path.join(input_dir, fname)
        img = cv2.imread(fpath)
        if img is None:
            continue
        n_read += 1
        small = cv2.resize(img, (256, 256), interpolation=cv2.INTER_AREA) \
            if max(img.shape[:2]) > 256 else img
        gray = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY)
        h, w = gray.shape[:2]
        center = gray[int(h*0.25):int(h*0.75), int(w*0.25):int(w*0.75)]
        hp = center.astype(np.float32) - cv2.medianBlur(center, 5).astype(np.float32)
        noise_vals.append(float(hp.std()))
        lap_vals.append(float(cv2.Laplacian(center, cv2.CV_64F).var()))
        try:
            with Image.open(fpath) as pim:
                exif = pim.getexif()
                sw = ({ExifTags.TAGS.get(k, k): v for k, v in exif.items()}.get('Software')
                      if exif else None)
                if sw and any(app in str(sw).lower() for app in _BEAUTY_APP_SIGNATURES):
                    exif_hits += 1
        except Exception:
            pass

    if not noise_vals:
        return None

    noise_arr = np.array(noise_vals)
    lap_arr   = np.array(lap_vals)
    noise_med = float(np.median(noise_arr))
    lap_med   = float(np.median(lap_arr))
    noise_mad = float(np.median(np.abs(noise_arr - noise_med))) or 1e-3
    lap_mad   = float(np.median(np.abs(lap_arr - lap_med))) or 1e-3

    return dict(
        noise_median=noise_med, noise_mad=noise_mad,
        lap_median=lap_med, lap_mad=lap_mad,
        exif_beauty_frac=round(exif_hits / n_read, 3) if n_read else 0.0,
        n_sampled=n_read,
    )



# ============================================================
# ★ v8.56 NEW — AI PERCEPTUAL QUALITY ASSESSMENT (MANIQA)
#   (learned no-reference IQA — quality-gate signal only, NEVER changes
#    how a photo is processed)
# ============================================================
#
# WHY: _quality_gate_flags() (below) already flags exposure/noise
# outliers from hand-computed signals (mean skin L, Laplacian variance,
# noise MAD vs. batch baseline). Those catch specific, NAMED problems
# but say nothing about overall perceived quality — a photo can pass
# every individual threshold and still look subtly worse (soft focus,
# odd artifacts, compression mush) than the rest of the batch. MANIQA
# is a published no-reference image-quality-assessment network (a
# dual-branch Vision Transformer with channel + patch-wise attention,
# trained on human quality ratings) so it catches exactly that "looks
# off but no single metric explains why" case that hand-tuned
# thresholds can't.
#
# HOW: loaded through pyiqa (chaofengc/IQA-PyTorch) — since (unlike
# Zero-DCE++/SCI/BiSeNet above) this is a read-only SCORING model —
# nothing here needs to inspect or modify its internals. A single
# forward pass on a resized copy of the frame (longest side capped at
# IQA_RESIZE_LONG_SIDE — this is a quality-perception net, not a
# detail-recovery net, so full resolution buys nothing).
#
# ★ v8.64: HyperIQA swapped out for MANIQA (pyiqa metric name 'maniqa',
# default weights trained on KADID-10k; 'maniqa-koniq'/'maniqa-pipal'
# variants also available via IQA_METRIC_NAMES if a different training
# set is preferred). MUSIQ remains dropped (v8.58) — not part of this
# change, only HyperIQA -> MANIQA. IQA_METRIC_NAMES/_IQA_NORM_RANGE are
# still keyed dicts/tuples (not hardcoded to one metric) so swapping in
# yet another pyiqa model later, or running more than one side by side,
# is still a one-line change. Both HyperIQA and MANIQA are natively
# ~0-1 "higher is better" scores, so AI_QUALITY_FLOOR's calibration
# carries over directly — but they're trained on different datasets
# (HyperIQA: mainly LIVE Challenge/KonIQ-10k; MANIQA default: KADID-10k,
# a synthetic-distortion set) so their score DISTRIBUTIONS on real
# photos won't match exactly. Worth re-checking AI_QUALITY_FLOOR against
# a batch of your own photos rather than assuming 0.35 is still the
# right cut line. (Note also: every pyiqa metric exposes `.lower_better`
# — False for both of these — so a future swap to a lower-is-better
# metric, e.g. a NIQE/BRISQUE-style one, would need the normalisation
# below inverted; not needed here, just flagging it for next time.)
#
# SCOPE: purely advisory, exactly like the v8.49 quality-gate flags it
# extends — never changes a pixel, never changes beautify strength,
# only adds/withholds a flag string in the run summary. Runs ONCE per
# photo inside auto_analyze_beautify_levels(), not per beautify step.
# Set AI_QUALITY_GATE_ENABLED = False (or simply don't pip install
# pyiqa) to skip this entirely for batches where the extra per-photo
# CPU cost isn't worth it — everything else in the pipeline is
# unaffected either way, same as ZERO_DCE_AVAILABLE/SCI_AVAILABLE
# being False just means those branches never fire.
#
# LICENSE NOTE: pyiqa's own toolbox license is PolyForm Noncommercial
# 1.0.0 + NTU S-Lab License (non-commercial) — same caveat category as
# CodeFormer. Fine for internal QA/research use; check before shipping
# in a paid product, same as the other research-licensed pieces
# already flagged elsewhere in this file. MANIQA's own released weights
# are for research/non-commercial use too — same category, not a new
# restriction introduced by this swap.
# ============================================================

AI_QUALITY_GATE_ENABLED = True   # master off-switch — flip False to skip MANIQA entirely
IQA_AVAILABLE           = False
_iqa_metrics            = {}     # name -> pyiqa metric instance, lazy-built, module-level (single-worker path)
_iqa_device             = None
IQA_METRIC_NAMES        = ('maniqa',)   # ★ v8.64: HyperIQA swapped out for MANIQA (MUSIQ stays dropped, v8.58)
IQA_RESIZE_LONG_SIDE    = 384    # quality-perception nets don't need full-res input

try:
    import pyiqa
    IQA_AVAILABLE = True
except ImportError:
    IQA_AVAILABLE = False
    print("⚠️  pip install pyiqa   (needed for MANIQA quality-gate scoring)")


def load_iqa_metrics(wctx=None):
    """
    Lazily builds (first call only) the pyiqa metric object(s) named in
    IQA_METRIC_NAMES (MANIQA only as of v8.64) and caches them — in
    wctx.iqa_metrics if a WorkerContext is given (shared-instance
    convention, same as load_zero_dce()/load_sci()), otherwise in the
    module-level _iqa_metrics dict for the single-photo path. Returns
    True/False; never raises — a failed individual metric is simply
    left out of the dict rather than aborting the others.
    """
    global _iqa_device
    if not IQA_AVAILABLE:
        return False
    target = (wctx.iqa_metrics if (wctx is not None and getattr(wctx, 'iqa_metrics', None) is not None)
              else _iqa_metrics)
    if all(name in target for name in IQA_METRIC_NAMES):
        return True
    if _iqa_device is None:
        _iqa_device = 'cuda' if (ZERO_DCE_AVAILABLE and torch.cuda.is_available()) else 'cpu'
    for name in IQA_METRIC_NAMES:
        if name in target:
            continue
        try:
            target[name] = pyiqa.create_metric(name, device=_iqa_device)
            print(f"✅  {name.upper()} loaded ({_iqa_device}) — AI perceptual quality-gate signal active")
        except Exception as e:
            print(f"⚠️  IQA metric '{name}' unavailable ({e}) — skipped, other metrics unaffected")
    if wctx is None:
        _iqa_metrics.update(target)
    return len(target) > 0


# Rough 0..1 normalisation so the score can feed the same "average" gate
# logic as before (kept as a dict/tuple pair rather than a hardcoded
# single value so re-adding HyperIQA/MUSIQ, or swapping in another pyiqa
# model, stays a one-line change) — NOT a recalibration of the
# published score itself (still reported as-is in compute_iqa_scores()'s
# return dict too), just a common 0..1 axis for the gate threshold.
# Used only as a FALLBACK now (★ v8.64) — compute_iqa_scores() prefers
# reading each metric's own `.score_range` (a real pyiqa attribute, see
# https://github.com/chaofengc/IQA-PyTorch/blob/main/docs/ModelCard.md)
# at runtime, so this dict only matters for pyiqa versions/metrics where
# that attribute is missing or unbounded.
#   HyperIQA  ~0-1, higher = better
#   MANIQA    ~0-1, higher = better (KADID-10k default weights)
_IQA_NORM_RANGE = {'hyperiqa': (0.0, 1.0), 'maniqa': (0.0, 1.0)}


def _parse_score_range(score_range):
    """
    ★ v8.65 FIX — best-effort parse of a pyiqa metric's .score_range into
    a (lo, hi) float pair. Real-world evidence (an actual run's
    diagnostic log): `lo, hi = metric.score_range` raised "too many
    values to unpack (expected 2)" — pyiqa returns/formats this as a
    display string for its ModelCard docs (e.g. "~[0, 1]"), not a clean
    2-tuple, at least for some metrics/versions. Handles a real
    (lo, hi) tuple/list AND a "~[lo, hi]"-style string; returns
    (None, None) — never raises — for anything else, so the caller can
    fall back to a hardcoded default instead of guessing wrong.
    """
    if score_range is None:
        return None, None
    if isinstance(score_range, (tuple, list)) and len(score_range) == 2:
        try:
            return float(score_range[0]), float(score_range[1])
        except (TypeError, ValueError):
            return None, None
    if isinstance(score_range, str):
        nums = re.findall(r'-?\d+\.?\d*', score_range)
        if len(nums) >= 2:
            try:
                return float(nums[0]), float(nums[1])
            except ValueError:
                return None, None
    return None, None


def compute_iqa_scores(img_bgr, wctx=None):
    """
    Runs MANIQA on a resized copy of img_bgr and returns
    dict(maniqa=.., ai_quality_score=..) — the latter is the
    0..1-normalised score (kept as an "average" so re-adding more
    metrics later doesn't change downstream code). Returns {} (no-op)
    if pyiqa isn't available or the metric fails to load — callers
    already treat a missing key as "no signal" rather than a hard
    failure, exactly like every other optional model in this file.

    ★ v8.65 FIX: scoring and normalisation are now in SEPARATE
    try/excepts. Previously both lived in one try block, so a bad
    metric.score_range value (see _parse_score_range above) raised
    partway through — after `scores[name] = round(val, 4)` had already
    run. That (a) printed a misleading "scoring failed" warning for a
    photo that scored just fine, and (b) meant `ai_quality_score` never
    got computed, on every single photo, ever — the quality gate this
    whole section exists for was silently a no-op. A real run's
    diagnostic log showed exactly this: `maniqa=0.3278` present in the
    debug dict, no ai_quality_score, plus the scary warning.
    """
    if not IQA_AVAILABLE or not load_iqa_metrics(wctx=wctx):
        return {}
    metrics = (wctx.iqa_metrics if (wctx is not None and getattr(wctx, 'iqa_metrics', None) is not None)
               else _iqa_metrics)
    if not metrics:
        return {}

    h, w = img_bgr.shape[:2]
    scale = IQA_RESIZE_LONG_SIDE / float(max(h, w))
    small = (cv2.resize(img_bgr, (max(1, int(w * scale)), max(1, int(h * scale))),
                         interpolation=cv2.INTER_AREA) if scale < 1.0 else img_bgr)
    rgb = cv2.cvtColor(small, cv2.COLOR_BGR2RGB).astype(np.float32) / 255.0
    tensor = torch.from_numpy(rgb).permute(2, 0, 1).unsqueeze(0)

    scores, norm_scores = {}, []
    for name, metric in metrics.items():
        try:
            with torch.no_grad():
                val = float(metric(tensor.to(metric.device)).item())
            scores[name] = round(val, 4)
        except Exception as e:
            print(f"⚠️  {name} scoring failed ({e}) — skipped for this photo")
            continue

        # Normalisation is best-effort and MUST NOT be able to make a
        # perfectly good score look like a failure — any problem here
        # just falls back to the hardcoded default rather than raising.
        lo, hi = _parse_score_range(getattr(metric, 'score_range', None))
        if lo is None or hi is None or hi == lo:
            lo, hi = _IQA_NORM_RANGE.get(name, (0.0, 1.0))
        norm = (val - lo) / (hi - lo)
        if getattr(metric, 'lower_better', False):
            norm = 1.0 - norm
        norm_scores.append(float(np.clip(norm, 0.0, 1.0)))

    if norm_scores:
        scores['ai_quality_score'] = round(float(np.mean(norm_scores)), 3)
    return scores


# ── QUALITY-GATE THRESHOLDS (★ v8.49 NEW) ──────────────────────
# These do NOT change how a photo is processed — auto_analyze_beautify_
# levels() still runs its normal corrective formulas on every photo,
# clipped/saturated exactly as before. This is a separate, non-blocking
# flag pass: photos that hit these thresholds are still fully processed
# and saved, but also listed in the run summary so a human can pull them
# for manual review (stronger denoise, re-shoot, different exposure
# pipeline) instead of trusting the same auto-correction formulas that
# work fine for typical off-target photos to also fix extreme ones.
UNDEREXPOSED_L      = 60.0   # mean skin L below this = severely dark
OVEREXPOSED_L       = 230.0  # mean skin L above this = blown out
EXPOSURE_CAP_MARGIN = 0.05   # how close to ±3.5 counts as "pinned at the cap"
NOISE_Z_CEILING     = 3.0    # robust z-score above batch noise baseline
AI_QUALITY_FLOOR    = 0.35   # normalised (0-1) MANIQA score below this = flag (★ v8.56; MANIQA since v8.64, was HyperIQA — re-check this cut line against your own photos, see note above compute_iqa_scores())


def _quality_gate_flags(debug, preprocessing, peer_stats):
    """
    Looks at the metrics auto_analyze_beautify_levels()/estimate_
    preprocessing_signals() already computed for this photo and returns
    a list of short strings describing why it's an outlier worth a
    second look — empty list means nothing unusual. Pure read of
    already-computed numbers; does not re-measure or alter the image.
    """
    flags = []
    if not debug:
        return flags
    mean_L = debug.get('mean_L')
    if mean_L is not None:
        if mean_L < UNDEREXPOSED_L:
            flags.append(f"underexposed (mean skin L={mean_L:.0f}, floor={UNDEREXPOSED_L:.0f})")
        elif mean_L > OVEREXPOSED_L:
            flags.append(f"overexposed (mean skin L={mean_L:.0f}, ceiling={OVEREXPOSED_L:.0f})")

    # exposure formula is a hard clip at ±3.5 — pinned at the wall means
    # the correction wanted to push further than it was allowed to.
    exposure = debug.get('exposure')
    if exposure is not None and abs(abs(exposure) - 3.5) < EXPOSURE_CAP_MARGIN:
        flags.append(f"exposure correction pinned at cap ({exposure:+.1f})")

    # real sensor/ambient noise well above what's typical for this batch —
    # distinct from the "already-beautified" smoothness check, which
    # flags LOW noise; this flags HIGH noise (grainy low-light shots).
    if preprocessing and peer_stats and peer_stats.get('noise_mad', 0) > 1e-6:
        noise_std = preprocessing.get('noise_std')
        if noise_std is not None:
            z = (noise_std - peer_stats['noise_median']) / (peer_stats['noise_mad'] * 1.4826)
            if z > NOISE_Z_CEILING:
                flags.append(f"noise well above batch baseline (z={z:.1f})")

    # ★ v8.56 NEW (MANIQA since v8.64, was HyperIQA-only since v8.58) —
    # both are trained on real human quality ratings; when the
    # normalised score says a photo looks poor, it's worth a look even
    # if it passed every hand-tuned threshold above (soft focus,
    # compression mush, odd artifacts — things no single hand-computed
    # metric names directly). Purely additive: absent (pyiqa not
    # installed / AI_QUALITY_GATE_ENABLED False) means this check
    # silently contributes nothing.
    ai_score = debug.get('ai_quality_score') if debug else None
    if ai_score is not None and ai_score < AI_QUALITY_FLOOR:
        # Reads IQA_METRIC_NAMES rather than a hardcoded tuple, so this
        # detail string can't silently go stale the next time the
        # active metric(s) change (★ v8.64 — that's exactly what
        # happened to this line in the HyperIQA -> MANIQA swap).
        parts = [f"{k}={debug[k]}" for k in IQA_METRIC_NAMES if k in debug]
        detail = (", " + ", ".join(parts)) if parts else ""
        flags.append(f"low AI-perceptual quality (score={ai_score:.2f}, floor={AI_QUALITY_FLOOR:.2f}{detail})")

    return flags


def auto_process_folder(input_dir, output_dir, quality=90, workers=None,
                         extensions=('.jpg', '.jpeg', '.png', '.bmp', '.webp')):
    """
    Fully autonomous folder-to-folder batch run — no UI, no per-photo
    review. Every image in `input_dir` is run through auto_process_image()
    independently (its own straighten/lighting/white-balance/beautify
    calibration, per the module docstring above) and written to
    `output_dir` as a JPEG. Uses the same per-worker model pool the
    interactive batch button uses (init once, shared read-only ONNX
    weights, zero cross-photo state) for concurrency — pass workers=1 to
    force single-threaded.

    ★ v8.48: before any photo is processed, runs a lightweight batch-wide
    pre-pass (_compute_peer_group_stats) so every photo's already-
    beautified check is scored relative to its OWN batch's noise/texture
    baseline rather than one fixed absolute threshold for every batch.

    ★ v8.49 NEW: every photo is still fully auto-corrected and saved as
    before — nothing here changes the processing math — but each one is
    also checked against _quality_gate_flags() (severely under/over-
    exposed, exposure correction pinned at its cap, or noise well above
    this batch's own baseline). Flagged files are listed separately in
    the printed summary and in the returned `flagged` list, so extreme
    outliers can be pulled for manual review/re-shoot instead of quietly
    trusting the same formulas that work fine for typical photos.

    Returns (results, flagged):
      results  — list of (filename, success: bool, error_or_None) tuples,
                 same shape as before v8.49.
      flagged  — list of (filename, [flag_strings]) for photos that
                 tripped the quality gate. Empty list if none did.
    """
    os.makedirs(output_dir, exist_ok=True)
    files_in = sorted(f for f in os.listdir(input_dir)
                       if os.path.splitext(f)[1].lower() in extensions)
    if not files_in:
        print(f"⚠️  No images found in {input_dir}")
        return []

    print(f"🔍 Pre-pass: scanning {len(files_in)} photo(s) for batch-wide noise/texture baseline…")
    peer_stats = _compute_peer_group_stats(input_dir, files_in)
    if peer_stats:
        print(f"   baseline noise σ={peer_stats['noise_median']:.2f} · "
              f"texture proxy={peer_stats['lap_median']:.1f} · "
              f"{peer_stats['exif_beauty_frac']*100:.0f}% of sampled photos carry a known "
              f"retouch-app EXIF tag (n={peer_stats['n_sampled']})")
    else:
        print("   ⚠️  pre-pass couldn't decode any sample photo — already-beautified "
              "check will fall back to absolute thresholds per-photo")

    n_workers = workers or CONCURRENT_WORKERS
    init_sessions()
    if n_workers > 1:
        _ensure_worker_pool(n_workers)

    def _run_one(fname):
        path = os.path.join(input_dir, fname)
        try:
            img = cv2.imread(path)
            if img is None:
                return (fname, False, "could not decode image", [])
            wctx = _worker_ctx_pool.get() if (n_workers > 1 and _worker_ctx_pool is not None) else None
            ctx = {}
            try:
                out_rgb = auto_process_image(img, wctx=wctx, path=path, peer_stats=peer_stats, ctx=ctx)
            finally:
                if wctx is not None:
                    _worker_ctx_pool.put(wctx)
            base = os.path.splitext(fname)[0]
            auto_save_jpeg(out_rgb, os.path.join(output_dir, base + '.jpg'), quality=quality)

            # ★ v8.49: read the metrics auto_analyze_beautify_levels() already
            # computed for this photo (stashed in ctx by process_photo) and
            # check them against the quality-gate thresholds. Purely a report —
            # out_rgb above was already fully processed and saved either way.
            auto_levels = ctx.get('last_auto_levels') or {}
            gate_flags = _quality_gate_flags(
                auto_levels.get('_debug'), auto_levels.get('_preprocessing'), peer_stats)
            return (fname, True, None, gate_flags)
        except Exception:
            return (fname, False, traceback.format_exc(), [])

    results = []
    flagged = []
    if n_workers > 1:
        with ThreadPoolExecutor(max_workers=n_workers) as ex:
            for fname, ok, err, gate_flags in ex.map(_run_one, files_in):
                results.append((fname, ok, err))
                if gate_flags:
                    flagged.append((fname, gate_flags))
                tag = "  ⚠️  " + "; ".join(gate_flags) if gate_flags else ""
                print(f"{'✅' if ok else '❌'} {fname}" + (f" — {err.splitlines()[-1]}" if err else "") + tag)
    else:
        for fname in files_in:
            fname, ok, err, gate_flags = _run_one(fname)
            results.append((fname, ok, err))
            if gate_flags:
                flagged.append((fname, gate_flags))
            tag = "  ⚠️  " + "; ".join(gate_flags) if gate_flags else ""
            print(f"{'✅' if ok else '❌'} {fname}" + (f" — {err.splitlines()[-1]}" if err else "") + tag)

    n_ok = sum(1 for _, ok, _ in results if ok)
    print(f"\n🏁 Done — {n_ok}/{len(results)} succeeded → {output_dir}")
    if flagged:
        print(f"⚠️  {len(flagged)} photo(s) flagged by the quality gate for manual review "
              f"(still fully processed and saved — this is a review hint, not a rejection):")
        for fname, gate_flags in flagged:
            print(f"   • {fname}: {'; '.join(gate_flags)}")
    return results, flagged


# ============================================================
# UI
# ============================================================

def create_ui():
    global _status_html
    _status_html = HTML(value='<i style="font-size:11px;color:#999">Ready — upload a photo to begin</i>')

    # ── Module toggle checkboxes ──────────────────────────────
    CB = dict(layout=Layout(width='220px'))
    cb_crop    = Checkbox(value=True,  description='✂️ Face Crop',         **CB)
    cb_bg      = Checkbox(value=True,  description='🎭 BG Removal',         **CB)
    cb_beauty  = Checkbox(value=True,  description='✨ Beautification',      **CB)

    # ── Sliders ───────────────────────────────────────────────
    SL = dict(layout=Layout(width='360px'))
    w_enhance   = FloatSlider(value=5.0, min=0,   max=10,  step=0.1, description='✨ Enhance',    **SL)
    w_exposure  = FloatSlider(value=0.0, min=-5,  max=+5,  step=0.1, description='💡 Exposure',   **SL)
    w_colortemp = FloatSlider(value=0.0, min=-5,  max=+5,  step=0.1, description='🌡 Color Temp', **SL)
    w_sharpness = FloatSlider(value=5.0, min=0,   max=10,  step=0.1, description='🔍 Sharpness',  **SL)
    w_skin      = FloatSlider(value=5.0, min=0,   max=10,  step=0.1, description='🧴 Skin',       **SL)
    w_grade     = Dropdown(options=['natural','vivid','soft','warm'], value='natural', description='Grade',
                           layout=Layout(width='220px'))
    # ★ v8.45 — defaults ON: fits this photo's own left/right + top/bottom
    # brightness slope across skin pixels and only corrects what it
    # measures, so already-even lighting is untouched (see
    # auto_configure_settings() docstring).
    w_balance_light = Checkbox(value=True, description='💡 Balance Face Lighting',
                               layout=Layout(width='280px'))
    # ★ v8.44 NEW — ON by default. When enabled, the 5 sliders above are
    # ignored and recomputed per-photo from that photo's own skin
    # brightness/colour-cast/contrast/sharpness/texture — no manual tuning,
    # and every photo in a batch gets its own independent correction.
    w_auto_balance = Checkbox(value=True,
        description='🤖 Auto-Balance Per Photo (skin/lighting aware)',
        layout=Layout(width='340px'))

    # ── Crop options ──────────────────────────────────────────
    w_mode     = Dropdown(options=[('Manual','manual'),('Smart Scale','smart_scale'),('Strict','strict')],
                          value='manual',description='Crop Mode', layout=Layout(width='200px'))

    # ★ v8.16 — Auto Padding toggle (default ON). When ON, padding is
    # auto-computed (2.0–2.5) from face fill-ratio and the slider below
    # is ignored (shown disabled). When OFF, the manual slider applies.
    w_auto_padding = Checkbox(value=True, description='🤖 Auto Padding (2.0–2.5)',
                              layout=Layout(width='280px'))
    # ★ v8.45 — Straighten now defaults ON: it measures this photo's own
    # tilt and only rotates by that amount, so an already-level photo is
    # untouched (see auto_configure_settings() docstring). Still a
    # checkbox here for anyone who wants tilt left exactly as-shot.
    w_straighten = Checkbox(value=True, description='📐 Straighten Photo',
                            layout=Layout(width='280px'))
    w_padding  = FloatSlider(value=4.5, min=2.5, max=7.,   step=0.1,  description='Padding',
                             layout=Layout(width='320px'))
    w_headroom = FloatSlider(value=0.10,min=0.0,max=0.40, step=0.01, description='Headroom',
                             layout=Layout(width='320px'))

    # ── Placement / Padding ───────────────────────────────────
    SLP = dict(layout=Layout(width='310px'))
    w_align      = Dropdown(
        options=[('⬇ Bottom Center','bottom-center'),
                 ('⬛ Center','center'),
                 ('⬆ Top Center','top-center')],
        value='bottom-center', description='Align',
        layout=Layout(width='240px'))
    w_pad_top    = FloatSlider(value=0.05, min=0.0, max=0.40, step=0.01,
                               description='Pad Top',    **SLP)
    w_pad_bottom = FloatSlider(value=0.00, min=0.0, max=0.40, step=0.01,
                               description='Pad Bottom', **SLP)
    w_pad_left   = FloatSlider(value=0.05, min=0.0, max=0.30, step=0.01,
                               description='Pad Left',   **SLP)
    w_pad_right  = FloatSlider(value=0.05, min=0.0, max=0.30, step=0.01,
                               description='Pad Right',  **SLP)

    # ── Background options ────────────────────────────────────
    w_bg_col   = ColorPicker(value='#FFFFFF',description='Background')
    w_sh_col   = ColorPicker(value='#222222',description='Shadow')
    w_gradient = Dropdown(options=list(GRADIENT_PRESETS.keys()),value='None',
                          description='Gradient',layout=Layout(width='250px'))
    # ★ NEW: Drop shadow is OFF by default — enable explicitly to add it.
    w_shadow   = Checkbox(value=False, description='🌗 Drop Shadow', layout=Layout(width='280px'))
    w_glow     = IntSlider(value=40, min=0,  max=100,             description='Glow',     layout=Layout(width='300px'))
    w_sh_soft  = IntSlider(value=51, min=1,  max=101, step=2,     description='Shdw Soft',layout=Layout(width='300px'))
    w_sh_dist  = IntSlider(value=15, min=0,  max=50,              description='Shdw Dist',layout=Layout(width='300px'))
    w_decon    = Checkbox(value=True, description='✂ Clean Hair Edges')
    w_human_first = Checkbox(value=True, description='👤 Human Model First (better hair/edges)')
    w_auto_wb  = Checkbox(value=True, description='⚪ Auto White Balance (fix fluorescent cast)')
    w_auto_wb_strength = FloatSlider(value=0.85, min=0.0, max=1.0, step=0.05,
                                      description='WB Strength', layout=Layout(width='300px'))
    w_fix_spill = Checkbox(value=False, description='🩹 Guess-Fix Skin Spill (heuristic, off=safer)')

    # ── Output ────────────────────────────────────────────────
    w_out_fmt  = Dropdown(options=list(OUTPUT_FORMATS.keys()),value='1024×1024 (Standard)',
                          description='Format',layout=Layout(width='280px'))
    w_quality  = IntSlider(value=95,min=60,max=100,description='JPEG Quality',layout=Layout(width='300px'))

    out_preview = Output(layout=Layout(width='520px',height='540px'))
    out_metrics = HTML(value='<i style="color:#999;font-size:11px">Metrics will appear after processing</i>')
    out_comply  = Output()

    cur_img=[None]; orig_img=[None]

    def get_settings():
        s = compute_settings_from_sliders(
            enhance=w_enhance.value, exposure=w_exposure.value,
            color_temp_lv=w_colortemp.value, sharpness_lv=w_sharpness.value,
            skin_lv=w_skin.value, color_grade=w_grade.value, quality=w_quality.value)
        s.update(dict(
            mode=w_mode.value, padding=w_padding.value, headroom=0.10,
            straighten=w_straighten.value,              # ★ NEW (default OFF)
            balance_lighting=w_balance_light.value,      # ★ NEW (default OFF)
            auto_padding=w_auto_padding.value,          # ★ v8.16 NEW
            auto_pad_min=AUTO_PADDING_MIN,               # ★ v8.16 NEW
            auto_pad_max=AUTO_PADDING_MAX,               # ★ v8.16 NEW
            align=w_align.value,
            pad_top=w_pad_top.value, pad_bottom=w_pad_bottom.value,
            pad_left=w_pad_left.value, pad_right=w_pad_right.value,
            bg_color=w_bg_col.value, shadow_color=w_sh_col.value,
            gradient_preset=w_gradient.value, glow=w_glow.value,
            enable_shadow=w_shadow.value,               # ★ NEW (default OFF)
            shadow_soft=w_sh_soft.value, shadow_dist=w_sh_dist.value,
            decontaminate=w_decon.value,
            human_first=w_human_first.value,            # ★ NEW
            auto_wb=w_auto_wb.value,                     # ★ NEW
            auto_wb_strength=w_auto_wb_strength.value,    # ★ NEW
            fix_bg_spill_on_skin=w_fix_spill.value,       # ★ v8.41 NEW (default OFF)
            auto_balance=w_auto_balance.value,            # ★ v8.44 NEW (default ON)
        ))
        return s

    def get_module_flags():
        return dict(
            face_crop  = cb_crop.value,
            bg_removal = cb_bg.value,
            beautify   = cb_beauty.value,
        )

    def refresh_metrics():
        m = _last_metrics
        if not m: return
        col='#2E7D32' if '✅' in m.get('alert','') else '#E65100'
        auto_html = ''
        if w_auto_balance.value and _last_auto_levels:
            al = _last_auto_levels
            auto_html = (
                f"<div style='padding:6px 8px;background:#F3E5F5;border-radius:6px;"
                f"font-size:11px;border-left:4px solid #6A1B9A;margin-top:6px'>"
                f"<b>🤖 Auto-Balance (this photo)</b><br>"
                f"Enhance <b>{al.get('enhance','—')}</b>  |  Exposure <b>{al.get('exposure','—')}</b>  |  "
                f"Color Temp <b>{al.get('color_temp_lv','—')}</b>  |  Sharpness <b>{al.get('sharpness_lv','—')}</b>  |  "
                f"Skin <b>{al.get('skin_lv','—')}</b></div>"
            )
        out_metrics.value=(
            f"<div style='padding:8px;background:#fafafa;border-radius:6px;"
            f"font-size:11px;border-left:4px solid {col};margin-top:4px'>"
            f"<b>📊 Face Metrics</b> &nbsp;<span style='color:{col}'>{m.get('alert','')}</span><br>"
            f"Tilt <b>{m.get('tilt','—')}</b>  |  Brightness <b>{m.get('brightness','—')}</b>  |  "
            f"Symmetry <b>{m.get('symmetry','—')}</b>  |  Quality <b>{m.get('quality','—')}</b></div>"
            + auto_html
        )

    def update(_=None):
        if cur_img[0] is None: return
        # ★ v8.16 — visually grey-out manual padding slider when auto is ON
        w_padding.disabled = w_auto_padding.value
        # ★ v8.44 — visually grey-out manual beautify sliders when
        # Auto-Balance Per Photo is ON, since they're ignored in that mode
        for _w in (w_enhance, w_exposure, w_colortemp, w_sharpness, w_skin):
            _w.disabled = w_auto_balance.value
        with out_preview:
            clear_output(wait=True)
            try:
                flags = get_module_flags()
                # Show which modules are active
                active = [('✂️ Crop' if flags['face_crop'] else ''),
                          ('🎭 BG Rem' if flags['bg_removal'] else ''),
                          ('✨ Beauty' if flags['beautify'] else '')]
                active_str = '  '.join(x for x in active if x) or '(none — raw image)'
                res = process_photo(cur_img[0], get_settings(), flags)
                _last_result[0] = res  # ★ FIX Bug 1: store result for download/before-after
                plt.figure(figsize=(5.2,5.2)); plt.imshow(res)
                plt.title(f"Active: {active_str}", fontsize=9)
                plt.axis('off'); plt.tight_layout(); plt.show()
                refresh_metrics()
            except Exception as e:
                import traceback; print(f"Error: {e}"); traceback.print_exc()

    def on_comply(_):
        if not _last_metrics or 'face' not in _last_metrics:
            with out_comply: clear_output(); print("Process with Face Crop enabled first"); return
        fd=_last_metrics['face']; img_h,img_w=fd['img_h'],fd['img_w']
        checks=[
            (0.65<=fd['face_h']/img_h<=0.85,"Face size",f"{fd['face_h']/img_h*100:.0f}%  (65–85%)"),
            (abs(fd['face_cx']/img_w-.5)<0.10,"Centering",f"{abs(fd['face_cx']/img_w-.5)*100:.0f}% off-centre"),
            (fd['tilt_abs']<5,"Head tilt",f"{fd['tilt_abs']:.1f}°  (max 5°)"),
            (100<=fd['bright']<=200,"Exposure",f"{fd['bright']}/255  (100–200)"),
        ]
        lines=["<div style='font-size:12px;line-height:1.9'><b>📋 Passport Compliance</b><br>"]
        all_ok=True
        for ok,rule,detail in checks:
            col="#2E7D32" if ok else "#C62828"
            lines.append(f"<span style='color:{col}'>{'✅' if ok else '❌'} <b>{rule}</b>: {detail}</span><br>")
            if not ok: all_ok=False
        lines.append(f"<br><b>{'✅ Meets requirements' if all_ok else '❌ Needs adjustment'}</b></div>")
        with out_comply: clear_output(); display(HTML("".join(lines)))

    def on_slider_view(_):
        if orig_img[0] is None or _last_result[0] is None: print("⚠️  Process first"); return
        before=cv2.cvtColor(orig_img[0],cv2.COLOR_BGR2RGB); sz=580
        def enc(i):
            sm=cv2.resize(i,(sz,sz)); _,buf=cv2.imencode('.jpg',cv2.cvtColor(sm,cv2.COLOR_RGB2BGR),[cv2.IMWRITE_JPEG_QUALITY,88])
            return base64.b64encode(buf).decode()
        bb=enc(before); ab=enc(_last_result[0])
        display(IHTML(f"""
<div id='baw' style='position:relative;width:{sz}px;height:{sz}px;overflow:hidden;
  cursor:ew-resize;user-select:none;border-radius:10px;box-shadow:0 4px 20px rgba(0,0,0,.3)'>
  <img src='data:image/jpeg;base64,{bb}' style='position:absolute;width:{sz}px;height:{sz}px'/>
  <div id='baw_c' style='position:absolute;overflow:hidden;width:{sz//2}px;height:{sz}px'>
    <img src='data:image/jpeg;base64,{ab}' style='width:{sz}px;height:{sz}px'/></div>
  <div id='baw_h' style='position:absolute;left:{sz//2}px;top:0;width:3px;height:{sz}px;background:white;box-shadow:0 0 8px rgba(0,0,0,.6)'>
    <div style='position:absolute;top:50%;transform:translateY(-50%) translateX(-50%);width:34px;height:34px;border-radius:50%;background:white;display:flex;align-items:center;justify-content:center;font-size:14px'>⟺</div></div>
  <div style='position:absolute;top:8px;left:8px;background:rgba(0,0,0,.5);color:white;padding:2px 8px;border-radius:20px;font-size:11px'>BEFORE</div>
  <div style='position:absolute;top:8px;right:8px;background:rgba(0,0,0,.5);color:white;padding:2px 8px;border-radius:20px;font-size:11px'>AFTER</div></div>
<p style='font-size:10px;color:#888;margin:3px 0'>← drag to compare →</p>
<script>(function(){{const w=document.getElementById('baw'),c=document.getElementById('baw_c'),h=document.getElementById('baw_h');
  let d=false;function mv(e){{const r=w.getBoundingClientRect(),x=Math.max(0,Math.min({sz},e.clientX-r.left));c.style.width=x+'px';h.style.left=x+'px';}}
  w.addEventListener('mousedown',e=>{{d=true;mv(e);}});document.addEventListener('mouseup',()=>d=false);
  w.addEventListener('mousemove',e=>{{if(d)mv(e);}});}})();</script>"""))

    # Attach observers
    for w in [w_enhance,w_exposure,w_colortemp,w_sharpness,w_skin,w_grade,
              w_bg_col,w_sh_col,w_gradient,w_sh_soft,w_sh_dist,w_quality,
              w_mode,w_padding,w_decon,w_auto_padding,w_human_first,
              w_auto_wb,w_auto_wb_strength,          # ★ v8.16 NEW
              w_auto_balance,                        # ★ v8.44 NEW
              w_align,w_pad_top,w_pad_bottom,w_pad_left,w_pad_right,
              cb_crop,cb_bg,cb_beauty]:
        w.observe(update,names='value')

    def on_upload(_):
        up=files.upload()
        if up:
            cur_img[0]=cv2.imdecode(np.frombuffer(list(up.values())[0],np.uint8),1)
            orig_img[0]=cur_img[0].copy()
            h0,w0=cur_img[0].shape[:2]; _orig_size[0]=(w0,h0)
            set_status(f"📸 Loaded {w0}×{h0}","#1565C0")
            update()

    def on_batch(_):
        # ════════════════════════════════════════════════════════
        # ★ v8.34 CONCURRENT BATCH  (thread-safe + pipeline I/O)
        # ════════════════════════════════════════════════════════
        #
        # ARCHITECTURE OVERVIEW:
        #
        #   decode_pool  →  [decode_q maxsize=8]
        #                         ↓
        #   proc_pool workers (each with own WorkerContext):
        #     FaceAnalysis | MediaPipe | cv2.dnn.Net | rembg sessions
        #                         ↓
        #               [encode_q maxsize=2*workers]
        #                         ↓
        #              zip_thread (one dedicated writer)
        #                         ↓
        #              Rolling ZIP files (every BATCH_SIZE photos)
        #
        # KEY v8.34 CHANGES over v8.33:
        #   1. Per-worker WorkerContext (own FaceAnalysis, MediaPipe,
        #      cv2.dnn.Net, rembg sessions) — eliminates all remaining
        #      thread-safety uncertainty.
        #   2. True producer-consumer stages with bounded queues —
        #      decode, inference, and ZIP writing all overlap.
        #   3. JPEG bytes streamed directly into ZIP via writestr() —
        #      zero intermediate disk files during the batch.
        #   4. Structured WorkerResult — exceptions caught inside
        #      workers, never propagate to the executor.
        #   5. GC tuned to every 200 photos (was every 10).
        #   6. Log queue — workers post to queue, dedicated thread prints.
        #   7. Model warm-up before the batch loop.
        # ════════════════════════════════════════════════════════
        import zipfile as _zf

        BATCH_SIZE  = 100
        MANIFEST    = "/kaggle/working/progress.json"
        ZIP_DIR     = "/kaggle/working/id_batch_zips"
        os.makedirs(ZIP_DIR, exist_ok=True)

        # ── Upload & spill to disk ────────────────────────────────
        # ★ v8.35 RAM FIX 1: files.upload() returns {name: bytes} — keeping
        # all raw JPEG bytes in `up` holds the entire batch in RAM forever.
        # Write each file to disk immediately and store only the filename so
        # the bytes dict can be freed before processing starts.
        UPLOAD_DIR = "/kaggle/working/id_batch_uploads"
        os.makedirs(UPLOAD_DIR, exist_ok=True)
        print("📁 Uploading batch — on Kaggle, either use the FileUpload "
              "widget that appears (select multiple files), or just attach "
              "your photos as a Dataset input beforehand and this will "
              "pick them up from /kaggle/input/ automatically…")
        up = files.upload()
        if not up:
            print("⚠️  No files uploaded."); return
        item_names = []
        for fname, data in up.items():
            fpath = os.path.join(UPLOAD_DIR, fname)
            with open(fpath, "wb") as _f:
                _f.write(data)
            item_names.append(fname)
        del up   # free raw bytes immediately — they are now on disk
        gc.collect()

        # ── Resume manifest ──────────────────────────────────────
        if os.path.exists(MANIFEST):
            with open(MANIFEST) as _f:
                manifest = json.load(_f)
            done_count = sum(v == "ok" for v in manifest.values())
            print(f"📋 Resuming — {done_count} already done, skipping them")
        else:
            manifest = {}

        # ── Settings ─────────────────────────────────────────────
        s     = get_settings()
        flags = get_module_flags()
        qual  = w_quality.value
        print(f"⚙️  Modules: crop={flags['face_crop']} | bg={flags['bg_removal']} | beauty={flags['beautify']} | quality={qual}")
        print(f"🔀 Concurrent workers: {CONCURRENT_WORKERS}  (★ v8.34 — per-worker model instances)")

        # ── Filter already-done ──────────────────────────────────
        items      = [n for n in item_names if manifest.get(n) != "ok"]
        skip_count = len(item_names) - len(items)
        print(f"🔄 {len(items)} to process  ({skip_count} skipped — already done)")
        if not items:
            print("✅ Nothing left to process."); return

        # ── Build per-worker context pool (v8.34) ────────────────
        _ensure_worker_pool(CONCURRENT_WORKERS)

        # ── Log queue — workers never print() directly (v8.34) ───
        log_q = queue.Queue()
        def _logger():
            while True:
                msg = log_q.get()
                if msg is None: break
                print(msg)
        log_thread = threading.Thread(target=_logger, daemon=True)
        log_thread.start()

        # ── Structured worker function (v8.34) ───────────────────
        def _process_one(img_bgr, name, worker_s, worker_flags, quality):
            """
            Runs on proc_pool thread.
            Claims a WorkerContext from the pool, processes the photo,
            returns it before returning — pool size stays constant.
            Returns WorkerResult (never raises).
            """
            t_start = time.time()
            wctx = _worker_ctx_pool.get()  # blocks until one is free
            try:
                ctx = {
                    'set_status' : lambda msg, color='#555': None,
                    'last_metrics': wctx.last_metrics,
                    'rembg_cache' : wctx.rembg_cache,
                }
                result_rgb = process_photo(img_bgr, worker_s, worker_flags,
                                           ctx=ctx, wctx=wctx)
                buf = io.BytesIO()
                Image.fromarray(result_rgb).save(
                    buf, "JPEG", quality=quality,
                    optimize=True, progressive=True, subsampling=0)
                jpeg = buf.getvalue()
                elapsed = (time.time() - t_start) * 1000
                return WorkerResult(True, name, elapsed, "", jpeg)
            except Exception as exc:
                tb = traceback.format_exc()
                log_q.put(f"⚠️  {name}: {exc}")
                return WorkerResult(False, name, 0.0, tb, None)
            finally:
                _worker_ctx_pool.put(wctx)  # always return context

        # ── Model warm-up (v8.34) ────────────────────────────────
        # Fires CUDA kernel compilation and caches JIT traces so the
        # first real photo doesn't incur a cold-start penalty.
        print("🔥 Warming up models…")
        dummy = np.zeros((64, 64, 3), dtype=np.uint8)
        try:
            _process_one(dummy, "__warmup__", s, flags, qual)
            print("✅  Warm-up complete")
        except Exception as _we:
            print(f"⚠️  Warm-up skipped: {_we}")

        # ── Thread pools ─────────────────────────────────────────
        decode_pool = ThreadPoolExecutor(max_workers=DECODE_WORKERS)
        proc_pool   = ThreadPoolExecutor(max_workers=CONCURRENT_WORKERS)

        # ── Bounded queues (back-pressure) ───────────────────────
        decode_q = queue.Queue(maxsize=8)          # decoded BGR frames
        encode_q = queue.Queue(maxsize=CONCURRENT_WORKERS * 2)  # (name, jpeg_bytes)

        prog = IntProgress(value=0, min=0, max=len(items), description="Batch:")
        display(prog)

        # ── ZIP writer + rolling download threads (v8.35) ────────
        # ARCHITECTURE:
        #   encode_q → zip_writer_thread: assembles batches, writes ZIPs to disk,
        #              pushes paths onto download_q
        #   download_q → download_thread: calls files.download() immediately for
        #              each ZIP — runs concurrently with ongoing batch processing
        #              so user gets ZIP-001 while photos 101-200 are still running
        batch_files_for_zip = []   # list of (name_stem, jpeg_bytes)
        batch_num      = [1]
        processed      = [0]
        errors         = []
        manifest_dirty = [0]
        t_start_all    = time.time()

        # download_q carries zip paths from zip_writer_thread → download_thread
        download_q = queue.Queue()

        def _write_zip(final=False):
            """Write one ZIP to disk and push path onto download_q for immediate download.
            Called from _zip_writer thread — download happens concurrently on download_thread."""
            if not batch_files_for_zip: return
            label    = "Final" if final else f"batch_{batch_num[0]:03d}"
            zip_path = f"{ZIP_DIR}/batch_{batch_num[0]:03d}.zip"
            with _zf.ZipFile(zip_path, "w", _zf.ZIP_DEFLATED) as z:
                for stem, jbytes in batch_files_for_zip:
                    z.writestr(stem + ".jpg", jbytes)
            n_in_zip  = len(batch_files_for_zip)
            elapsed   = time.time() - t_start_all
            rate      = max(processed[0], 1) / max(elapsed, 1)
            remaining = len(items) - processed[0]
            eta_s     = remaining / max(rate, 0.01)
            log_q.put(f"\n📦 {label}.zip — {n_in_zip} photos ready | "
                      f"{rate:.1f} photos/s | ETA {eta_s/60:.1f} min | "
                      f"⬇️  downloading now…")
            # Push to download_thread — it calls files.download() immediately
            # while the batch continues processing the next group of photos
            download_q.put(zip_path)
            batch_files_for_zip.clear()
            batch_num[0] += 1
            gc.collect()

        def _zip_writer():
            """Drains encode_q, assembles BATCH_SIZE-photo ZIPs, triggers download."""
            while True:
                item = encode_q.get()
                if item is None: break   # sentinel — final flush already done by main thread
                name_stem, jpeg_bytes = item
                batch_files_for_zip.append((name_stem, jpeg_bytes))
                if len(batch_files_for_zip) >= BATCH_SIZE:
                    _write_zip()   # write ZIP + enqueue for immediate download

        def _download_worker():
            """
            ★ v8.35 ROLLING DOWNLOAD THREAD
            Continuously drains download_q and calls files.download() for each ZIP
            as soon as it is ready — concurrently with ongoing batch processing.

            Why a dedicated thread:
              This still overlaps three activities (inference, ZIP assembly,
              "download") on separate threads so none of them stall the others.

            ★ KAGGLE: files.download() here now hits _KaggleFilesShim.download()
            (see top of file), which just copies the ZIP into /kaggle/working/
            and displays an IPython FileLink — a fast, non-blocking local file
            op plus a display() call, not a network/browser round-trip like
            Colab's original JS-bridge download. Still safe to call from a
            worker thread. Each finished ZIP shows up as its own clickable
            link as soon as it's ready, and all of them are also collected
            in /kaggle/working/ for the notebook's Output tab after Save
            Version, in case you'd rather grab the whole batch at once
            than click every link.
            """
            while True:
                zip_path = download_q.get()
                if zip_path is None: break   # sentinel
                try:
                    files.download(zip_path)
                    log_q.put(f"✅ Download triggered: {os.path.basename(zip_path)}")
                except Exception as e:
                    log_q.put(f"⚠️  Download failed for {zip_path}: {e} "
                              f"(file still saved at {zip_path})")

        zip_thread      = threading.Thread(target=_zip_writer,      daemon=True)
        download_thread = threading.Thread(target=_download_worker,  daemon=True)
        zip_thread.start()
        download_thread.start()

        # ── Decode producer ───────────────────────────────────────
        # ★ v8.35 RAM FIX 2: old code submitted ALL decode futures at once
        # (one per photo), keeping every decoded BGR array in memory before
        # any worker had consumed them. Now reads from disk one-at-a-time
        # with a small look-ahead window (DECODE_AHEAD) so at most a handful
        # of decoded frames are live simultaneously.
        DECODE_AHEAD = 4
        def _decode_producer():
            sem = threading.Semaphore(DECODE_AHEAD)
            futs = {}
            for name in items:
                sem.acquire()
                fpath = os.path.join(UPLOAD_DIR, name)
                def _decode(n=name, p=fpath, s=sem):
                    try:
                        img = cv2.imdecode(
                            np.frombuffer(open(p, "rb").read(), np.uint8), 1)
                        return n, img
                    except Exception as e:
                        log_q.put(f"⚠️  {n} (decode): {e}")
                        return n, None
                    finally:
                        s.release()
                futs[name] = decode_pool.submit(_decode)
            for name in items:
                try:
                    n, img = futs.pop(name).result()
                    decode_q.put((n, img))
                except Exception as e:
                    log_q.put(f"⚠️  {name} (decode): {e}")
                    decode_q.put((name, None))
            decode_q.put(None)  # sentinel

        decode_thread = threading.Thread(target=_decode_producer, daemon=True)
        decode_thread.start()

        # ── Main inference loop ───────────────────────────────────
        proc_futs = {}
        n_total   = len(items)
        done_idx  = 0

        # Prime CONCURRENT_WORKERS tasks before entering the collection loop
        primed = 0
        for _name in items[:CONCURRENT_WORKERS]:
            _fpath = os.path.join(UPLOAD_DIR, _name)
            _img = cv2.imdecode(np.frombuffer(open(_fpath,"rb").read(), np.uint8), 1)
            if _img is not None:
                proc_futs[_name] = proc_pool.submit(
                    _process_one, _img, _name, s, flags, qual)
                del _img   # ★ v8.35 RAM FIX 3: free decoded frame after submit
            primed += 1

        # Drain decode_q and submit more tasks as workers free up
        remaining_names = items[primed:]
        remaining_idx   = 0

        for i, name in enumerate(items):
            # Collect this photo's result
            if name in proc_futs:
                res: WorkerResult = proc_futs.pop(name).result()
            else:
                # Photo wasn't pre-submitted; get it from decode_q then process
                while True:
                    item = decode_q.get()
                    if item is None: break
                    dname, dimg = item
                    if dname == name:
                        if dimg is not None:
                            proc_futs[name] = proc_pool.submit(
                                _process_one, dimg, name, s, flags, qual)
                            del dimg   # ★ RAM FIX 3: free after submit
                        else:
                            proc_futs[name] = proc_pool.submit(
                                lambda n=name: WorkerResult(False, n, 0, "decode failed", None))
                        break
                res = proc_futs.pop(name).result()

            if res.success:
                out_stem = os.path.splitext(res.name)[0]
                encode_q.put((out_stem, res.jpeg_bytes))
                manifest[res.name] = "ok"
                processed[0] += 1
            else:
                manifest[res.name] = f"error:{res.traceback_str[:120]}"
                errors.append(res.name)

            # ★ v8.35 RAM FIX 4: delete the source file from disk after
            # processing — prevents /content filling up during large batches.
            try:
                os.remove(os.path.join(UPLOAD_DIR, name))
            except OSError:
                pass

            # ★ v8.35 RAM FIX 5: clear each worker's rembg_cache after every
            # photo. Each cached entry is a full 1024×1024 float32 RGBA array
            # (~12 MB). The cache only helps when the SAME image is processed
            # twice (never happens in a batch), so it provides no benefit here
            # and grows until it hits the cap=5 limit × workers × 12 MB each.
            if _worker_ctx_pool is not None:
                # Temporarily drain and clear all caches, then return contexts
                _tmp = []
                while not _worker_ctx_pool.empty():
                    try:
                        _wc = _worker_ctx_pool.get_nowait()
                        _wc.rembg_cache.clear()
                        _tmp.append(_wc)
                    except queue.Empty:
                        break
                for _wc in _tmp:
                    _worker_ctx_pool.put(_wc)

            prog.value = i + 1
            manifest_dirty[0] += 1

            # Persist manifest every 10 photos (crash-safe resume)
            if manifest_dirty[0] >= 10:
                with open(MANIFEST, "w") as _f:
                    json.dump(manifest, _f)
                manifest_dirty[0] = 0

            # GC every 50 photos (was 200 — too infrequent for large batches)
            if (i + 1) % 50 == 0:
                gc.collect()

            # decode_q is fed by _decode_producer automatically via decode_q;
            # no manual refeed needed here — the producer runs ahead continuously.

        # ── Shutdown (all three pipeline threads) ────────────────
        decode_thread.join()
        decode_pool.shutdown()
        proc_pool.shutdown()

        # Write the final partial batch (< BATCH_SIZE photos) BEFORE
        # sending the sentinel so zip_thread still owns batch_files_for_zip.
        _write_zip(final=True)

        # Shut down zip_thread — all ZIPs are now on disk and their paths
        # are already queued on download_q for the download_thread.
        encode_q.put(None)      # sentinel → _zip_writer exits
        zip_thread.join()

        # Shut down download_thread — it finishes any in-progress download
        # first, then exits cleanly. All ZIPs queued so far will be downloaded
        # before the sentinel is processed (Queue is FIFO).
        download_q.put(None)    # sentinel → _download_worker exits
        download_thread.join()  # wait for all downloads to complete

        # Final manifest write
        with open(MANIFEST, "w") as _f:
            json.dump(manifest, _f)

        # Stop logger
        log_q.put(None)
        log_thread.join()

        # ── Summary ───────────────────────────────────────────────
        elapsed = time.time() - t_start_all
        print(f"\n✅ DONE — {processed[0]} processed in {elapsed:.0f}s "
              f"({elapsed/max(processed[0],1):.1f}s/photo)")
        if errors:
            print(f"❌ {len(errors)} failed: {errors}")
        print(f"📋 Manifest saved to {MANIFEST} — re-run to resume if needed")

    L=lambda w: Layout(width=w)
    btn_upload = Button(description="📁 Upload Photo", button_style='primary', layout=L('140px'))
    btn_dl     = Button(description="💾 Download",     button_style='success', layout=L('110px'))
    btn_slider = Button(description="🔀 Before/After", button_style='primary', layout=L('130px'))
    btn_comply = Button(description="📋 Compliance",   button_style='info',    layout=L('115px'))
    btn_batch  = Button(description="🚀 Batch",        button_style='warning', layout=L('85px'))
    btn_reset  = Button(description="↺ Reset",         button_style='',        layout=L('75px'))

    btn_upload.on_click(on_upload)
    btn_dl.on_click(lambda _: save_and_download(_last_result[0],w_out_fmt.value,w_quality.value))
    btn_slider.on_click(on_slider_view)
    btn_comply.on_click(on_comply)
    btn_batch.on_click(on_batch)
    btn_reset.on_click(lambda _: [setattr(w,'value',v) for w,v in [
        (w_enhance,5.),(w_exposure,0.),(w_colortemp,0.),(w_sharpness,5.),(w_skin,5.),
        (w_grade,'natural'),(w_mode,'manual'),(w_padding,4.5),(w_auto_padding,True),
            (w_align,'bottom-center'),(w_straighten,False),
            (w_pad_top,.05),(w_pad_bottom,.00),(w_pad_left,.05),(w_pad_right,.05),
        (w_sh_soft,51),(w_sh_dist,15),(w_quality,95),(w_shadow,False),(w_balance_light,False),
        (cb_crop,True),(cb_bg,True),(cb_beauty,True),(w_human_first,True),
        (w_auto_wb,True),(w_auto_wb_strength,0.6),(w_fix_spill,False)]])

    def hint(t): return HTML(f"<div style='font-size:9px;color:#999;margin:-5px 0 3px 115px'>{t}</div>")

    # ── MODULE TOGGLES BOX ────────────────────────────────────
    module_box = VBox([
        HTML("""<div style='background:linear-gradient(90deg,#1B5E20,#1A237E);
                  color:white;padding:9px 14px;border-radius:8px;font-size:13px;font-weight:bold'>
              🔧 Pipeline Modules — toggle to enable/disable</div>"""),
        HTML("<div style='font-size:10px;color:#666;padding:4px 6px;margin-bottom:2px'>"
             "Each module is fully independent. Mix & match freely.</div>"),
        HBox([
            VBox([cb_crop,
                  HTML("<div style='font-size:9px;color:#888;margin:-4px 0 0 4px'>"
                       "Detects face, aligns tilt,<br>crops to ID format</div>")],
                 layout=Layout(border='1px solid #ddd',border_radius='6px',padding='8px',width='200px',margin='4px')),
            VBox([cb_bg,
                  HTML("<div style='font-size:9px;color:#888;margin:-4px 0 0 4px'>"
                       "Removes background via<br>rembg + composites BG</div>")],
                 layout=Layout(border='1px solid #ddd',border_radius='6px',padding='8px',width='200px',margin='4px')),
            VBox([cb_beauty,
                  HTML("<div style='font-size:9px;color:#888;margin:-4px 0 0 4px'>"
                       "Skin retouch, eye/lip<br>enhance, color ops</div>")],
                 layout=Layout(border='1px solid #ddd',border_radius='6px',padding='8px',width='200px',margin='4px')),
        ]),
    ], layout=Layout(margin='6px 0'))

    # ── SETTINGS PANEL ────────────────────────────────────────
    settings_box = VBox([
        HTML("<b style='font-size:12px;color:#1565C0'>✨ Beautification Sliders</b>"),
        w_auto_balance,
        hint("ON: the 5 sliders below are ignored — each photo's own skin tone/brightness/"
             "lighting/texture is measured and used instead. Turn OFF to set them manually."),
        w_enhance,  hint("enhance: clarity · vibrance · blemish · dodge&burn"),
        w_exposure, hint("exposure: brightness + contrast (perceptual curve)"),
        w_colortemp,hint("color temp: −5 arctic cool → +5 golden warm"),
        w_sharpness,hint("sharpness: eye/lip sharp · catchlight · global crisp"),
        w_skin,     hint("skin: smooth · blemish · glare · dark circles · teeth"),
        HBox([w_grade]),
        w_balance_light, hint("OFF by default — evens out uneven left/right or top/bottom face lighting; skin tone/hue untouched"),
        HTML("<hr style='margin:6px 0;border-color:#eee'>"),
        HTML("<b style='font-size:12px;color:#1565C0'>✂️ Crop Settings</b>"),
        HBox([w_mode]),
        w_auto_padding, hint("ON: padding auto-picked 2.0–2.5 from face size; slider below ignored"),
        w_padding,  hint("manual padding — only used when Auto Padding is OFF"),
        w_straighten, hint("OFF by default — photo tilt is left exactly as-shot; turn ON to auto-level head tilt"),
        HTML("<hr style='margin:6px 0;border-color:#eee'>"),
        HTML("<b style='font-size:12px;color:#1565C0'>📐 Placement & Padding</b>"),
        HTML("<span style='font-size:10px;color:#666'>Controls where the subject sits on the canvas after BG removal</span>"),
        HBox([w_align]),
        w_pad_top,    hint("fixed top margin above subject (forehead/hair safety is now handled upstream in Module 1's crop — see v8.22)"),
        w_pad_bottom, hint("empty space below subject — 0 = subject bottom flush to canvas bottom"),
        w_pad_left,   hint("empty space left of subject — 0.05 = 5% of canvas width"),
        w_pad_right,  hint("empty space right of subject — equal to left for centred result"),
        HTML("<hr style='margin:6px 0;border-color:#eee'>"),
        HTML("<b style='font-size:12px;color:#1565C0'>🎭 Background Settings</b>"),
        HBox([w_bg_col, w_sh_col]), w_gradient,
        w_shadow, hint("OFF by default — no drop shadow behind subject; turn ON to add one"),
        w_sh_soft, w_sh_dist, w_decon, w_human_first,
        hint("OFF reverts to v8.15 behaviour (general u2net first)"),
        w_auto_wb, w_auto_wb_strength,
        hint("fixes fluorescent/tube-light colour cast — was over-correcting and dulling skin tones, now bounded + skip-if-no-cast"),
        w_fix_spill,
        hint("OFF by default (v8.41) — this guesses skin recolouring from wall colour alone with no real spill check; left ON it was the cause of face colour shifting during beautify"),
        HTML("<hr style='margin:6px 0;border-color:#eee'>"),
        HTML("<b style='font-size:12px;color:#1565C0'>💾 Output</b>"),
        w_out_fmt, w_quality,
        HTML("<hr style='margin:6px 0;border-color:#eee'>"),
        HBox([btn_dl, btn_slider]),
        HBox([btn_comply, btn_batch, btn_reset]),
        out_comply,
    ], layout=Layout(width='420px',padding='10px'))

    header = HTML("""
    <div style='background:linear-gradient(135deg,#1B5E20,#1A237E);
                padding:14px 20px;border-radius:10px;margin-bottom:8px'>
      <h2 style='color:white;margin:0;font-size:17px'>
        🎨 AI Studio ID Photo v8.45 — Autonomous Mode
      </h2>
      <p style='color:#C8E6C9;margin:5px 0 0;font-size:10px;line-height:1.8'>
        ✂️ <b>Face Crop</b>: detect · align · auto-crop (2.0–2.5) · constant hair headroom  ·
        🎭 <b>BG Removal</b>: rembg 3-tier · clean alpha · spill-fix edge-only  ·
        ✨ <b>Beautify</b>: auto-calibrated per photo from its own skin tone/lighting (v8.44)  ·
        Every module still independently toggleable — but nothing needs to be
      </p>
    </div>""")

    display(VBox([
        header,
        HBox([btn_upload]),
        module_box,
        HBox([
            VBox([HTML("<h3 style='margin:4px 0'>📸 Preview</h3>"), out_preview]),
            settings_box
        ]),
        out_metrics,
        _status_html,
    ]))

    init_sessions()
    print("✅  AI Studio ID Photo v8.45 ready — Autonomous Mode")
    print("🩹  MERGE NOTE: this build combines every known \"plastic/waxy face\" fix from")
    print("           three branches that diverged after v8.62/v8.63 and each landed on a")
    print("           different root cause (with colliding v8.6x version numbers):")
    print("             1. v8.62/v8.63 — dark/noisy photo: exposure now runs before skin")
    print("                smoothing; gamma sign + shadow-weight gating bugs fixed.")
    print("             2. v8.64/v8.65 — small/far-away face crop upscaled to canvas size")
    print("                loses pore detail; restore_texture_grain() adds it back.")
    print("             3. v8.65 (skin-threshold) — sharp/well-lit/high-detail photos were")
    print("                over-smoothed against a fixed threshold; now scales with the")
    print("                whole photo's own measured sharpness.")
    print("             4. v8.65 (SCI fix) + v8.66 — SCI low-light model was silently")
    print("                failing to load (bad weight registration) and falling back to a")
    print("                worse uniform brightener; separately, the exposure-analyzer step")
    print("                and the gamma-lift step were BOTH independently re-brightening")
    print("                the same shadow pixels on one-side-shadow photos, flattening")
    print("                natural tonal variation. Both fixed together.")
    print("           None of the three source files had all four; verify against your own")
    print("           test photos for each failure mode listed above.")
    print("🔆  v8.53: NEW Zero-DCE++ learned low-light correction — kicks in only on faces")
    print("           measuring below the underexposed floor (mean skin L<60), only inside")
    print("           the face/neck mask; runs before the existing gamma-lift step. Toggle")
    print("           via settings['zero_dce_lowlight'] (default True). See load_zero_dce()")
    print("           docstring for a licensing note on the pretrained weights.")
    print("📊  v8.56: AI perceptual quality-gate signal (MUSIQ dropped v8.58; HyperIQA swapped")
    print("           for MANIQA v8.64) — purely advisory, same as the v8.49 flags: never")
    print("           changes a pixel or beautify strength, only adds a flag when the model")
    print("           agrees a photo looks poor even though it passed every hand-tuned")
    print("           exposure/noise threshold. Runs once per photo via pyiqa. Toggle via")
    print("           AI_QUALITY_GATE_ENABLED (default True) — see the section above")
    print("           _quality_gate_flags() for the license note.")
    print("🔦  v8.55: NEW Exposure Analyzer + SCI — classify_exposure() now splits dark")
    print("           photos into Slightly Dark / One-side Shadow / Window Light / Very Dark")
    print("           instead of one brightness threshold. Slightly Dark still gets v8.53's")
    print("           Zero-DCE++; the other three now get SCI (Self-Calibrated Illumination,")
    print("           CVPR 2022), better suited to directional/asymmetric lighting than a")
    print("           single global curve. Very Dark runs SCI then the existing gamma-lift.")
    print("           Toggle via settings['sci_lowlight'] (default True). See load_sci()")
    print("           docstring — SCI's MIT-licensed weights, unlike Zero-DCE++'s CC-BY-NC.")
    print("🗑️   v8.59: REMOVED Real-ESRGAN face-crop detail recovery and the unused GFPGAN")
    print("           dead code — Real-ESRGAN's upscale-then-downsample was hallucinating")
    print("           plausible-but-invented texture on low-quality source crops, compounding")
    print("           with strong skin smoothing into a waxy/synthetic look. Beautify now")
    print("           relies on section 4c's guided sharpening only for detail.")
    print("🎯  v8.54: NEW BiSeNet face parsing — detect_skin_pixels() now returns a real")
    print("           per-pixel segmentation (skin vs. eyebrows/lashes/lips/nostrils) instead")
    print("           of a YCrCb/HSV colour guess, feeding every beautify step + the auto-")
    print("           calibrator + the v8.53 Zero-DCE++ gate. Falls back to the old heuristic")
    print("           automatically if the ~43MB weight download fails.")
    print("🤖  v8.45: NEW auto_process_image(img_bgr) / auto_process_folder(in_dir, out_dir) —")
    print("           code-only API, no UI/no toggles: every correction (straighten, lighting")
    print("           balance, white balance, per-photo beautify calibration) is decided from")
    print("           each image on its own. Use this instead of create_ui() for scripted/batch runs.")
    print("💡  v8.45: 'Balance Face Lighting' now ON by default in the UI too — fits & removes the")
    print("           left/right + top/bottom brightness slope across SKIN pixels only, so one")
    print("           cheek no longer reads brighter than the other under directional light")
    print("📐  v8.45: 'Straighten Photo' now ON by default — measures this photo's own tilt and")
    print("           only rotates by that amount, so an already-level photo is untouched")
    print("🧴  v8.44: NEW 'Auto-Balance Per Photo' (ON by default) — Enhance/Exposure/Color Temp/")
    print("           Sharpness/Skin are recomputed per photo from its own skin brightness, colour")
    print("           cast, contrast, and texture, instead of one fixed slider value for every photo")
    print("🌗  v8.43: NEW 'Drop Shadow' toggle (OFF by default) — no shadow added unless enabled")
    print(f"🖼️   v8.42: JPEG output now uses subsampling=0 (4:4:4) — no more colour bleed/blur at edges")
    print(f"🔒  v8.41: correct_bg_spill_on_skin() now OFF by default — was guessing skin recolour")
    print(f"           from wall colour alone with no real-spill check (root cause of face-colour shift)")
    print(f"🔒  v8.41: suppress_bg_spill() gated to a ~25px near-edge band only — can no longer")
    print(f"           desaturate skin/clothing deep in the opaque interior, only true cutout fringe")
    print(f"🎨  v8.40: suppress_bg_spill() — use alpha mask for BG sampling (fixes wrong corner colour)")
    print(f"🎨  v8.40: suppress_bg_spill() — px_chroma gate 12→6 (catches eye-white & light-hair tint)")
    print(f"🎨  v8.40: correct_bg_spill_on_skin() — skip warm/neutral walls (no blue shift on warm skin)")
    print(f"🎨  v8.38: correct_bg_spill_on_skin() — targeted LAB hue warmup on skin, fixes teal cast")
    print(f"🎨  v8.38: bg ring sample increased 6→20px for more reliable wall color estimate")
    print(f"🎨  v8.37: suppress_bg_spill threshold 18→8; skinfiner brightness 90→50")
    print(f"⬇️   v8.35: dedicated download_thread — ZIPs download while batch keeps running")
    print(f"🔐  v8.34: per-worker FaceAnalysis + MediaPipe + cv2.dnn.Net + rembg sessions")
    print(f"🔀  v8.34: process_photo() runs on {CONCURRENT_WORKERS} parallel workers (WorkerContext pool)")
    print("📦  v8.34: JPEG bytes streamed directly into ZIP — zero temp disk writes")
    print("🔥  v8.34: model warm-up before batch loop (eliminates first-photo cold start)")
    print("🗑️   v8.34: GC every 200 photos (was every 10 — reduces overhead per photo)")
    print("🔀  v8.33: models shared safely (ONNX weights read-only, GIL-releasing)")
    print("📦  v8.32: rolling ZIP downloads every 100 photos — flat disk usage at any scale")
    print("📋  v8.32: resume support via /kaggle/working/progress.json — survives runtime disconnects")
    print("⏱️   v8.32: live ETA (photos/s + minutes remaining) printed after each ZIP")
    print("🧵  v8.26: decode I/O on background threads (decode_pool)")
    print("👻  v8.30: largest-blob alpha filter — kills detached net/dupatta ghosts")
    print("🚀  v8.25: face detection + rembg now auto-use a CUDA GPU if available")
    print("🌗  v8.24: drop shadow can no longer tint hair-fringe or clothing edges")
    print("👕  v8.23: Vibrance + Colour Grade hard-gated above the neck —")
    print("📐  v8.22: Module 1 crop reserves constant ~0.60x face-height headroom")
    print("👁️   v8.20: Dark circles — deficit-adaptive L-only brightening (color preserved)")

if __name__ == "__main__":
    create_ui()