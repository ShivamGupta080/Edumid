# EDUMID — LOGIN & SIGNUP AUTH DECISION (OWNER, 01 Dec 2026)

> Status: **APPROVED (owner, 01 Dec 2026)** · Decision **D-021** · Recorded as **ADR-006**
> Source refs: `01_MASTER_PRS.md` §13.5 (session), C2/C41 (vendor registration), C59 (security), C60 (MFA), C61 (sessions), C62 (inactive accounts); supersedes the [Proposed]/[Decision needed] items of `07_AI_AGENTS/specs/login_signup_spec_v2.txt` where they conflict (see §6).
> Formal Master PRS text amendment is **pending PRS §26 change control** — this doc and the D-register are the authoritative record of the owner decision; do not treat the PRS as silently rewritten.

---

## 1. Decision summary (D-021)

The owner fixed the **login identifiers, default password and forgot-password flow per role group**, and confirmed the **provisioning routes** (no open signup for school roles; Principal-sent link/QR; vendor/admin creation or public-portal signup for management roles). One unified auth system remains; only the login fields, password and provisioning differ per role group.

---

## 2. Login rules (per role group)

| Role group | Login identifier(s) | Password (default) | Platform |
| --- | --- | --- | --- |
| **Student** | Registered mobile number + **School Code** + **Admission Number** | **Date of Birth, DDMMYYYY** | Mobile (web optional) |
| **Parent** | Registered mobile number + **School Code** | **Own mobile number** | Mobile (web optional) |
| **Teacher / Staff / Vice Principal** | Registered mobile number + **School Code** | **Teacher's DOB** | Web + mobile |
| **Principal / Super Principal / Owner / Manager** | Created by vendor/admin chain (see §3) or public-portal signup | Login credentials issued after approval (email + SMS) | Web + mobile |

Rules:
1. School Code is required for all school-scoped roles (Student, Parent, Teacher, Staff, VP) on the school-scoped login route. A wrong or foreign School Code returns the same generic invalid-credentials result as a wrong password — never reveal whether the record exists (§4.3 spec v2).
2. For Students, the Admission Number is entered **in addition to** mobile + School Code (it is part of identity, not a substitute for the mobile).
3. Password verification uses the approved strong hash (Argon2id/bcrypt cost ≥ 12, C59). The DOB / mobile value above is the **credential value**; hashing and per-user salt still apply.
4. A single Account may carry several Memberships (e.g. Teacher + Parent). Login resolves the Account; the active Membership list decides the dashboard or role switcher (spec v2 §13).

---

## 3. Signup / provisioning (per role group)

| Role group | Is there an open signup screen? | How they are provisioned |
| --- | --- | --- |
| **Student** | **NO** | Principal-sent **link or QR scan → direct signup** → securely registers as a student of that school. No public self-registration. |
| **Parent** | **NO** | From the guardian details on the student record (school/project data collection); verified link/code + relationship check. No public self-registration. |
| **Teacher / Staff / Vice Principal** | **NO** | Principal-sent **link or QR scan → direct signup** → securely registers as a teacher/staff/VP of that school. No public self-registration. |
| **Principal / Super Principal / Owner / Manager** | **Yes, optional** | (a) **Created by**: Vendor Field Staff, Vendor, Sub Vendor, Main Vendor, Super Admin or Admin; OR (b) **public portal signup** → created **under a Main Vendor** → **after approval** the applicant receives **email + SMS with login credentials**. |
| **Vendor (Main/Sub) / vendor staff / Admin** | Yes (Vendor only) | Vendor: open multi-step registration (OTP, KYC, vendor code, review, Super Admin final role). Vendor staff: invited by vendor admin. Admin: invited by Primary Owner. |

Rules:
1. **No open signup for school-side roles.** A Student, Parent, Teacher, Staff or VP cannot self-register; they arrive only through a school-controlled link/QR (Principal-sent) or the school record.
2. The Principal-sent link/QR path must be **secure and audited**: the link/QR is bound to the school and the intended role, it is single-use, expires, and any activation is logged (invitation record per spec v2 §8.2).
3. A creator can never grant a role higher than their own, and never outside their own school/hierarchy (§8.1 spec v2).
4. Principal / Super Principal / Owner / Manager accounts created via public-portal signup are **not active until approved**; credentials are issued (email + SMS) only after approval.

---

## 4. Forgot-password (per role group)

| Role group | Pre-OTP check | Channel |
| --- | --- | --- |
| **Student** | **Mobile number + School Code** must be entered; server checks a record exists — **OTP sent ONLY if the record is found**, otherwise no OTP | Mobile OTP |
| **Parent** | **Mobile number + School Code**; server checks record — OTP only if found | Mobile OTP |
| **Teacher / Staff / Vice Principal** | **Mobile number + School Code**; server checks record — OTP only if found | Mobile OTP |
| **Principal / Super Principal / Owner / Manager** | Identifier + verification | **Email + Mobile OTP** |

Rule: for school roles, the server **must verify the mobile + School Code against a record BEFORE sending any OTP**; a non-matching pair receives no OTP (the owner's rule — this intentionally reveals that no record exists for that pair, unlike the spec v2 neutral-response design; see §5).

---

## 5. Security & hardening notes (flags for the build)

These do not change the owner decision; they are engineering guards the implementation must honour so the approved decision does not weaken C59/C60/C61.

1. **DOB / mobile as password are guessable.** Date-of-birth and mobile number are commonly known or derivable. **Recommendation:** treat the DOB / mobile value as the **initial credential** and **force a change on first login** (must_change_password), then apply the normal password policy. At minimum, never log the password, always hash with per-user salt (C59).
2. **Admission Number as a login component** may be sequential/guessable in some schools — acceptable as one of three Student identifiers (mobile + school code + admission number) but never the sole credential.
3. **"Send OTP only if record found" leaks account existence** to anyone who can test mobile+school-code pairs (enumeration). The owner chose this UX; the build should still rate-limit and audit these attempts (spec v2 §14.1) and should consider a uniform delay so the response is not a timing oracle.
4. **Shared guardian mobile for Students** — login is still bound to the Student's mobile + school code + admission number + DOB; a shared mobile does not grant another student's record. Every API read is checked against the logged-in student's own record ID (spec v2 §9.1).
5. **Credentials in email + SMS after approval** (Principal/Super Principal/Owner/Manager route) — send the credential **once**, force a change at first login, and never resend a password in plain text afterwards (spec v2 §15: no passwords in messages after the initial issuance).

---

## 6. Supersession of the draft spec (login_signup_spec_v2.txt)

The following [Proposed]/[Decision needed] items of the draft spec are **overridden** for the roles named (the draft remains a reference for everything not listed):

| Spec v2 item | Draft said | Owner (D-021) says |
| --- | --- | --- |
| §2.2 Student login identifier | Login by User ID, never Admission Number | Student logs in with mobile + School Code + **Admission Number** |
| §10.1 Password policy | Min 10 chars, block weak patterns (mobile/name/User ID/School Code) | School-role default password = **DOB** (Student/Teacher/Staff/VP) and **mobile** (Parent) |
| §4.3 / §10.2 Forgot password | Always-neutral response (send regardless, don't reveal existence) | School roles: **check mobile + School Code record first; send OTP only if found** |
| §8.1 Activation entry | Invitation link/code + mobile OTP | School roles: Principal-sent **link/QR → direct signup**; management roles: vendor/admin creation or public-portal signup → email+SMS credentials |

---

## 7. Verification

- Decision **D-021** restated verbatim from the owner's instruction (01 Dec 2026); no requirement invented, no decision modified.
- Approved decisions C2, C41, C59–C62 are not contradicted; the Master PRS text amendment for the new auth rules is **pending PRS §26 change control** and must be added there as a new rule row (proposed **C91**) or a §13.5/§14 amendment.
- This is a **documentation/governance record** — no code, no migration, no production schema, and it does **not** authorize Phase 1 implementation.

---

## 8. Amendment — D-021-A (owner, 01 Dec 2026)

> Status: **APPROVED (owner, 01 Dec 2026)** · Decision **D-021-A** · Supersedes §2 and §4 rows for the roles named below. The rest of D-021 (provisioning routes §3, security flags §5) is unchanged.

### 8.1 Login fields (updated, supersedes §2)

| Role group | Login identifier(s) | Password | Platform |
| --- | --- | --- | --- |
| **Principal / Super Principal / Owner / Manager** | **Registered mobile number + School Code** | Login credential issued after approval | Web + mobile |
| **Vendor Field Staff** | **Vendor Code + Registered mobile number** | Login credential issued by vendor admin | Mobile |
| **Driver** | **Registered mobile number + School Code** | Login credential issued | Mobile |
| **Operator / Designer / Accountant** | **Registered mobile number + Vendor Code / Admin Code / Super Admin Code** | Login credential issued | Web / tablet |
| **Super Admin / Admin** | **User ID / Email / Mobile number + Password + OTP** | Login credential issued; **OTP on every login** (second factor) | Web + mobile |

### 8.2 Forgot-password (updated, supersedes §4 — applies to ALL roles)

- Channel: **Mobile or Email OTP** (per role's registered contact).
- **OTP is sent ONLY when every credential the user enters is valid.** If any entered credential is wrong, **no OTP is sent** and the app **shows an error naming the specific credential** that is wrong (e.g. "School Code incorrect", "Mobile number not found").
- The forgot screen collects the same identifier fields as that role's login (mobile + school code for school/management roles; vendor code + mobile for vendor field staff; mobile + vendor/admin code for operator/designer/accountant), validates all of them, then sends the OTP.

### 8.3 Rules

1. The school-code / vendor-code / admission-number identifiers stay part of identity; a wrong one is reported specifically (unlike the generic invalid-credentials result on the login screen — forgot-password may name the wrong credential per the owner's explicit instruction).
2. Super Admin / Admin login now requires **Password + OTP** (two-step). This is an MFA-lite flow consistent with C60 (MFA mandatory for Super Admin/Main Vendor/Vendor Admin).
3. This amendment does not change the no-open-signup provisioning routes (§3), the default-password values (§2, unchanged for the school roles), or the security flags (§5).

---

## 9. Verification (D-021-A)

- **D-021-A** restated verbatim from the owner's instruction (01 Dec 2026); no requirement invented, no decision modified.
- Supersedes the §2 login rows and §4 forgot rows for the roles named; the Master PRS text amendment remains **pending PRS §26 change control** (same C91 row, updated).
- Documentation/governance record only — no code, no migration, no production schema.
