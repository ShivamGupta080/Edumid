# EDUMID — RISK REGISTER

> Phase 0 deliverable · 21 Nov 2026 · Source: PRS §6 (open gates), §24 (dependencies), §22 (print engine), §8 (acceptance).
> Likelihood/Impact: H/M/L. Severity = H if both H or one H + one M, else M/L. All risks tracked to owner.

| Risk ID | Description | Category | Likelihood | Impact | Severity | Mitigation | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| R-001 | Database choice not approved → all DB work blocked | Technical | H | H | H | Submit comparison early; propose before Phase 1 M1; do not code DB until approval | Owner | Open |
| R-002 | Mobile framework not approved → mobile milestone blocked | Technical | H | H | H | Submit comparison early; keep Phase 1 web path unblocked | Owner | Open |
| R-003 | GST/invoice design not professionally validated → finance module blocked at M6 | Compliance | H | H | H | Engage qualified GST professional before M6 | Owner + CA | Blocked on CA |
| R-004 | Physical printing SOW not amended → production scope legally unclear | Business | H | H | H | Formal SOW addendum (C74) before production build | Owner + developer | Blocked on contract |
| R-005 | Retail subsidiary registration doesn't support seller-of-record → public ecommerce invalid | Compliance | M | H | H | Confirm legal registration + GSTIN before M8 | Owner + CA/legal | Blocked on CA/legal |
| R-006 | AI quality thresholds untuned → poor photo results at scale | Technical | M | H | H | Tune on real school photos; Needs Review gate protects records | Developer | Open |
| R-007 | Backup RPO 15 min / RTO 4 h infeasible on current VPS cost | Technical | M | H | H | Feasibility + cost study before build; adjust hosting if needed | Developer | Open |
| R-008 | 10k PDF in <8 s not met on KVM2 VPS | Performance | M | H | H | Benchmark early on the named VPS; agree alternative target/hardware before commitment | Developer + owner | Open |
| R-009 | Retention schedules undefined → legal/privacy exposure on student data | Compliance | M | H | H | Legal advice on retention + backup expiry (C33, C40, C64) | Owner + legal | Blocked on legal |
| R-010 | Client-side dependencies (schema, sample data, keys, assets, accounts) late → integration blocks | Business | H | H | H | Dependency list to SHRI ENTERPRISES early; track in M9 | SHRI ENTERPRISES | Open |
| R-011 | Existing Flutter/web code quality unknown → estimates off | Technical | M | M | M | Audit existing repo (PRS §23 gap #24) before estimating | Developer | Open |
| R-012 | Multi-tenant isolation regression → cross-vendor data leak | Security | M | H | H | Server-side scoping on every endpoint; negative tests in CI; security audit | SECURITY | Mitigation in place (plan) |
| R-013 | Payment webhook duplicate/incorrect → double credit or wrong state | Financial | M | H | H | Idempotent webhooks; server verification; reconciliation | BACKEND | Mitigation in place (plan) |
| R-014 | Photo deletion resurrects through restore/sync (privacy) | Security | L | H | M | Hard delete of photo + derivatives; block restore/sync paths | BACKEND | Mitigation in place (plan) |
| R-015 | 50k-record project crashes browser | Performance | M | M | M | Paging/chunking/background jobs (PRS §14.2) | WEB | Mitigation in place (plan) |
| R-016 | Print engine chunk-resume undefined → rework on failure | Technical | M | M | M | Define chunk-boundary resume before build (PRS §22) | BACKEND | Open |
| R-017 | Sub Vendor single-user limit (C54) → scaling constraint at launch | Business | L | M | L | Ship single-user; plan multi-user extension explicitly | Owner | Accepted (decision) |
| R-018 | Phase 2 scope creep into Phase 1 | Business | M | M | M | Phase 1 scope locked (C75); change control (PRS §26) | ORCHESTRATOR | Mitigation in place |
| R-019 | Real data accidentally enters knowledge base | Security | L | H | M | Hard rule enforced; synthetic data only; `.gitignore`; review | All agents | Mitigation in place |
| R-020 | Payment credentials/WhatsApp keys not provided → launch blocked | Business | M | M | M | Track as §6 client dependency | SHRI ENTERPRISES | Open |

## Risk conclusion
Highest-severity risks are all PRS §6 gates (R-001…R-010) — they block specific modules until the owner/professional closes them. None can be resolved by guessing. R-012…R-014 (isolation, webhooks, deletion) have mitigation plans already in the security plan (deliverable 11). R-011/R-016 need the existing-repo audit and the chunk-resume definition before those modules build.
