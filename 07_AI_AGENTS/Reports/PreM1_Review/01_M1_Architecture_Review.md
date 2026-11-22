# EDUMID — PRE-M1 M1 ARCHITECTURE REVIEW

> Independent review · 22 Nov 2026 · **Review only — no code, no migration.**
> Reviewed: `Reports/Phase1/M1/01…08` against `00_MASTER_KNOWLEDGE/01_MASTER_PRS.md` + approved decisions.
> Verdict: M1 spec set is coherent and PRS-aligned; **findings below must be resolved before M1 build.**

## 1. What was reviewed
All 8 M1 documents: 01 DB design, 02 identity/auth, 03 tenancy, 04 RBAC, 05 audit, 06 API contracts,
07 security/negative tests, 08 task breakdown & acceptance.

## 2. Missing requirements (must add)

| ID | Gap | PRS source | Where to fix |
| --- | --- | --- | --- |
| MR-1 | **`POST /auth/signup/school`** endpoint absent from the API contract | §20.2 Auth | 06_API_Contracts |
| MR-2 | **`POST /auth/reset-password`** absent (only forgot-password listed) | §20.2 Auth | 06_API_Contracts |
| MR-3 | **Pending accounts get a restricted token** — not documented anywhere | §20.2 Auth ("Pending accounts get a restricted token") | 02 + 06 |
| MR-4 | **Verify & Lock** / `student.lock` guard — Edit-student rule (Admission Number protected, later changes via change request, C7/C24) not in the DB or task doc | §9 Edit student data | 01 + 08 |
| MR-5 | **Separate state machines** (Project, Quote, Print Order, Production Job, Student — never one shared status field) not stated in the DB design | §2.3 "Do not use one shared status field" | 01_PostgreSQL |
| MR-6 | **Issued invoice immutability** (never overwritten, C8) — DB rule + audit not stated | §2.3, C8 | 01 + 05 |
| MR-7 | **Vendor code uniqueness (mID1008+, never reused) and school-code normalization/uniqueness (C22, every campus an independent school)** not in the DB design | §2.2, C22 | 01_PostgreSQL |
| MR-8 | **C62 inactivity rule** — Principal/Teacher/Staff stay active after long no-login; inactivity alone NEVER logs out; must be in the session/acceptance docs | C62 | 02 + 08 |
| MR-9 | **C66 user-suspension scoping** — Principal suspends Teachers/Staff in own school, never another Principal or Super Admin; Teachers suspend nobody | C66, §9 Suspend a school user | 04_RBAC |
| MR-10 | **C62–C65 account/school lifecycle permissions** (deactivation Super Admin only, suspend school C65, permanent school deletion C64) not fully enumerated in the RBAC matrix | §9, C62–C65 | 04_RBAC |
| MR-11 | **Assign Production Manager (C47), set reprint rates (C57), view Sub Vendor billing/margins (C27/C83)** actions missing from the RBAC permission-key list | §9 (32 actions) | 04_RBAC |
| MR-12 | **Monthly restore test** (C58) not referenced in the M1 security/test docs (it belongs to the backup plan) | C58 | 07 + 04_C58 |

## 3. Contradictions / mis-ordering

| ID | Finding | Resolution |
| --- | --- | --- |
| C-1 | `03_Tenancy` lists RLS as the FIRST isolation layer, but **C59 mandates "backend-enforced" permissions/isolation** — the application layer is the primary, RLS is the second line of defence (defence-in-depth), not the reverse | Re-order: app-layer enforcement primary (C59), RLS additive; state this explicitly |
| C-2 | `02_Identity` says "Demo/token-less sessions removed" — correct per §13.5, but must also state **BR-027**: Super Admin needs email/OTP verification on EVERY sign-in, plus mandatory MFA | Add BR-027 to 02 |
| C-3 | D-014 decision paper proposed an **idle timeout of 14 days for school roles** — this **contradicts C62** (inactivity alone never logs out Principal/Teacher/Staff). Idle timeout for school-side roles must be "none (C62)" | Fix 00 decision paper + this review (doc 02) |
| C-4 | RBAC doc says "derived from §9" but lists only a subset — the matrix should enumerate **all 32 §9 actions** 1:1, with "not granted" cells preserved | Enumerate full §9 in 04 |

## 4. Implementation risks (pre-build)

| ID | Risk | Mitigation |
| --- | --- | --- |
| R-1 | **C59 vs RLS**: RLS alone cannot express assignment-scope rules (teacher→assigned classes, PM→assigned vendors, BR-009/010/046) — those need app-layer enforcement | Confirm approach before build; C59 app-layer is primary |
| R-2 | **C58 backup feasibility unverified** — RPO 15 min / RTO 4 h on a single KVM2 VPS is unproven (see `04_C58_Backup_Feasibility_Report.md`) | Developer feasibility study → owner; do not claim targets met |
| R-3 | **D-014 session values not finalized** — M1-T04/T08 must read from config, never hard-code (already stated; re-assert) | Keep configurable until owner approval |
| R-4 | **C21 performance benchmark (10k PDFs <8 s)** unmeasured; affects DB tuning | Benchmark early, separate from M1 |
| R-5 | **Prototype track (02_DESIGN) not owner-audited** — reuse decision pending deliverable 05 | Do not assume approval; review before reuse |
| R-6 | **§7.2 Step 0 requires "audit the existing Flutter repository"** — not in M1 tasks; the prototype track is that work | Add a Flutter-repo audit task (or fold into deliverable 05) |

## 5. What the M1 spec set got right
- M1 scope exactly matches PRS §7.2 Step 1 (identity & tenancy).
- Session values correctly configurable (pitfall 5 of the governance skill).
- Tenant isolation layered (RLS + app + query + API) with the §2.3 "never trust client IDs/headers" rule.
- Negative cross-tenant suite is an explicit M1 gate (F6), matching "no foundational endpoint without its security tests".
- Audit catalogue append-only, covers C60/C64/C87 events.
- Acceptance criteria trace to §8.1/§8.2.

## 6. Verdict
M1 specs are a sound base. Resolve **MR-1…MR-12**, **C-1…C-4** before build; gate M1 start on **D-014** and the
**separate Phase 1 authorization**. No code was written by this review.
