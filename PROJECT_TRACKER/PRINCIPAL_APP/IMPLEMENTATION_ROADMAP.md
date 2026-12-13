# EdumID Principal App — Implementation Roadmap & Owner Decisions Required

> **STATUS: PLANNING ARTIFACT — NOT AN AUTHORISATION TO BUILD.**
> Authored under **RCN-12 Option 2: Phase 1 is NOT AUTHORIZED** (`OWNER_REVIEW_DECISIONS.md` §F). Nothing here may be implemented until the owner (a) approves the relevant design deliverables and (b) **explicitly authorizes Phase 1**. Technology approval (PostgreSQL/Flutter) is **not** Phase 1 authorization.
> This roadmap is the sequenced, acceptance-tested plan for the **already-audited** gaps. It complements — does not replace — the existing tracker set (`MASTER_PROGRESS.md` remains the single progress entry point).

---

## 0. Sequencing principle

Work is ordered by **dependency**, not by screen count. Three hard gates sit in front of any build:

1. **GATE-1 — Phase 1 authorisation** (owner). Until given, only read-only audit + design proposals are allowed. *(Currently: NOT AUTHORIZED — RCN-12 Option 2.)*
2. **GATE-2 — Amendment-batch approval** (owner). The reconciliation amendment batch (D-022 class-deletion rows, D-021-A login rows, RCN-12 canonical corrections F-1/F-2, and the four reconciliation reports) must be approved before canonical docs/registers are edited.
3. **GATE-3 — Per-feature owner decisions** (below). Some features cannot be built correctly until their specific business decision is ruled (e.g. GST/D-005).

## 1. Owner decisions REQUIRED before implementation (Deliverable 6)

These are **not** recommendations — each is a genuine blocker. Where the decision is externally blocked, it is marked.

| ID | Decision required | Blocks | Source |
|---|---|---|---|
| **OD-1** | **Approve the reconciliation amendment batch** — D-022 class-deletion rows (A.5 patches A-1…A-5), D-021-A login rows (C.4 patches C-1…C-3), RCN-12 canonical corrections (patches F-1/F-2), and commit-or-hold the four reconciliation reports. | All canonical doc/register edits. | `OWNER_REVIEW_DECISIONS.md` §A.5/§C.4/§F.3 |
| **OD-2** | **D-014 session policy** — finalise session values (idle/absolute/concurrent), keeping C61/C62 baselines (school-side idle = none). | Any session/token finalisation. Values stay configurable until ruled. | `Reports/PreM1_Review/02_D014_Session_Policy_Review.md` |
| **OD-3** | **GST treatment on client direct orders** — taxable at 18%? B2B vs B2C? | B5 money model. **EXTERNALLY BLOCKED on D-005 (CA).** | `B5_CHECKOUT_ARCHITECTURE.md` §11 (D-A) |
| **OD-4** | **B5 direct-order concept sign-off** — approve `client_orders`/`client_order_items` architecture + PRS §26 amendment (new C-number). | All 4 checkout interactions + order-create path. | `B5_CHECKOUT_ARCHITECTURE.md` (D-B…D-F) |
| **OD-5** | **C75 privacy boundary on direct orders** — which identity fields may the vendor see? | Vendor-facing order projection. | `B5_CHECKOUT_ARCHITECTURE.md` §11 (D-C) |
| **OD-6** | **Class-deletion automated e2e tests** — currently MISSING (implementation verified but untested). Authorise writing the e2e spec (A.5 patch A-5). | Marking class-deletion VERIFIED_COMPLETE. | `OWNER_REVIEW_DECISIONS.md` §A.3/A.5 |
| **OD-7** | **B4 Postgres recovery** — authorise recovering the `data` cluster (or provide a healthy DB) to enable live e2e / the `62/62` re-run. | Live end-to-end verification of anything. | `BLOCKERS_AND_DECISIONS.md` (B4) |
| **OD-8** | **Prototype gap disposition** — for each dead-button/missing-control found in the 146-interaction audit, decide build-vs-hide (the no-fake-success rule requires hiding what has no backing). | Interaction-completeness work. | `BUTTON_INTERACTION_INVENTORY.md` |

## 2. Phases (post-authorisation)

Each phase lists scope, dependencies, and **acceptance criteria** (the verifiable definition of done).

### Phase R0 — Foundation hygiene (smallest, unblocks verification)
**Scope:** recover the Postgres `data` cluster (OD-7); apply the pending additive migrations (`0014_design_vdp`, `0026_transport_gps`, `0027_class_deletion_policy`, and `0028 notices.read_at` already committed) to a healthy DB; commit-or-hold the reconciliation reports (OD-1).
**Depends on:** GATE-2, OD-1, OD-7.
**Acceptance criteria:**
1. `pg_isready` on :5433 returns "accepting connections"; backend on :3000 serves a DB-backed route with 200.
2. All pending migrations applied; schema matches the service code (no missing column/table).
3. The four reconciliation reports are either committed (with the amendment batch) or explicitly held — no orphaned untracked reports.
4. A clean e2e run is possible; the owner-developed `62/62` suite can be re-run on a healthy DB to produce **original evidence** (its authorship and prior result remain preserved regardless of this re-run).

### Phase R1 — Authorised-gap closure WITHOUT new concepts
**Scope:** close the interaction gaps that need **no new business rule** — the dead-buttons/missing-controls the audit surfaced that already have a backing endpoint or an honest "hide it" resolution (per OD-8): e.g. reports `export-reports`, formset Save/Required/Show toggles + admission-number card + custom-fields, proofs bulk-approve bar, profile correction flow, classes Full/Partial + live tile counts. Hide (do not fake) any control with no backing.
**Depends on:** GATE-1, GATE-2, OD-8.
**Acceptance criteria:**
1. Every control in `BUTTON_INTERACTION_INVENTORY.md` is either **LIVE** (real endpoint), **HONEST-SAMPLE** (documented why), or **HIDDEN** (removed per no-fake-success). **Zero DEAD-BUTTON / zero fake-success** remain.
2. For each newly-wired action: `flutter analyze` 0 errors + one green `flutter build apk --debug` for the batch + API-level curl proves the endpoint status.
3. `PROTOTYPE_COMPLIANCE.md` shows no `stub`/`divergent` on the affected screens.

### Phase R2 — Class-deletion verification (closes OD-6)
**Scope:** author the class-deletion e2e spec (block-with-active-students → 409 `CLASS_HAS_STUDENTS`; delete-at-zero-active; soft-deleted students don't block; no cascade; restore preserves id + audit; cross-tenant 404).
**Depends on:** GATE-1, OD-1, OD-6, R0 (healthy DB).
**Acceptance criteria:**
1. New e2e spec passes against a healthy DB; covers all cases in `OWNER_REVIEW_DECISIONS.md` §A.5 (A-5).
2. Class-deletion can be marked **VERIFIED_COMPLETE** (implementation + tests), not just IMPLEMENTED.

### Phase R3 — B5 direct-checkout (the largest gap)
**Scope:** build the `client_orders` + `client_order_items` model, `POST /client/orders`, payment initiation (reuse existing Razorpay gateway), order lifecycle, audit, and the Flutter 4-step checkout. Full spec = `B5_CHECKOUT_ARCHITECTURE.md`.
**Depends on:** GATE-1, **OD-3 (GST/D-005)**, **OD-4 (B5 sign-off)**, **OD-5 (C75)**, R0.
**Acceptance criteria:** `B5_CHECKOUT_ARCHITECTURE.md` §12 (all 10 criteria), including server-side total recomputation, cross-tenant 404, signature-verified webhook, cancel-only-while-requested, audit rows, additive idempotent migration `0029_client_orders.sql`, and GST read from configuration (never hard-coded).

### Phase R4 — D-014 session policy application (closes OD-2)
**Scope:** apply the ruled session values via configuration (they are already read from config, never hard-coded).
**Depends on:** GATE-1, OD-2.
**Acceptance criteria:** configured values match the ruled D-014 policy; C61/C62 baselines preserved; no hard-coded session numbers.

## 3. Dependency graph (condensed)

```
GATE-1 (Phase 1 auth) ─┬─► R1 (no-new-concept gaps) ──► interaction completeness
GATE-2 (amendments) ───┤
OD-1 ──────────────────┤
OD-7 (B4 DB) ──────────┴─► R0 (hygiene) ──► R2 (class-deletion e2e, OD-6)
OD-3 (GST/D-005, CA) ──┐
OD-4 (B5 sign-off) ────┼─► R3 (B5 checkout)
OD-5 (C75 privacy) ────┘
OD-2 (D-014) ────────────► R4 (session policy)
```
**Critical path:** OD-1 + OD-7 → R0 → (everything that needs a live DB). B5 is gated behind OD-3/OD-4/OD-5, and OD-3 is externally blocked on the CA — so **B5 cannot start until the CA rules on GST** (or the owner de-scopes GST to a provisional configurable default).

## 4. What is deliberately NOT in this roadmap

- No implementation of any Phase above is authorised now (RCN-12 Option 2).
- No source/schema/migration/prototype change, no migration execution, no DB seeding, no Postgres recovery (owner boundary §E).
- The 27-Nov "authorised Phase 1" record is **superseded** (Option 2); this roadmap does NOT treat the existing M1–M7 code as authorisation.

---

### Non-finality

This roadmap is a **planning proposal**. It is **NOT** an authorisation to build and does not modify any approved decision. Every phase is gated on GATE-1 (Phase 1 authorisation) plus the owner decisions listed. Acceptance criteria are the intended definition of done, to be confirmed at build time. The existing implementation and all prototype/source files are **preserved untouched**.