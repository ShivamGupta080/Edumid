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
| T-052 | Close PRS §6 open gates (owner/CA/legal) | Governance | P0 | varies | ORCHESTRATOR | §6 | Each gate closed with approval | — | To Do |

## Backlog summary

- **P0 (blockers):** T-001, T-002, T-003, T-004, T-005, T-006, T-007, T-008, T-009, T-052 — these gate Phase 1.
- **P1 (core data path):** T-010…T-022 — identity, clients, projects, students, photos, design, proofs, quotes, orders.
- **P2 (operations/finance):** T-023…T-038, T-048, T-051.
- **P3 (mobile/public/scale/launch):** T-039…T-050.
- **Total tasks:** 52. No task invents a requirement; every task references a PRS section + decision IDs.
