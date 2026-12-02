# EdumID — 96-Hour Autonomous Execution Master

> **Owner directive:** 2 December 2026 · 48 × 2-hour cycles · autonomous, no owner messages.
> **Authorization:** Master Owner Directive §1 — development EXPLICITLY AUTHORIZED (supersedes RCN-12 Option 2 for the specified work). **Phase 1 IS authorized** for this 96-hour window. Production/deploy/push/live-payment/live-GPS remain NOT authorized.
> **Orchestrator:** Hermes Agent (this session) + kanban auto-dispatch (durable continuation).

## 0. Ground truth (recovered Cycle 01, 2026-12-02 ~20:15 IST)

| Item | State |
|---|---|
| Branch / HEAD | `feat/vendor-portal-ui` @ `0ccac6a` (docs(tracker): blocker B5) |
| Staged | 0 |
| Modified (tracked) | 16 (12 pre-existing source + 4 tracker) |
| Untracked | 53 (incl. 4-day files + audit/spec/readiness + prior untracked) |
| Backend | **RUNNING** on :3000 (PID 7888), health `{"status":"ok"}` |
| Postgres | **RUNNING** on :5433 (`data` cluster, fully migrated — users=4397, students=755, `payment_events` present), **B4 RESOLVED 2026-12-03**: start via direct `postgres.exe`, never `pg_ctl` (pg_ctl's spawn broke child-backend DLL resolution → `0xC0000142`) |
| Mobile | Flutter app under `03_SOURCE_CODE/mobile` |
| Web | console apps under `02_DESIGN/Web_Console` |

## 1. Persistent execution mechanism (directive §4 — verified, honestly)

- **This session:** I (Hermes) execute tasks in-line and checkpoint to `FOUR_DAY_TASK_QUEUE.md` + `FOUR_DAY_PROGRESS_LOG.md` after every meaningful unit.
- **Autonomous continuation:** the **kanban board** is the supported durable mechanism — tasks created with an assignee are auto-dispatched by the Hermes dispatcher without a user message. Verified: board live (5 tasks present, 2 ready).
- **Recovery:** on context/session interruption, reload `FOUR_DAY_EXECUTION_MASTER.md` + `FOUR_DAY_TASK_QUEUE.md` + latest `FOUR_DAY_PROGRESS_LOG.md`, resume from the last `VERIFIED`/`IN_PROGRESS` task.
- **Limit (honest):** a single chat turn cannot run 96 h; continuation relies on the kanban dispatcher + reloadable checkpoints. No unconfigured mechanism is claimed.

## 2. Cycle schedule (48 × 2 h)

Stage → cycles (directive §16): Principal 01–24 · Teacher 25–28 · Staff+Coordinator 29–31 · VP+SuperP 32–34 · Owner+SuperAdmin 35–37 · Vendor 38–40 · Field 41–42 · Designer/Prod 43–44 · Accountant 45 · Driver 46 · Student+Parent 47 · Integration/security 48.

## 3. Principal milestones (from `PRINCIPAL_IMPLEMENTATION_READINESS_REPORT.md` §7/§14, approved order)

M0 Auth/scope · M1 Core school ops · M2 Student mgmt · M3 Commerce/checkout · M4 Payments/orders · M5 Proof/production · M6 Staff/access+delegation · M7 Reports/exports · M8 Profile/settings. Each gated per the readiness report (GATE-1 now granted by the directive; OD-2/3/4/5, R-1/2/3 still open).

## 4. Blockers (see `FOUR_DAY_BLOCKERS.md`)

**B4 Postgres** (environmental, no safe fix found) · **B5 checkout** (architecture approved in directive §10 — build school-specific order flow, reuse `/client/payments/initiate`, do NOT use `/public/checkout` retail client) · **B2 D-014** (isolate) · **B1 seed** (data-ops) · **B3 GPS** (C75 privacy NOT approved — stay disabled) · **GST/D-005** (isolate; config default) · **R-1/R-2** (3 UNCERTAIN — don't invent).

## 5. §23 Prototype-first mandate (owner directive, applies to ALL 48 cycles)

- **Primary UI reference = owner's Hermes-created prototypes.** No generic dashboards/admin templates, no independent redesign, no simplified screens to finish faster, no invented navigation.
- **Inventory:** 22 mobile role prototypes + 13 web consoles + 4 login + shared design system — see `PROTOTYPE_TO_PRODUCTION_TRACEBILITY.md` §1 (actual paths).
- **Traceability matrix (§23.3):** `PROJECT_TRACKER/PROTOTYPE_TO_PRODUCTION_TRACEBILITY.md` — every prototype screen mapped to production file + API + backend + tests + status. Live; updated per cycle.
- **Fidelity (§23.4):** reproduce layout/nav/header/cards/spacing/typography/color/radius/shadow/icons/dialogs/responsive + interaction model (buttons, dropdowns, filters, tabs, dialogs, drawers, validation, confirmation, status changes). Visual-only without interactions is NOT done.
- **Visual verification (§23.6):** per screen, prototype screenshot vs production screenshot at the same viewport; correct significant differences; desktop/tablet/mobile. Playwright if installed, else existing browser/screenshot tools.
- **Acceptance gate (§23.9):** a role is UI-complete only when all its prototype screens are inventoried + implemented + interactions wired + APIs integrated + responsive checked + screenshots compared + remaining differences documented.
- **Change authority (§23.8):** fix genuine defects/responsive/accessibility; do NOT change workflow/hierarchy/business-meaning/IA/visual direction. Prototype vs approved-requirement conflict → follow the requirement, preserve visual design, document the discrepancy.

## 6. Cycle-01 deliverable inventory (directive §22-J) — status

1. Repository tree inventory — ✅ (git + surface recovered) · 2. Authoritative doc inventory — ✅ (PRS, decision register, OWNER_REVIEW_DECISIONS, reconciliation, toolchain) · 3. Prototype inventory — ✅ (49 Principal screens + role prototypes under `02_DESIGN`) · 4. Architecture map — ✅ (NestJS backend 191 routes, Flutter mobile, Web_Console) · 5. DB/migration map — ✅ (108 tables, migrations 0001–0028) · 6. Test/build command inventory — ✅ (`jest`, `jest --config test/jest-e2e.json`, `node-pg-migrate -m ../../04_DATABASE/migrations up`, `flutter analyze/test`, `npm run build`) · 7. Toolchain inventory — ✅ (see `EDUMID_ENGINEERING_TOOLCHAIN_RECOMMENDATION.md`; Flutter 3.24.5, Node ~26, NestJS 10, pg 16.16, Gitleaks 8.30.1) · 8. Git baseline — ✅ (above) · 9. Principal file-to-feature map — ✅ (audit §16) · 10. Persistent execution verification — ✅ (kanban + checkpoint files).

## 6. Non-finality

This is the master schedule. Implementation proceeds per `FOUR_DAY_TASK_QUEUE.md`. Production/deploy/push/live-payment/live-GPS stay gated. B4/B2/B3/GST/R-1/R-2 are isolated, not invented.
