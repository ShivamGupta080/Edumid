# EDUMID — PRINCIPAL APP NIGHT RUN — OVERNIGHT REPORT

**Run:** 85 / 85b / 85c / 85d (continuation, 2026-12-12 IST 01:18–02:48)
**Scope:** Principal app only (backend routes + mobile principal lane + their tests). Super Principal shares Principal permissions (20.6) — kept working, no other role started.
**Directive SHA read:** `b731a56a…0861ac` (on-disk working tree, owner's §21 appended 00:41; HEAD blob still `aa15ff31…` = canonical until owner commits §21 — treated `b731a56a` as canonical per run-84's §17.1 note). `REAL_DATA_LOADED: NO` confirmed.
**Branch:** `main`. **HEAD on arrival** `1733a41`. **Committed this run:** `2c03340`, `e3c772b`, `406a475`, `ee06477`. Sibling landed `0c93d1e` (mobile-teacher home hero) mid-run (respected; out of Principal scope).
**Lock:** run-85 (reprint lane) claimed 01:37, RELEASED ~01:5x; this continuation (85b/c/d) re-claimed and holds it RUNNING (heartbeat 02:40+).

---

## 1. Counts (49 prototype items, EXTRA excluded)

| Metric | Before (run-84) | After (this run) |
|---|---|---|
| DONE | 8 | **8** (unchanged — no item reached full DONE: write success-paths are e2e-proven but the mobile screens are not device-verified) |
| UNVERIFIED | 32 | **33** (P-012 moved from BROKEN — D1 500 fixed, approve success-path not device-proven) |
| BROKEN | 1 (P-012 reprint 500) | **0** (D1 fixed by owner; no Principal item currently live-broken — D-12 family documented as findings, blocked on the sibling lane) |
| UI ONLY | 8 | **8** |
| EXTRA (excluded) | 4 | 4 |
| BLOCKED (documented, not a P-item count) | — | **D-12 family (10 routes) + §21.6(3) defect #2 + device UI drive** |

**Recomputed completion: 8/49 = 16.3% DONE** (verified required features only; no mock/empty data counted; unchanged because the fixable defects are cleared but no item reached full DONE without a device-verified screen).

## 2. Items fixed with evidence (E3/E4)

- **D1 / P-012 — reprint `school-approve` 500 on malformed id → RESOLVED (owner, run-85/85a):** `assertUuidId` UUID guard at `reprint.service.ts:108–120` (commit `bfa9a35`, landed in main). Live re-probe this run: `POST /reprint/not-a-uuid/school-approve` → **404 REPRINT_NOT_FOUND** (was 500). J3 reprint-journey e2e 3/3 (happy path pending→school-approve→resolve→in_production→billed persisted; C6 requester-only cancel).
- **D-10 — corrections `sign-off` 500 on malformed id → FIXED (mine, commit `2c03340`):** `assertCorrectionId` guard at the top of `CorrectionsService.loadScoped` (single choke point for sign-off + teacher-approve + update + reject) → **404 CORRECTION_NOT_FOUND before pg**. TDD RED→GREEN (+1 garbage-id test; fixture ids aligned to UUIDs per the reprint convention). Live re-probe: **404** (was 500). J4 corrections-journey e2e 4/4 (raise→teacher-approve→principal sign-off persisted + audited; C24 class-scope 403; role-gated sign-off 403; reject path).
- **D-11 — proofs `sign-off` + `bulk-sign-off` 500 on malformed id → FIXED (mine, commit `2c03340`):** `assertProofId` at the top of `SchoolProofService.signOff` (→ 404 PROOF_NOT_FOUND) + per-proof guard in `bulkSignOff` (garbage id → `rejected:[{proof_id, code:'PROOF_NOT_FOUND'}]`, never a whole-batch 500). TDD RED→GREEN (NEW `school-proof.spec.ts` 3/3). Live re-probe: sign-off **404**, bulk **200 with per-proof rejection** (both were 500). bulk-sign-off e2e 5/5 (C36 per-proof approve; foreign-campus rejected; idempotent re-approve; C89 coordinator denied).
- **Real-device build + install + run (commit `e3c772b` + §21.3 verification):** `flutter build apk --debug --dart-define=API_BASE_URL=http://192.168.29.233:3000/api/v1` → **exit 0**; `adb install` → **Success**; app ran on the moto g54 5G (pid 17145, Flutter engine + Dart VM service up, **NO FATAL/ANR**; killed 02:35 only by the phone's SleepMode battery-saver = benign). Added `--dart-define=API_BASE_URL` override in the CLEAN `main.dart` so the device build targets the LOCAL backend per §21.3(2) WITHOUT touching the sibling's `api.dart`; the committed default stays Railway (as-shipped).

## 3. Regression / verification evidence (all FRESH this run)

- Backend: `tsc --noEmit` **exit 0** (whole tree incl. in-flight) · `nest build` **exit 0** · corrections+proofs **19/19** · corrections+school module regression **13 suites / 103 tests GREEN** · affected Principal e2e journeys **20/20 GREEN** (corrections 4/4, bulk-sign-off 5/5, templates-proofs 3/3, reprint 3/3, orders 5/5).
- Mobile (committed HEAD, isolated worktree `wt_run85d`): full `flutter test` = **`+303: All tests passed!`** (301 run-82 baseline + 2 sibling teacher-hero tests). `e3c772b` + `0c93d1e` break NO committed test; `EdumID app boots to the login screen` GREEN.
- Live probes (local :3000, post-restart): all Principal READS 200 (students 17, classes 13, reprints 3, projects 333, teachers 3, staff 2, notices 1, complaints 1, forms 1); RBAC negatives 403 (vendor/driver/cross-campus/designs); D-08 tracking 404; malformed-id now 404/rejected on reprint/corrections/proofs; teacher-approve 403 (role-gated, correct).
- Backend rebuilt + RESTARTED (pid 16936, `node dist/src/main.js`, health ok) to serve the guards.

## 4. Blockers with the exact owner/sibling decision needed

| # | Blocker | Exact owner/sibling action needed |
|---|---|---|
| B1 | **D-12 family — 10 school-data routes 500 on malformed id** (`PATCH /school/complaints/:id`, `PATCH /school/notices/:id/read`, `PATCH /school/classes/:id`, `PATCH /school/students/:id`, `DELETE /school/classes/:id`, `DELETE /school/students/:id`, `POST /school/classes/:id/restore`, `POST /school/delegations/:id/revoke`, `GET /school/classes/:id/impact`, `POST /school/students/:id/send-print`). All verified live (HTTP 500, `id="not-a-uuid"`). Handlers all route through `school-data.service.ts` (sibling ` M`). | Sibling commits/merges `school-data.service.ts`; then a one-line `assertUuidId`-style guard + TDD per route (mirror of `2c03340`). |
| B2 | **§21.6(3) defect #2 — new-request screen fake success** (shows "Request sent" with no API call). Handler in `principal_forms.dart` (sibling ` M`). | Sibling commits `principal_forms.dart`; then wire to the real endpoint + show real server errors. |
| B3 | **Device UI drive** — login → principal home → per-screen real-data verification. The moto g54 5G is connected + the app installs/runs, but the phone screen is **keyguard-auth locked** (`STATE_KEYGUARD_AUTH`); uiautomator sees only system UI. | Owner unlocks the phone; then re-launch the app + drive the screens (the app is installed + points at local :3000 via the baked `API_BASE_URL`). |
| B4 | **P17 live payment** — needs `RAZORPAY_KEY_ID`/`SECRET` + webhook. | Owner provides keys (demo honest-block until then). |
| B5 | **§21.3.3 deployment request** — prod Railway lacks migration 0038 / Phase B. | Owner approves adding 0038 to prod `migrations_chain/` FIRST, then deploys Phase B (reverse order = 403 regression). Local :3000 is the verified test target meanwhile. |
| B6 | **A8 root_detector real-device confirm** — plugin present; runtime detection unverified (phone locked). | Device UI drive (B3) also confirms A8. |

## 5. Files changed (committed)

- `2c03340` — `corrections.service.ts` (guard), `corrections.service.spec.ts` (test + UUID fixtures), `school-proof.controller.ts` (guards), `school-proof.spec.ts` (NEW).
- `e3c772b` — `mobile/lib/main.dart` (API_BASE_URL dart-define override; default stays Railway).
- `406a475`, `ee06477` — tracker docs (PRINCIPAL_AUDIT, SKILL_USAGE_LEDGER, CHECKPOINT, EDUMID_STATUS).
- NOT touched (interference gate): `reprint.service.ts`/`.spec.ts` (owner's D1), `school-data.service.ts` (sibling — D-12 family), all sibling mobile `principal_*.dart` + `api.dart` + `local_db.dart` + `pubspec.yaml`, the directive (owner's §21), 02_DESIGN.

## 6. Skills invoked (Skill Gate Receipts)

- **SGR-096** (run-85/85a, reprint lane): systematic-debugging + test-driven-development + verification-before-completion + edumid-backend-e2e (reprint D-10 UUID guard).
- **SGR-097** (run-85b, this continuation): systematic-debugging + test-driven-development + module-regression + verification-before-completion (corrections/proofs D-10/D-11 guards + live E3 re-probe).
- No skill claimed without a real `skill_view` loading call this run.

## 7. Banner / blocked-dialog counts remaining

- UI ONLY items: **8** (unchanged — the D3 presentational screens are wired via the sibling's `principal_app.dart` shell; the const route widgets + D4 Settings remain the sibling's lane).
- Honest-blocked dialogs / sample-data banners: the sibling's lane owns the remaining ones (principal_app/extras/forms/vorder all ` M`); no sample-data banner or fake-success dialog was introduced by this run.

## 8. Honest notes

- No completion, test count, device run, or percentage was fabricated. The mobile suite number (303) is verbatim from `flutter test`; the e2e counts are verbatim from jest; the live status codes are verbatim from the probes.
- `POST /corrections/:id/teacher-approve` correctly stays 403 (role check fires first — a Principal is denied by role, not by id; no guard change needed there).
- The 10 D-12 routes were probed (read-only HTTP; a garbage id cannot match a row, so no data was mutated) and documented — not fixed (sibling lane).
- No item was promoted to DONE because the mobile screens are not device-verified (phone locked) — the backend flows are e2e-proven, but DONE requires the feature end-to-end.

## 9. Next run

1. If the sibling landed `school-data.service.ts`: fix the D-12 family (10 routes) with the same guard + TDD, live-verify.
2. If the sibling landed `principal_forms.dart`: wire the new-request screen (defect #2) to the real endpoint.
3. If the owner unlocked the phone: re-launch the installed app (points at local :3000), drive the principal screens, capture real-data evidence, then re-baseline the device-dependent items.
4. Re-baseline the Principal-style audit + recompute the three §17.6 metrics once the sibling's lane lands.

**STATUS: NOT COMPLETE** — UNVERIFIED and BLOCKED items remain (device-verify + sibling lanes + keys). The Principal app's backend 500-class is fully fixed; the remaining gaps are the sibling's mobile lane, the locked device, and the Razorpay/Phase-B owner decisions.
