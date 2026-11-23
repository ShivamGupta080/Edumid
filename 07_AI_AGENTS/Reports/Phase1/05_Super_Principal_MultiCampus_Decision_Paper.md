# EdumID — Decision Paper D-019: "Super Principal" multi-campus role + school-code suffix scheme

**Date:** 23 Nov 2026
**Status:** **APPROVED — Option A (owner, 23 Nov 2026)**
**Raised by:** Owner (Shivam Gupta), 23 Nov 2026
**Source refs:** `01_MASTER_PRS.md` C22 (school branches), C23 (school-side roles), §13/§729 (school code), §15.1 (app scope & roles), §15.2 (routes), §15.3 (API contract), §26 (change control)
**Related decisions:** D-002 (Flutter — mobile), D-018 (Phase 1 scope)
**ADR:** ADR-004 raised for the Super Principal multi-campus model (see `00_MASTER_KNOWLEDGE/03_ADRs.md` / the ADR register)
**Decision (D-019):** The owner chose **Option A** — formally amend approved **C22** (permit a parent organisation + cross-campus access for this role) and **C23** (add "Super Principal" to the school-side role list, above campus Principals), plus the **`_1/_2/_3` school-code suffix scheme**, and design/build the role. **Master PRS C22/C23/§15 update is pending PRS §26 change control** (this paper does not edit the PRS). A **cross-campus student-data privacy review (C28)** is required before production build; the **design prototype may proceed on proposed defaults** (see §6).

> **History:** raised 23 Nov 2026 as UNDER REVIEW (conflicts with C22/C23 as written). Owner approved **Option A** the same day. The original conflicts in §2 are preserved below as the record of what this decision changes.

> **This paper changes nothing by itself.** No code, prototype, schema, and **no edit to the Master PRS** was made by raising it. Following owner approval of Option A, the design prototype is built under `edumid-m3-prototype`; the **Master PRS C22/C23/§15 text still needs the formal §26 change-control update**.

---

## 1. The owner's proposal (restated, not yet approved)

Introduce a new school-side role **"Super Principal"** that sits **above** the campus Principal:

1. A **Super Principal** oversees **multiple campuses** and **multiple Principals**.
2. Each campus gets its own school code by **suffixing the existing code** — e.g. base `GVPS` → campuses `GVPS_1`, `GVPS_2`, `GVPS_3`.
3. The **Super Principal** signs in with the **base code without the suffix** (`GVPS`) and thereby reaches all campuses (`GVPS_1…_N`).
4. Each **campus Principal** signs in with their **suffixed code** (`GVPS_1`) and sees only their own campus.

## 2. What the approved PRS already says (these are the rules the proposal would CHANGE — not open)

| Ref | Approved rule today | Conflict with the proposal |
| --- | --- | --- |
| **C22** (school branches) | "Every campus is an independent school with its own School Code, separate students, teachers, attendance, projects and administration. **No parent organisation, no shared student database, no automatic cross-campus access**, no consolidated billing by default." | A Super Principal with a base code reaching `GVPS_1…_N` **is** a parent organisation with **automatic cross-campus access** over a shared view — exactly what C22 forbids. |
| **C23** (school-side roles) | "School-side roles: **Only Principal, Teacher and Staff.**" (all other functions configured under Staff; custom roles cannot gain Principal authority) | "Super Principal" is a **new school-side top-level role**. C23's closed list does not include it, and it would hold authority **above** Principal. |
| **§13 / §729** (school code) | "School code: typed by the School Admin, **unique across all schools**. The backend normalises case and spacing and enforces a database uniqueness constraint." Codes are a **protected** field. | The `_1/_2/_3` **suffix convention** is a new code-namespacing scheme. It changes how uniqueness and school identity work and touches a protected identifier. |
| **§15.1** (app scope) | Mobile app roles: "Principal (school admin), Teacher, Student or Parent, and School Staff. **Admin, Super Admin, Main Vendor … are not in the app.**" | A Super Principal would be a **new mobile-app role** above Principal — an addition to the approved app scope. |
| **§15.2 / §15.3** | Principal routes and API (`GET /api/principal/dashboard`, `/api/principal/members`, …) are **single-school scoped**; the auth token "carries role and **school scope**". No multi-campus/consolidated endpoint exists. | A Super Principal needs **new cross-campus routes + endpoints** and a token that carries a **campus set**, not one school. |

**Bottom line:** this is not a UI addition — it is a **structural, data-access and security change** to how schools, campuses, roles and codes are modelled, and it amends at least two approved business rules (C22, C23) plus the §15 mobile scope/API.

## 3. Decision points the owner must settle (open — not decided here)

| # | Open question | Why it matters |
| --- | --- | --- |
| Q1 | **Amend C22?** Allow a parent organisation + cross-campus access for a Super Principal, or keep campuses fully independent (C22 as-is)? | C22 currently forbids exactly this. Amending it is a formal PRS §26 change. |
| Q2 | **Amend C23?** Add "Super Principal" to the closed school-side role list, above Principal? | C23 lists only Principal/Teacher/Staff. |
| Q3 | **School-code scheme.** Confirm the `_1/_2/_3` suffix convention, its uniqueness rules, migration of any existing codes, and whether the base (unsuffixed) code is reserved for the Super Principal. | Touches a protected, uniqueness-constrained identifier. |
| Q4 | **Data access & privacy.** What can a Super Principal see across campuses — students, attendance, proofs, staff? Cross-campus student data raises C28 visibility and audit obligations. | Security/privacy impact; server-side enforcement is mandatory (C28). |
| Q5 | **Platform.** Is Super Principal a **mobile-app** role (amends §15.1) or a **web-only** role? | §15.1 currently excludes higher admin roles from the app. |
| Q6 | **Naming.** Is "Super Principal" the final role name, or does it map to an existing concept (e.g. a group/trust admin)? | Avoids inventing a role that duplicates Super Admin / Main Vendor. |

## 4. Options (for the owner — recommendation is PROPOSED, not a decision)

| Option | Description | Trade-off |
| --- | --- | --- |
| **A — Amend and build** | Formally amend C22 + C23 (+ §15 scope/API) via §26 change control to add the Super Principal role, the campus hierarchy and the `_N` code scheme; then design/build it. | Delivers the owner's intent, but changes approved architecture, data model, access control and the mobile scope; needs security/privacy review (Q4) before build. |
| **B — Keep C22, use existing oversight roles** | Campuses stay independent (C22 unchanged). Multi-campus oversight is handled by the **Main Vendor / Super Admin** (web), who already legitimately see multiple schools. | No change to approved school-side rules; but the school itself does not get a single "Super Principal" login. |
| **C — Defer** | Record the intent, keep campuses independent for now, revisit after Phase 1. | Lowest risk; defers the owner's need. |

**Proposed recommendation (NOT approved):** if the multi-campus oversight is genuinely a school/trust-level need, **Option A** is viable but must go through §26 change control **with a security/privacy review of Q4 first** (cross-campus student data). If the need is really "someone oversees several client schools," **Option B** already fits the approved model without amending C22/C23.

## 5. Verification / non-finality

- **Nothing here is approved.** The Master PRS was **not edited**; C22 and C23 stand as written until the owner approves a change via **§26 change control**.
- No code, prototype, schema or migration was produced for the Super Principal role.
- When the owner decides, the outcome is recorded as **D-019** in `07_AI_AGENTS/Reports/Phase0/15_Decisions_Requiring_Owner_Approval.md`, the change log is updated, and only then is a design/prototype task raised.
- No requirement has been invented; the conflicts above restate the approved PRS.
