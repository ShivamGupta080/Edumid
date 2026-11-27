# EdumID Login/Signup — Spec vs Implementation GAP ANALYSIS

**Date:** 2026-11-27
**Sources compared:**
- `07_AI_AGENTS/specs/login_signup_spec_v2.txt` — "EdumID mID Card – Detailed Login & Signup Specification (v2)" (1120 lines, read in full). Authoritative target spec.
- `07_AI_AGENTS/specs/login_signup_flow_chatgpt.txt` — ChatGPT flow doc (~61 KB). Skimmed; it is largely a restatement/UI-mockup of spec v2 in Hinglish. Additions/contradictions noted in §4.
- `00_MASTER_KNOWLEDGE/01_MASTER_PRS.md` — PRS §10 (glossary/roles), §13 (identity/signup/sessions), §14 (modules). Cross-referenced.
- **Current code:** `03_SOURCE_CODE/backend/src/modules/auth/` (auth.service.ts, auth.controller.ts, auth-mfa.controller.ts, dto/*.ts), `src/common/guards/auth.guard.ts`, `src/config/session.config.ts`, migrations `04_DATABASE/migrations/0001_identity_tenancy.sql` (+0002–0006).

**Method:** read-only. No code was modified.

---

## 0. Executive summary

The current backend implements a **thin vertical slice** of the auth spec: vendor-only signup by email+password, email+SMS verification, email-only password login, rotating-refresh sessions, role-based MFA (TOTP), and an append-only audit table. That is roughly the PRS §13 skeleton.

Spec v2 describes a **much larger system**: a unified Account-vs-Membership identity model, multi-identifier login (mobile / User ID / email + optional School Code), a full Account state machine (9 states) and Vendor-application state machine (10 states), User IDs, lockout, device/platform policy, invitations & activation for ~11 provisioned roles, Student/Parent linked activation, password policy + forgot-password recovery, application tracking by Application ID + OTP, context/membership switching, and a large audit/rate-limit surface.

**Roughly 70–75% of spec v2's buildable requirements are not present in the backend today.** The single largest structural gap is **Account-vs-Membership separation** (the `users` table fuses person + single tenant + single role, with no `memberships` table). That is a schema and guard re-architecture (effort **L**). Several smaller items (lockout, forgot-password, application ID/tracking, platform policy, password policy hardening) are **S/M** and can land independently.

Severity honesty: only a handful of gaps are true **security or flow breakers**. Most of spec v2 is feature richness (multi-role workspaces, invitation UX, onboarding, notifications) that can be phased. The genuine blockers for the *spec's* flow are: no membership model, no activation/invitation path, no forgot-password, no lockout, and no non-email login identifier.

---

## 1. SPEC REQUIREMENTS INVENTORY (spec v2)

Grouped by area. `[Proposed]` / `[Decision needed]` = the spec's own flags. "Buildable" = a concrete backend/frontend requirement, not prose.

### A. Identity / Account-vs-Membership (§2)
| # | Requirement | Flag |
|---|---|---|
| A1 | Separate **Account** (person: credentials, verified mobile, security) from **Membership** (role inside one context) and **Context** (vendor/school/project/student_link) | — |
| A2 | Each Membership has own status (Pending/Active/Suspended/Revoked); suspending a Membership must not delete the Account | — |
| A3 | Suspending the Account blocks all Memberships | — |
| A4 | Auth is per Account; dashboard/permissions/data scope come from the selected Membership | — |
| A5 | **Mobile uniqueness policy differs by account type** — one mobile = one Account for vendor/staff/admin; Parent one mobile→one Account→many students; Student may share guardian mobile | `[Decision needed]` |
| A6 | Same person in two roles = one Account, two Memberships (not two Accounts) | — |
| A7 | User ID = prefix + 8 Crockford-Base32 chars + check digit; not derivable from admission no./mobile/name | `[Proposed]` |
| A8 | User ID prefixes MV/SV/VS/PR/TC/SS/ST/PA/AD | `[Proposed]` |
| A9 | Mobile stored E.164; Indian 10-digit starting 6–9; normalise input (strip spaces/dashes/leading 0/+91) | `[Proposed]` |
| A10 | Email optional secondary identifier, lowercase, usable only after verification | `[Proposed]` |

### B. Login identifiers & algorithm (§4)
| # | Requirement | Flag |
|---|---|---|
| B1 | Login screen fields: School Code (conditional), Mobile/User ID (auto-detect), Password, Remember Me, Login-with-OTP | — |
| B2 | **School Code**: trim+uppercase, 4–10 alnum `[Proposed]`, required only for school-scoped roles/route; narrows lookup, never authorizes; wrong code = generic error | — |
| B3 | Identifier auto-detect: all digits (10–13)=mobile, else User ID; trim; max 32 | — |
| B4 | Server algorithm: normalise → rate-limit **before** DB → lookup → **dummy hash if not found** (timing) → verify Argon2id/bcrypt≥12 `[Proposed]` → only then evaluate state → resolve Memberships → filter by School Code → platform check → device check → force password change if temp/expired → session+tokens+audit → route | — |
| B5 | Error matrix: unknown/wrong-pw/wrong-school-code = one generic message; Pending → "awaiting approval"; Suspended → suspended msg; Locked → locked msg; platform-denied → mobile-app msg; network → generic. Audit codes LOGIN_FAIL / LOGIN_BLOCKED / ACCOUNT_LOCKED | — |

### C. Account state machine (§3.1)
| # | Requirement | Flag |
|---|---|---|
| C1 | States: Draft, OTP Pending, Invited, Active, Locked, Suspended, Disabled, Deleted (soft) — each with explicit "can log in?" rule | — |

### D. Vendor application state machine (§3.2, §7)
| # | Requirement | Flag |
|---|---|---|
| D1 | States: Draft→OTP Pending→Submitted→(Pending Assignment \| Pending Main Vendor Approval)→Under Review→(Approved\|Rejected\|On Hold\|Information Requested)→Awaiting Activation→Active→Suspended | — |
| D2 | `Information Requested` = On Hold sub-state allowing targeted edit/resubmit (addition to blueprint) | — |
| D3 | Explicit transition table incl. who-can-do-it + condition (Super Admin assigns Main Vendor; Main Vendor recommends; Super Admin final-approves+assigns role) | — |
| D4 | Hard rule: no Active unless Approved + role assigned + Main Vendor linkage resolved; Main Vendor approval alone never activates | — |
| D5 | **Application ID** format VA-YYMM-XXXXXX, random Base32 (non-enumerable) `[Proposed]`; shown + SMS/email | — |
| D6 | **Application tracking**: Application ID + registered mobile → OTP (purpose=tracking) → show only safe fields; neutral screen even if pair wrong; rate limit 5/hr/IP and per-ID | — |
| D7 | Review SLAs (1/3/2 working days; Information Requested 7d) + missed-SLA escalation `[Proposed]` | — |
| D8 | Reviewer actions: approve-recommend, approve-final+assign role, reject, hold, request-info, reassign Main Vendor, override routing | — |
| D9 | Rejection reason codes INCOMPLETE_INFO/INVALID_DOCUMENTS/…/OTHER `[Proposed]` | — |
| D10 | Reapplication after 7d `[Proposed]`; new record links to old; after 3 rejections need Super Admin override | — |
| D11 | Duplicate/fraud flags at submit (mobile/email/GSTIN/PAN/name+PIN fuzzy/3+ apps per IP-device in 24h) — non-blocking, shown to reviewer | — |
| D12 | Vendor Code handling: valid+MainVendorActive→link; suspended→unusable; Sub-Vendor code→parent resolution `[Decision needed]`; invalid→no guessing; none→Pending Assignment; throttle 10/hr/draft `[Proposed]` | — |
| D13 | Vendor Code format 6–8 uppercase alnum excluding 0/O,1/I, case-insensitive `[Proposed]` | — |

### E. Vendor signup form (§5)
| # | Requirement | Flag |
|---|---|---|
| E1 | 4-step server-held draft (draft token, survives refresh, expires 7d `[Proposed]`) | — |
| E2 | Step 1 fields: Full Name (2–80, no digits), Mobile (not Active elsewhere; offer Login if exists), Email (configurable), WhatsApp (consent), Password, Confirm, Profile Photo (JPG/PNG ≤2MB, re-encoded, EXIF stripped) | — |
| E3 | Step 2 business/address: Firm name, Business Type enum, Owner, Business Mobile, Business Email, GSTIN (pattern + state-match warning), PAN (pattern; GSTIN chars 3–12 must equal PAN = block), Address 1/2, Country, State, District, City, PIN (6-digit, first≠0) | — |
| E4 | Step 2b KYC docs `[Proposed]`: PAN/GST cert/business proof/owner photo ID/shop photo; JPG/PNG/PDF ≤5MB, ≤5 files/type, AV scan, content-type sniff, random names, private bucket + signed URLs. Aadhaar handling `[Decision needed]` | — |
| E5 | Step 4 consent: store type, doc version, UTC timestamp, IP, UA, draft/Account ID, exact text; required T&C/Privacy/accuracy; optional never-pre-ticked WhatsApp/marketing | — |

### F. OTP (§6)
| # | Requirement | Flag |
|---|---|---|
| F1 | Params `[Proposed]`: 6-digit, CSPRNG, **hashed with per-OTP salt**, 5 min (signup/login) / 10 min (activation), 5 wrong attempts→invalidate, resend cooldown 30/60/120/300s, send limits 5/hr & 10/day per mobile + 20/hr per IP, single-use, **bound to purpose+mobile+session/draft**, new OTP invalidates previous of same purpose | — |
| F2 | Screen: masked mobile, 6 boxes, paste, SMS autofill, countdown-gated Resend, Change-Mobile only during signup | — |
| F3 | OTP message matrix (wrong/expired/exhausted/resend-blocked/send-limit/delivery-fail) | — |
| F4 | Delivery: SMS primary (DLT templates), configurable voice/WhatsApp fallback; never include name/role/school in SMS | — |
| F5 | **Login with OTP**: same checks as password login; User ID required first for shared-mobile Students; blocked while "must change password"; cannot create/approve/activate | — |

### G. Application tracking & review (see D5–D11) + Admin screens (§16)
| # | Requirement | Flag |
|---|---|---|
| G1 | Application review screen (header/SLA, applicant+verified badges, business, routing, risk flags, history, actions, internal vs applicant-visible notes); Main Vendor sees only own routed apps | — |
| G2 | Account management screen: search/filter, view Memberships, add/revoke Membership, resend/revoke invitation, reset access, suspend/reactivate, force logout, unlock, view sessions/audit, bulk-invite with row-level validation | — |
| G3 | Super Admin auth settings screen (password policy, OTP params, lockout, session limits, device policy, SLA, templates) — versioned+audited | — |

### H. Invitation & activation (§8)
| # | Requirement | Flag |
|---|---|---|
| H1 | Who-creates-whom matrix for ~11 roles with scope limits (creator can never grant role ≥ own, nor outside own hierarchy/school) | — |
| H2 | Invitation record `[Proposed]`: activation code (8-char), 256-bit token (hash stored), target mobile/email fixed, role+context locked, expiry 7d (14d principal/vendor), status Created/Sent/Opened/Activated/Expired/Revoked, reissue max 5 (revokes prior) | — |
| H3 | Activation steps: entry (link or code+mobile) → validate (exists/not expired/not used/not revoked/mobile match/role-context valid/creator still authorized) → identity OTP → existing Account ⇒ add Membership (no 2nd password) → new password → accept T&C → activate (Account+Membership+invitation) → onboarding | — |
| H4 | Activation edge cases: wrong-phone link, forwarded link, wrong invited mobile (creator edits→revoke+resend), expired, already-activated, role revoked, 3 wrong codes→30-min lock | — |

### I. Student/Parent activation (§9)
| # | Requirement | Flag |
|---|---|---|
| I1 | Student activation `[Proposed]`: created "Invited" only when school **releases** the record; per-student 8-char Activation Code; identity = code + DOB (or class+roll, configurable); 3 wrong→30-min lock + notify school; OTP to guardian mobile if no personal number | — |
| I2 | Age policy: under school-set age cannot self-activate; guardian-led `[Decision needed]` | — |
| I3 | Password created; **User ID shown once** + sent to guardian mobile | — |
| I4 | Student scope limited to own record; every API read checked server-side against logged-in student's own record ID | — |
| I5 | Parent activation `[Proposed]`: Parent Activation Code→guardian mobile→OTP→relationship check (a/b/c school-configurable)→password→Parent Account Active with Student Link "Verified" | — |
| I6 | Multi-child/sibling/shared-mobile matrix (one Parent Account, many verified links; cross-school links; two parents both linked; guardian-mobile change; student leaves; disputed guardian→Under Review) | — |
| I7 | Children's data & consent under DPDP Act 2023 `[Decision needed]`: per-student consent record, withdrawal, no marketing to minors, purpose-limited photo/data, deletion/anonymisation at retention end | — |

### J. Password policy & recovery (§10)
| # | Requirement | Flag |
|---|---|---|
| J1 | Policy `[Proposed]`: min 10 (8 for young students), max 128, no forced symbols, block weak patterns, blocklist (common/mobile/name/UserID/SchoolCode/"edumid"), history last-5 (staff/vendor), no default expiry but forced change for temp/admin-reset, strength meter advisory, Argon2id/bcrypt, optional breach check | — |
| J2 | Password messages set | — |
| J3 | **Forgot password**: identifier (+School Code) → always-neutral message → recovery OTP → new password (policy) → reset token 10-min single-use → **revoke all other sessions** `[Proposed]` + audit + SMS/email notice; roles/assignments untouched; allowed for pending/suspended (login still gated by state) | — |
| J4 | Lost/changing mobile: self-service (verify pw, OTP to new, SMS alert old, 24h cooldown `[Proposed]`); assisted recovery via Support+administrator approval+audit (never self-service); Parent change→school re-verify | — |

### K. Sessions, tokens, devices (§11)
| # | Requirement | Flag |
|---|---|---|
| K1 | Token model `[Proposed]`: access 15 min both; refresh web HttpOnly/Secure/SameSite rotating cookie 8h (30d Remember Me) / mobile keystore 30d; idle timeout 30 min (Admin/Vendor/Finance 15 min); app lock 5 min background; CSRF token on state-changing web requests; **refresh reuse ⇒ revoke whole session family + alert**; HTTPS/HSTS/TLS1.2+, cert pinning | — |
| K2 | Permissions not trusted from token alone — role + Membership status re-checked server-side every sensitive request (suspension takes effect immediately) | — |
| K3 | **Platform rules matrix** (Web/Mobile/Tablet allowed per role; e.g. Field Executive mobile-only; Machine Operator tablet/registered device; Super Admin no tablet) | — |
| K4 | Device/session mgmt: active-session list + sign-out-others; max 3 concurrent (vendor/staff), 5 (parents) `[Proposed]`; tablet/production devices registered by Vendor admin (unregistered tablet can't sign in Machine Operator); rooted/jailbroken policy `[Decision needed]`; new-device notice; admin roles may require OTP per new device | — |
| K5 | Forced session end on suspension/role change/password reset/admin force-logout/refresh reuse/takeover + Session Expired screen with safe reason | — |

### L. First-login onboarding (§12)
| # | Requirement | Flag |
|---|---|---|
| L1 | Steps: Welcome (non-blocking), **change temp password (blocking)**, accept newer T&C/Privacy (blocking), verify mobile (blocking), verify email (vendors/admin/finance, reminder), profile review, security setup, role tutorial, → Dashboard gated on blocking steps. Profile edit must never change role/hierarchy/school/permissions | — |

### M. Role/context selection (§13 of spec)
| # | Requirement | Flag |
|---|---|---|
| M1 | Single Active Membership→direct dashboard; one role multi-context→context picker; several roles→workspace picker; Pending beside Active→listed not enterable; none Active→status screen | — |
| M2 | Switching re-checks Membership Active, reloads permissions, clears prior-context cache, writes audit; last-used preselected; deep-links force switch | — |
| M3 | API: GET /auth/contexts, POST /auth/context/select (membershipId)→membership-scoped access token | — |

### N. Rate limiting / lockout (§4.4, §14.1)
| # | Requirement | Flag |
|---|---|---|
| N1 | Account lockout `[Proposed]`: 5 fails/15 min→soft lock 15 min; 3rd soft lock/24h→24h lock (Forgot Password still allowed); success resets counter; Super Admin/Primary Owner failures→admin alert | — |
| N2 | IP controls `[Proposed]`: 20 fails/10 min→CAPTCHA then 30-min block; 10 distinct identifiers/10 min→block IP 1h + alert; CAPTCHA only after risk signals, accessible alternative | — |
| N3 | Per-endpoint rate table (login, OTP send, OTP verify, vendor submit, vendor-code validate, tracking, activation code attempts, forgot password) with per-identifier and per-IP ceilings and breach actions | — |

### O. Audit (§14.2) & Notifications (§15)
| # | Requirement | Flag |
|---|---|---|
| O1 | Minimum event set: SIGNUP_STARTED, OTP_SENT/VERIFIED/FAILED, APPLICATION_SUBMITTED/ROUTED/STATUS_CHANGED, ROLE_ASSIGNED, INVITATION_*, ACCOUNT_ACTIVATED, LOGIN_SUCCESS/FAIL/BLOCKED, ACCOUNT_LOCKED/UNLOCKED, PASSWORD_RESET_REQUESTED/COMPLETED, PASSWORD_CHANGED, MOBILE_CHANGED, SESSION_REVOKED, CONTEXT_SWITCHED, ACCOUNT_SUSPENDED/REACTIVATED, CONSENT_GIVEN/WITHDRAWN | — |
| O2 | Each record: event ID, UTC ts, actor, target, Account+Membership, IP, device/UA, result, reason, before/after for status+role; append-only; retention `[Decision needed]`; never passwords/OTPs/full tokens | — |
| O3 | Notification templates: versioned, language-selectable `[Proposed]`, DLT/provider-registered; no OTP outside OTP SMS, no passwords, no student data; per-event template list; retry/fallback + Notification Log | — |

### P. Cross-cutting
| # | Requirement | Flag |
|---|---|---|
| P1 | §17 proposed data model: accounts, memberships, vendor_applications, application_events, application_documents, invitations, student_links, otp_requests, sessions, devices, consents, audit_log + constraints (unique mobile excluding shared-mobile students; unique token_hash; one Active Membership per account/role/context; school_id/vendor_id on scoped tables) `[Proposed]` | — |
| P2 | §18 proposed API contract (login, otp/request, otp/verify, otp/login, vendor-registration, vendor-code/validate, applications/track/*, activation/*, password/forgot|reset|change, contexts, context/select, refresh, logout, session) + `{ok,code,message,data,requestId}` envelope `[Proposed]` | — |
| P3 | §19 edge cases (draft retention, duplicate applicant, code normalisation, suspended Main Vendor→apps to Pending Assignment, role change pre-activation, teacher→parent same account, principal handover, school-code change, Field Exec unassignment+quarantine `[Proposed]`, offline, SMS down, OTP-after-suspension, back-button no-store, shared phone, impersonation `[Decision needed]`) | mixed |
| P4 | §20 accessibility/localization (WCAG 2.1 AA, 44px targets, EN+HI `[Proposed]`, low-bandwidth) | — |
| P5 | §21 acceptance tests T-01…T-20 | — |
| P6 | §22 open decisions 1–12 | `[Decision needed]` |

---

## 2. CURRENT IMPLEMENTATION (verified from code)

| Area | What the backend does TODAY | Evidence |
|---|---|---|
| **Identity** | Single `users` table fuses person + tenant + role: `email`, `phone`, `password_hash`, `full_name`, `status`, `email_verified`, `phone_verified`, `owner_vendor_id` (vendor tenant), `client_id` (school tenant), `is_super_admin`. Roles in a separate `user_roles`/`roles` join. **No `accounts`/`memberships` split, no User ID column, no `context_type`/`context_id`.** | `0001_identity_tenancy.sql` (users, user_roles) |
| **Signup** | **Vendor-only**, `POST /auth/signup/vendor`. Body = name, email, phone, password (no firm/business fields, no GSTIN/PAN/address, no KYC docs, no consent capture, no vendor code, no 4-step draft). Resolves role server-side (client `role` rejected). Attaches applicant to the **Default Vendor** as a `vendor_admin` applicant; status `pending`; inserts a `vendor_applications` row (requested_role `vendor_admin`, status `pending`); returns userId + status + **restricted token** + `_dev` OTP/email tokens. | `auth.controller.ts` signUpVendor; `auth.service.ts` signUpVendor; `dto/signup.dto.ts` |
| **School signup** | `SchoolSignUpDto` (schoolName, schoolCode, email, password, adminName) **exists in dto/signup.dto.ts but has NO controller route and NO service method** — dead DTO today. | grep: only definition, no usage |
| **Account state** | `users.status` enum = `pending|active|suspended|deactivated` (default `pending`). **No Draft / OTP Pending / Invited / Locked / Disabled / Deleted.** `deleted_at` soft-delete column exists but is not part of a login state machine. | `0001` users; no lockout columns (`failed_count`, `locked_until` absent) |
| **Vendor application state** | `vendor_applications.status` default `pending`; columns applicant_user_id, requested_role, final_role, reviewed_by, reviewed_at. **No Draft→OTP Pending→Submitted→Pending Assignment→Pending Main Vendor Approval→Under Review→Approved/Rejected/On Hold/Information Requested→Awaiting Activation chain; no application_code/ID, no route_type, no linked_main_vendor_id, no risk_flags, no applicant-visible message.** No reviewer endpoints exist (approval is currently a DB/manual step). | `0001` vendor_applications; auth.service inserts only |
| **Login** | `POST /auth/login`, **email + password only** (`LoginDto` = email, password, optional persistentLogin). Uniform `INVALID_CREDENTIALS` on unknown user or bad password (no enumeration). Requires `status==='active'` AND both `email_verified` and `phone_verified`. Issues JWT access (`sub`,`role`,`vendor`,`client`) + rotating refresh. **No mobile/User ID identifier, no School Code, no dummy-hash timing defence (returns immediately when user absent), no platform/device check, no must-change-password gate, no membership resolution/selector.** | `auth.service.ts` login (231–267); `dto/login.dto.ts` |
| **OTP** | `otp_challenges` table (user_id, channel sms/email, purpose signup/login/reset_password, code_hash argon2, expires_at, consumed_at, attempts). `issuePhoneOtp` = 6-digit CSPRNG (`crypto.randomInt`), argon2-hashed, 10-min expiry. `verifyPhoneOtp` = single-use, expiry, **5-attempt lock**, marks `phone_verified`. Email verification = 32-byte hex token hashed, 24h. **Purpose is hardcoded `'signup'`** — no purpose binding to login/recovery/tracking/activation. No per-mobile/IP send limits, no resend cooldown, no plaintext-at-rest (good). Plaintext OTP is returned in the signup response under `_dev` (dev-only, must never ship). | `auth.service.ts` issuePhoneOtp/verifyPhoneOtp/issueEmailVerification/verifyEmail; `auth.controller.ts` signup |
| **MFA** | TOTP enrolment (begin/confirm/verify) + `mfa_enrollments`. Mandatory per role via `MfaConfig` (Super Admin, Main Vendor, Vendor Admin mandatory; Sub Vendor/staff optional; Principals available). Also `trusted_devices` table exists (unused in auth flow). **MFA is not wired into the login challenge path** (login issues tokens without an MFA step-up). | `auth-mfa.controller.ts`; `auth.service.ts` MFA block; `config/mfa.config.ts`; `0001` mfa_enrollments/trusted_devices |
| **Sessions/tokens** | `sessions` (user_id, refresh_token_hash argon2, token_prefix first-32-hex for O(1) lookup, revoked_at, expires_at, ip, user_agent). `refresh()` rotates (revokes old, issues new) and rejects reuse of a revoked token. `logout()` revokes. `revokeAllSessions()` for password change/incident. TTLs from `session.config.ts` (env-driven: accessTtl, refreshTtl, schoolPersistentLoginDays, schoolIdleTimeout) — ADR-003/D-014. **No cookie flagging (HttpOnly/Secure/SameSite) visible in backend, no session `family_id`, no membership_id/device_id on session, no concurrent-session cap, no idle-timeout enforcement, no forced-logout reason codes.** Refresh reuse rejects the single token but does not revoke a family. | `auth.service.ts` createSession/refresh/logout/revokeAllSessions; `session.config.ts`; `auth.guard.ts` |
| **Tokens/guard** | `AuthGuard` verifies JWT, attaches `{sub, role, vendor, client}` from the **verified token**, rejects `scope==='restricted'`/`account_status==='pending'` on data routes (MR-3). Role/tenant are carried in the JWT and **re-read per-request only as claims**, not re-queried from `user_roles`/status on each request → a suspended/role-changed user keeps access until the 15-min access token expires (contradicts spec K2/PRS §13.5 "rechecks authorisation on every request"). | `auth.guard.ts`; `auth.service.ts` login/refresh |
| **Forgot password** | `ForgotPasswordDto` and `ResetPasswordDto` **exist in dto/login.dto.ts but there is NO controller route and NO service implementation.** Recovery is entirely absent. | grep: dto only |
| **Password policy** | Only DTO length: signup `MinLength(10) MaxLength(128)`; login `MaxLength(128)`. `changePassword()` verifies current, rehashes, revokes all sessions. **No composition/pattern rules, no blocklist, no history (last-5), no breach check, no "must change" flag/column.** argon2 hashing (good). | `dto/signup.dto.ts`, `dto/login.dto.ts`, `auth.service.ts` changePassword |
| **Lockout / rate limiting** | **None.** No failed-attempt counter, no lock columns, no IP throttling, no CAPTCHA, no per-endpoint rate limits anywhere in the auth module. | absent from auth.service/controller; no `failed_count`/`locked_until` in `0001` |
| **Device / platform policy** | **None.** No `devices` table (only `trusted_devices`, unused), no platform check in login, no rooted/jailbroken handling, no registered-tablet gate, no concurrent-session cap, no new-device notice. | absent |
| **Invitation & activation** | **Absent.** No `invitations` table, no activation code/token, no activation endpoints, no membership-add-on-activate path. | absent from `0001` and auth module |
| **Student/Parent activation** | **Absent.** No `student_links`, no release-of-record gating, no Parent Activation Code, no relationship check, no guardian-mobile logic, no DPDP consent records (`consents` table absent). Roles `student`/`parent` are seeded but unused in auth. | absent; `0001` role seed only |
| **Application tracking** | **Absent.** No application_code, no track/request or track/verify endpoints, no OTP purpose=tracking, no safe-field projection. | absent |
| **Role/context selection** | **Absent.** No `GET /auth/contexts`, no `POST /auth/context/select`, no membership-scoped token, no context switcher. Login returns a single `role` (first role by `key` ordering). | `auth.service.ts` resolveRoleKey/login |
| **Audit** | `audit_events` table (actor_id, action, target, tenant, meta JSONB, request_id, created_at), append-only enforced (REVOKE UPDATE/DELETE). Indexed by actor/action. **Richer than spec minimum in shape (meta JSONB is flexible) but no before/after columns, no account_id/membership_id/ip/device/result/reason as first-class fields, and login/signup/OTP paths do NOT appear to write audit events.** | `0001` audit_events; `modules/audit/` exists |
| **Notifications** | `mailer.ts` (email) + dev SMS transport referenced. No template versioning, no language selection, no DLT registration, no Notification Log, no voice/WhatsApp fallback. | `modules/auth/mailer.ts` |
| **Onboarding** | **Absent** (no first-login wizard, no T&C version acceptance, no must-change-password gate). | absent |

---

## 3. GAP TABLE

Severity: **Blocking** = breaks the spec's core flow or is a real security hole. **Important** = required for a compliant/production login/signup but not a day-1 blocker. **Nice-to-have** = polish/UX/config. Effort: S (<1d) / M (2–5d) / L (>1wk, often schema change). "Blocked-on" = what must exist first.

| # | Requirement | Spec says (v2) | Current impl | Severity | Effort | Blocked-on |
|---|---|---|---|---|---|---|
| 1 | Account-vs-Membership model | Separate `accounts` + `memberships` (role+context+status); suspend Membership ≠ delete Account; auth per Account, scope per Membership | `users` fuses person+tenant(owner_vendor_id/client_id)+role via `user_roles`; no memberships table | **Blocking** (foundation for A, M, G2, H3, I) | **L** | Product decision to adopt model; super-admin/vendor UI to manage memberships |
| 2 | Membership/context switcher API | GET /auth/contexts, POST /auth/context/select → membership-scoped token; audit CONTEXT_SWITCHED | None; login returns one `role` | **Blocking** (once #1 exists) | M | #1 |
| 3 | Authorisation re-check per request | Role + Membership status re-checked server-side every sensitive request; suspension immediate | AuthGuard trusts JWT claims (`role`,`vendor`,`client`) for full access-token TTL; suspended user retains access ≤15 min | **Blocking (security)** | M | #1 (membership status source) |
| 4 | Multi-identifier login (mobile / User ID) | Mobile (E.164) or User ID or verified email; auto-detect digits vs ID; max 32 | Email only | **Blocking** (spec's primary identifier is mobile/User ID) | M | #7 (User ID), #1 |
| 5 | Lockout (account soft-lock + IP) | 5 fails/15min→15min lock; 3rd/24h→24h; IP CAPTCHA/block thresholds; admin alert for SA/PO | None (no counters/columns) | **Blocking (security)** | M | None (can add `failed_count`/`locked_until` to users) |
| 6 | Per-endpoint rate limiting | Table of per-identifier + per-IP ceilings + breach actions for login/OTP/vendor-submit/vendor-code/tracking/activation/forgot | None | **Blocking (security)** | M | None (needs a throttle store, e.g. Redis) |
| 7 | User ID generation + format | prefix + 8 Crockford-Base32 + check digit; not derivable; prefixes per role | None (users keyed by UUID + email) | **Important** (needed for Student shared-mobile + non-guessable login) | M | #1; format decision `[Proposed]` |
| 8 | School Code in login | Conditional field; narrows Membership lookup; wrong code = generic error | None (school_code exists on `clients` but unused at login) | Important | S–M | #1 (memberships to filter) |
| 9 | Timing-safe unknown-user path | Run dummy Argon2 verify when identifier not found | Returns immediately if user null (`!user \|\| !password_hash`) → timing oracle for email existence | Important (security hardening) | S | None |
| 10 | Forgot password (OTP recovery) | Neutral message → recovery OTP → policy-checked new pw → 10-min single-use reset token → revoke other sessions + audit + notice | **DTOs exist, no route/service** | **Blocking (flow)** | M | OTP purpose binding (#12); SMS in prod |
| 11 | Password policy hardening | min 10 / blocklist / history last-5 / weak-pattern block / optional breach check / must-change flag | Only DTO min-length 10 & max 128; no blocklist/history/must-change column | Important (security) | M | Super-admin settings UI (can default in code) |
| 12 | OTP purpose binding + send limits + cooldown | Bind to purpose+mobile+session/draft; purposes signup/login/recovery/tracking/activation; new invalidates prior; 5/hr & 10/day per mobile, 20/hr per IP; resend 30/60/120/300s | `purpose` hardcoded `'signup'`; no send limits, no cooldown, not bound to session/draft | **Blocking (security/flow)** | M | None |
| 13 | Remove `_dev` OTP/token leak | Plaintext OTP only via SMS transport, never in response | `_dev:{otpCode,emailToken}` returned in `POST /auth/signup/vendor` response | **Blocking (security)** if enabled in prod | S | None (gate on NODE_ENV) |
| 14 | Full vendor application state machine | Draft→…→Active + On Hold/Information Requested + transition table (who/condition) | `status:'pending'` only; no routing/approval/review states; no reviewer endpoints | **Blocking (flow)** | L | #1, #24 (review UI), super-admin + Main Vendor queues |
| 15 | Application ID + tracking (OTP) | VA-YYMM-XXXXXX; track by ID+mobile+OTP; safe-field projection; neutral screen; rate limit | None | Important | M | #12 (purpose=tracking); #14 |
| 16 | Vendor signup field depth (§5) | 4 steps, business/address, GSTIN/PAN cross-check, KYC docs w/ AV+signed URLs, server-held 7-day draft, consent capture | name/email/phone/password only; no draft, no docs, no consent rows, no GSTIN/PAN | Important | L | Product `[Proposed]` fields; object storage + AV; consents table (#21) |
| 17 | Invitation & activation (all provisioned roles) | Invitation record (code+token, expiry, reissue≤5, status), activation validate→OTP→add-membership-or-set-password→T&C→activate; edge cases | Absent (no invitations table/endpoints) | **Blocking (flow)** to provision any role beyond self-signup vendor | L | #1; SMS/email delivery; creator-scope enforcement |
| 18 | Student/Parent activation + student_links | Release-gated student Invited state; 8-char code + DOB; guardian-mobile OTP; relationship check; multi-child links; age threshold | Absent (roles seeded, unused) | Important (unless students not in scope yet) | L | #1; `[Decision needed]` age threshold; product |
| 19 | Platform access matrix | Per-role Web/Mobile/Tablet allow-list (Field Exec mobile-only etc.) | None | Important (if mobile/tablet apps exist) | M | Product confirmation of matrix |
| 20 | Device policy & session mgmt | devices table, registered tablet gate, rooted handling, concurrent caps (3/5), active-session list + sign-out-others, new-device notice | `trusted_devices` table present but unused; no caps, no list endpoint, no device binding on session | Nice-to-have (Important for Field-Exec/tablet roles) | M–L | `[Decision needed]` rooted policy; device registration UI |
| 21 | Session hardening (cookie flags, family, idle, forced-end) | HttpOnly/Secure/SameSite refresh cookie; session family + reuse→revoke family + alert; idle timeouts (30/15 min); forced-end reasons | Rotation exists; reuse rejects single token only (no family); no cookie flags in backend; no idle enforcement; `revokeAllSessions` exists but no reason codes | Important (security) | M | Front-end cookie handling; #1 for membership_id on session |
| 22 | Audit event coverage + fields | ~25 named events; before/after; account/membership/IP/device/result/reason; login/signup/OTP write audit | Table exists (append-only) but auth paths don't appear to write events; no before/after/account/membership first-class columns | Important (compliance) | M | #1 (membership_id) |
| 23 | Consent records | consents table (type, doc version, UTC ts, IP, UA, subject, exact text, withdrawal); DPDP children consent | Absent | Important (legal, minors) | M | `[Decision needed]` DPDP obligations; legal adviser |
| 24 | Admin/reviewer screens (review, account mgmt, auth settings) | §16.1–16.3 full review/account/settings consoles; Main Vendor sees only own apps | None (no admin auth screens in scope of these files) | Important | L | #1, #14, #17; super-admin UI |
| 25 | Notifications/templates | Versioned, multi-language, DLT-registered templates; Notification Log; voice/WhatsApp fallback | `mailer.ts` + dev SMS only; no templates/log/fallback | Nice-to-have (Important for OTP-in-prod) | M | SMS provider (DLT) contract |
| 26 | First-login onboarding | Blocking: change temp pw, accept T&C version, verify mobile; non-blocking: welcome/profile/tutorial | Absent | Nice-to-have (Important if temp passwords used) | M | #11 (must-change flag), T&C version store |
| 27 | School signup route | PRS §13.1 School Admin path (name/email/mobile/password/school/school code → pending Client under Default Vendor) | `SchoolSignUpDto` defined, **no route/service** | Important (PRS parity) | S–M | Decision: keep school self-signup? |
| 28 | Login with OTP | §6.5 OTP login (User ID first for shared-mobile students) | Absent (OTP only for signup verification) | Nice-to-have | M | #12 |
| 29 | Acceptance tests T-01…T-20 | Sample acceptance suite | None observed for these flows | Nice-to-have (Important before sign-off) | M | Items 1–15 |
| 30 | Accessibility / i18n (EN+HI) | WCAG 2.1 AA, EN+HI, low-bandwidth | Not assessable from backend; no language param on templates | Nice-to-have | M | Front-end; `[Proposed]` languages |

**Real security/flow breakers (do these first):** #13 (dev OTP leak), #5, #6, #9, #12 (OTP abuse), #21 (session hardening), #3 (stale-authorisation), #1/#3 (membership model), #10 (no recovery), #4 (no non-email identifier), #14/#17 (application + activation flow).

**Cosmetic / deferrable:** #26, #29, #30, most of #16 KYC polish, #25 template versioning, #20 device UX.

---

## 4. CONTRADICTIONS

Between **spec v2**, the **ChatGPT flow doc**, and the **PRS (§10/§13/§14)**. These need owner adjudication; the code currently follows the PRS.

| # | Topic | Spec v2 | ChatGPT doc | PRS | Note / adjudication needed |
|---|---|---|---|---|---|
| X1 | **Vendor Code format** | 6–8 uppercase alnum, exclude look-alikes 0/O,1/I, case-insensitive `[Proposed]` | Not specified (references "vendor code" generically) | **System-generated `mID1008+`, incrementing by 1, never reused** (§13.3, MR-7) — and code implements exactly that (`vendors.vendor_code VARCHAR(24)`, comment "mID1008+ never reused") | **Direct conflict.** Spec v2's format contradicts the PRS's sequential `mID####` scheme that's already in the DB. Owner must pick one. |
| X2 | **School Code origin** | Typed/looked-up at login, 4–10 alnum `[Proposed]`, conditional | Shown at login (conditional) | **Typed by School Admin at signup, unique per campus, backend-normalised** (§13.3, C22); `clients.school_code VARCHAR(24)` alnum/-/_ | Minor conflict on format/length and on who sets it. Reconcile. |
| X3 | **Login credentials required** | Mobile/User ID (+ optional School Code) + password; email only as verified secondary `[Proposed]` | Mobile/User ID + password (email optional at signup) | **Email or mobile + password + vendor code (vendor roles) / + school code (school roles); Super Admin + MFA** (§13.4) | Three-way divergence: PRS demands a **vendor/school code at every login**; spec v2 makes School Code conditional and drops vendor code from login; ChatGPT drops codes. Owner must decide whether codes are login-time credentials or lookup hints (spec v2's "narrows lookup, never authorizes" is the safer model). |
| X4 | **Email required at vendor signup** | Configurable / optional secondary | "Email Address — Optional / configurable" | **Required** field on Vendor sign-up (§13.1) and code enforces `@IsEmail()` + requires `email_verified` before login | Conflict: code + PRS require email; spec v2 + ChatGPT make it optional. |
| X5 | **Session / persistent login** | Access 15 min; refresh 8h (30d Remember Me web) / 30d mobile; idle 30 min (admin 15) `[Proposed]` | Restates v2 | **Persistent login 365 days for Principal/Teacher/School Staff only; other roles undecided; developer proposes, owner approves** (§13.5, C61/D-014). `session.config.ts` implements env-driven `persistentLoginDaysSchool` + `idleTimeoutSecondsSchool` (idle 0 = none for school roles, per C62) | **Conflict:** v2 caps refresh at 8h/30d and adds idle timeouts; PRS/code allow 365-day school persistent login with **no** idle timeout. Also v2's Remember-Me-for-all vs PRS's school-roles-only. |
| X6 | **MFA** | Not a focus (biometric app-unlock only; §22 "not at launch") | Not emphasised | **Mandatory for Super Admin/Main Vendor/Vendor Admin; optional Sub Vendor/staff; available Principals** (§13.5, C60) — implemented via `mfa_enrollments` + `MfaConfig` | Spec v2 under-specifies MFA vs PRS. Not a conflict per se, but v2's "not at launch" would regress an implemented PRS requirement. Also: implemented MFA is **not wired into login** (enrol/verify endpoints exist, no challenge step) — a gap regardless. |
| X7 | **Vendor application approval chain** | Draft→…→Pending Main Vendor Approval→Under Review→**Super Admin final-approves + assigns role** | Restates v2 | **Pending Sub Vendor Applicant routed to Main Vendor in the code, or Default Vendor if blank** (§13.1, C2/C41); approval by Main Vendor | Conflict on **who approves**: v2 requires a Super Admin final approval + role assignment; PRS routes approval to the Main Vendor. Code currently does neither (application just sits `pending`). |
| X8 | **Default Vendor on blank code** | No code → **Pending Assignment** queue; Super Admin assigns | Restates v2 | **Blank code → Default Vendor** (§13.1, C52) — code implements this (`is_default` lookup) | **Direct conflict** in routing behaviour. |
| X9 | **Vendor Code lookup failure** | Suspended vendor → unusable; invalid → "no guessing, no did-you-mean" | Similar | Invalid/unknown/inactive code "fails with an error and never falls back to another tenant" (§13.2) | Aligned. No action. |
| X10 | **Account states** | 8 states incl. Draft/OTP Pending/Invited/Locked/Disabled/Deleted | "Suspended or blocked", "temporarily locked" | `users.status` = pending/active/suspended/deactivated (code); PRS also references **deactivation** flows (C62–C66) | Code is a subset. Spec v2's Draft/Invited/Locked/Disabled/Deleted are additive; Locked overlaps with lockout. Confirm whether `deactivated` == `Disabled`, and whether soft `deleted_at` should be a login-visible state. |
| X11 | **Roles taxonomy** | Prefixes MV/SV/VS/PR/TC/SS/ST/PA/AD; adds Field Executive, Designer/Pre-Press, Production Manager, Machine Operator, Accountant/Billing Clerk, School Staff, Sub Vendor, Vendor Staff | Lists the same extended role set | `roles` seed = super_admin, main_vendor, vendor_admin, school_admin, teacher, student, production_manager, staff, parent, driver (§10 glossary adds Primary Owner, Default Vendor, Sub Vendor, Default Main Vendor) | Naming/taxonomy mismatch (e.g. spec `PR/Principal` vs code `school_admin`; spec `TC/Teacher` vs code `teacher`; code `driver`/`staff` not in spec; spec `Field Executive`/`Machine Operator`/`Accountant` not seeded). Map before building User-ID prefixes (#7). |
| X12 | **User ID** | prefix + 8 Crockford-Base32 + check digit `[Proposed]` | References "User ID" / "System-generated User ID" without format | **No User ID concept**; PRS uses Vendor Code (`mID####`) and School Code and **Admission Number** as identifiers | Spec v2 introduces a brand-new identifier absent from the PRS. Note the spec's own rule: User ID must **never** be derived from Admission Number. Confirm this is a new requirement, not a rename of vendor code. |
| X13 | **OTP expiry** | 5 min signup/login, 10 min activation `[Proposed]` | Restates v2 | "Expires, single use, retry and resend limits" (unspecified duration); **code uses 10 min for signup SMS and 24h for email token** | Minor conflict (5 vs 10 min signup OTP). |
| X14 | **Student/Parent vs PRS** | Full Student/Parent activation via school record release + Activation Codes + guardian-mobile OTP + DPDP consent `[Proposed]/[Decision needed]` | Restates v2 | **"A generic sign-up must never create a student account"** (§13.1); students arrive via project data import (§14.3); corrections flow Student/Parent→Teacher→Principal | Aligned in spirit (no public student signup). But PRS has no activation-code model for students — spec v2 adds one. Confirm scope/timeline. |
| X15 | **Password policy** | min 10 (8 young students), no forced symbols, blocklist, history last-5 `[Proposed]` | Restates v2 | Only "Forgot-password with OTP must work end to end"; no password-composition policy | Spec v2 is stricter than PRS. Code enforces only min 10. Adopt v2. |
| X16 | **Application ID format** | VA-YYMM-XXXXXX random Base32 `[Proposed]` | "Application ID generated by system" (no format) | Not in PRS | Spec v2 addition. No conflict, just new. |
| X17 | **Authorization re-check frequency** | Role + Membership status re-checked every sensitive request (K2) | Implied | **"rechecks authorisation on every request"** (§13.5) | PRS + spec agree; **code does NOT** (trusts 15-min JWT claims). This is a PRS violation in the current code, independent of spec v2. |

**Items the spec itself flags as undecided (owner must adjudicate before build):** mobile-uniqueness for shared-guardian Students; KYC-at-signup vs before-activation; Aadhaar handling; Sub-Vendor-code→parent resolution; student age threshold; rooted/jailbroken policy; audit retention; support impersonation; launch languages; email-as-identifier; social/biometric login; default vendor for unassigned applications. See spec §22 (12 decisions) and inline `[Decision needed]` marks (A5, D12, E4, I2, I7, K4, O2, P3-case15).

---

## 5. RECOMMENDED BUILD ORDER

Phased, realistic. "Quick wins" = no schema re-architecture, land independently. "Large re-architecture" = Account-vs-Membership and everything downstream of it.

### Phase 0 — Security stop-the-bleeding (quick wins, do now, no schema change)
1. **#13** Gate/remove the `_dev:{otpCode,emailToken}` block in `POST /auth/signup/vendor` behind `NODE_ENV !== 'production'` (or delete). *(S)*
2. **#9** Timing-safe login: always run an Argon2 verify (dummy hash when user absent). *(S)*
3. **#5** Account lockout: add `failed_count` + `locked_until` to `users`; enforce 5/15min soft lock + reset-on-success + 24h escalation; audit `ACCOUNT_LOCKED/UNLOCKED`. *(M)*
4. **#6** Rate limiting: per-identifier + per-IP throttles on login, OTP send/verify, vendor submit, forgot-password (Redis or `otp_challenges`-style counter). *(M)*
5. **#12** OTP hardening: make `purpose` a real parameter (signup/login/recovery/tracking/activation), bind to mobile + session/draft, add resend cooldown + per-mobile/per-IP send caps, new-OTP-invalidates-previous. *(M)*
6. **#21** Session hardening: set refresh cookie `HttpOnly/Secure/SameSite`, add `family_id` so refresh-token **reuse revokes the whole family** + alert, add `revoke_reason`, enforce idle timeout from `session.config.ts`. *(M)*
7. **#3** Per-request authorisation re-check: on sensitive routes re-read `user_roles` + `users.status` (and later membership status) instead of trusting JWT claims; makes suspension immediate (also a PRS §13.5 violation today). *(M)*
8. **#22 (partial)** Write audit events from login / login-fail / blocked / OTP sent-verified-failed / signup / password-change. *(S–M)*

### Phase 1 — Close the broken flows (mostly S/M, no big schema change)
9. **#10** Forgot-password end-to-end (route + service using purpose=recovery OTP + 10-min single-use reset token + revoke-other-sessions + notice). Reuses existing `otp_challenges`. *(M)* — **PRD/PRS explicitly demands this.**
10. **#11** Password policy: blocklist, weak-pattern, history last-5, `must_change_password` flag. *(M)*
11. **#27** Decide + build (or drop) the School Admin signup route (DTO already exists). *(S–M)*
12. **#25 (minimum)** Production SMS delivery with a real provider; move OTP out of the response body; basic Notification Log. *(M)*
13. **#14 (minimal)** Give `vendor_applications` a real status chain + reviewer endpoints (approve/reject/hold/request-info) + an Application ID (`application_code`). Even a reduced `pending→under_review→approved/rejected/on_hold→awaiting_activation→active` unblocks the PRS C2/C41 approval chain. *(M–L)*
14. **#15** Application tracking by Application ID + registered mobile + OTP (purpose=tracking), safe-field projection, neutral-screen. *(M)*

### Phase 2 — The large re-architecture: Account-vs-Membership (the fork in the road)
15. **#1** Introduce `accounts` (person: credentials, verified mobile, security, state) + `memberships` (account_id, role, context_type/context_id, status, parent_membership_id, audit fields). Migrate `users` → `accounts`; turn `owner_vendor_id`/`client_id` + `user_roles` into Memberships. **L.** Blocked-on: product sign-off on the model (spec §2/§17) + super-admin/vendor UI to manage memberships.
16. **#7** User IDs (prefix + Crockford-Base32 + check digit) on `accounts`; generation + uniqueness. **M.** Blocked-on: format decision `[Proposed]` + role-taxonomy mapping (X11).
17. **#2** Context/membership selection: `GET /auth/contexts`, `POST /auth/context/select` → membership-scoped access token; audit `CONTEXT_SWITCHED`; route single-vs-multi. **M.** Blocked-on: #1.
18. **#4 + #8** Multi-identifier login (mobile/User ID/email) + conditional School Code narrowing of Memberships; fold into the Phase-0 hardened login algorithm (B4). **M.** Blocked-on: #1, #7.
19. **#3 (complete)** Re-check **Membership** status per request (not just account status). **M.** Blocked-on: #1.

### Phase 3 — Provisioning breadth (depends on #1)
20. **#17** Invitation + activation subsystem (`invitations`, activation code/token, validate→OTP→add-membership-or-set-password→T&C→activate, edge cases, creator-scope enforcement). **L.** This is the gateway to provisioning Principal/Teacher/Staff/Field-Exec/etc.
21. **#24** Admin/reviewer + account-management + auth-settings consoles (review queue with risk flags, add/revoke membership, resend/revoke invite, reset access, suspend/reactivate, force logout, unlock, sessions, audit; Super Admin settings). **L.**
22. **#16** Full vendor signup depth (business/address, GSTIN/PAN cross-check, KYC docs with AV scan + private bucket + signed URLs, server-held 7-day draft, consent capture via #23). **L.** Blocked-on: object storage + AV; product field decisions.
23. **#18** Student/Parent activation + `student_links` + release-gating + relationship checks + age threshold. **L.** Blocked-on: #1, `[Decision needed]` age threshold, product scope.
24. **#23** `consents` table + consent capture/withdrawal + DPDP children's-consent support. **M.** Blocked-on: legal.
25. **#19/#20** Platform-access matrix + device/session management (devices table, registered-tablet gate, concurrent caps, active-session list/sign-out-others, new-device notice). **M–L.** Blocked-on: `[Decision needed]` rooted-device policy; whether mobile/tablet apps are in this phase.

### Phase 4 — Polish / compliance
26. **#26** First-login onboarding wizard (blocking: temp-password change, T&C version acceptance, mobile verify). **M.**
27. **#25 (full)** Versioned multi-language DLT-registered templates, voice/WhatsApp fallback, Notification Log. **M.**
28. **#29** Acceptance tests T-01…T-20 (spec §21) as the sign-off gate. **M.**
29. **#30** Accessibility + EN/HI i18n. **M.**

### Suggested sequencing rationale
- Phases 0–1 are **independent of the Account-vs-Membership decision** and remove the real security holes and the two broken flows (no recovery, no approval chain). They can start immediately.
- Phase 2 is the **gating re-architecture**; almost everything in Phases 3–4 (invitations, activation, Student/Parent, membership UI, context switching, full platform/device policy) is far cheaper *after* it. Doing Phase 3 before Phase 2 would mean building invitation/activation against the fused `users` table and rewriting it later.
- Largest risks: **#1 (schema migration of live `users`/`user_roles`)** and **#14/#17 (state machines + provisioning UX)** — both L, both need product + UI, not just backend.

---

*End of report. Read-only analysis; no code or migrations were modified.*