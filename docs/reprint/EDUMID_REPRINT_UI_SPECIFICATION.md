# EDUMID Reprint — UI Specification

> **STATUS: PREPARATION ONLY.** Phase 1 implementation UNAUTHORIZED.
> Distinguishes **EXISTING** screens (built & honest) from **PROPOSED** screens
> (spec only). Per safety rule 11, a prototype/sample screen is **not** counted as
> implemented.

---

## 1. Existing UI (built)

### 1.1 Mobile (Flutter) — LIVE
- **Principal** — reprint **tracking** only: reads `GET /reprint`, shows list +
  status + reason + qty + reject_reason. **No submit.** Approve/reject
  honest-blocked (R-4). (In `principal_ops.dart`.)
- **Owner** (`owner_ops.dart`) and **Coordinator** (`coordinator_ops.dart`) —
  LIVE read of `GET /reprint`; gated by `reprint.approve`. Read/observe only.

### 1.2 Mobile (Flutter) — SAMPLE / NOT wired (do not treat as done)
- **Teacher** — `TeacherReprintScreen` renders `TData.reprintQueue` (hardcoded
  sample). Not connected to the API.
- **Student** — `StudentReprintScreen` renders sample data + a `DemoBanner`
  ("backend feature not wired"); describes the C25 Student→Teacher→Principal flow
  in text only.

### 1.3 Web consoles (prototype HTML, not the Angular app logic)
`super_admin_console.html`, `admin_console.html`, `production_manager_console.html`,
`staff_accountant_console.html`, `sub_vendor_console.html` and others **reference**
reprint surfaces. These are design prototypes; **prototype presence ≠
implementation** (safety rule 11).

---

## 2. Proposed UI (to build — spec)

### 2.1 Web — Principal Console
- **Reprint Requests** (new screen, per PRS line 990): tabs/status filter —
  Pending School Review · Pending Vendor Approval · Approved · Rejected ·
  Payment Pending · Printing · Dispatched · Delivered · Closed.
- **Student Detail** → "Request Reprint" panel: show original card preview,
  original card/production status, reprint history; a **Request Reprint** action
  with reason selection (UI sub-reasons collapsing to the 11 C38 keys), evidence
  upload, **charge estimate** (from C57 rates), submit; then live tracking.
- **Bulk:** multi-select eligible students → one request with N items.

### 2.2 Web — Teacher Console
- Assigned-class student detail → Request Reprint (class-scoped, C24); reason
  selection + comments/evidence; request status + approval history. Teacher
  raises only; sees whether the Principal approved/rejected.

### 2.3 Web — Vendor / Sub Vendor Console
- New requests · Pending approval · Approved · Under investigation (`hold`) ·
  Vendor liability · School payable · Production released · Dispatch pending ·
  Delivery pending.
- **Reprint Request Detail** (shared with Principal/SA): request id, original
  card id, student, school, requester, date, reason, evidence, data changes,
  original design/proof, responsibility classification, cost estimate, final
  cost, approval history, production order, QC history, dispatch + delivery
  history, full audit log.
- **Approval Screen** (the C38/C57 `resolve` surface): request summary, evidence,
  original production record, suspected responsibility, **cost impact**,
  Approve · Reject (reason required) · Return-for-information · Put on
  investigation hold (`hold`).
- Sub Vendor: restricted to assigned clients/projects; **no** rate setting
  (inherits Main Vendor).

### 2.4 Web — Production Manager Console
- Approved reprint queue (priority, QC reason, batch, machine assignment,
  printing status, QC result, dispatch info). PM raises QC-defect reprints and
  records dispatch, but cannot override commercial/financial liability.

### 2.5 Web — Accountant Console
- Paid reprints · Free reprints · Vendor liabilities · School charges · Pending
  payment · Credit adjustment · Reprint invoices · financial history. **Read
  access to the C38 report** (`GET /reprint/report`), scoped to own tenancy.

### 2.6 Mobile (Flutter)
- **Principal** — add **Request Reprint** (student detail → reason selection →
  evidence → charge estimate → submit) + full status/approval tracking + history.
  Today it is read-only. Keep approve/reject honest-blocked until C1 is resolved.
- **Teacher** — replace `TData.reprintQueue` sample with a live API-backed screen
  (request + track for assigned students).
- **Student / Parent** — replace `StudentReprintScreen` sample + `DemoBanner` with
  the school-mediated flow (raise → track → view approval/production/delivery).
  No direct-to-vendor submission (conflict C7).
- **Production Manager** — approved reprint queue + QC inspection + dispatch
  recording (mobile), only if PM is mobile-enabled in the existing architecture.
- Do **not** add a mobile app for a web-only role without a PRS/owner change
  (task §10).

---

## 3. Cross-cutting UI rules
- **Never show a charge estimate as final** before `charge_communicated` (C57).
- **Never expose a "Approve" action** to a role without the corresponding
  permission (honest-block, not a dead button that errors) — matches the existing
  R-4 mobile approach.
- Show the C38 reason (approved label) and responsibility everywhere charges are
  shown, so the school always sees *why* they're charged.
- Respect tenant/role isolation in every list (token-scoped, server-filtered).

See also: `EDUMID_REPRINT_ROLE_PERMISSION_MATRIX.md` (who can do what),
`EDUMID_REPRINT_WORKFLOW_MASTER.md` (lifecycle), `EDUMID_REPRINT_TEST_PLAN.md`.
