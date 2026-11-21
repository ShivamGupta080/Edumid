# EDUMID — CONFLICT & MISSING REQUIREMENTS REPORT

> Phase 0 deliverable · 21 Nov 2026 · Severity: High / Medium / Low
> Rule applied: PRS precedence (§1) — decision > confirmed > recommended > pending. Nothing guessed.

## A. Conflicts between PRS and existing knowledge files

| ID | Severity | Issue | PRS reference | Knowledge file | Resolution |
| --- | --- | --- | --- | --- | --- |
| CON-01 | High | `05_USER_ROLES_PERMISSIONS.md` role list is a **superset** of PRS roles and lacks the action-level grants. It lists roles/notes PRS §9 does not grant or names differently (e.g. placeholder has no per-action matrix; PRS §9 is the authoritative grant table). | PRS §9, §5.1, C73 | `05_USER_ROLES_PERMISSIONS.md` | Replace placeholder matrix with PRS §9 actions × roles. Do NOT add any action PRS marks "not granted" (e.g. Permanent student delete is Super Admin only; Printing start is Production Manager only). |
| CON-02 | High | `06_WORKFLOWS.md` lists 12 workflow names with no steps, roles or failure paths; PRS §19 defines 13 workflows **with** failure paths and the placeholder's names/order differ (placeholder merges "Vendor onboarding"; PRS splits sign-up/approval; placeholder lacks public-order→internal and payment-webhook flows). | PRS §19, §5.2 | `06_WORKFLOWS.md` | Replace with PRS §19 subsections as the authoritative workflow set. Keep each PRS failure path. |
| CON-03 | Medium | `03_CONFLICT_RESOLUTION.md` implies an active conflict register; all 87 draft conflicts are already resolved in PRS §3. Keeping it as "live" risks agents treating old conflicts as open. | PRS header, §3 | `03_CONFLICT_RESOLUTION.md` | Convert to historical index pointing at PRS §3; new conflicts go to `12_OPEN_QUESTIONS.md`. |
| CON-04 | Medium | `02_APPROVED_DECISIONS.md` (v2.0) is a coarser summary; where it and PRS §3 differ, agents must follow PRS §3 (e.g. invoice timing, proof approver, session policy all changed in final decisions). | PRS §1 precedence, §4 | `02_APPROVED_DECISIONS.md` | Keep as summary; add banner "PRS §3 is authoritative; this is the v2.0 summary. On any difference, PRS §3 wins." |
| CON-05 | Medium | `10_ACCEPTANCE_CRITERIA.md` is empty but PRS §8.1/§8.2/§25 already contain the full acceptance criteria; empty file invites agents to invent criteria. | PRS §8, §25 | `10_ACCEPTANCE_CRITERIA.md` | Populate mechanically from PRS §8.1/§8.2/§25. |
| CON-06 | Low | `07_TECHNICAL_DECISIONS.md` is empty while architecture comparisons (06, 07) now exist. | PRS §2.4, §6, C4, C5 | `07_TECHNICAL_DECISIONS.md` | Record the comparisons as **Proposed** ADRs pending owner approval. |
| CON-07 | Low | `09_DESIGN_STANDARDS.md` empty but PRS §14.5/§16 contain design requirements. | PRS §14.5, §15.1, §16 | `09_DESIGN_STANDARDS.md` | EDUMID-DESIGN to fill from PRS; not blocking Phase 1 start order (design work is §7.2 step 3). |
| CON-08 | Low | `08_SECURITY_PRIVACY.md` empty but PRS §5.6/§3.9 contain the security baseline. | PRS §5.6, §3.9 | `08_SECURITY_PRIVACY.md` | Populate from PRS §5.6/§3.9 + security plan (11). |

## B. Missing requirements (nothing in the knowledge base)

| ID | Severity | Missing | Where it lives | Action |
| --- | --- | --- | --- | --- |
| MISS-01 | High | Business-rules catalogue (BR-001…BR-099) | PRS §18 | Populate `04_BUSINESS_RULES.md` from PRS §18 |
| MISS-02 | High | Permission matrix (32 actions) | PRS §9 | Populate `05_USER_ROLES_PERMISSIONS.md` from PRS §9 |
| MISS-03 | High | Workflows with failure paths (13) | PRS §19 | Populate `06_WORKFLOWS.md` from PRS §19 |
| MISS-04 | Medium | Acceptance criteria | PRS §8.1, §8.2, §25 | Populate `10_ACCEPTANCE_CRITERIA.md` |
| MISS-05 | Medium | Current-code gaps (24) | PRS §23 | Use as Phase 1 gap list; no knowledge file yet |
| MISS-06 | Medium | Build checklist (~30 items) | PRS §11 | Use as Phase 1 checklist |
| MISS-07 | Low | Mistakes-to-avoid (13) | PRS §12 | Embed in AGENTS.md-style rules or a checklist |

## C. Unresolved decisions (must NOT be guessed) — full detail in `12_OPEN_QUESTIONS.md` and deliverable 15

| ID | Severity | Item | Blocked on | Status |
| --- | --- | --- | --- | --- |
| UNRES-01 | High | Database choice (C4) | Owner approval of developer comparison | Open |
| UNRES-02 | High | Mobile framework (C5) | Owner approval of developer comparison | Open |
| UNRES-03 | High | GST & settlement (C8,C50,C77–C79,C86) | Qualified GST/accounting professional | Blocked on CA |
| UNRES-04 | High | Physical printing SOW (C19,C32,C74) | Formal SOW addendum, both parties | Blocked on contract |
| UNRES-05 | High | Retail subsidiary seller-of-record (C67,C79) | Legal + GST confirmation of registration | Blocked on CA/legal |
| UNRES-06 | Medium | AI retry limits & thresholds (C20,C29) | Developer proposal tuned on real photos | Open |
| UNRES-07 | Medium | Backup feasibility & cost (C58) | Developer feasibility study | Open |
| UNRES-08 | Medium | Performance benchmark profile (C21) | Developer + owner define profile | Open |
| UNRES-09 | Medium | Retention schedules (C33,C40,C64) | Legal advice | Blocked on legal |
| UNRES-10 | Medium | Super Admin config numbers (advance %, refund, commission, wallet, SLA) | Super Admin configuration | Open |
| UNRES-11 | Low | Client-side dependencies (schema, sample data, keys, assets, accounts) | SHRI ENTERPRISES | Open |
| UNRES-12 | Low | Minor: proof sample count (9 vs 10), guest order recovery, session values for Parent/Student/Vendor | Owner confirmation | Open |

## D. Missing workflows / permissions (from PRS §19 / §9 not yet in any knowledge file)

- **Workflows missing from `06_WORKFLOWS.md`:** public-order→internal-project handoff (§19.12), payment-webhook handling (§19.13), school-admin sign-up (§19.2), teacher camera capture (§19.6), correction & reprint (§19.10).
- **Permissions missing from `05_USER_ROLES_PERMISSIONS.md`:** every action row in PRS §9 (approve vendor app, set default vendor, transfer client, create staff, soft/permanent delete, approve proof, quote accept/reject, confirm PO, release order, start printing, QC disposition, Ready for Dispatch, courier, receipt, distribution, reprint approve, refund, close/reopen complaint, suspend school/user, assign PM, set rates, view Sub billing, close period, approve payouts).

## E. Conclusion

No unresolved **conflict** in the PRS itself — all 87 draft conflicts have decisions. The real risk is the **placeholder knowledge files**, which if left unfilled will tempt agents to invent. The recommended Phase 0 close-out step is a **mechanical population pass**: copy PRS §18→`04`, §9+§5.1+C73→`05`, §19→`06`, §8→`10`, and record the architecture comparisons into `07` as Proposed. This requires zero invention and closes CON-01…CON-08 and MISS-01…MISS-05.
