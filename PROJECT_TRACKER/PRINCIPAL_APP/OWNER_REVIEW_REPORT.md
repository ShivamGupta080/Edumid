# EdumID Principal App — Owner Review Report (Round 2)

> **STATUS: READ-ONLY REVIEW ARTIFACT. NOT AUTHORISATION.**
> Context: **RCN-12 Option 2 — Phase 1 NOT AUTHORIZED** (`OWNER_REVIEW_DECISIONS.md` §F), final. This report reconciles the audit, briefs the owner decisions, and reviews the GATE-2 amendment patches. Nothing here is approved by being written; nothing here modifies source/schema/prototype. No patch is applied.

---

# Part 1 — Reconciled 146-interaction audit counts

**Verdict on the discrepancy:** the reported totals (36+6+18+61+24+3 = **148**) are **internally consistent and correct** for the covered set — but the headline "146" is **not** the full prototype interaction count. It is the **lowercase-only subset**.

| Reconciliation question | Finding |
|---|---|
| 1. Do categories overlap? | **No.** Each of the 148 covered IDs is in **exactly one** bucket. The apparent "overlap" is the 18 DEAD-BUTTON IDs each **re-listed** in the "Dead buttons — 18" summary section (lines 191–208) — a re-list, not a cross-bucket classification. |
| 2. Duplicate data-act identifiers? | **18 IDs appear twice** (once in the main table, once in the summary list): `ack-delivery`, `approve-reprint`, `assign-class`, `assign-role`, `assign-subject`, `export-reports`, `fs-add`, `fs-on`, `fs-req`, `logout`, `notifications`, `pa-send`, `PR-ec-pay`, `PR-ec-place`, `raise-complaint`, `reject-reprint`, `save`, `save-vcard-fee`. Raw table rows = **166** = 148 distinct + 18 re-listed. |
| 3. Any entry counted twice? | **No double count in the bucket totals.** The 18 dead buttons are counted once (18) in the bucket and merely re-enumerated in the summary. |
| 4. Is 146 the correct distinct count? | **NO — it is the lowercase-only subset.** True case-sensitive universe = **246 distinct** `data-act` identifiers (336 raw occurrences): 146 lowercase + **100 uppercase `PR-*`**. The audit covers **148 IDs** (146 lowercase + `PR-ec-place` + `PR-ec-pay`); **98 uppercase `PR-*` interactions are unaudited**. |
| 5. Corrected totals & methodology | Universe **246**; covered **148** (buckets 36/6/18/61/24/3 = 148, no overlap); **98 unaudited** (gap). **MISSING (61) conflates** "never built" (56) vs "intentionally removed, no backing endpoint" (5: `new-complaint`, `prev-proof`, `submit-complaint`, `view-proof`, `zoom-proof`) — recommend splitting into MISSING-BUILD vs REMOVED-NO-BACKING. 3 UNCERTAIN left for owner confirmation. |

**Methodology correction (recorded in `BUTTON_INTERACTION_INVENTORY.md` header; no row reclassified):**
- The "complete 146-interaction audit" is **complete for the lowercase scope** the owner set. It is **not** the full prototype interaction set — 98 `PR-*` interactions (checkout cart `PR-ec-qty-*`/`add`/`inc`/`dec`/`remove`/`buynow`/`save-address`/`step`, student workflow `PR-stu-*` (20), custom-fields `PR-cf-*` (10), new-student `PR-ns-*` (9), quote `PR-quote-accept/decline`, RBAC/ABAC, user/role mgmt `PR-cr-*`/`PR-open-*`/`PR-user-*`, profile `PR-profile-*` (8), signature `PR-mgr-sign*` (3), filters, `PR-close-*`, misc) remain to be audited in a **follow-up read-only pass** (recommended, not started — scope is the owner's).
- **Recommendation:** owner either (a) confirms the 146-lowercase scope and accepts the 98-uppercase gap as a follow-up, or (b) extends the audit to all 246 now. No classification is changed either way.

---

# Part 2 — Eight owner decision briefs

> Each brief: ID · question · affected approved requirements · options · consequences · recommendation · dependencies · CA/legal. No decision is inferred as approved; these are the questions only the owner can answer.

### OD-1 — Approve the reconciliation amendment batch (GATE-2)
- **Question:** Approve applying the D-022 (class-deletion) patches **A-1…A-5**, D-021-A (login) patches **C-1…C-3**, and RCN-12 canonical corrections **F-1/F-2**, and commit-or-hold the four reconciliation reports?
- **Affected approved requirements:** D-022 (approved 02 Dec), D-021-A (approved 01 Dec), RCN-12 Option 2 (approved 02 Dec). Canonical docs/registers currently do **not** reflect them.
- **Options:** (a) approve full batch + commit the four reports; (b) approve full batch, hold reports untracked; (c) partial (class-deletion only); (d) defer.
- **Consequences:** (a/b) PRS/registers/change-log become consistent with approved decisions (v0.8), RCN-12 supersession recorded, D-022/D-021-A rows added; (c) leaves login + RCN-12 contradictions uncorrected; (d) canonical docs stay internally contradictory (RCN-12 B.4).
- **Recommended:** (b) — apply the patches, hold the four reports untracked pending your final commit decision. (a) if you want them committed now.
- **Dependencies:** Owner approval. Note **A-5** (new e2e spec) is a test file — authored only after Phase 1 authorization.
- **CA/legal:** No (document/governance consistency).

### OD-2 — D-014 session policy (finalise values)
- **Question:** What are the final per-role session values (idle / absolute / concurrent)? Baseline: school-side idle = **NONE** (C62), 15-min token + rotating refresh (C61/C66).
- **Affected requirements:** C61 (session cap), C62 (inactivity), D-014, PreM1_Review/02 (provisional role-wise comparison).
- **Options:** (a) confirm C62 school-side idle=NONE + set absolute/concurrent; (b) keep UNDER REVIEW; (c) adopt a different profile.
- **Consequences:** session/token config finalisation; (b) keeps values configurable/provisional (safe default).
- **Recommended:** (b) keep UNDER REVIEW until ruled; then (a). Values must never be hard-coded regardless.
- **Dependencies:** Owner; security review. **CA/legal:** No.

### OD-3 — GST on client direct orders (B5 D-A) — **externally blocked on D-005 (CA)**
- **Question:** Is a direct client order taxable at 18%? Is the school B2B (input-credit) or B2C? Or exempt?
- **Affected requirements:** D-005 (GST — **BLOCKED, CA**), prototype `PR_ecTotals` (hard-codes 18%), invoice/GST semantics.
- **Options:** (a) 18% B2B (school input-credit); (b) 18% B2C; (c) exempt/0%; (d) **configurable provisional default** (recommended until CA rules) — never hard-code.
- **Consequences:** money model, GST amount snapshot, invoice, tax filing; (a/b) changes tax liability; (d) is a build-guard, not a rule change.
- **Recommended:** (d) — read from configuration, clearly provisional, until the CA rules on D-005.
- **Dependencies:** **D-005 (CA) — external.** Blocks the B5 money model (OD-4). **CA/legal: YES.**

### OD-4 — B5 direct-checkout concept sign-off (D-B, D-D, D-E, D-F)
- **Question:** Approve the `client_orders`/`client_order_items` model + `POST /client/orders` + order lifecycle + payment integration (per `B5_CHECKOUT_ARCHITECTURE.md`), and record the PRS §26 amendment (new C-number)?
- **Affected requirements:** C36 (quote→order), C26 (delivery ack), C75 (privacy), C87 (payments), prototype 4-step checkout; **new business capability — needs a PRS row** (no invented rules).
- **Options:** (a) approve architecture + PRS amendment; (b) approve with changes; (c) defer.
- **Consequences:** (a) unblocks the 4 checkout interactions + order-create path; **D-E** decides whether direct orders feed existing `print_orders` (smaller) or need vendor-side handling (larger); **D-D** decides payment methods at launch (UPI/card/netbank/COD; Razorpay reuse vs COD-only).
- **Recommended:** (a) approve architecture + record the PRS amendment; scope = D-E decision; money model gated on OD-3.
- **Dependencies:** OD-3 (GST), OD-5 (C75), OD-8 (gap disposition), Phase 1 authorization. **CA/legal:** Partial (payment terms/processor; PRS §26).

### OD-5 — C75 privacy boundary on direct orders (B5 D-C)
- **Question:** Which identity fields may the vendor see on a client direct order — delivery address only, or address + school name?
- **Affected requirements:** **C75** (vendor cannot see school_name), C28 (visibility), privacy.
- **Options:** (a) delivery address only, no school identity (C75-safe); (b) address + school_name; (c) minimal.
- **Consequences:** data-privacy compliance; vendor-facing projection. (b) risks a C75 breach.
- **Recommended:** (a).
- **Dependencies:** None beyond owner. **CA/legal: YES (data privacy).**

### OD-6 — Class-deletion automated e2e tests (A-5)
- **Question:** Authorize authoring `class-deletion.e2e-spec.ts` (A-5)? (Implementation exists and is verified; automated tests are the missing piece.)
- **Affected requirements:** D-022, A.3/A.5 (class-deletion VERIFIED_COMPLETE needs tests).
- **Options:** (a) yes (post-Phase-1-auth); (b) no/defer.
- **Consequences:** (a) lets class-deletion move IMPLEMENTED → VERIFIED_COMPLETE; (b) stays IMPLEMENTED-with-gap.
- **Recommended:** (a) once Phase 1 is authorized and a healthy DB exists (OD-7).
- **Dependencies:** OD-1, OD-7. **CA/legal:** No.

### OD-7 — B4 Postgres recovery / healthy DB
- **Question:** Authorize recovering the portable `data` cluster (`0xC0000142` — Windows DLL/AV/process-env) or provide a healthy DB?
- **Affected requirements:** live e2e + the owner-developed `62/62` re-run (original evidence).
- **Options:** (a) owner authorizes the documented recovery procedure; (b) owner provides a healthy DB; (c) defer (audit-only continues).
- **Consequences:** (a/b) unblocks all live verification; (c) keeps verification blocked (B4), audit unaffected.
- **Recommended:** (a)/(b) when you want live verification; (c) acceptable for audit-only. Recovery is a manual/owner step (no code change).
- **Dependencies:** Owner manual action. **CA/legal:** No.

### OD-8 — Prototype gap disposition (build-vs-hide)
- **Question:** For each of the 18 dead buttons + missing controls in the audit, **build** (has backing endpoint) or **hide** (no backing — no-fake-success rule)?
- **Affected requirements:** no-fake-success (Command §5), prototype compliance, C25/C26/C36/C37, interaction completeness.
- **Options:** (a) hide no-backing controls + build backed ones; (b) build all; (c) per-control list.
- **Consequences:** (a) removes fake-success; (b) risks fake-success if unbacked; (c) most explicit.
- **Recommended:** (a) with the per-control list from `BUTTON_INTERACTION_INVENTORY.md` (dead-buttons section + missing-APIs list).
- **Dependencies:** OD-4 (B5 checkout), Phase 1 auth. **CA/legal:** No.

---

# Part 3 — GATE-2 amendment review (patches presented, NOT applied)

> Source of authority for every patch = the cited **owner-approved decision** (D-ID + date). The PRS is edited **only** through §26 change control; additive patches preserve original history; no older decision removed. **No patch in this section has been applied.**

### F-1 / F-2 — RCN-12 Option 2 canonical corrections (from `OWNER_REVIEW_DECISIONS.md` §F.3)

| Patch | Doc | Existing wording | Proposed wording | Reason | Authority |
|---|---|---|---|---|---|
| **F-1a** | `07_AI_AGENTS/PROJECT_STATUS.md` (line 6) | "**Current phase:** Phase 1 — M1+M3 COMPLETE, M4 core DONE, M5 core DONE, M7 mobile app (owner authorized 27 Nov 2026, overnight build)" | "**Current phase:** Phase 1 — **NOT AUTHORIZED** (RCN-12 Option 2, owner, 02 Dec 2026). Existing M1–M7 implementation **un-authorized-but-preserved**… 27 Nov record **SUPERSEDED by 02 Dec Master Project Policy §2.3**." | Internal contradiction (line 6 vs line 22/32); Option 2 makes line 22/32 correct, line 6 stale | RCN-12 Option 2 (owner, 02 Dec 2026) |
| **F-1b** | `07_AI_AGENTS/PROJECT_STATUS.md` (line 32) | "**Phase 1 is NOT authorized** — technology approval is not Phase 1 authorization." | "**Phase 1 is NOT authorized (RCN-12 Option 2, owner-confirmed 02 Dec 2026, FINAL).** Technology approval is not Phase 1 authorization. Existing M1–M7 code preserved untouched but confers **no** authorization. See OWNER_REVIEW_DECISIONS.md §F." | Restate as final + cite the decision | RCN-12 Option 2 |
| **F-2** | `docs/superpowers/specs/2026-11-27-m1-foundation-design.md` (line 3) | "> Approved for build · 27 Nov 2026 · Owner authorized Phase 1 (this session)." | Same + "**⚠ SUPERSEDED (RCN-12 Option 2, owner, 02 Dec 2026).** Phase 1 is **NOT AUTHORIZED**… reference only; existing implementation un-authorized-but-preserved… See OWNER_REVIEW_DECISIONS.md §F." | The header asserts an authorization Option 2 supersedes; supersede with a **banner**, not erasure | RCN-12 Option 2 |

### A-1…A-5 — D-022 class-deletion (from `OWNER_REVIEW_DECISIONS.md` §A.5/A.6)

| Patch | Doc | Change | Authority |
|---|---|---|---|
| **A-1** | `15_Decisions_Requiring_Owner_Approval.md` | Append D-022 row: "**APPROVED (02 Dec 2026)**… 8-point rule… adds C91… e2e tests still MISSING… pending §26." | D-022 (owner, 02 Dec 2026) |
| **A-2** | `11_CHANGE_LOG.md` | Append v0.8 row: "02 Dec 2026 · D-022 approved… soft delete only at ZERO active students… no cascade… audited… No automated tests yet — gap." | D-022 |
| **A-3** | `01_MASTER_PRS.md` §3 | Add proposed **C91** row (class deletion) via §26, additive: soft-delete ONLY at zero active; blocked with count; never cascades students; references preserved; audited; restore preserves id, name-clash blocks; integrity reported not bypassed. | D-022 |
| **A-4** | `04_DATABASE/migrations/0027_class_deletion_policy.sql` | Header comment only (no SQL change): cite D-022 + the zero-active/soft-delete/no-cascade/audited rule. | D-022 |
| **A-5** | `03_SOURCE_CODE/backend/test/class-deletion.e2e-spec.ts` (NEW) | Cover: 409 CLASS_HAS_STUDENTS with N active; delete at zero active; soft-deleted don't block; no cascade; restore preserves id+audit; audit rows; cross-tenant 404. **To be authored after Phase 1 authorization.** | D-022 |

### C-1…C-3 — D-021-A login (from `OWNER_REVIEW_DECISIONS.md` §C.4)

| Patch | Doc | Change | Authority |
|---|---|---|---|
| **C-1** | `15_Decisions_Requiring_Owner_Approval.md` | Append D-021-A row after D-021: management roles = mobile+School Code (credential after approval); Super Admin/Admin = User/Email/Mobile + Password + **OTP every login**; forgot-password OTP only when EVERY credential valid (else specific-error); does NOT change §3/§2/§5. | D-021-A (owner, 01 Dec 2026) |
| **C-2** | `11_CHANGE_LOG.md` | Append v0.8 row: "01 Dec 2026 · D-021-A approved… Super Admin/Admin Password+OTP (C60)… forgot-password OTP only if valid… Source 14_LOGIN_SIGNUP_AUTH_DECISION.md §8." | D-021-A |
| **C-3** | `01_MASTER_PRS.md` §13.5/§14 | The proposed **C91** row must carry the D-021-A login+forgot-password rules **verbatim** (already proposed in `MASTER_PRS_AMENDMENT_PLAN.md` AM-04; extend with D-021-A §8.1/§8.2 without altering meaning). | D-021-A |

### Register / change-log entries deliberately NOT made (queued, `OWNER_REVIEW_DECISIONS.md` §F.4)
- D-022 register row (A-1), D-021-A register row (C-1), `11_CHANGE_LOG.md` v0.8 rows (A-2, C-2), and an RCN-12 Option 2 register row — all **canonical** files, edited only as part of the approved amendment batch. No ADR is created for RCN-12 (it resolves an authorization conflict; PostgreSQL/Flutter/Next.js ADRs unaffected).

---

# Verification

- **Read-only engagement.** No source, prototype, schema, or migration modification; no DB operation; no migration execution; no seeding; no Postgres recovery.
- **No commit, no staging.** HEAD remains `0ccac6a`; staging area empty.
- Existing Principal tracker and all reports **preserved**; the four reconciliation reports remain untracked (per owner).
- Audit categories were **reconciled, not silently changed** — the reconciliation note in `BUTTON_INTERACTION_INVENTORY.md` corrects totals/methodology only; no row's classification was altered.

---

### Non-finality

This report is a **review artifact**, not approval. The 8 decisions are **open** until the owner rules on each; the amendment patches are **presented, not applied**; nothing becomes binding without explicit owner action. **Phase 1 remains NOT AUTHORIZED (RCN-12 Option 2, final).** No implementation starts.