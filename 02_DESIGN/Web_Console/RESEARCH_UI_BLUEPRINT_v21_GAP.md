# EdumID UI Blueprint v2.1 (Drilldown, All Roles) — Need / Have / Missing Gap Analysis

Source: `EdumID_UI_Blueprint_v2.1_Drilldown_All_Roles-2.docx` (26 Nov 2026, 7,149 lines, 34 chapters).
Status of blueprint itself: **planning specification — validate against master PRS + approved permissions before build.**

Legend for status below:
- **Have** = dedicated artifact exists covering the role's core blueprint flows.
- **Partial** = artifact exists but key blueprint screens/behaviours are missing or merged into another console.
- **Missing** = no dedicated artifact.

Blueprint conventions that must be honoured (NOT changed without Product approval):
- **Amber callout** = approved rule carried from v1.0 (hard).
- **Green callout** = design proposal added in v2.1 (confirm in chapter 30).
- Surfaces: W = web portal, T = tablet, M = mobile app. Field Exec = M only · Designer = W only · Accountant = W only · PM/Operator = T/W.

---

## 1. Role coverage map (chapters 7–22)

| # | Role (blueprint ch) | Surface | Current artifact (verified) | Status |
|---|---|---|---|---|
| 7 | Primary Owner / Platform Owner | W | `admin_console.html` ("Internal Admin") — Owner functions merged, no distinct console, no Super Admin appointment / re-auth / last-admin safeguard screen verified | **Partial** |
| 8 | Super Admin | W | `super_admin_console.html` | **Have** |
| 9 | Main Vendor | W/T | `vendor_console.html` | **Have** |
| 10 | Sub Vendor | W | `sub_vendor_console.html` | **Have** |
| 11 | Principal / School Administrator | W (resp) + mobile web | Mobile: `principal_app_prototype.html` (+ `principal_design_proof_studio.html`, `principal_proof_workflow_prototype.html`, `principal_quick_actions_prototype.html`); delegation present (41 refs). **No dedicated Principal WEB console** (staff_console is a role switcher) | **Partial** |
| 12 | Teacher | W (resp) + mobile web | Mobile: `teacher_app_prototype.html`; web via `staff_console.html` switcher | **Have** (mobile) / Partial (web) |
| 13 | Field Executive / Data Collector | M only | `vendor_fe_app_prototype.html` | **Have** |
| 14 | Designer / Pre-Press | W only | `designer_app_prototype.html` + `staff_designer_console.html` | **Have** |
| 15 | Production Manager | T/W | `production_manager_console.html` (+ tablet layout not separately verified) | **Have** |
| 16 | Machine Operator | T/W | `staff_operator_console.html` + `operator_app_prototype.html` | **Have** |
| 17 | Accountant / Billing Clerk | W only | `staff_accountant_console.html` | **Have** |
| 18 | Student | M/W | `student_app_prototype.html` | **Have** |
| 19 | Parent / Guardian | M/W | `parent_app_prototype.html` | **Have** |
| 20 | Driver | M | `driver_app_prototype.html` | **Have** |
| 21 | Support ticket system (all roles) | W | **No artifact (web or mobile)** | **Missing** |
| 22 | Public e-commerce / customer orders | W | `ecommerce_storefront.html`; admin/vendor assignment screens (assign Main Vendor, route to Sub Vendor, payment verification) **not confirmed** | **Partial** |

Extra artifacts present but **outside** the blueprint's 15-role scope: `staff_console.html` (role switcher), `staff_dataclerk_console.html`, `vice_principal_app_prototype.html`, `super_principal_app_prototype.html`, `school_coordinator_app_prototype.html`, `access_activity_orders_prototype.html`, `idcard_tracking_*.html`, `edumid_student_vdp.html`, `edumid_vdp_templates.html`, `reusable_design_library.html`.

Backend (NestJS, `03_SOURCE_CODE/backend/src/modules`, 23 modules): auth, audit, cards, clients, data, db, delivery, finance, health, orders, photos, school, settings, staff, student-identity, sync + common/abac, common/guards + config (flows, mfa, payments, session).

---

## 2. Cross-cutting gap clusters

### 2.1 Global shell (chapter 3)
- Context switcher, task center, notifications, global search present in most web consoles (verified markers): super_admin, admin, sub_vendor, staff_*, production_manager all >0.
- **Inconsistency:** `vendor_console.html` has context switcher but **no task center / notification center** markers (older-style console).
- **Not verified as implemented:** task-center tabs (Assigned to me / Pending approvals / Due today / Overdue / Recently updated / Follow-up), notification-center filters + bulk mark-read, context-switcher behaviour ("Context changed to …" toast), deep-link permission-denied state.

### 2.2 Permission matrix (chapter 25)
- No single cross-role matrix artifact (16 columns: Owner, S.Admin, Main Vendor, Sub Vendor, Principal, Teacher, Field Exec, Designer, PM, Operator, Accountant, Student, Parent, Driver, Customer × ~22 modules).
- Only per-console permission checks + the PRS §9 8×12 tab inside `reusable_design_library.html` (design-library scope only). **Missing** as a deliverable.

### 2.3 Workflow / status catalogue (chapter 24)
- Status chains live inside each prototype; `_STUDENT_WORKFLOW_REF.md` + `RESEARCH_*` cover student/proof/order partially.
- No single unified transition catalogue (actor · guard · side-effect) as an artifact. **Partial.**

### 2.4 Design system (chapter 27)
- `DESIGN_SPEC.md` + `assets/console.css` + `assets/console.js` = the current token system.
- Blueprint proposes specific values: Primary navy, Accent teal, type scale (Display 28 → Caption 12), 4px base / 8-pt rhythm, radius 4/8/16, motion 100–200 ms, **high-contrast tablet theme required**. **Not verified aligned** — needs a token-by-token diff.

### 2.5 Audit (chapter 23.4)
- Backend `audit` module exists. UI audit/activity tab partial (present in student/order records, not universal). **Partial.**

### 2.6 QA / acceptance pack (chapter 29)
- Scope-isolation tests S1–S10, cross-role E2E-1..6, screen-state checklist, perf targets — **no executable artifact**. **Missing.**

### 2.7 Drill-down / action / message catalogues (chapters 31–33)
- Already extracted by a prior session: `_BP21_ch31_traces.md`, `_BP21_ch32_actions.md`, `_BP21_ch33_messages.md`, `_bp21_roles/` (14 role chapters + 3 cross), `_bp21_roles/_inventory_4roles.json` (434 functions inventoried for Principal/Teacher/Field Exec/Designer). **Have.**

---

## 3. What we NEED but do NOT have (priority order)

1. **Support ticket system UI (ch21)** — zero artifact; affects every role. Highest-value missing piece.
2. **Primary Owner console (ch7)** — distinct platform-owner console: Super Admin appointment + permission editor with re-auth + last-admin safeguard, vendor code management, platform audit, vendor performance scorecard. Currently folded into "Internal Admin".
3. **Principal web console (ch11)** — blueprint treats Principal as web-primary (responsive, mobile web for approvals); we have mobile app + design studio only.
4. **Permission matrix artifact (ch25)** — single 16-column × 22-module matrix.
5. **QA / acceptance pack (ch29)** — S1–S10 scope-isolation + E2E-1..6 + screen-state checklist as a runnable test checklist.
6. **Global shell consistency** — vendor console task/notification center, full task-center tabs, notification-center filters, context-switcher toast.
7. **E-commerce admin/vendor assignment screens (ch22.3)** — Super Admin assign Main Vendor, Main Vendor route to Sub Vendor, payment verification queue.
8. **Design-system token diff (ch27)** — DESIGN_SPEC vs blueprint proposed tokens; high-contrast tablet theme.

---

## 4. What we HAVE (not to rebuild)

- All 15 role surfaces substantially covered by mobile apps + web consoles (see table).
- Backend: 23 NestJS modules incl. audit, cards, clients, delivery, finance, orders, photos, school, staff, student-identity, sync, abac/guards.
- VDP: `reusable_design_library.html` (3-layer Master→Instance→Locked Proof, compatibility engine, auto data builder), `RESEARCH_VDP_SYSTEM.md`, `RESEARCH_REUSABLE_DESIGN_LIBRARY.md`.
- Blueprint decomposition: `_bp21_roles/`, `_BP21_ch31/32/33`.
- Student data pipeline: roster → photo (square 1:1) → verification → Verify & Lock → proof → order (see `_STUDENT_WORKFLOW_REF.md`).

---

## 5. Open decisions (chapter 30) that affect current prototypes — FLAG

| # | Decision | Working assumption | Impact on current artifacts |
|---|---|---|---|
| 2 | Teacher surface | Web + mobile web; **native app NOT assumed** | `teacher_app_prototype.html` is a mobile app — confirm it maps to mobile-web, or keep as-is |
| 3 | Student login / minors policy | Optional per school; parents can restrict; simple language | `student_app_prototype.html` scope check |
| 8 | Operator "Begin task" semantics | Enabled only after PM start-print | `operator_app_prototype.html` + `staff_operator_console.html` gate check |
| 16 | Proof delegates | Any active school user with proof-review permission | `principal_app_prototype.html` delegation present — confirm delegate list source |
| 21 | PM/Operator offline | Queue cached; quantity entries offline; **start printing needs connectivity** | `production_manager_console.html` offline handling |
| 22 | Super Admin proof approval | By permission, **not default approver** | `super_admin_console.html` proof action must be permission-gated |
| 23 | Main Vendor proof action | View by default; action only when explicitly granted | `vendor_console.html` proof action must be permission-gated |
| 24 | Project lock override | Super Admin may reopen with reason | `reusable_design_library.html` / proof lock override |

---

## 6. Recommended next steps (per blueprint roadmap, chapter 28)

Phase 1 (shared shell) is largely done — remaining gap = shell consistency + task center. The highest-value build order for the **missing** items:

1. **Support ticket system (ch21)** — one ticket UI, role-scoped; unblocks every role's support surface.
2. **Primary Owner console (ch7)** — distinct owner console.
3. **Principal web console (ch11)**.
4. **Permission matrix artifact (ch25)** — single source of truth for the 16-column matrix.
5. **QA pack (ch29)** — scope-isolation + E2E + screen-state checklist.

Each must be validated against the master PRS before implementation (blueprint status note + `.hermes.md` rule: AI-generated spec is INPUT, not an approved decision).

---

## 7. Conflicts / cautions to raise with Product

- **Surface rule conflicts:** blueprint says Operator surface = **tablet/portal (T/W)**; `operator_app_prototype.html` is a **mobile** prototype — surface mismatch to confirm. Similarly PM = T/W (portal/tablet), not mobile.
- **Multi-campus:** blueprint (ch5.2, 11.2) says independent campus records, no parent hierarchy — matches the recorded Principal decision (no cross-campus access, PRS C22). Consistent.
- **Sub Vendor search leak guard (S1/S2/S10):** blueprint requires permission-denied + security event; prototypes must not just hide menus — scope enforced at data layer. Flag for QA pack.

---

*Generated 29 Nov 2026. Based on full read of the v2.1 blueprint (7,149 lines / 34 chapters) and a live survey of `02_DESIGN/Mobile_Design`, `02_DESIGN/Web_Console`, and `03_SOURCE_CODE/backend`. Artifact statuses marked **verified** were checked directly; anything not explicitly checked is flagged Partial rather than asserted Have.*
