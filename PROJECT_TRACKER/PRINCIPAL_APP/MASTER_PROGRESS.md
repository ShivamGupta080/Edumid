# EdumID Principal App — Master Progress Tracker

> Mandated by the Principal App Full Delivery Command. Update after every module.
> Status values: NOT_STARTED · IN_PROGRESS · IMPLEMENTED · INTEGRATED · TESTED · VERIFIED · BLOCKED · NOT_APPLICABLE

## Execution stages (Command §11)

| Stage | Scope | Status | Notes |
|---|---|---|---|
| A — Project audit | repo, app, prototypes, APIs, DB, decisions | IN_PROGRESS | See audit findings below |
| B — Requirement mapping | screen/button/API/workflow/DB/permission inventories | IN_PROGRESS | Inventories below; 146-interaction audit + 49-screen compliance RE-AUDITED against current code (through 0ccac6a) |
| C — Architecture & contracts | reuse approved arch, define missing contracts | IN_PROGRESS | **B5 direct-checkout architecture proposal COMPLETE** (`B5_CHECKOUT_ARCHITECTURE.md`) — design only, NOT implemented |
| D — Full implementation | all screens/interactions/APIs/business rules | BLOCKED | **Phase 1 NOT AUTHORIZED (RCN-12 Option 2).** No implementation authorised; app was already substantially built (preserved untouched) |
| E — Integration | frontend↔backend, contracts, auth, persistence | IN_PROGRESS | 34 distinct api methods live-called across principal screens (live-wired files: addclass, extras, ops, members, vorder, forms, live_tracking, app) |
| F — Quality assurance | analyze/tests/e2e/prototype compliance | BLOCKED | 21/21 class-deletion acceptance tests passed (owner policy); full e2e + `62/62` re-run blocked by **B4 (Postgres crash)**; live verification deferred by owner |
| G — Final completion audit | requirement↔implementation, buttons, APIs, workflows | NOT_STARTED | Blocked on Phase 1 authorisation |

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

**This engagement = READ-ONLY AUDIT + DESIGN (Phase 1 NOT authorized — RCN-12 Option 2).** Completed this pass:
- **Deliverable 1** — 146-interaction audit, re-verified against current code: `BUTTON_INTERACTION_INVENTORY.md`.
- **Deliverable 2** — screen-by-screen compliance, all 49 screens: `PROTOTYPE_COMPLIANCE.md`.
- **Deliverable 3** — B5 direct-checkout architecture proposal: `B5_CHECKOUT_ARCHITECTURE.md` (design only).
- **Deliverable 4** — prioritised dependency + blocker register: `BLOCKERS_AND_DECISIONS.md`.
- **Deliverable 5+6** — implementation roadmap + owner decisions required: `IMPLEMENTATION_ROADMAP.md`.
- **Next:** owner reviews the deliverables + authorises Phase 1 (GATE-1) and the amendment batch (GATE-2) before ANY build. See `IMPLEMENTATION_ROADMAP.md`.

## Session log

- 2026-12-02: Stage A audit run. 49/49 screens confirmed present. api/method + per-file wiring inventory extracted. Tracker initialized.
- 2026-12-02: **RCN-12 Option 2 decision recorded** (Phase 1 NOT authorized; existing implementation preserved untouched) — `OWNER_REVIEW_DECISIONS.md` §F. Canonical corrections to `PROJECT_STATUS.md` + `m1-foundation-design.md` prepared as proposed patches F-1/F-2 (NOT applied).
- 2026-12-02: Read-only 146-interaction audit + 49-screen compliance re-run against current code (corrected stale Stage-B entries for proofs sign-off, complaints escalate/close, notices mark-all-read, classes Add Class). B5 direct-checkout architecture proposal written. Blocker register re-prioritised. Implementation roadmap + owner-decision list produced. **No source/prototype/DB change; nothing committed.**