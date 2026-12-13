# EDUMID — OWNER REVIEW DECISIONS

> Controlled reconciliation · 02 Dec 2026 · **AUDIT / EVIDENCE ONLY — no canonical file modified, nothing committed or staged.**
> Class-deletion business rule is **APPROVED by the owner** (this conversation). Phase 1 remains **NOT AUTHORIZED** — **RCN-12 RESOLVED via OPTION 2 (owner-confirmed, 02 Dec 2026, final for the current checkpoint — see §F)**. D-014 remains **UNDER REVIEW**.
> Companion (unchanged): `MASTER_KNOWLEDGE_INVENTORY.md`, `MASTER_KNOWLEDGE_RECONCILIATION_REPORT.md`, `MASTER_PRS_AMENDMENT_PLAN.md`, `MASTER_REQUIREMENT_INDEX.md`.

---

## Section A — Owner-approved class-deletion decision

### A.1 Exact approved rule (owner, 02 Dec 2026)

1. A class cannot be deleted while it has active students assigned to it.
2. A class can be deleted only when it has zero active students.
3. Class deletion must be a SOFT DELETE.
4. Deleting a class must never cascade-delete student records.
5. Student records must remain preserved.
6. Historical project, production, ID-card, and other relevant references must remain intact.
7. Deletion and restoration must maintain appropriate audit history.
8. If historical references prevent deletion or create integrity concerns, preserve the historical records and report the exact issue rather than bypassing constraints.

### A.2 Proposed decision ID

**D-022** — next available owner-decision ID. Verified: highest existing ID in `07_AI_AGENTS/Reports/Phase0/15_Decisions_Requiring_Owner_Approval.md` is **D-021** (D-021-A is an amendment of D-021, not a new number). No duplicate. `D-022 — Class deletion policy (soft delete, zero active students, no cascade, audited, restorable)`.

Approval date: **02 Dec 2026** (owner instruction, this conversation — not invented).

### A.3 Implementation audit — findings (verified on disk)

| Approved point | Implementation evidence | Verdict |
| --- | --- | --- |
| 1–2. Block if active students; allow only at zero active | `school-data.service.ts` `deleteClass` (lines 586–598): counts `students WHERE class_id=$1 AND deleted_at IS NULL`; if `>0` → `ConflictException CLASS_HAS_STUDENTS` with count. | **ENFORCED** (active = non-soft-deleted; soft-deleted/inactive students do NOT block) |
| 3. Soft delete | `UPDATE classes SET deleted_at = now(), deleted_by=$2` (line 600). No hard `DELETE`. | **ENFORCED** |
| 4. Never cascade-delete students | `deleteClass` touches only `classes`; no student UPDATE/DELETE; `assignStudents` (line 642) only reassigns. Migration 0027 adds columns only — no FK cascade. | **ENFORCED** |
| 5. Student records preserved | No student mutation in delete path. | **ENFORCED** |
| 6. Historical references intact | Only `classes.deleted_at/deleted_by` set; `classes.id` preserved; additive migration (no column/constraint altered). | **ENFORCED** |
| 7. Audit history | `INSERT INTO audit_events (actor, 'class.deleted', classId, tenant, meta{className, studentCount:0})` (603–607); restore audited. | **ENFORCED** |
| 8. Report rather than bypass constraints | Blocked delete returns a clear count message; restore rejects name clash (`CLASS_NAME_CONFLICT`) instead of bypassing; runs in a transaction with `FOR UPDATE` row lock (no concurrent-assignment slip). | **ENFORCED** |
| Restoration supported | `restoreClass` (lines 662–689+): `POST /school/classes/:id/restore`, preserves original id, never touches assignments, rejects active name clash, sets `restored_at/restored_by`, audited. | **ENFORCED** |
| Impact preview | `classImpact` (548–562): `GET /school/classes/:id/impact` returns active student count for the confirmation dialog. | **PRESENT** |
| Authorization | `resolveClient(user)` + `p.client_id = $2` (tenant-scoped to caller's own client). | **ENFORCED** |
| **Automated tests cover these cases** | grep of `03_SOURCE_CODE/backend/test/` for class-deletion cases → **NONE FOUND**. | **MISSING — gap** |

### A.4 Migration 0027 verification

File: `04_DATABASE/migrations/0027_class_deletion_policy.sql` (21 lines, **UNTRACKED / uncommitted**).
Content: `ALTER TABLE classes ADD COLUMN IF NOT EXISTS deleted_by uuid, restored_at timestamptz, restored_by uuid;` — **additive only**, no destructive change, no FK cascade, no student table touched.
- Migration **does not itself enforce** zero-active-students — that logic lives in `school-data.service.ts deleteClass`. The migration only provides the `deleted_by`/`restored_*` columns the service writes.
- Migration header cites "the owner's final deletion policy" but **no D-ID** was recorded anywhere — now resolved by **D-022** (this section).
- Migration is idempotent (`ADD COLUMN IF NOT EXISTS`). Verdict: **correct and consistent with D-022**, but it is **not committed** and carries **no D-ID reference**.

### A.5 Required file amendments (after owner authorizes the amendment batch)

| File | Required change |
| --- | --- |
| `07_AI_AGENTS/Reports/Phase0/15_Decisions_Requiring_Owner_Approval.md` | Add **D-022** approval row (topical + gate summary tables) |
| `00_MASTER_KNOWLEDGE/11_CHANGE_LOG.md` | Add v0.8 row: D-022 approved (02 Dec 2026) |
| `00_MASTER_KNOWLEDGE/01_MASTER_PRS.md` | Add new rule row **C91** (class deletion) via §26 change control |
| `00_MASTER_KNOWLEDGE/04_BUSINESS_RULES.md` | Add a class-deletion BR (zero-active-students, soft delete, no cascade, audited, restorable) |
| `00_MASTER_KNOWLEDGE/10_ACCEPTANCE_CRITERIA.md` | Add §8.2 class-deletion scenarios (block-with-students, delete-empty, no-cascade, restore, audit) |
| `04_DATABASE/migrations/0027_class_deletion_policy.sql` | Add a header comment citing **D-022**; commit it (currently untracked) |
| `03_SOURCE_CODE/backend/test/` | **NEW** class-deletion e2e spec (block-with-active-students, delete-at-zero-active, soft-deleted students don't block, no-cascade, restore, audit row) |

### A.6 Proposed patch / diff (NOT applied — reviewable)

**Patch A-1** — `07_AI_AGENTS/Reports/Phase0/15_Decisions_Requiring_Owner_Approval.md` (append after the D-021 gate row):
```diff
+| D-022 Class deletion policy (zero active students, soft delete, no cascade, audited, restorable) | **APPROVED (02 Dec 2026)** | Owner approved the 8-point class-deletion rule. Amends class management; adds **C91**. Implementation verified in `school-data.service.ts deleteClass/restoreClass` + `0027_class_deletion_policy.sql`. **Automated e2e tests still MISSING** — required before class-deletion is VERIFIED_COMPLETE. Master PRS C91 update pending **PRS §26 change control**. |
```

**Patch A-2** — `00_MASTER_KNOWLEDGE/11_CHANGE_LOG.md` (append a v0.8 row):
```diff
+| 02 Dec 2026 | **D-022 approved (owner)**: class deletion is a **soft delete permitted only at ZERO active students**; blocked (with count) when active students are assigned; **never cascade-deletes students**; students and historical project/production/ID-card references preserved; deletion + restoration audited; integrity concerns reported, not bypassed. Implementation verified (`deleteClass`/`restoreClass`, `0027_class_deletion_policy.sql`). **No automated tests yet** — gap. PRS **C91** amendment pending §26 change control. | Owner (02 Dec 2026) | 0.8 |
```

**Patch A-3** — `00_MASTER_KNOWLEDGE/01_MASTER_PRS.md` (§3 class-deletion area — proposed **C91** row, additive):
```diff
+| C91 | Class deletion | A class may be soft-deleted ONLY when it has ZERO active (non-soft-deleted) students; deletion is blocked with the active count when students are assigned. Class deletion never cascade-deletes or detaches student records; students and historical project/production/ID-card references remain intact. Deletion and restoration are audited. Restoration preserves the original class id and never overwrites newer assignments; a name clash with an active class blocks restore. Integrity concerns are reported, never bypassed. Added by **D-022** (owner, 02 Dec 2026). |
```

**Patch A-4** — `00_MASTER_KNOWLEDGE/04_DATABASE/migrations/0027_class_deletion_policy.sql` (header comment only — no SQL change):
```diff
 -- 0027_class_deletion_policy.sql — Class & Student Deletion Policy (final).
+-- Decision: D-022 (owner, 02 Dec 2026). Soft delete permitted only at ZERO active
+-- students; never cascade-deletes students; audited + restorable.
```

**Patch A-5** — **NEW** `03_SOURCE_CODE/backend/test/class-deletion.e2e-spec.ts` (proposed, to be authored after authorization): cover (a) delete blocked with N active students → 409 `CLASS_HAS_STUDENTS`; (b) delete succeeds at zero active → soft delete (`deleted_at` set, `deleted_by` recorded); (c) soft-deleted students do NOT block deletion; (d) students remain after class delete (no cascade); (e) restore preserves id + audit; (f) audit_events row written for both delete and restore; (g) cross-tenant class delete → 404.

---

## Section B — RCN-12 investigation: Phase 1 authorization vs M1–M7 completion claims

### B.1 Git / repository evidence (verified)

| Evidence | Finding |
| --- | --- |
| Current branch | `feat/vendor-portal-ui`, HEAD `1dc4bfe` (2026-12-02) |
| Branches | `master`, `feat/m1-foundation`, `feat/role-app-polish-and-social`, `edumid/t_3e5bdfd2-…`, `edumid/t_b5c8cb27-…`, `feat/vendor-portal-ui` |
| Worktrees | **1** — `D:/EDUMID` on `feat/vendor-portal-ui` (other branches NOT checked out) |
| `master` log | Through **2026-12-01** — Super Principal multi-campus app + Android build (`8b32263`), Reusable Design Library (`6f1a60f`,`5e73210`), finance drill-downs |
| `feat/m1-foundation` log | **2026-11-27** — M1-T01…T10 (`8b336dc` OTP, `b3c91bd` login+refresh, `b8ab803` RBAC+tenant, `7372a9c` audit+RBAC e2e, `4a8abb1` MFA, `bf5ab54` negative+CI, `6908304` "Next.js web console … ADR-006" ← **ADR-006 mis-cite**) |
| Migrations | **24 tracked, 3 untracked** (`0014_design_vdp.sql`, `0026_transport_gps.sql`, `0027_class_deletion_policy.sql`) |
| Backend modules on disk | 30 (`auth, audit, cards, clients, commerce, commission, complaints, data, delivery, design, docs-wallet, finance, gateway, notifications, ops, orders, photos, public, queue, reprint, school, settings, staff, student-identity, sync, tasks, transport, …`) |
| Build artifacts | `mobile/build/app/outputs/flutter-apk/app-debug.apk` (**101,983,043 bytes, mtime 2026-12-02 13:21**), `web/.next/`, `backend/dist/` (compiled) |
| Test files | **22** e2e specs in `03_SOURCE_CODE/backend/test/*.e2e-spec.ts` (+ compiled `dist/test/*.d.ts`); `test/jest-e2e.json`; `package.json` `test:e2e` = `jest --config test/jest-e2e.json --runInBand` |
| CI | `.github/workflows/m1-ci.yml` — push/PR on backend paths; postgres:16 service; applies migrations 0001/0002; seeds default vendor; runs **`pnpm test:e2e`**; env sets `SESSION_ACCESS_TTL_SECONDS=900`, `SESSION_PERSISTENT_LOGIN_DAYS_SCHOOL=365`, `SESSION_IDLE_TIMEOUT_SECONDS_SCHOOL=0` |

### B.2 Test-execution verification — I attempted an independent run

- Ran `./node_modules/.bin/jest --config test/jest-e2e.json --runInBand` against the `.env` dev DB (`postgres://edumid:***@localhost:5433/edumid`) — the documented `edumid-backend-e2e` workflow.
- **Result: 21 failed / 1 passed suites; 111 failed / 16 passed of 127 tests** (log: `07_AI_AGENTS/Reports/Reconciliation/_e2e_run.log`).
- Failure signature: `AggregateError` on `INSERT INTO vendors … 'sub_vendor'` (all connection attempts failed) + **16× "Received: 500"** where 201/401/409 expected.
- Root cause — **ENVIRONMENTAL, not a code/test regression**: the dev Postgres went down mid-run. `pg_isready` → **"no response"**; the PG start log shows the server stopped accepting clients at **14:48:05** ("could not receive data from client: An existing connection was forcibly closed"); a listener remained on 5433 (PID 1360) but **could not fork a backend** — the documented Windows memory-pressure pitfall (`edumid-backend-e2e` skill: error 1455 "paging file too small" → Postgres fails to fork / "in recovery mode"; Node throws bare `Memory allocation error`). `pg_ctl start` hung (180 s timeout), consistent with memory pressure.

### B.3 Milestone-by-milestone: implemented vs authorized (8-point distinction)

| # | Distinction | Finding |
| --- | --- | --- |
| 1 | Code **exists** | **YES** — extensive, committed Nov 27–Dec 2 (backend 30 modules, Flutter app, web consoles, 24 tracked migrations) |
| 2 | Code **builds** | **YES** — `app-debug.apk` (101 MB, 02 Dec 13:21), `web/.next/`, `backend/dist/` |
| 3 | Tests **exist** | **YES** — 22 e2e suites + CI that runs them |
| 4 | Tests **executed** | **CLAIMED** (PROJECT_STATUS:8 "62/62 backend e2e PASS (16 suites)"). CI is configured. **No committed test-result artifact found** (`backend.log`/`nest.log` are server logs, not test summaries). My run could not complete (DB down) |
| 5 | Tests **passed** | **CLAIMED — NOT independently verified.** My run was inconclusive (environmental DB crash, §B.2); it is **NOT** evidence the tests/code are broken |
| 6 | Integration **verified** | **CLAIMED** (PROJECT_STATUS); no artifact found |
| 7 | Owner **acceptance** | **NO acceptance record found** in the knowledge base |
| 8 | Explicit implementation **authorization** | **CONFLICT** — see B.4 |

### B.4 Authorization history (dates + sources)

| Date | Source | What it says |
| --- | --- | --- |
| 21 Nov 2026 | ADR-001/ADR-002 (`07_TECHNICAL_DECISIONS.md`), D-register D-001/D-002, change log v0.2 | PostgreSQL + Flutter **APPROVED as technology** — "does **not** authorize Phase 1" (ADR-001 Consequences:50; register:18,151) |
| **27 Nov 2026** | `docs/superpowers/specs/2026-11-27-m1-foundation-design.md:3` | **"Approved for build · 27 Nov 2026 · Owner authorized Phase 1 (this session)."** |
| **27 Nov 2026** | `07_AI_AGENTS/PROJECT_STATUS.md:6` | "Phase 1 — M1+M3 COMPLETE, M4 core DONE, M5 core DONE, M7 mobile app **(owner authorized 27 Nov 2026, overnight build)**" |
| (current) | `07_AI_AGENTS/PROJECT_STATUS.md:22` | **Internal contradiction:** "ALL Phase 1 coding blocked — **Phase 1 is NOT authorized**" |
| (current) | D-register §2.2 (line 18) | "Phase 1 authorization — **NOT AUTHORIZED**" |
| 01 Dec 2026 | `PROJECT_STATUS.md:32`, `00_MASTER_KNOWLEDGE/07_TECHNICAL_DECISIONS.md:151` | "Technology approval is not Phase 1 authorization" |
| **02 Dec 2026** | **Master Project Policy §2.3** (owner, attached) | **"Phase 1: NOT AUTHORIZED."** "Phase 1 must not start without explicit Project Owner authorization." |

### B.5 Difference: implemented vs authorized

- **Implemented:** the repo contains a large, building, test-bearing M1–M7 implementation across `master`, `feat/m1-foundation`, and `feat/vendor-portal-ui` (Nov 27–Dec 2).
- **Authorized:** an explicit build authorization record exists for **27 Nov 2026** ("Owner authorized Phase 1 (this session)" / "overnight build") — that is the only implementation authorization found. The **02 Dec 2026 Master Project Policy** states Phase 1 **NOT AUTHORIZED**, and `PROJECT_STATUS.md` line 22 self-contradicts its own line 6.
- **Per the source-of-truth rule (policy §3.2: latest explicit owner decision wins), the governing state is Phase 1 NOT AUTHORIZED.** The 27 Nov authorization record and the 02 Dec policy are in direct conflict and **only the owner can reconcile them.**
- **No M1–M7 implementation will be deleted, reverted, or altered** (owner instruction). No new Phase 1 work is started.

### B.6 Recommended owner action (RCN-12)

1. **Owner decides** whether the 27 Nov 2026 "Owner authorized Phase 1 (this session)" record stands, or the **02 Dec 2026 Master Project Policy supersedes it** (making the existing implementation un-authorized-but-preserved).
2. If the 02 Dec policy governs: record an explicit disposition for the existing implementation (**keep-as-wip / quarantine / rollback**) — owner's call; do **not** delete (this instruction).
3. Fix `PROJECT_STATUS.md` to resolve its internal contradiction (line 6 vs line 22) once the owner rules.
4. **Do not infer authorization** from existing code, passing tests, or completed milestones. Acceptance (point 7) and a verified test run (points 4–5) remain unproven; a clean e2e run on a healthy DB is required before "tested/passed/integrated" can be claimed.
5. No new Phase 1 work until the owner rules.

---

## Section C — D-021-A reconciliation

### C.1 Exact approved source (verbatim, `00_MASTER_KNOWLEDGE/14_LOGIN_SIGNUP_AUTH_DECISION.md` §8, lines 96–128)

> Status: **APPROVED (owner, 01 Dec 2026)** · Decision **D-021-A** · Supersedes §2 and §4 rows for the roles named below. The rest of D-021 (provisioning routes §3, security flags §5) is unchanged.

**§8.1 Login fields (updated, supersedes §2):**

| Role group | Login identifier(s) | Password | Platform |
| --- | --- | --- | --- |
| Principal / Super Principal / Owner / Manager | Registered mobile number + School Code | Login credential issued after approval | Web + mobile |
| Vendor Field Staff | Vendor Code + Registered mobile number | Login credential issued by vendor admin | Mobile |
| Driver | Registered mobile number + School Code | Login credential issued | Mobile |
| Operator / Designer / Accountant | Registered mobile number + Vendor Code / Admin Code / Super Admin Code | Login credential issued | Web / tablet |
| Super Admin / Admin | User ID / Email / Mobile number + Password + **OTP** | Login credential issued; **OTP on every login** | Web + mobile |

**§8.2 Forgot-password (updated, supersedes §4 — applies to ALL roles):** Channel = Mobile or Email OTP (per role's registered contact). **OTP is sent ONLY when every credential the user enters is valid**; if any is wrong, **no OTP** and the app **names the specific wrong credential** (e.g. "School Code incorrect", "Mobile number not found").

**§8.3 Rules:** (1) school-code/vendor-code/admission-number stay part of identity, reported specifically; (2) Super Admin/Admin login now requires **Password + OTP** (MFA-lite, consistent with C60); (3) does **not** change §3 provisioning routes, §2 default passwords (school roles unchanged), or §5 security flags.

### C.2 Missing register / change-log entries (verified absent)

| File | Current state | Missing |
| --- | --- | --- |
| `07_AI_AGENTS/Reports/Phase0/15_Decisions_Requiring_Owner_Approval.md` | Has **D-021** (lines 16, 45, 57) | **No D-021-A row** |
| `00_MASTER_KNOWLEDGE/11_CHANGE_LOG.md` v0.7 | Records **D-021** only (line 11) | **No D-021-A row** |
| `00_MASTER_KNOWLEDGE/01_MASTER_PRS.md` | No **C91** auth-rule row | PRS §13.5/§14 amendment pending §26 change control (per §7/§9) |

### C.3 Superseded supporting documentation (D-021 §6 + D-021-A)

- `07_AI_AGENTS/specs/login_signup_spec_v2.txt` — items **§2.2, §10.1, §4.3/§10.2, §8.1** overridden (D-021 §6 table, lines 79–84). **Reference only** — not authority.
- `07_AI_AGENTS/Reports/spec-gap-analysis-login-signup.md` — analysis of the draft; superseded where D-021/D-021-A rule.
- `00_MASTER_KNOWLEDGE/05_USER_ROLES_PERMISSIONS.md` — role/login surface does not reflect D-021/D-021-A role groups.
- `00_MASTER_KNOWLEDGE/06_WORKFLOWS.md` §19.1/§19.2 — provisioning / forgot-password not updated to D-021/D-021-A.

### C.4 Proposed changes (patches — NOT applied; D-021-A meaning preserved verbatim)

**Patch C-1** — `15_Decisions_Requiring_Owner_Approval.md` (append a D-021-A row after D-021):
```diff
+| D-021-A Login fields + forgot-password amendment (supersedes D-021 §2, §4 for named roles) | **APPROVED (01 Dec 2026)** | Owner approved D-021-A. Management roles (Principal/Super Principal/Owner/Manager) = mobile + School Code, credential issued after approval; Vendor Field Staff = Vendor Code + mobile; Driver = mobile + School Code; Operator/Designer/Accountant = mobile + Vendor/Admin/Super Admin Code; **Super Admin/Admin = User ID/Email/Mobile + Password + OTP (every login)**. **Forgot-password (ALL roles): OTP only when EVERY entered credential is valid, else specific-error naming the wrong credential.** Does NOT change §3 provisioning, §2 default passwords (school roles), §5 security flags. Source: `14_LOGIN_SIGNUP_AUTH_DECISION.md` §8. PRS **C91** amendment pending §26 change control. |
```

**Patch C-2** — `11_CHANGE_LOG.md` (append a v0.8 row):
```diff
+| 01 Dec 2026 | **D-021-A approved (owner)**: amends D-021 §2 login fields + §4 forgot-password for the named role groups; **Super Admin/Admin login = Password + OTP** (MFA-lite, C60); forgot-password **OTP only when every entered credential is valid** (else specific-error). §3 provisioning / §2 default passwords / §5 security flags unchanged. Source `14_LOGIN_SIGNUP_AUTH_DECISION.md` §8. PRS **C91** amendment pending §26 change control. | Owner (01 Dec 2026) | 0.8 |
```

**Patch C-3** — `01_MASTER_PRS.md` §13.5/§14 — the proposed **C91** row must carry the D-021-A login + forgot-password rules verbatim (per §7/§9, amendment pending §26). The C91 text is already proposed in `MASTER_PRS_AMENDMENT_PLAN.md` AM-04; extend it with the D-021-A §8.1/§8.2 content **without altering its meaning**.

---

## Section D — Audit report preservation (git status, verified)

| File | Git status | Size / mtime (unchanged since creation) |
| --- | --- | --- |
| `MASTER_KNOWLEDGE_INVENTORY.md` | untracked (not staged, not committed) | 17,350 B · 02 Dec 14:01 |
| `MASTER_KNOWLEDGE_RECONCILIATION_REPORT.md` | untracked (not staged, not committed) | 15,572 B · 02 Dec 14:02 |
| `MASTER_PRS_AMENDMENT_PLAN.md` | untracked (not staged, not committed) | 12,680 B · 02 Dec 14:04 |
| `MASTER_REQUIREMENT_INDEX.md` | untracked (not staged, not committed) | 8,187 B · 02 Dec 14:05 |

`git status -sb 07_AI_AGENTS/Reports/Reconciliation/` → `?? 07_AI_AGENTS/Reports/Reconciliation/` (whole folder untracked; **not staged, not committed, not modified, not renamed, not deleted**). The four reports are preserved unchanged and kept separate from unrelated changes.
Scratch note: `_e2e_run.log` in the same folder is my RCN-12 verification log (untracked) — it is **not** one of the four reports and can be removed after review.

---

## Section E — Pending approvals and dependencies

| # | Item | Type | Depends on |
| --- | --- | --- | --- |
| E-01 | **Phase 1 authorization status (RCN-12)** — 27 Nov record vs 02 Dec policy | **RESOLVED — Option 2: Phase 1 NOT AUTHORIZED (owner, 02 Dec 2026, final).** See §F. | ~~Owner~~ decided |
| E-02 | Disposition of existing M1–M7 implementation if 02 Dec policy governs | **RESOLVED as "preserved untouched"** (operative effect of Option 2 + owner's preserve-everything instruction). Formal label (keep-as-wip/quarantine/rollback) is an optional owner refinement. See §F.1. | ~~Owner~~ decided |
| E-03 | Class-deletion **D-022** canonical amendments (A.5 patches A-1…A-5) | Owner review of amendment batch | Owner |
| E-04 | **Class-deletion automated e2e tests** — currently MISSING | Implementation (post-auth) | E-03 |
| E-05 | **D-021-A** register + change-log entries (C.4 patches C-1…C-3) | Owner review of amendment batch | Owner |
| E-06 | **D-014 session policy** | Keep UNDER REVIEW | Owner |
| E-07 | **C59 isolation approach** (RLS ordering) | Under review | Owner / developer |
| E-08 | **C58 backup feasibility** (RPO 15m/RTO 4h) | Unverified — developer study | Developer → Owner |
| E-09 | D-003 (AI retry), D-004 (MFA), D-009 (performance profile) | Open (developer proposal → owner) | Developer → Owner |
| E-10 | D-005 (GST), D-006 (subsidiary), D-007 (retention) | Blocked — CA / legal | External |
| E-11 | D-008 (printing/logistics SOW), D-011 (print spec) | Blocked — contract | External |
| E-12 | D-010 (Super Admin config numbers), D-015 (sample 9 vs 10), D-016 (guest recovery), D-017 (QR fields) | Open / minor confirm | Owner |
| E-13 | 11 policy §3.3 mandatory docs missing (`MASTER_PROJECT_POLICY.md`, `MASTER_PROJECT_STATUS.md`, `MASTER_IMPLEMENTATION_TRACKER.md`, `MASTER_API_INVENTORY.md`, `MASTER_DATABASE_CHANGELOG.md`, `MASTER_TEST_REPORT.md`, `MASTER_SECURITY_AUDIT.md`, `MASTER_PROTOTYPE_COMPLIANCE.md`, `MASTER_INTEGRATION_MATRIX.md`, `RELEASE_READINESS_REPORT.md`, `BLOCKERS_AND_DEPENDENCIES.md`) | Documentation gaps | Owner (approve creation) |
| E-14 | Clean e2e run on a healthy DB to verify "62/62 PASS" | Verification | Healthy DB / freed memory |

---

## Section F — RCN-12 RESOLUTION: owner selected Option 2 (Phase 1 remains NOT AUTHORIZED)

### F.1 The decision (owner, 02 Dec 2026 — FINAL for the current project checkpoint)

The owner reviewed the RCN-12 evidence review (Section B) and **selected Option 2**, recorded verbatim:

> **RCN-12: OPTION 2 — PHASE 1 REMAINS NOT AUTHORIZED.**

**What Option 2 means (per Sections B.4, B.5, B.6):**
- The **02 Dec 2026 Master Project Policy §2.3 ("Phase 1: NOT AUTHORIZED") governs.** It **supersedes** the 27 Nov 2026 "Owner authorized Phase 1 (this session)" / "overnight build" record in `docs/superpowers/specs/2026-11-27-m1-foundation-design.md:3` and `PROJECT_STATUS.md:6`.
- **Phase 1 implementation authorization is NOT validly in force.** No new Phase 1 work may start on the basis of the 27 Nov record.
- **Disposition of the existing M1–M7 implementation (E-02): PRESERVED, UNTOUCHED.** Per the owner's standing preserve-everything instruction ("preserve all existing modifications and untracked files"), the existing implementation across `master`, `feat/m1-foundation`, and `feat/vendor-portal-ui` is **un-authorized-but-preserved** — NOT deleted, reverted, quarantined, or altered. (If the owner later wants a distinct formal disposition label — keep-as-wip vs quarantine vs rollback — that remains an owner call; the operative effect of Option 2 + the preserve instruction is "preserved untouched.")

**Operative effect on the Principal App thread:** the authorized work is a **read-only audit** (146-interaction audit + screen compliance) and a **B5 direct-checkout architecture proposal** — NOT implementation. No source, schema, migration, prototype, or DB change is authorized.

### F.2 What this decision resolves — and what it does NOT touch

| Item | Status after Option 2 |
| --- | --- |
| **E-01** Phase 1 authorization (RCN-12) | **RESOLVED — Option 2: NOT AUTHORIZED** (owner, 02 Dec 2026, final). |
| **E-02** Disposition of existing implementation | **RESOLVED as "preserved untouched"** (operative effect of Option 2 + preserve-everything instruction). |
| `PROJECT_STATUS.md` internal contradiction (line 6 vs line 22/32) | To be corrected by **proposed Patch F-1** (NOT applied — pending amendment-batch approval). |
| 27 Nov "Owner authorized Phase 1" record (`m1-foundation-design.md:3`) | To be corrected by **proposed Patch F-2** supersession banner (NOT applied — pending amendment-batch approval). |
| **D-014** session policy | Still **UNDER REVIEW** — unchanged by this decision. |
| **D-022** class-deletion | Still **APPROVED**; canonical amendment batch (A.5 patches A-1…A-5) still pending owner authorization. |
| **D-021-A** login/forgot-password | Still **APPROVED**; register/change-log batch (C.4 patches C-1…C-3) still pending owner authorization. |
| **"62/62 backend e2e PASS" claim** | Unchanged — **owner-developed**; original execution result requires original evidence; the later PostgreSQL-dependent failed rerun does **not** disprove it. Authorship + claim preserved intact. |
| Four reconciliation reports | Still **untracked/uncommitted**, preserved unchanged, pending owner review of the amendment batch. |

### F.3 Proposed corrections (NOT applied — canonical docs, pending amendment-batch approval)

**Patch F-1 — `07_AI_AGENTS/PROJECT_STATUS.md`** — resolve the internal contradiction (line 6 "owner authorized 27 Nov 2026, overnight build" vs line 22/32 "Phase 1 is NOT authorized"). Option 2 makes line 22/32 correct and line 6 stale:
```diff
- **Current phase:** Phase 1 — **M1+M3 COMPLETE, M4 core DONE, M5 (Orders & Production) core DONE, M7 mobile app** (owner authorized 27 Nov 2026, overnight build)
+ **Current phase:** Phase 1 — **NOT AUTHORIZED** (RCN-12 Option 2, owner, 02 Dec 2026, final). The existing M1–M7 implementation is **un-authorized-but-preserved** (kept as-is, not deleted/reverted). Historical build state for reference only: M1+M3/M4/M5 core + M7 mobile app present; the 27 Nov 2026 "overnight build" authorization record is **SUPERSEDED by the 02 Dec 2026 Master Project Policy §2.3**.
```
```diff
- **Phase 1 is NOT authorized** — technology approval is not Phase 1 authorization.
+ **Phase 1 is NOT authorized (RCN-12 Option 2, owner-confirmed 02 Dec 2026, FINAL).** Technology approval (PostgreSQL/Flutter) is not Phase 1 authorization. The existing M1–M7 code is preserved untouched but confers **no** authorization. See `07_AI_AGENTS/Reports/Reconciliation/OWNER_REVIEW_DECISIONS.md` §F.
```

**Patch F-2 — `docs/superpowers/specs/2026-11-27-m1-foundation-design.md:3`** — the header asserts an authorization that Option 2 supersedes. Per governance, supersede with a **banner, not in-place erasure** (the historical record is preserved):
```diff
 > Approved for build · 27 Nov 2026 · Owner authorized Phase 1 (this session).
+>
+> **⚠ SUPERSEDED (RCN-12 Option 2, owner, 02 Dec 2026 — FINAL).** Phase 1 is **NOT AUTHORIZED**. The 02 Dec 2026 Master Project Policy §2.3 supersedes the 27 Nov 2026 build authorization recorded above. This specification is **reference only**; the existing M1 implementation is un-authorized-but-preserved. Do **NOT** start new Phase 1 work on this spec. See `07_AI_AGENTS/Reports/Reconciliation/OWNER_REVIEW_DECISIONS.md` §F.
```

### F.4 Register / change-log entries NOT yet made (part of the pending amendment batch)

Per decision-register convention, RCN-12 Option 2 would also warrant a row in `07_AI_AGENTS/Reports/Phase0/15_Decisions_Requiring_Owner_Approval.md` (topical + gate-summary tables) and a `11_CHANGE_LOG.md` v0.8 row. These are **canonical** register files and are **deliberately NOT edited here** — they are queued for the amendment batch alongside the D-022 (A-1) and D-021-A (C-1) register rows. No ADR is created for RCN-12 (it resolves an authorization conflict; it does not change architecture — PostgreSQL/Flutter/Next.js ADRs are unaffected).

---

## Verification & boundaries honoured

- **No canonical file was modified.** No commits, no staging, no prototype/source/schema/migration changes. The 4 audit reports are preserved unchanged and untracked.
- **Class-deletion rule is APPROVED (D-022 proposed); all canonical patches are proposals only** — awaiting the owner's authorization of the amendment batch.
- **Phase 1 remains NOT AUTHORIZED. D-014 remains UNDER REVIEW.** No new feature implemented; no open owner decision resolved by me.
- **"62/62 PASS" was NOT reproduced** — my run failed on a dev-DB crash (environmental, documented pitfall), which is **not** evidence against the claim; the claim remains unverified pending a clean run.
