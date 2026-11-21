# EDUMID — REQUIREMENTS TRACEABILITY MATRIX

> Phase 0 deliverable · 21 Nov 2026 · Traces approved decisions (C-IDs) and build requirements to modules and knowledge coverage.

## How to read
- **Traceable?** Yes = requirement has an authoritative source AND a target knowledge/design artifact. Partial = source exists but the knowledge file is still a placeholder. No = no source/artifact yet (open gate).
- Module names follow `01_PRODUCT/` and PRS module groups.

## A. Decision register (C-IDs) → module + coverage

| Decision ID | Source | Module | Knowledge coverage | Traceable? | Notes |
| --- | --- | --- | --- | --- | --- |
| C1 | PRS §3.1 | Platform admin | `02_APPROVED_DECISIONS.md` §1; PRS §9 | Yes | Primary Owner + Super Admins |
| C2, C41 | PRS §3.1 | Vendor onboarding | PRS §13.1, §19.1 | Yes | Two-stage sign-up, role assign |
| C3 | PRS §3.2 | Photos / AI | PRS §5.4, §14.4 | Yes | 1:1 square output |
| C4 | PRS §3.4 | Database | **Open — needs owner approval** | Partial | Comparison exists (06); not approved |
| C5 | PRS §3.4 | Mobile | **Open — needs owner approval** | Partial | Comparison exists (07); not approved |
| C6, C39 | PRS §3.2/3.5 | Students | PRS §14.3, BR-042/043 | Yes | Soft delete erases photo; Super Admin permanent |
| C7, C24 | PRS §3.2 | Students | PRS §14.3, BR-044/045 | Yes | Staged locking; Teacher field limits |
| C8 | PRS §3.3 | Finance | PRS §14.11 | Partial | Invoice timing — GST validation needed (CA) |
| C9 (replaced) | PRS §3.3 | — | PRS §4 | Yes | Replaced by C36 |
| C10 | PRS §3.3 | Orders | PRS §5.2 | Yes | Print Order lifecycle |
| C11 | PRS §3.1 | Vendor hierarchy | PRS §2.2, BR-005 | Yes | Main Vendor view-only Sub data |
| C12 | PRS §3.1 | Production | PRS §14.8, C47 | Yes | PM assignment vendor-level |
| C13 | PRS §3.1/3.3 | Production | PRS §14.8, BR-072/083 | Yes | PM-only print start |
| C14, C35 | PRS §3.1 | Field exec | PRS §13.4, §15.1 | Yes | Mobile-only role |
| C15, C73 | PRS §3.1 | Staff roles | PRS §5.1, §14.13 | Yes | Role/device matrix |
| C16, C34 | PRS §3.1/3.6 | Attendance | PRS §14.11, BR-… | Yes | Teacher/Principal attendance |
| C17 | PRS §3.3 | Notifications | PRS §5.7, §14.16 | Yes | 14 categories |
| C18 | PRS §3.3 | Orders | PRS §14.7, BR-071 | Yes | Quote→Order separation |
| C19, C32 | PRS §3.4/3.6 | Production | **Blocked on contract** | Partial | SOW addendum needed |
| C20 | PRS §3.2 | AI photos | PRS §5.4, §14.4 | Partial | Retry/thresholds developer to recommend |
| C21 | PRS §3.4 | Performance | PRS §8.1, §22 | Partial | Benchmark profile to define |
| C22 | PRS §3.1 | Schools | PRS §2.2, §14.1 | Yes | Independent campuses |
| C23 | PRS §3.1 | School roles | PRS §13.4 | Yes | Principal/Teacher/Staff |
| C25 | PRS §3.3 | Reprints | PRS §14.9, BR-050/081 | Yes | Reprint chain |
| C26 | PRS §3.3 | Delivery | PRS §14.9, BR-079/080 | Yes | Multi-level ack |
| C28 | PRS §3.1 | Students | PRS §14.3, BR-049 | Yes | Role-based data visibility |
| C29 | PRS §3.2 | AI photos | PRS §5.4, §14.4 | Partial | Quality thresholds developer |
| C31 | PRS §3.7 | QC | PRS §14.8, BR-077 | Yes | QC disposition |
| C33, C40, C64 | PRS §3.5/3.9 | Deletion/retention | **Blocked on legal** | Partial | Retention schedules |
| C36 | PRS §3.6 | Proofs | PRS §14.6, BR-084 | Yes | Principal approver |
| C37 | PRS §3.8 | Complaints | PRS §14.10, BR-096 | Yes | Close authority |
| C38 | PRS §3.7 | Reprint cost | PRS §14.9 | Yes | Cost liability table |
| C42 | PRS §3.5 | Mobile security | PRS §15.1 | Yes | Rooted device block |
| C43, C68 | PRS §3.5 | Offline | PRS §14.4, §15 | Yes | Offline sync |
| C44 | PRS §3.8 | Complaints | PRS §14.10 | Partial | SLA timings Super Admin |
| C45 | PRS §3.7 | Production | PRS §14.8, BR-078 | Yes | Stage permissions |
| C46 | PRS §3.7 | Dispatch | PRS §14.9 | Yes | PM-only Ready for Dispatch |
| C47 | PRS §3.7 | Production | PRS §14.8, BR-010 | Yes | PM assignment lifecycle |
| C48–C49 | PRS §3.10 | Ecommerce | PRS §14.11, §16 | Yes | Payment sequence |
| C50 | PRS §3.10 | Finance | **Blocked on CA** | Partial | GST config validation |
| C52 | PRS §3.6 | Vendor onboarding | PRS §13.2, BR-026 | Yes | Default Vendor |
| C53 | PRS §3.6 | Clients | PRS §14.1, BR-002 | Yes | Owner + servicing vendor |
| C54 | PRS §3.6 | Vendor staff | PRS §14.13, BR-… | Yes | Sub Vendor single-user |
| C55 | PRS §3.8 | Notifications | PRS §5.7, §14.16 | Yes | Channels |
| C56 | PRS §3.8 | Complaints | PRS §14.10 | Yes | 7-day reopen |
| C57 | PRS §3.7 | Reprint pricing | PRS §14.9 | Yes | Rate hierarchy |
| C58 | PRS §3.9 | DevOps | **Open — developer propose** | Partial | Backup RPO/RTO |
| C59 | PRS §3.9 | Security | PRS §5.6 | Yes | Encryption baseline |
| C60 | PRS §3.9 | Auth | PRS §13.5 | Yes | MFA by role |
| C61 | PRS §3.9 | Sessions | PRS §13.5, BR-028 | Yes | 15-min token / 365-day |
| C62–C66 | PRS §3.9 | Account lifecycle | PRS §13.5 | Yes | Suspend/deactivate flows |
| C67, C79 | PRS §3.10 | Ecommerce | **Blocked on CA/legal** | Partial | Retail subsidiary seller |
| C69 | PRS §3.10 | Finance | PRS §14.11 | Partial | Advance % Super Admin |
| C70 | PRS §3.10 | Finance | PRS §14.11 | Yes | Refund authority |
| C71–C72 | PRS §3.11 | Commission | PRS §14.11 | Yes | Commission rules |
| C74 | PRS §3.11 | SOW | **Blocked on contract** | Partial | SOW amendment |
| C75 | PRS §3.11 | Release scope | PRS §7.1 | Yes | Phase 1/2 |
| C76 | PRS §3.10 | Wallet | PRS §14.11, BR-093 | Partial | Wallet limits Super Admin |
| C77–C78 | PRS §3.10 | Settlement | **Blocked on CA** | Partial | Settlement validation |
| C80 | PRS §3.10 | Money flow | PRS §14.11 | Yes | Separate ledgers |
| C81 | PRS §3.11 | Finance docs | PRS §14.11 | Yes | 6 document types |
| C82 | PRS §3.10 | Payment terms | PRS §14.11, BR-092 | Yes | 50/50 default |
| C83–C84 | PRS §3.11 | Vendor finance | PRS §14.14 | Yes | Expenses/reports |
| C85 | PRS §3.11 | Period closing | PRS §14.11 | Yes | Adjustment entries |
| C86 | PRS §3.11 | GST invoice timing | **Blocked on CA** | Partial | GST validation |
| C87 | PRS §3.10 | Payments | PRS §14.11, BR-090/091 | Yes | Server-verified webhooks |

## B. Consolidated build requirements (§5) → module

| Requirement | Module | Artifact | Traceable? |
| --- | --- | --- | --- |
| §5.1 Access & device summary | All | PRS §9 + `05_USER_ROLES_PERMISSIONS.md` (placeholder) | Partial |
| §5.2 State machines (separate) | Projects/Orders/Production/Students/Payments | PRS §19 workflows | Yes |
| §5.3 End-to-end commercial flow | Full pipeline | PRS §5.3 | Yes |
| §5.4 Photo & AI rules | Photos/AI | PRS §14.4 | Yes |
| §5.5 Finance model | Finance | PRS §14.11 | Yes |
| §5.6 Security baseline | Security | PRS §3.9 | Yes |
| §5.7 Notification categories (14) | Notifications | PRS §14.16 | Yes |

## C. Module coverage summary

| Module (`01_PRODUCT/`) | PRS sections | Decisions | Knowledge coverage status |
| --- | --- | --- | --- |
| Vendor_Portal | §3.1, §13, §14.13 | C1,C2,C11,C41,C52,C54 | PRS authoritative; knowledge file placeholder |
| School_Portal | §3.1, §13.2, §14.1 | C22,C23,C53 | PRS authoritative; knowledge file placeholder |
| Student_Management | §3.2, §14.2–14.3 | C6,C7,C24,C28,C39 | PRS authoritative |
| ID_Card_Design | §14.5–14.6 | C3,C36 | PRS authoritative |
| Print_Orders | §14.7 | C10,C18 | PRS authoritative |
| Production | §14.8 | C13,C31,C45,C47 | PRS authoritative |
| Delivery | §14.9 | C26,C46 | PRS authoritative |
| Finance | §14.11 | C8,C50,C69–C72,C76–C87 | PRS authoritative; GST/settlement needs CA |
| Complaints | §14.10 | C37,C44,C56 | PRS authoritative; SLA numbers Super Admin |
| Ecommerce | §16, §14.11 | C48–C49,C67,C79 | PRS authoritative; subsidiary needs CA/legal |
| Attendance | §14.11 (attendance), §15 | C16,C34 | PRS authoritative |
| Bus_Tracking | §15.2 (Phase 2) | — | Phase 2 (kept, not cancelled) |
| Notifications | §14.16, §5.7 | C17,C55 | PRS authoritative |
| AI Photo Studio | §14.4 | C3,C20,C29,C33,C40 | PRS authoritative; thresholds developer |

## Traceability conclusion
Every approved decision has a traceable PRS source. The only non-traceable-to-completion items are the explicit §6 gates (owner approval for C4/C5, CA for GST/settlement, legal for retention, contract for SOW, Super Admin config numbers, developer recommendations for AI/backup/benchmark). **No requirement is missing a source; no requirement needs invention.**
