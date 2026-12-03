# EDUMID — M1 SECURITY & NEGATIVE-TEST SPECIFICATIONS

> M1 implementation specification · 21 Nov 2026 · **Planning only — no code.**
> Source: PRS §5.6 (security baseline), §3.9 (C58–C66), §8.2 (scenario tests), §20.1, C59/C60/C61/C42, BR-014.

## 1. Security baseline (PRS §5.6 — confirmed)
- HTTPS/TLS everywhere; encryption at rest for sensitive DB fields and stored files.
- Strong password hashing (non-reversible); secure token generation/storage/expiry/revocation.
- Keys and secrets kept apart from source code and DB records (never in repo — `.gitignore`).
- Server-side authorization on every endpoint; role + tenant from verified token, never headers.
- No SQL injection, no XSS (PRS §8.1 acceptance).
- Files via pre-signed URLs; downloads audited (PRS §20.1).

## 2. AuthN/AuthZ tests
| Test | Expected |
| --- | --- |
| Unauthenticated request | 401, no data |
| Wrong/expired access token | 401; refresh rotation invalidates old refresh |
| Client-supplied role | Ignored; role resolved server-side |
| Permission denied | 403 before touching data |
| MFA mandatory roles | Cannot complete login without MFA (Super Admin, Main Vendor, Vendor Admin) |
| Revocation on role change/suspension | Refresh token revoked; recheck on every request |

## 3. Tenant-isolation (negative) tests — the M1 gate
| Test | Expected |
| --- | --- |
| Foreign client ID (other tenant) | Empty list / 404, never another tenant's row |
| Foreign project ID | Empty / 404 |
| Foreign student ID | Empty / 404 |
| Sub Vendor → parent's client | Empty |
| Sub Vendor → sibling data | Empty |
| Main Vendor → Sub Vendor internal costs | Not visible (C27/C83) |
| Unassigned Teacher → roster | Empty (BR-046) |
| Staff → Teacher endpoint | 403 (C73 separation) |
| Cross-role endpoint access | 403 |

## 4. Injection / abuse tests
- SQL injection on every parameter → no leak (parameterized queries).
- XSS on free-text fields (name, address, remarks) → sanitised/escaped.
- File upload: extension/MIME/size checks; no path traversal; scanned.
- QR verification token: not enumerable, rate-limited, revoked/invalid fails safely (§15.4, §25).

## 5. Mobile security (M1-adjacent, build later)
- Rooted-device detection blocks login + protected features (C42).
- Offline store encrypted; unique IDs prevent duplicates; conflicts flagged, never silent overwrite (C43/C68).

## 6. Release rule (foundation)
**No foundational endpoint is released without its security tests** (negative cross-tenant + authz + injection tests in CI). This is the F6/F7 gate from the backlog.

## 6.1 Backup / restore (MR-12, C58)
- **Monthly restore test** (C58) is part of the backup plan, not the M1 auth suite — see `PreM1_Review/04_C58_Backup_Feasibility_Report.md` §8 (C58 RULED 03 Dec 2026: measured PITR/restore drill first, then decide managed vs self-hosted; targets UNVERIFIED until the drill).

## 7. Non-finality
Test specification proposal. Tests are written in Phase 1 against the M1 tasks. No code now.
