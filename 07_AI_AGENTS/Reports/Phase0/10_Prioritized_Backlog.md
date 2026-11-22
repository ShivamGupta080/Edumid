# EDUMID — PRIORITIZED BACKLOG

> Phase 0 deliverable · 21 Nov 2026 · Derives tasks from PRS §7.2 build order, §11 build checklist, §23 current-code gaps.
> All tasks **To Do**. Priority: P0 (blocker) → P3 (later). No task starts before its milestone gates pass.

## Task table

| Task ID | Title | Module | Priority | Dependencies | Assigned agent | Requirements (PRS ref) | Acceptance criteria | Testing requirements | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-001 | Owner approval: database choice (C4) | Architecture | P0 | Phase 0 report | ORCHESTRATOR → OWNER | §6, C4 | Owner approves the proposed DB | — | To Do |
| T-002 | Owner approval: mobile framework (C5) | Architecture | P0 | Phase 0 report | ORCHESTRATOR → OWNER | §6, C5 | Owner approves the proposed framework | — | To Do |
| T-003 | Populate knowledge placeholders from PRS | Knowledge base | P0 | None | ORCHESTRATOR | §18, §9, §19, §8, §5.1 | Placeholders replaced with PRS content | Cross-check vs PRS | To Do |
| T-004 | Vendor sign-up + approval flow | Identity | P0 | T-003 | BACKEND | §13.1–13.2, §19.1, C2/C41 | Two-stage; pending has no access | §8.2 tenancy/sign-up | To Do |
| T-005 | School Admin sign-up | Identity | P0 | T-003 | BACKEND | §13.1–13.2, §19.2 | Pending client under Default Vendor | §8.2 sign-up | To Do |
| T-006 | OTP + email verification | Identity | P0 | T-004 | BACKEND | §13.2, §13.5, BR-021 | Both required; expiry/limits | §8.2 | To Do |
| T-007 | Role builder + permission matrix | Identity | P0 | T-003 | BACKEND | §14.15, C73, BR-012 | Admin can't exceed own perms | §8.2 tenancy | To Do |
| T-008 | Server-side tenant scoping | Security | P0 | T-007 | SECURITY | §2.3, §5.6, C59, BR-014 | Every endpoint scoped | Cross-tenant negative tests | To Do |
| T-009 | MFA + session policy (15-min/365-day) | Security | P0 | T-007 | SECURITY | §13.5, C60/C61 | MFA roles enforced; token expiry | §8.2 sessions/MFA | To Do |
| T-010 | Vendor + client accounts & hierarchy | Identity | P1 | T-004 | BACKEND | §2.2, §14.1, C53 | Owner + servicing vendor | §8.2 tenancy | To Do |
| T-011 | Client & project persistence | Projects | P1 | T-010 | BACKEND | §14.1–14.2 | Client/project CRUD scoped | §8.2 | To Do |
| T-012 | Excel/CSV import + mapping + validation | Projects | P1 | T-011 | BACKEND | §14.2, §19.4 | Batch, error file, idempotency | §25 large-project | To Do |
| T-013 | Form settings (field-level permissions) | Students | P1 | T-011 | BACKEND | §14.3 | Field visibility per project | §8.2 | To Do |
| T-014 | Five-stage edit locking + change request | Students | P1 | T-013 | BACKEND | §14.3, C7/C24, BR-044/045 | Verify & Lock; change flow | §8.2 locking | To Do |
| T-015 | Role-based soft delete (photo erasure) | Students | P1 | T-013 | BACKEND | §14.3, C6/C39, BR-042/043 | Photo + derivatives erased | §8.2 deletion | To Do |
| T-016 | Bulk photo matching | Photos | P1 | T-014 | AI-PHOTO | §14.4, §19.5, BR-060/061 | Admission then Roll; ambiguous flagged | §8.2 photos | To Do |
| T-017 | AI queue (BullMQ) + Needs Review | Photos | P1 | T-016 | AI-PHOTO | §14.4, C20/C29, BR-063/064 | Async; one failure no stop | §8.2 photos | To Do |
| T-018 | 1:1 crop, originals preserved | Photos | P1 | T-017 | AI-PHOTO | §14.4, C3, BR-067 | 1:1 output; originals untouched | §8.2 photos | To Do |
| T-019 | Template versions + groups | Design | P1 | T-014 | DESIGN | §14.5, BR-073 | Immutable approved versions | §8.2 proof | To Do |
| T-020 | Proof send/review/approval | Design | P1 | T-019 | WEB | §14.6, C36, BR-084 | Principal approver; fresh per version | §8.2 proof | To Do |
| T-021 | Quote flow (price lock) | Orders | P1 | T-020 | BACKEND | §14.7, C18, BR-071 | Accept locks pricing | §8.2 | To Do |
| T-022 | Print Order creation/confirmation | Orders | P1 | T-021 | BACKEND | §14.7, C18 | Confirmation after checks | §8.2 | To Do |
| T-023 | Release + PM-only print start | Production | P2 | T-022 | BACKEND | §14.8, C13, BR-072/083 | Only PM starts printing | §8.2 production authority | To Do |
| T-024 | Production stages + operator records | Production | P2 | T-023 | BACKEND | §14.8, C45, BR-078 | Stage assignment; records | §8.2 | To Do |
| T-025 | QC failure + disposition | Production | P2 | T-023 | QA | §14.8, C31, BR-077 | Rework/Reprint/Scrap/Hold | §8.2 | To Do |
| T-026 | Ready for Dispatch + courier/tracking | Dispatch | P2 | T-024 | BACKEND | §14.9, C46 | PM-only; partial dispatch | §8.2 | To Do |
| T-027 | Delivery acknowledgement (multi-level) | Delivery | P2 | T-026 | BACKEND | §14.9, C26, BR-079/080 | Principal ack; Teacher distribution | §8.2 delivery | To Do |
| T-028 | Reprint workflow + cost table | Production | P2 | T-025 | BACKEND | §14.9, C25/C38/C57, BR-081 | Approval chain; billable qty | §25 reprint-accounting | To Do |
| T-029 | 6 financial document types | Finance | P2 | T-022 | BACKEND | §14.11, C81 | Unique numbering per seller | §8.2 invoices | To Do |
| T-030 | Invoices + GST triggers | Finance | P2 | T-029 | BACKEND | §14.11, C8/C50/C86 | Correct triggers; never overwrite | §8.2 invoices | To Do |
| T-031 | Payments + webhooks (Razorpay) | Finance | P2 | T-029 | BACKEND | §14.11, C87, BR-090/091 | Server-verified; idempotent | §8.2 payments | To Do |
| T-032 | 50/50 terms + production/dispatch gates | Finance | P2 | T-031 | BACKEND | §14.11, C69/C82, BR-092 | Gates on verified payment | §8.2 payments | To Do |
| T-033 | Wallet + credit limits | Finance | P2 | T-031 | BACKEND | §14.11, C76, BR-093 | Ledger; blocks at limit | §8.2 | To Do |
| T-034 | Refunds + credit notes | Finance | P2 | T-031 | BACKEND | §14.11, C70 | Authorised; refs original | §8.2 | To Do |
| T-035 | Commission + settlement | Finance | P2 | T-031 | BACKEND | §14.11, C71/C72/C77 | Excludes GST/refunds | §8.2 | To Do |
| T-036 | Complaints + SLA + reopen | Service | P2 | T-022 | BACKEND | §14.10, C37/C44/C56 | Assignee always; SLA due | §8.2 | To Do |
| T-037 | Notifications (14 categories) | Service | P2 | T-031 | BACKEND | §14.16, §5.7, C17/C55 | Channels + preferences + retries | §8.2 | To Do |
| T-038 | Tasks (server persisted) | Service | P2 | T-022 | BACKEND | §14.12, BR-099 | Server-backed; notifications | §25 persistence | To Do |
| T-039 | Mobile framework decision + scaffold | Mobile | P2 | T-002 | MOBILE | §15.1, C5 | Framework approved; app scaffold | §8.2 | To Do |
| T-040 | Role-scoped mobile screens | Mobile | P3 | T-039 | MOBILE | §15.2, C35/C73 | Per-role routes enforced | §8.2 | To Do |
| T-041 | Offline capture + sync | Mobile | P3 | T-040 | MOBILE | §14.4, §15, C43/C68 | Encrypted queue; conflict flag | §8.2 offline | To Do |
| T-042 | Rooted-device blocking | Mobile | P3 | T-039 | SECURITY | §15.1, C42 | Block login + features | §8.2 rooted | To Do |
| T-043 | Student ID features (QR/PDF/vCard) | Mobile | P3 | T-040 | MOBILE | §15.4 | HMAC token; rate-limited | §25 QR security | To Do |
| T-044 | Public site: catalogue + checkout | Ecommerce | P3 | T-031 | WEB | §16, C67 | Retail subsidiary handoff | §8.2 | To Do |
| T-045 | Shared designer (Fabric.js 6) | Design | P3 | T-019 | WEB | §14.5, §16 | Public + internal designer | §8.2 | To Do |
| T-046 | PDF render pipeline (Puppeteer) | Production | P3 | T-023 | BACKEND | §22 | Chunked; deterministic order | §8.1 performance | To Do |
| T-047 | 50k-card performance benchmark | Performance | P3 | T-046 | QA | §21, §22 | Documented profile; <8s/10k | §8.1 | To Do |
| T-048 | Backups + restore test | DevOps | P2 | T-008 | DEVOPS | §3.9, C58 | RPO 15 min / RTO 4 h | Monthly restore test | To Do |
| T-049 | Security audit + harden | Security | P3 | T-008 | SECURITY | §5.6, §8.1 | No SQLi/XSS | Security test suite | To Do |
| T-050 | Deployment + CI/CD + docs + training | DevOps | P3 | T-046 | DEVOPS | §8.1, §24 | Deploy; docs; training; 90-day support | §8.1 phase acceptance | To Do |
| T-051 | Close current-code gaps (24) | All | P2 | varies | All | §23 | Each gap fixed | Per gap | To Do |
| T-052 | Gate: database approval (C4) | Governance | P0 | T-001 | ORCHESTRATOR | §6, C4 | DB approved | — | To Do |
| T-053 | Gate: mobile framework approval (C5) | Governance | P0 | T-002 | ORCHESTRATOR | §6, C5 | Mobile approved | — | To Do |
| T-054 | Gate: GST validation (CA) | Governance | P2 | T-030 | ORCHESTRATOR → CA | §6, C8/C50/C86 | CA validates GST design | — | Blocked on CA |
| T-055 | Gate: printing SOW amendment | Governance | P2 | T-023 | ORCHESTRATOR → owner | §6, C19/C32/C74 | SOW addendum signed | — | Blocked on contract |
| T-056 | Gate: retail subsidiary legal validation | Governance | P3 | T-044 | ORCHESTRATOR → CA/legal | §6, C67/C79 | Registration + GSTIN confirmed | — | Blocked on CA/legal |
| T-057 | Gate: retention advice (legal) | Governance | P2 | T-015 | ORCHESTRATOR → legal | §6, C33/C40/C64 | Retention periods documented | — | Blocked on legal |
| T-058 | Gate: print spec sign-off (printing team) | Governance | P3 | T-046 | ORCHESTRATOR → printing | §22 | PDF/X, ICC, imposition confirmed | — | Blocked on printing team |
| T-059 | Gate: AI thresholds (C20/C29) | Governance | P1 | T-017 | AI-PHOTO → owner | §6, C20/C29 | Thresholds tuned + approved | — | To Do |
| T-060 | Gate: backup feasibility (C58) | Governance | P2 | T-048 | DEVOPS → owner | §6, C58 | Feasibility + cost approved | — | To Do |
| T-061 | Gate: performance benchmark profile | Governance | P3 | T-047 | QA + owner | §6, C21 | Profile agreed before measuring | — | To Do |
| T-062 | Gate: Super Admin config numbers | Governance | P2 | T-032 | SUPER ADMIN | §6, C44/C69/C70/C71/C76 | Numbers configured | — | To Do |
| T-063 | Gate: client-side dependencies | Governance | P3 | T-050 | SHRI ENTERPRISES | §6, §24 | Schema/keys/assets/accounts received | — | To Do |
| T-064 | Foundation: negative cross-tenant test suite | Security | P0 | T-008 | SECURITY | §2.3, §5.6, §8.2 | Every endpoint returns empty for foreign tenant IDs | Cross-tenant negative tests | To Do |
| T-065 | Foundation: automated acceptance tests | QA | P0 | T-004, T-007 | QA | §8.2 | Tenancy/sign-up/session/MFA suite in CI | Acceptance test suite | To Do |

## Backlog summary

- **P0 (start-of-Phase-1 blockers):** T-001, T-002 (DB + mobile owner approvals), T-003 (knowledge population), T-004…T-009 (identity/MFA/role/tenant-scope foundation), T-052, T-053 (the two approval gates). **These gate the foundation and may start once the Phase 0 report is approved and the database (C4) is approved.**
- **Module-specific gates (NOT global blockers):** Each PRS §6 gate blocks only the module it belongs to, not all foundation work. See the "Gate: …" tasks T-052…T-063 and the gate table below. **GST (T-054) gates finance; SOW (T-055) gates production/logistics; subsidiary (T-056) gates ecommerce seller-of-record; retention (T-057) gates retention/deletion; print spec (T-058) gates print engine; AI thresholds (T-059) gate the AI pipeline; backup (T-060) gates backups/DR; benchmark (T-061) gates performance; config (T-062) gates finance/complaints config; client deps (T-063) gate integration/launch.**
- **P1 (core data path):** T-010…T-022 — identity, clients, projects, students, photos, design, proofs, quotes, orders.
- **P2 (operations/finance):** T-023…T-038, T-048, T-051.
- **P3 (mobile/public/scale/launch):** T-039…T-050.
- **Total tasks:** 63 (52 original + 11 module-specific gates T-052…T-063).
- **No task invents a requirement; every task references a PRS section + decision IDs.**

## Module-specific open-gate table

> These gates must be closed **before the module they gate starts**, but they do **not** block unrelated foundation work (per the Phase 0.1 review). E.g. identity/tenancy work (T-004…T-009) is not blocked by the GST validation gate.

| Gate | Gates module | Blocks task(s) | Owner | When it must close |
| --- | --- | --- | --- | --- |
| Database approval (C4) | Database implementation (all data-tier, incl. foundation F1–F5 which needs a DB) | T-004…T-051 (all DB work) | Owner | **CLOSED — approved (D-001, 21 Nov 2026)** |
| Mobile framework (C5) | Mobile implementation only (NOT backend foundation) | T-039…T-043 | Owner | **CLOSED — approved (D-002, 21 Nov 2026)**; mobile build still gated on §23 gap-24 repo audit + separate Phase 1 authorization |
| Session values (D-014) | Finalization of the session policy (§13.5) | T-009 | Owner | **UNDER REVIEW — NOT APPROVED.** Decision paper prepared; do not finalize session values or implement the final session policy without owner approval |
| GST validation (CA) | Finance | T-030, T-034, T-035 | Owner + CA | Before M6 |
| Printing SOW | Production/logistics | T-023, T-024, T-025, T-028 | Owner + developer | Before M5 |
| Retail subsidiary (legal) | Ecommerce seller-of-record | T-044 | Owner + CA/legal | Before M8 |
| Retention advice (legal) | Retention/deletion | T-015, T-048 | Owner + legal | Before deletion module |
| Print spec sign-off | Print engine | T-046, T-047 | Printing team | Before M8 |
| AI thresholds | AI pipeline | T-017 | Developer → owner | Before M4 |
| Backup feasibility | Backups/DR | T-048 | Developer → owner | Before M9 |
| Benchmark profile | Performance | T-047 | Developer + owner | Before measuring |
| Super Admin config | Finance/complaints config | T-032, T-036 | Super Admin | Before M6 |
| Client deps | Integration/launch | T-044, T-050 | SHRI ENTERPRISES | Before M9 |

## Foundation increment plan (Phase 0.1 revision)

The foundation is built as **coherent increments**, each with its security tests released in the same
increment. **No foundational endpoint may be released without its security tests.**

| Inc | Increment | Tasks | Security tests required in the same increment |
| --- | --- | --- | --- |
| F1 | Server-side authentication (sign-up, OTP, email verify, login, token issue) | T-004, T-005, T-006 | §8.2 sign-up tests; OTP expiry/limits; brute-force lockout |
| F2 | Server-side authorization + RBAC enforcement (role builder, permission matrix) | T-007 | §8.2 tenancy; Admin-cannot-exceed-own (BR-012); no client role selector |
| F3 | Tenant isolation (server-side scope enforcement on every endpoint) | T-008 | Cross-tenant negative tests (T-064) — foreign IDs return empty |
| F4 | Audit events (append-only) | T-008 (part), M04 | Every sensitive action writes an audit event; auditable retrieval |
| F5 | MFA + session revocation | T-009 | §8.2 sessions/MFA; revocation on role change/suspension |
| F6 | Negative cross-tenant test suite | T-064 | Automated in CI; gate for every new endpoint |
| F7 | Automated acceptance tests | T-065 | Tenancy/sign-up/session/MFA suite in CI; regression on every change |

**Rule:** increments F1–F5 may proceed once the database (C4) is approved and the Phase 0 report is
approved. The GST/CA/legal gates (T-054…T-057) do **not** block F1–F5 — they gate only their own
modules. F6–F7 are cross-cutting and are built alongside F1–F5, not deferred to the end.
