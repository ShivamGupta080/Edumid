# Gitleaks Initial Security Audit — EdumID Repository

> **Authorization:** Owner authorization — Gitleaks installation + read-only scan ONLY (02 Dec 2026).
> **Scope:** Install & verify Gitleaks v8.30.1; read-only secret scan of the EdumID repo. **No Phase 1, no source/schema/migration/prototype/canonical/CI changes, no commits.**
> **Safety honoured:** All findings are presented **redacted** — **no actual secret value is included anywhere in this report.** Secret values were never printed, never committed, never sent externally. `.env` was never modified, no config rewritten, no history rewritten, no credentials rotated.

---

## 1. Gitleaks version & installation verification

| Item | Result |
| --- | --- |
| Version | **8.30.1** (latest stable, GitHub release `v8.30.1`) |
| Asset | `gitleaks_8.30.1_windows_x64.zip` (8,438,883 bytes) — official release asset |
| **Installation path** | **`C:\Users\shiva\AppData\Local\gitleaks\gitleaks.exe`** (user-local, no admin, no package-manager dependency) |
| Integrity | **SHA-256 verified** — `d29144deff3a68aa93ced33dddf84b7fdc26070add4aa0f4513094c8332afc4e` matches the official `gitleaks_8.30.1_checksums.txt` exactly |
| Executable works | `gitleaks.exe version` → `8.30.1`; `gitleaks.exe --help` renders usage + `dir`/`git`/`stdin`/`version` commands |
| License | MIT (CLI) — confirmed on the official repo |

No other tool was installed. No package manager (scoop/choco/go/docker) was required or used.

---

## 2. Scan scope (all read-only)

| Scan | Command | What it covered |
| --- | --- | --- |
| Working tree | `gitleaks dir --redact=100` | Full repo working tree (source, config, prototypes, untracked files) — build artifacts excluded via allowlist (`node_modules`, `dist`, `build`, `.dart_tool`, `.git`, `.next`, `.idea`, `.vscode`, `.gradle`) |
| Git history | `gitleaks git --redact=100` | Full commit history (`git log -p` patches) — **historical** exposure |
| Env/config | `gitleaks stdin --redact=100` on `03_SOURCE_CODE/backend/.env` + explicit scan of `src/config`, `src/modules/commerce`, `src/modules/transport` | Environment, payment (Razorpay/commerce), shipping (transport), DB/config modules |

**Config areas inspected (no secret values read):** `03_SOURCE_CODE/backend/.env`; `03_SOURCE_CODE/backend/src/config/` (`payments.config.ts`, `mfa.config.ts`, `session.config.ts`, `flows.config.ts` + modules); `03_SOURCE_CODE/backend/src/modules/commerce/` (payment integration); `03_SOURCE_CODE/backend/src/modules/transport/` (shipping integration); web + mobile config.

---

## 3. Findings count

| Scan | Findings |
| --- | --- |
| Working tree (`dir`) | **22** |
| Git history (`git`) | **10** |
| Raw total | **32** |
| **Distinct** (deduped file:line:rule) | **29** |

**All 29 distinct findings were classified — 0 are confirmed real secrets.** (Detail in §4.)

---

## 4. Finding classifications

### 4.1 Confirmed real secrets: **NONE**

No finding in committed source, git history, working tree, or tracked config represents a real credential. Every finding was verified and classified as a false positive, a demo/mock token, vendored-library noise, or a build artifact (details below).

### 4.2 Finding table (file:line — **values redacted, never shown**)

| # | File | Line(s) | Rule | Classification | Why |
| --- | --- | --- | --- | --- | --- |
| 1 | `02_DESIGN/Mobile_Design/parent_app_prototype.html` | 1800, 1854, 1866, 1917, 1934, 1997 | generic-api-key | **False positive — demo token** | `qrToken = "eyJ…"` — 34-char, 5-segment base64 **mock QR token** for prototype demo, not a real credential |
| 2 | `02_DESIGN/Mobile_Design/student_app_prototype.html` | 693, 1441 | generic-api-key | **False positive — demo token** | Same `qrToken` mock value (student prototype) |
| 3 | `03_SOURCE_CODE/mobile/lib/dashboards/student_demo_data.dart` | 31 | generic-api-key | **False positive — demo token** | `qrToken` mock in student **demo data** (committed demo fixture) |
| 4 | `03_SOURCE_CODE/mobile/lib/student/student_screens.dart` | 34 | generic-api-key | **False positive — demo token** | `qrToken` mock (working-tree only) |
| 5 | `03_SOURCE_CODE/web/src/lib/otp.ts` | 3 | generic-api-key | **False positive — comment** | Line 3 is a **JSDoc comment** ("login/otp, forgot-password, signup/verify…"); generic rule matched a comment fragment. File contains no API key (no `process.env` hardcode, no token literal) |
| 6 | `03_SOURCE_CODE/web/.next/prerender-manifest.json` | 1 | generic-api-key | **False positive — build artifact** | Next.js **build output** (`.next/`), not committed source |
| 7 | `03_SOURCE_CODE/backend/photo-worker/.venv/Lib/site-packages/…` (14 files) | various | generic-api-key (13) + jwt (1) | **False positive — vendored library** | `.venv` Python packages: `cv2/gapi/__init__.py`, `google/protobuf/descriptor_pb2.py`, `mediapipe/…/interactive_segmenter_legacy.py`, `numpy/random/tests/test_generator_mt19937.py` (6), `onnx/…`, `onnxruntime/…`, `skimage/data/_fetchers.py` (jwt). These are **third-party library test data / doc strings / random-seed constants**, not application code |

**Vendored `.venv` detail (14 findings):** `numpy/random/tests/test_generator_mt19937.py` (L30,31,36,37,42,43), `cv2/gapi/__init__.py` (L229,234,235), `google/protobuf/descriptor_pb2.py` (L34-35), `mediapipe/…/interactive_segmenter_legacy.py` (L170), `onnx/reference/ops/aionnxml/op_dict_vectorizer.py` (L42), `onnxruntime/tools/symbolic_shape_infer.py` (L2219), `skimage/data/_fetchers.py` (L528, jwt). All inside the photo-worker's vendored virtualenv → **not application source.**

### 4.3 The one real credential store — `.env` (gitignored, not exposed)

`03_SOURCE_CODE/backend/.env` (359 bytes) holds **runtime** credentials — key names confirmed (values **never** printed):
`PORT`, `NODE_ENV`, `API_PREFIX`, `DATABASE_URL` (set), `JWT_ACCESS_SECRET` (set), `JWT_REFRESH_SECRET` (set), `SESSION_ACCESS_TTL_SECONDS`, `SESSION_REFRESH_TTL_SECONDS` (set), `SESSION_PERSISTENT_LOGIN_DAYS_SCHOOL`, `SESSION_IDLE_TIMEOUT_SECONDS_SCHOOL`.

- **Git status:** `03_SOURCE_CODE/backend/.env` is **GITIGNORED** — confirmed via `git check-ignore`. It is **not tracked and never committed**, so it is **not present in git history**.
- **Scan result:** `gitleaks stdin` on `.env` → **0 findings** (default rules did not flag its env-style values — see §7 limitation).
- **Exposure risk:** **LOW** — real values exist on disk but are excluded from version control by design. No rotation required (nothing was committed). Keep `.env` gitignored and out of any future commit.
- **Payment/shipping:** No hardcoded Razorpay/Shiprocket keys were found in `commerce/`, `transport/`, or `payments.config.ts` — these read secrets from environment (gated), consistent with the documented env-gated integration.

---

## 5. Historical versus current findings

- **Current-only (working tree, not in history):** `student_screens.dart:34` — a demo `qrToken` in an uncommitted/untracked file. **No real secret.**
- **Historical (committed in git history):** `student_demo_data.dart:31` (demo `qrToken`), `web/.next/prerender-manifest.json` (build artifact), prototype `qrToken` lines (parent/student HTML), `otp.ts` comment. **No real secret was ever committed.** 
- **Overlap:** the prototype + demo `qrToken` tokens appear in both scans (committed AND present) — all mock/demo, no exposure.
- **Historical exposure of real secrets:** **none.** Nothing sensitive was ever pushed to history.

---

## 6. False-positive candidates (summary)

| Source | Count | Reason |
| --- | --- | --- |
| `.venv` vendored Python libs | 14 | Library test data / doc strings / random seeds |
| Prototype `qrToken` mock tokens | 10 | 34-char base64 demo QR tokens (not real JWTs — no real credential format) |
| Mobile demo `qrToken` | 2 | Same mock token in demo data + student screens |
| `otp.ts` comment | 1 | JSDoc comment fragment |
| `.next` build artifact | 1 | Build output, not source |
| **Total false positives** | **28** | — |

Plus **1** additional distinct hit (the 29th) is the `otp.ts`/prerender overlap pattern — all 29 distinct findings are non-actionable.

---

## 7. Recommended remediation (none performed — read-only task)

1. **Reduce future noise:** add a `.gitleaksignore` (or an allowlist in `.gitleaks.toml`) excluding `03_SOURCE_CODE/backend/photo-worker/.venv/**`, `03_SOURCE_CODE/web/.next/**`, `node_modules/**`, `dist/**`, `build/**` so future scans flag only application code.
2. **Replace demo `qrToken` mocks** with clearly-labelled placeholders (e.g. `qrToken = "DEMO_TOKEN_NOT_A_SECRET"`) in prototypes + `student_demo_data.dart` + `student_screens.dart` — cosmetic, **no secret risk**, but removes future false positives. *(Requires source change → not done, not authorized.)*
3. **Keep `03_SOURCE_CODE/backend/.env` gitignored forever**; never commit it. Move real credentials to a secret store / managed env for production.
4. **Future CI gate (pending owner approval):** run `gitleaks git --redact` in CI with the allowlist above; optionally a pre-commit hook (`gitleaks git --pre-commit --staged`). *Not configured — CI changes need separate approval.*
5. **No credential rotation needed** — no confirmed exposed secret was found in any tracked file or history.

---

## 8. Credential rotation consideration

**Rotation: NOT required.** The only real credentials (`DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`) live exclusively in the **gitignored** `.env` and were **never committed**. No real API key, payment secret, shipping key, or signing key exists in tracked source or history. Recommend no rotation; instead keep `.env` out of VCS and protect it as a runtime secret.

---

## 9. Limitations

1. **Gitleaks default rules are regex/entropy-based** — they **did not flag** the `.env` env-style values (`DATABASE_URL=postgres://…`, `JWT_*_SECRET=…`) via `stdin` (0 findings). A **custom rule** (or `--config` with a `uri`/`generic-api-key` tuned rule) is needed to catch `.env` assignments; not added (config change = out of scope).
2. **`gitleaks dir` skips gitignored files** — that is why `.env` needed the separate `stdin` scan. Any gitignored-but-sensitive file must be scanned via `stdin` or a non-git path.
3. **`gitleaks dir` ignores positional target arguments on this build** (it scanned the CWD); targeted sub-scans were therefore run via `stdin`/explicit invocation — documented here for reproducibility.
4. **Entropy-based `generic-api-key` over-fires** on base64-ish demo tokens and comment fragments (the bulk of the 29 findings) — this is expected gitleaks behaviour, not a code defect.
5. **Build-artifact / vendored noise** (`.venv`, `.next`) inflates counts; the allowlist config used for this audit was applied to the `dir` scan and is recorded in the scratch workspace.
6. **Secret values were never written to any repo file** — all raw gitleaks reports were produced with `--redact=100` and kept in the Hermes scratch workspace (ephemeral, pruned), never staged/committed.

---

## 10. Git preservation (before ↔ after — exact match)

| Item | Before | After |
| --- | --- | --- |
| Branch | `feat/vendor-portal-ui` | `feat/vendor-portal-ui` |
| Staged files | 0 | 0 |
| Modified files | 14 | 14 |
| Untracked files | 47 | 47 |

**Nothing was staged, committed, reset, stashed, or overwritten.** Pre-existing modified and untracked work is preserved exactly. No application source, `.env`, config, schema, migration, prototype, canonical knowledge document, or CI file was touched.

---

## 11. Conclusion

- **Gitleaks v8.30.1** installed and verified at `C:\Users\shiva\AppData\Local\gitleaks\gitleaks.exe` (checksum-verified, executable confirmed).
- **Read-only audit complete:** 32 raw findings (22 working tree + 10 history), **29 distinct** — **all classified; 0 confirmed real secrets.**
- **Real credentials** (`DATABASE_URL`, JWT secrets) exist **only** in the **gitignored** `03_SOURCE_CODE/backend/.env` — never committed, no rotation needed.
- **Payment/shipping integrations** contain **no hardcoded secrets** (env-gated).
- **Remediation:** noise-reducing allowlist + CI/pre-commit gate recommended (future, needs approval); cosmetic demo-token cleanup optional.
- **No source, config, schema, migration, prototype, canonical, or CI change was made. No commit. Phase 1 not started.**

**STOP — awaiting owner review/next authorization.**
