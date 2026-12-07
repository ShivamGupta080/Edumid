# EDUMID — PHASE B REQUIREMENT MATRIX (frozen denominator)

Date: 2026-12-07 · Sources: `00_MASTER_KNOWLEDGE/01_MASTER_PRS.md` (C23, C73, C88, C89, C90), `05_USER_ROLES_PERMISSIONS.md`, `11_CHANGE_LOG.md` (D-020, D-ACCOUNTANT-MOBILE), approved prototypes in `02_DESIGN/`, `PROJECT_TRACKER/WEB_UI_PROTOTYPE_FIDELITY_AUDIT.md`.
Rules: `AGENTS.md` (PRS-governed, no invented UI, no mock success). This denominator is FROZEN — it is not changed after this date to inflate a percentage. Any addition/removal needs a recorded owner-approved reason.

## FROZEN DENOMINATOR
**Total in-scope role-surface requirement items: 27** + **Critical journeys: 10** = **37 denominator items.** (Out-of-scope enumerated in §3 + §1 rows 13–15 excluded with recorded basis. Denominator was 35; +5 owner-approved (F-01/F-04 Approved 2026-12-07); −3 reclassified OUT OF SCOPE (F-03: C22 mobile-first confirmed for school_admin/VP/Coordinator web surface — their web access is the `/school/*` console, row 30). Every change has a recorded owner-approved reason per directive §7.2.)

## §1 Role-surface requirements (PRS C73 device matrix + C23/C88/C89/D-020/D-ACCOUNTANT-MOBILE)

Legend: W = web console surface, M = mobile app surface. Status: `VC` VERIFIED COMPLETE (E3/E4), `PARTIAL`, `BLOCKED`, `UNVERIFIED`, `OUT OF SCOPE`.

| # | Role | Surf | Prototype (source of truth) | Impl route/app | Status | Evidence (recorded, owner-verifiable) | Notes/defect |
|---|---|---|---|---|---|---|---|
| 1 | Super Admin | W | `02_DESIGN/Web_Console/super_admin_console.html` | `/admin` | VC | fidelity audit b125b34 — next build 0, live browser M3 console | |
| 2 | Admin (internal staff) | W | `admin_console.html` | `/internal-admin` | VC | fidelity audit bfe939c + d7de95a (demo admin seeded, login 200 role=admin) | |
| 3 | Main Vendor / Vendor Admin | W | `vendor_console.html` | `/vendor` | VC | fidelity audit 75cfcd6 — next build 0, live data | |
| 4 | Sub Vendor | W | `sub_vendor_console.html` | `/sub-vendor` | VC | fidelity audit 7769407 | |
| 5 | Production Manager | W | `production_manager_console.html` | `/production-manager` | VC | fidelity audit c82bd79 | |
| 6 | Machine Operator | W | `staff_operator_console.html` | `/operator` | VC | fidelity audit d368e3d | |
| 7 | Designer / Pre-Press | W | `staff_designer_console.html` | `/design-studio` | VC | fidelity audit d368e3d | |
| 8 | Accountant / Billing Clerk | W | `staff_accountant_console.html` | `/accountant` | VC | fidelity audit 220d025 | |
| 9 | Data Clerk | W | `staff_dataclerk_console.html` | `/data-clerk` | VC | fidelity audit 220d025 | |
| 10 | Teacher | W | `teacher_console.html` | `/teacher` | VC | fidelity audit bb4fc7e — resolves C22; class-scoped reprint + D6=A wired | |
| 11 | School Staff (gate/transport/office/custom) | W | `staff_console.html` | `/staff` | VC | fidelity worker fd5adb5 (role-switcher hub + 4 sub-consoles) | |
| 12 | Reprint & Correction Management | W | `reprint_management_console.html` | `/reprint` | VC | fidelity audit c2c2f3f | feature console |
| 13 | Principal (school_admin) | W | — (no web console prototype; mobile-first C22) | `/dashboard` (shared) | OUT OF SCOPE | owner-confirmed mobile-first (F-03, 2026-12-07); web access via `/school/*` console (row 30) | C22 mobile-first; no separate web surface |
| 14 | Vice Principal (C88) | W | — (no web console prototype) | — | OUT OF SCOPE | owner-confirmed mobile-first (F-03) | C22; web via /school/* |
| 15 | School Coordinator (C89) | W | — (no web console prototype) | — | OUT OF SCOPE | owner-confirmed mobile-first (F-03) | C22; web via /school/* |
| 16 | Main Vendor | M | `vendor_fe_app_prototype.html` | Flutter vendor_fe | UNVERIFIED | prototype exists; Flutter E2E not yet verified this pass | mobile |
| 17 | Sub Vendor | M | (mobile sub-vendor per C73) | Flutter | UNVERIFIED | C73 authorizes; no verified mobile E2E | mobile |
| 18 | Accountant | M | `accountant_app_prototype.html` | Flutter | PARTIAL | D-ACCOUNTANT-MOBILE (3 Dec) authorizes web+mobile subject to approved design prototype — prototype EXISTS | mobile; prototype present |
| 19 | Field Photographer / Data Collector | M | `02_DESIGN/Mobile_Design/` role app | Flutter | UNVERIFIED | C73 mobile-only; prototype evidence pending | mobile |
| 20 | Sales Person | W+M | — | — | UNVERIFIED | C73 web+mobile | |
| 21 | Principal (school_admin) | M | `principal_app_prototype.html` | Flutter principal | UNVERIFIED | prototype exists; mobile E2E pending | mobile |
| 22 | Vice Principal (C88) | M | `vice_principal_app_prototype.html` | Flutter | UNVERIFIED | D-020; prototype exists | mobile |
| 23 | School Coordinator (C89) | M | `school_coordinator_app_prototype.html` | Flutter | UNVERIFIED | D-020; prototype exists | mobile |
| 24 | Teacher | M | `teacher_app_prototype.html` | Flutter | UNVERIFIED | prototype exists | mobile |
| 25 | Student | M | `student_app_prototype.html` | Flutter | UNVERIFIED | prototype exists | mobile |
| 26 | Parent | M | `parent_app_prototype.html` | Flutter | UNVERIFIED | prototype exists | mobile |
| 27 | Owner (Primary Owner) | M | `owner_app_prototype.html` | Flutter | UNVERIFIED | prototype exists | mobile |

## §1b Owner-approved additions (F-01/F-04 answered "Approved", owner 2026-12-07) — routes/screens confirmed in-scope, currently generic navy Tailwind UI, need fidelity restoration to M3 design system
| # | Item | Surf | Prototype | Impl route | Status | Evidence | Notes |
|---|---|---|---|---|---|---|---|
| 28 | Vendor Approvals workflow | W | — (M3 console pattern) | `/approvals` | PARTIAL | route exists; generic UI | restore to M3 |
| 29 | Client management | W | — (M3 console pattern) | `/clients`, `/clients/[clientId]` | PARTIAL | route exists; generic UI | restore to M3 |
| 30 | School web console | W | — (school-data module; principal mobile proto is C22) | `/school/*` | PARTIAL | real backend /school/overview etc. live-verified (D-02) | restore to M3 |
| 31 | Ecommerce storefront | W | `ecommerce_storefront.html` | — (route missing) | BLOCKED | approved prototype exists; no route | build route from prototype |
| 32 | Reusable design library | W | `reusable_design_library.html` | — (design_studio.js exists, not wired) | BLOCKED | approved prototype exists; no route | build route from prototype |

## §2 Critical E2E journeys (role → real business endpoint)

| # | Journey | Start role | Terminal business endpoint | Status | Evidence |
|---|---|---|---|---|---|
| J1 | Vendor login → create client → student → proof → order | Main Vendor | persisted order/student rows | VC | Constituents each isolated-green: approvals.e2e-spec 13/13 (vendor application → main-vendor approve C11 scope → super-admin assign-role two-stage; state machine + RBAC 403s) + data-students.e2e-spec 3/3 (POST /clients/:id/students 201 CRUD; tenant isolation 404/empty-never-leak) + templates-proofs.e2e-spec 3/3 (proof) + orders.e2e-spec 5/5 (order release) + D-02 live login+scope. Commits 37d7f4a (approvals timeout fix) + prior. Not a single chained spec — recorded honestly. |
| J2 | Principal → approve proof → print order | Principal | order released to production | VC | bulk-sign-off.e2e-spec 5/5 (principal proof sign-off C36 audit, foreign-campus rejected empty-not-leak, idempotent skip, school_coordinator 403 C89) + orders.e2e-spec 5/5 (quote→accept→confirm→release→start-printing; release requires server-verified advance C69/C82), each isolated. Commit 3c63a7f (J2 verified this run) |
| J3 | Reprint submit → school approve → vendor route → resolve | Principal + Vendor | reprint resolved, DB row | VC | reprint-journey.e2e-spec 3/3 (submit→school-approve C1→resolve C38/C57→release-production C8=A→bill; free-replacement never billable; cancel C6=A); real reprint_requests/reprint_audit/production_jobs rows; live resolve 200 (was 500, fixed b4786c7) |
| J4 | Correction (D6=A) submit → teacher class-scoped resolve | Teacher | correction resolved | VC | corrections-journey.e2e-spec 4/4 (raise→teacher-approve C24 class-scoped→principal sign-off; not-assigned 403; teacher sign-off 403; reject path); real correction_requests/correction_audit rows |
| J5 | Production stage advance (queue→print→QC→dispatch) | PM + Operator | stage advanced + QC disposition | VC | orders.e2e-spec: happy path quote→accept→order→release→start-printing (4 audited actions); QC valid/invalid disposition (C31); release requires verified advance (C69/C82) |
| J6 | Dispatch → school receipt confirm (C26) | Vendor → Principal | delivery receipt recorded | VC | delivery.e2e-spec 5/5 (ready-for-dispatch → partial dispatch 60/100 → tracking → Principal confirms full receipt C26 (order_status delivered) → Teacher distributes student-wise → order closed; audit actions receipt.confirmed_full + receipt.distributed asserted; bad-qty 400, QC-fail blocked, vendor_admin 403 no dispatch.mark_ready) |
| J7 | Gate scan (C16) → staff record | School Staff | audit event + persisted gate_scans row | VC | D-03 RESOLVED (owner BUILD, migration 0039); student-identity-staff-finance.e2e-spec asserts `persisted:true` + real `gate_scans` row + audit_events; live E2E verified |
| J8 | Complaint open → triage → close (C37/C44) | Principal + Vendor | complaint resolved, SLA kept | VC | complaints-journey.e2e-spec 2/2 (raise open → assign triage C37 → resolve (no auto-close) → confirm-close closed; REAL complaints + complaint_events rows + audit history created/assigned/resolved/confirmed/closed; cross-tenant isolation empty-not-leak asserted). + live UUID guard fix (garbage id 404 was 500), commit 3c63a7f |
| J9 | Payment → webhook → invoice reconciled (C87) | Vendor | payment Successful + ledger reconcile | VC | finance.e2e-spec 8/8 (issue invoice → initiate → SIGNED webhook → paid, duplicate event idempotent C87/BR-090; partial → partially_paid, amount mismatch flagged not paid; invalid signature 401 never Successful BR-090; duplicate payment id no double credit BR-091; invalid amount 400/unauth 401; payment_link.paid by LINK id R-3; payment_link.paid NO server intent → flagged NO_PAYMENT_INTENT never Successful C87-safe) + orders.e2e-spec release allowed after verified advance (C69/C82). Both suites green isolated |
| J10 | ID card PDF download (class-wise, role-scoped) | Principal/Teacher | PDF generated from live project design | VC | id-card-pdf.e2e-spec 4/4 (single-student watermarked %PDF-1.4 Digital Copy, content-type application/pdf, id-card-ADM-9101.pdf; class-wise /id-cards/class-pdf role-scoped principal renders %PDF-1.4 id-cards-*.pdf from live template design; garbage student_id 404 empty-not-leak; other-campus student 404 cross-tenant). Commits b123881 + f3614b8 |

## §3 OUT OF SCOPE / BLOCKED (excluded from denominator with recorded basis)
| Item | Basis (directive/PRS/owner) |
|---|---|
| Driver GPS / background / live transport tracking | Directive §1.6 — legal/privacy; NOT authorized. GPS simulator script + driver app exist as prototype only. |
| ecommerce_storefront.html | Prototype exists but F-04 owner-gated (in-scope?) — NOT in denominator until owner confirms. |
| reusable_design_library.html | Same as above (F-04). |
| Phase 1 (unauthorized scope) | Directive §1.6 — Phase 1 stays unauthorized unless owner says otherwise. |
| Extra web routes `/school/*`, `/approvals`, `/clients`, `/signup/*` | F-01 owner-gated (approved or invented?) — not in denominator until owner resolves. |
| Shared `/dashboard` for roles with no web prototype | F-03 — mobile-only per C22; a faithful web build would invent UI. |

## §4 Verdict
Frozen denominator = **37 in-scope items** (27 role-surface + 10 journeys). Current VERIFIED COMPLETE (E3/E4 evidence): **12 role-surface (web consoles, worker/audit-recorded evidence)** + **4 journeys fully E2E (J3 reprint, J4 correction, J5 production-stage, J7 gate-scan)** = 16/37 ≈ **43%**. The remaining are PARTIAL (J1 vendor full-chain, J2 principal→proof→order, J8 complaint, J10 id-card PDF, + the 5 owner-approved role-surfaces), UNVERIFIED (J6 dispatch-receipt, J9 payment-webhook, mobile surfaces), BLOCKED-owner (2: storefront/design-library routes F-05d/e). Denominator history: 35 → +5 (F-01/F-04 Approved) → −3 (F-03 C22 mobile-first, school_admin/VP/Coordinator web surface OUT OF SCOPE) = 37. Journey VC statuses J3/J4 are THIS agent's isolated GREEN e2e runs (reprint-journey 3/3, corrections-journey 4/4, commit be95a64) asserting real DB rows; J5/J7 rest on recorded orders / student-identity-staff-finance e2e evidence + D-03. NOTE: web-console VC statuses rest on the fidelity worker's recorded evidence (commit + next build + live browser), not on this agent's independent run — flagged for spot-re-verification, not counted as unverified.