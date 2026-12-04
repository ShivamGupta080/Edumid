# EDUMID Reprint — Billing & Liability Rules

> **STATUS: PREPARATION ONLY.** Phase 1 implementation UNAUTHORIZED.
> Grounded in: PRS **C38** (cost/liability table) + **C57** (pricing) + the
> implemented `responsibilityForReason` map in the live reprint service.
> **No GST treatment, tax rate, price list or liability policy is invented here** —
> only the approved C38/C57 rules are restated and mapped.

---

## 1. The C38 cost/liability table (approved — implemented)

`responsibilityForReason` maps each approved reason to a charge responsibility
and a `billable` flag. This is the billing brain; it is already live.

| C38 reason | Responsibility | Billable to school? | Notes |
|---|---|---|---|
| `production_defect` | `vendor` | **false** (free replacement) | Printing/production defect → free to the school. |
| `edumid_mistake` | `edumid` | **false** | Internal EdumID mistake. |
| `vendor_mistake` | `vendor` | **false** | Vendor operational mistake. |
| `subvendor_mistake` | `subvendor` | **false** | Sub Vendor mistake. |
| `school_data_error` | `school` | **true** (after charge communicated) | School/Teacher data error **after proof approval**. |
| `lost_damaged` | `school` | **true** (after charge communicated) | C38: "school **or student**" — backend folds student into `school` (conflict C3). |
| `changed_photo` | `school` | **true** (after charge communicated) | New/changed photograph. |
| `duplicate_request` | `school` | **true** (after charge communicated) | Duplicate card requested. |
| `courier_damage` | `logistics` (default; overridable to `edumid` only) | **false** | C38 courier tie: EdumID **or** logistics; never the school. |
| `courier_loss` | `logistics` (default; overridable to `edumid` only) | **false** | Same courier tie. |
| `other` / unclear | `held` | **false** | Status → `hold`; charges **NOT finalised** (unit_price/total stay null) — C38 "hold for investigation". |

**Invariants (already enforced):**
- Only a **school-responsible** reprint is ever `billable`.
- `billable=true` **only** when `charge_communicated=true` (the school has been
  told the charge + reason — C57).
- The courier override is limited to `edumid`↔`logistics`; the approver can never
  assign a courier issue to the school.
- Unclear/`other` never finalises charges (stays `hold`).

---

## 2. The C57 pricing + communication rules (approved — implemented)

1. **Super Admin** sets the **platform default** rates and pricing rules, and the
   `max_price` cap.
2. A **Main Vendor** sets its **own** rates **within** the platform cap.
3. A **Sub Vendor** uses its **Main Vendor's** approved rates and sets none.
4. **The school must be told the charge and reason BEFORE confirming a billable
   reprint** — enforced by the `charge_communicated` gate on `resolve` and the
   `school_confirmed` attestation on `bill`.
5. **Verified production defects and operational mistakes are NOT charged to the
   school** (billable=false for vendor/edumid/subvendor/logistics responsibilities).
6. Approvals, rate changes and quantity adjustments are **audited** (`reprint_audit`).

**Price derivation:** `unit_price` is derived from the applicable `rate_source`
(platform → vendor → mainvendor precedence per C57), never trusted from the body.
`total_charge = unit_price × quantity` (after any audited quantity adjustment).

---

## 3. The two reprint types (owner clarification) — billing outcome

### Type 1 — Lost / physical-damage (card replacement)
- Reasons: `lost_damaged` / `changed_photo` / `duplicate_request`.
- Outcome: **school responsible, billable** at the applicable C57 rate —
  **after** the school is told the charge + reason (C57) and confirms.
- No proof change; no correction; original design/production reused where possible.

### Type 2 — Data-correction + reprint
- The **charge depends on the investigated root cause**, not the symptom:
  - Wrong data was a **school/teacher data error after proof approval** →
    `school_data_error` → **school, billable**.
  - Wrong data was a **vendor/sub-vendor/production mistake** →
    `vendor_mistake`/`subvendor_mistake`/`production_defect` → **free to the
    school** (responsible party absorbs cost).
- C38 explicitly: **"Responsibility unclear → hold for investigation and do not
  finalise charges."** So a Type-2 reprint whose cause is disputed stays
  `hold` (`held`) until the approver adjudicates.
- Type 2 also carries **correction** cost (the correction workflow) and possibly a
  **revised proof** (C7/C36) — separate from the reprint charge; the corrections
  module does **not** exist yet (see readiness report).

---

## 4. Billing surfaces (what the system must support — existing vs gap)

| Capability | Status |
|---|---|
| Free replacement (production/operational defect) | ✅ implemented (billable=false) |
| Paid reprint (school responsible) | ✅ implemented (billable=true after C57 gate) |
| Internal vendor liability (vendor/edumid absorbs cost) | ✅ implemented (C38 ledger tracks internal cost separately from customer billing) |
| Sub Vendor liability | ✅ implemented |
| Courier tie (edumid↔logistics) | ✅ implemented (overridable, never the school) |
| Investigation hold (no finalised charges) | ✅ implemented (`held`/`hold`) |
| **Student-level invoicing** (distinct `student` responsibility) | ⛔ GAP / conflict C3 — folded into `school` today |
| **Partial charge** | 🟡 Not observed in `resolve` — quantity adjustment exists; a true partial charge (e.g. 50%) would need an owner decision + field. |
| **Credit adjustment / reprint credit note** | 🟡 Not observed on the reprint module — finance has credit-note concepts (C85/C86) but not wired to reprints. |
| **Reprint invoice document** | 🟡 C57 says the invoice shows original order, reason, count, unit price — the billing/invoice integration is a finance-module concern (see readiness). |

**Accountant access:** the Accountant needs scoped read access to the C38
financial report (`GET /reprint/report`) — paid/free, liabilities, school charges,
pending payment. Role-matrix note: Accountant is not an approver, only a financial
reader. (A dedicated Accountant reprint view is a UI item — see UI spec.)

---

## 5. Hard constraints (do NOT invent)

- **Do not invent GST treatment, tax rates, price lists, or liability policy.**
  GST is **explicitly deferred (OD-3)** and C86 flags it needs professional
  validation. C57 pricing comes from SA/Main-Vendor rates only.
- **Never charge the school for a verified production/operational defect** (C57).
- **Never finalise charges on an unclear case** (C38 `held`/`hold`).
- **Never let the school be billed before it is told** the charge + reason (C57).
- **Never assign a courier issue to the school.**
- **Track customer billing separately from internal cost liability** (C38) —
  the free replacements appear in reports; internal cost is a separate ledger.

Full workflow: `EDUMID_REPRINT_WORKFLOW_MASTER.md`.
Conflicts: `EDUMID_REPRINT_PRS_CONFLICT_REPORT.md` (esp. C3 student class).
