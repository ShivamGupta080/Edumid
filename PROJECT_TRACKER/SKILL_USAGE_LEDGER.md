# EDUMID — Skill Usage Ledger (Master Directive §3.2)

| Receipt ID | Date | Matrix row | Skill | Evidence ref | Task/defect IDs | Output influenced | Status |
|---|---|---|---|---|---|---|---|
| SGR-001 | 2026-12-07 | A (session start/planning) | superpowers:using-superpowers (pre-loaded), superpowers:writing-plans, memory-never-forget | 5× skill_view this session | Phase A baseline | Skill Plan (phases→skills); baseline confirmation; deferred cron decision | USED |
| SGR-001 | 2026-12-07 | B (project identity/baseline) | edumid-progress-audit, edumid-governance, codebase-inspection | 5× skill_view this session | Phase A steps 1–5 | Verified root/branch/HEAD/remote/dirty; source→build link (Railway); NO file counts run (pygount not needed for identity) | USED |
| SGR-002 | 2026-12-07 | K (backend) + L (database) | edumid-m1-backend, postgres-patterns | 2× skill_view this session | D-01 | D-01 defect found+documented (out-of-chain divergent migration, fresh-DB hazard, no decision ID). Applied pitfall 18 (service-queries-table-not-in-migration) + governance "migration with no decision ID = OWNER_DECISION_REQUIRED" | USED |
| SGR-003 | 2026-12-07 | K (backend/API) + P (E2E) | edumid-m1-backend, edumid-backend-e2e, nestjs-patterns | 3× skill_view this session | D-02 | Live backend audit (health/base-url/login/token/role-scope/persistence). Applied: login-password-in-script (redaction trap), run-local-binaries, empty-not-leak + scope-guard conventions. Produced BACKEND_API_AUDIT.md; D-02 DONE_VERIFIED (E3); D-03/D-04 owner-gated findings | USED |
| SGR-004 | 2026-12-07 | M (security/RBAC/tenancy/privacy) | production-audit, ponytail-audit | 2× skill_view this session | E-01 | Live security probes. Applied: test allowed AND forbidden, empty-not-leak, C28 PII projection, server-resolved role. Produced SECURITY_TENANCY_AUDIT.md; E-01 DONE_VERIFIED (E3). Deferred: full permission-key matrix, refresh/MFA replay | USED |
| SGR-005 | 2026-12-07 | C (requirements/prototype) + D (scope/drift) | edumid-governance, edumid-design-artifacts, edumid-m3-prototype, scope-creep-detector | 4× skill_view this session | B-01 | Built PHASE_B_REQUIREMENT_MATRIX.md from PRS C73/C23/C88/C89 + D-020/D-ACCOUNTANT-MOBILE; FROZE denominator = 35 in-scope items; 12/35 ≈ 34% VC; out-of-scope items excluded with recorded basis. Applied: no-invented-UI, prototype-as-source-of-truth, PRS-governed | USED |
| SGR-006 | 2026-12-07 | F (implementation) + K (backend) + L (database) + P (E2E) | edumid-m1-backend, postgres-patterns, edumid-backend-e2e, test-driven-development | 4× skill_view this session | D-03 | Built gate_scans table (migration 0039, additive-idempotent) + wired staff.service gateScan to persist (`persisted:true`). Applied: TDD RED→GREEN (test first, watched fail on 'audit_only'), pitfall 18 (table-no-migration), migration-folder+number conventions, live rebuild+restart (pitfall 24), login-password-in-script (redaction trap). e2e GREEN; live route 201 persisted:true + DB row + 404 unknown | USED |
| SGR-007 | 2026-12-07 | F (implementation) + K (backend) + P (E2E) + H (web) | edumid-m1-backend, edumid-backend-e2e, edumid-web-console, test-driven-development, nestjs-patterns | 5× skill_view this session | D-04 | Built platform-scope GET /admin/aggregates (admin module, settings.view+platform, super_admin only) + wired internal-admin Dashboard KPIs to it. Applied: TDD RED→GREEN (404→200/403/401), scope-guard convention, real-counts-only (no invented data, §1.7), local next binary (npx resolved wrong), e2e 3/3 + live 200 real counts | USED |

## Coverage / honesty checks
- Coverage: rows touched (A, B, K, L) each have ≥1 valid receipt. ✅
- Honesty: every skill named in reports appears here with a receipt. ✅
- N/A recorded: none yet for required rows; UI-restricted rows (I) not invoked (no UI edits made).

## Pending receipts (next items)
- D-02 → edumid-m1-backend, edumid-backend-e2e, nestjs-patterns, production-audit
- E-01 → production-audit, ponytail-audit, systematic-debugging
- B-01 → edumid-governance, edumid-design-artifacts, edumid-m3-prototype, scope-creep-detector
- F/G rows → superpowers:systematic-debugging, change-impact, superpowers:test-driven-development, module-regression, superpowers:requesting-code-review
- H rows → edumid-backend-e2e, module-regression, superpowers:verification-before-completion