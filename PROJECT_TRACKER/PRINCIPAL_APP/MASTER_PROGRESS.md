# EdumID Principal App — Master Progress Tracker

> Mandated by the Principal App Full Delivery Command. Update after every module.
> Status values: NOT_STARTED · IN_PROGRESS · IMPLEMENTED · INTEGRATED · TESTED · VERIFIED · BLOCKED · NOT_APPLICABLE

## Execution stages (Command §11)

| Stage | Scope | Status | Notes |
|---|---|---|---|
| A — Project audit | repo, app, prototypes, APIs, DB, decisions | IN_PROGRESS | See audit findings below |
| B — Requirement mapping | screen/button/API/workflow/DB/permission inventories | IN_PROGRESS | Inventories below |
| C — Architecture & contracts | reuse approved arch, define missing contracts | NOT_STARTED | |
| D — Full implementation | all screens/interactions/APIs/business rules | IN_PROGRESS | App was already substantially built |
| E — Integration | frontend↔backend, contracts, auth, persistence | IN_PROGRESS | 36 API methods wired across 8 files |
| F — Quality assurance | analyze/tests/e2e/prototype compliance | IN_PROGRESS | 21/21 class-deletion acceptance tests pass |
| G — Final completion audit | requirement↔implementation, buttons, APIs, workflows | NOT_STARTED | |

## Stage A — audit findings (2026-12-02)

- **Prototype authoritative screen set**: extracted from `screenFor()` router in
  `02_DESIGN/Mobile_Design/principal_app_prototype.html` → **49 distinct screens**.
  (The naive `case '...'` grep returned 82 because it also caught nested/data cases —
  use the `screenFor` body only.)
- **App screen coverage**: Flutter `principal_app.dart` route map (**44 distinct routes**)
  + auth screens (`lib/auth_screens.dart` / `lib/login_screen.dart`: login, forgot, otp,
  resetpass, signup, signuppending, credentials, about) → **49/49 prototype screens present, 0 missing**.
- **Live backend wiring**: `lib/api.dart` exposes **36 named methods**; **28 distinct
  `widget.api.*` call sites** across Principal screens. Live-wired files: addclass(6),
  extras(7), ops(11), members(4), vorder(4), forms(3), live_tracking(1), app(2).
  Files with 0 direct api calls (data/home/roster/studio/social/qrcode/access/activity/
  quick/quick_flows/transport_flows) receive data via constructor/callback or are UI-only.
- **Backend**: NestJS on :3000, prefix `api/v1`, portable Postgres 16 on :5433 (`data` cluster,
  migration 0027 applied). 21/21 class-deletion acceptance tests pass.
- **Conclusion**: app is SCREEN-COMPLETE. Remaining authorized work = interaction completeness
  (146 prototype `data-act`s), business-logic fidelity, prototype UI compliance, and closing
  any dead-button / sample-only gaps — tracked in the sibling inventory files.

## Current focus

- Build the full inventory set (this folder) — SCREEN, BUTTON, API, DB, WORKFLOW, PERMISSION.
- Audit the 146 prototype `data-act` interactions against the app; close dead/missing ones.
- Per-screen prototype compliance pass.

## Session log

- 2026-12-02: Stage A audit run. 49/49 screens confirmed present. api/method + per-file wiring
  inventory extracted. Tracker initialized.