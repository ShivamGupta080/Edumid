# EDUMID Reprint — Role & Permission Matrix

> **STATUS: PREPARATION ONLY.** Phase 1 implementation UNAUTHORIZED.
> Grounded in: the live `reprint` module (`APPROVER_ROLES`), the `reprint.approve`
> permission grants in the DB (inspected 2026-12-04), and PRS C25 / C31 / C38 /
> C57 / C88 / C89 / §14.3 / §14.9.
>
> **Tenancy invariants (all roles):** every reprint is scoped through
> `order → project → client`. A school acts only on its **own** orders/students;
> a vendor only on its **own / serviced** clients; a Sub Vendor only on its
> **assigned** clients/projects; Super Admin sees all. A body/query
> `client_id`/`vendor_id` is **never trusted** — scope is resolved from the
> VERIFIED token (already enforced server-side in `ReprintService`).

---

## 1. The two approval axes (why two roles can both "approve")

There are **two distinct approval axes** in the PRS. Conflating them is the
root of the R-4 conflict (see the conflict report, C1):

| Axis | What it decides | Who (PRS) | Implemented? |
|---|---|---|---|
| **School-side approval (C25)** | "Should this reprint happen?" — the school authorises the request. Student→Teacher→Principal; Teacher→Principal; Principal may self-approve school-side. | `school_admin` (Principal); VP **only within limits the Principal sets** (C88) | **GAP — build as Option A** (owner ruling 2026-12-04): new `POST /reprint/:id/school-approve` + `reprint.school_approve` permission. |
| **Charge-liability + pricing approval (C38/C57)** | "Who pays, how much, is it billable?" — assigns C38 responsibility, C57 unit price, `billable`, records `charge_communicated`. | Super Admin + vendor-side | **YES** — `POST /reprint/:id/resolve`, gated to `APPROVER_ROLES`. |

The task's "Principal must not bypass mandatory Vendor/Admin approval" +
"Vendor/Admin Review" align with this split: the **school** authorises the
request; the **vendor/platform** assigns the charge. The GAP is that the
school-side axis has no backend step.

---

## 2. Role × reprint-action matrix

Legend: ✅ allowed & implemented · 🟡 allowed in PRS but **not implemented** (GAP) ·
⛔ not permitted · — not applicable.

| Role | Raise reprint | School approve (C25) | Resolve charge/price (C38/C57) | Bill (C57) | Set rates (C57) | View list/report | Notes |
|---|---|---|---|---|---|---|---|
| **Super Admin** | ✅ | — | ✅ (`resolve`) | ✅ (`bill`) | ✅ platform default + caps | ✅ all | Platform authority; sets C57 default rates & max caps. |
| **Main Vendor** | ✅ (own/serviced clients) | — | ✅ | ✅ | ✅ own within SA cap | ✅ own (+view-only subs) | C57: own rates within platform limit. |
| **Vendor Admin** | ✅ | — | ✅ | ✅ | ✅ own within SA cap | ✅ own | Member of `APPROVER_ROLES`. |
| **Sub Vendor** | ✅ (assigned only) | — | ✅ | ✅ | ⛔ (inherits Main Vendor's rates) | ✅ own | C57: Sub Vendor uses Main Vendor's approved rates, sets none. |
| **Production Manager** | ✅ (C31 QC → reprint) | — | ✅ | ✅ | ⛔ | ✅ | C31/C38: records QC failure, raises reprint, may approve internal printing defects (§14.8 line 867). **Must NOT override commercial/financial liability** — enforce on `resolve`. |
| **Principal (school_admin)** | 🟡 (C25 initiate; mobile currently read-only) | 🟡 **GAP** (C25 authorises; no backend step) | ⛔ (currently) — see R-4 | ⛔ | ⛔ | ✅ (LIVE read) | C25: may initiate **and** approve school-side. NOT in `APPROVER_ROLES` today. **Blocking decision (C1).** |
| **Vice Principal** | 🟡 | 🟡 within Principal-set limits (C88) | ⛔ | ⛔ | ⛔ | ✅ (school) | C88: may **not** approve reprints beyond limits the Principal sets. |
| **Coordinator** | 🟡 (raise + track) | ⛔ | ⛔ | ⛔ | ⛔ | ✅ (LIVE read) | C89: holds **no** `reprint.approve`. |
| **Teacher** | 🟡 (raise for assigned students; screen is sample-only today) | 🟡 (Teacher→Principal for own; cannot approve own when approval is Principal's) | ⛔ | ⛔ | ⛔ | 🟡 (sample screen) | C24/C25: class-scoped; raises + tracks; no final approve of own. |
| **Student / Parent** | 🟡 (school-mediated only, C25) | ⛔ | ⛔ | ⛔ | ⛔ | 🟡 (sample screen) | **No direct→vendor submission** (conflict C7). Goes Teacher→Principal. |
| **Accountant** | ⛔ | ⛔ | ⛔ | ⛔ | ⛔ | ✅ (C38 financial report, scoped) | Needs read access to C38 financial records (paid/free, liabilities, charges) — see billing doc. |
| **Machine Operator** | ⛔ (raises via PM/QC flow) | ⛔ | ⛔ | ⛔ | ⛔ | 🟡 (production side) | Operator works the linked production sub-batch, not the reprint record. |

## 2.1 Correction-flow roles (Type-2 — owner design 2026-12-04)

| Role | Correction action |
|---|---|
| Student / Parent | Raise (see OLD data → checkbox → fill correct data → evidence). |
| Teacher | Review + approve student/parent-raised corrections (class-scoped, C24); self-initiate when the Teacher's own data-filling was the fault. |
| Principal / Vice Principal / Super Principal / Coordinator | **Final sign-off** on the correction — any authorized member of the set, no threshold (owner ruling 2026-12-04). |

---

## 3. Permission keys

- **`reprint.approve`** — the RBAC permission key guarding reprint approval. In the
  live DB it is granted to: `super_admin`, `main_vendor`, `vendor_admin`,
  `sub_vendor`, `production_manager`. **`school_admin` does NOT hold
  `reprint.approve`** — which is why the mobile Principal approve/reject is
  honest-blocked (R-4).
  - If the owner picks **(A)** (two-stage) in conflict C1, a **new** key such as
    `reprint.school_approve` should be introduced and granted to
    `school_admin` (+ VP within limits) — **not** reuse `reprint.approve`
    (which carries the C38/C57 vendor charge-assignment semantics).
  - If the owner picks **(B)**, `reprint.approve` is granted to `school_admin`
    (a PRS interpretation change — recorded, not silent).
- **`reprint_rates.set`** — exists in the permission set (Super Admin / Main
  Vendor for C57 rate setting).
- **`charge_communicated`** is an **attestation flag** on `resolve`, not a
  permission — it must be `true` before a school-responsible reprint becomes
  `billable` (C57: school told charge+reason first).

---

## 4. Role-boundary guardrails to enforce on build

1. **No self-approval** — a user cannot approve a request they raised (already a
   PRS rule; enforce in both approval axes).
2. **PM cannot set/override commercial liability or price** — PM may raise + may
   approve *internal printing defects* (§14.8 line 867) but the C38 charge and
   C57 price assignment must not be overridable by PM where it changes who pays
   the school. Enforce on `resolve`.
3. **VP bounded by Principal-set limits** (C88) — school-side approval by a VP
   must respect the limits the Principal configured.
4. **Sub Vendor isolation** — only assigned clients/projects; inherits Main
   Vendor rates; never sets rates.
5. **Coordinator** — raise + track only; no approval.
6. **Student/Parent** — school-mediated only; never approve, never release
   production, never alter proof, liability or billing.
7. **Teacher** — class-scoped (C24); cannot approve own request when approval is
   Principal's.

Full workflow context: `EDUMID_REPRINT_WORKFLOW_MASTER.md`.
Billing/liability detail: `EDUMID_REPRINT_BILLING_LIABILITY_RULES.md`.
