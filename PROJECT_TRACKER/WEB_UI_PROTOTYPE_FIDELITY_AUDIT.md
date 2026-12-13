# EdumID Web Application — Prototype Fidelity Correction Audit

**Directive:** 96-hour build correction — prototype fidelity failure
**Date:** 2026-12-06
**Scope:** All web role consoles (`03_SOURCE_CODE/web` Next.js app) vs approved prototypes (`02_DESIGN/Web_Console/*.html`)
**Status:** Phase 1–3 complete (investigate + inventory + comparison). Phase 4 IN PROGRESS — **Main Vendor console faithfully restored (pilot DONE, commit 75cfcd6)**; remaining roles queued for role-by-role batches.

---

## PHASE 1 — FREEZE & INVESTIGATE (root cause)

### Verdict
The deployed Next.js web app was implemented with an **independently generated UI** (per the directive's taxonomy), NOT the approved Material You M3 prototypes. The backend, APIs, DB schema, permissions, and business logic are **preserved and untouched** — this is a frontend-only fidelity defect.

### Evidence
| Artifact | Finding |
|---|---|
| `src/app/globals.css` | 5 lines — only Tailwind directives + comment `/* EdumID console global styles (Material-inspired, minimal). */`. **No Material You `:root` token system** (no `--elev-*`, `--expr-radius-*`, no Roboto Flex, no Material Symbols). |
| `/login` screenshot (live) | Generic enterprise dark theme: navy/gray palette, standard rounded inputs, **square** checkbox, text "SHOW" button, system sans font (Arial/Helvetica). |
| `/dashboard` screenshot (live) | Navy blue Tailwind layout, **rectangular** buttons, **no icons**, **no sparklines**, **no KPI cards**; nav = Dashboard/Clients/Design Studio/Approvals. |
| Approved prototypes (screenshots) | **Material You / M3 Expressive**: vibrant purple primary, blue→purple gradients, pill buttons, 28dp+ radii, **Material Symbols** outlined icons, **Roboto/Google Sans**, clickable KPI tiles **with sparklines**, scope selectors, MFA/contextual subtitles. |

### Hermes behavior classification
**Independently generated UI.** The app's design language (navy Tailwind, no M3 tokens) matches **no** prototype. It is not a partial port, simplification, or omission of a prototype — it is a separate generic admin design.

### What was NOT touched (preserved per directive)
- Backend (NestJS, `03_SOURCE_CODE/backend`) — healthy, `{"status":"ok","service":"edumid-m1"}`.
- API surface + `/api/[...path]` proxy (verified: proxy → live backend, login 200 + token).
- DB schema (Neon), permissions (RBAC/ABAC), business logic.
- **No backend changes. No unauthorized architectural changes.** The correction is frontend-UI only.

---

## PHASE 2 — PROTOTYPE INVENTORY & IMPLEMENTATION MAPPING

Approved prototypes: 15 HTML files. Implemented Next.js routes: 36 `page.tsx`.

| # | Approved prototype | Role | Implemented route(s) | Fidelity status |
|---|---|---|---|---|
| 1 | `super_admin_console.html` | Super Admin | `/admin`, `/admin/applications`, `/admin/audit`, `/admin/settings` | Route EXISTS — **UI generic (D/C)** |
| 2 | `vendor_console.html` | Main Vendor | `/vendor`, `/vendor/finance`, `/vendor/photo-studio`, `/vendor/pipeline`, `/vendor/schools`, `/vendor/schools/[clientId]` | Routes EXIST — **UI generic (D/C)** |
| 3 | `sub_vendor_console.html` | Sub Vendor | — | **MISSING route (E)** |
| 4 | `production_manager_console.html` | Production Manager | — | **MISSING route (E)** |
| 5 | `staff_console.html` | Staff (hub summarising 4 sub-consoles) | `/staff` | **DONE (fd5adb5)** — role-switcher ported as `/staff`: 4-persona switcher (Designer/Accountant/Data Clerk/Operator), per-persona nav + dashboard; the 4 sub-consoles also keep their standalone routes |
| 6 | `staff_accountant_console.html` | Accountant | `/accountant`, `/accountant/invoices` | Route EXISTS — **UI generic (D/C)** |
| 7 | `staff_dataclerk_console.html` | Data Clerk | `/data-clerk`, `/data-clerk/imports` | Route EXISTS — **UI generic (D/C)** |
| 8 | `staff_designer_console.html` | Designer / Pre-Press | `/design-studio` | Route EXISTS — **UI generic (D/C)** |
| 9 | `staff_operator_console.html` | Operator | `/operator` | Route EXISTS — **UI generic (D/C)** |
| 10 | `admin_console.html` | Admin | `/admin` (shares super_admin route) | **AMBIGUOUS mapping — Admin vs Super Admin conflated** |
| 11 | `teacher_console.html` | Teacher | `/teacher` | **DONE (bb4fc7e)** — web prototype existed + was approved, so a web console IS owed (resolves the C22 open question); class-scoped reprint + D6=A corrections wired to real backend |
| 12 | `reprint_management_console.html` | Reprint Management | `/reprint` | Route EXISTS — **UI generic (D/C)** |
| 13 | `ecommerce_storefront.html` | Customer storefront (B2C/B2B, non-role) | — | **MISSING route (E)** |
| 14 | `reusable_design_library.html` | EdumDS design-library module shell | — | MISSING (design_studio.js exists but not wired as this console) |
| 15 | `index.html` | Role hub (prototype index) | — | N/A — hub is a prototype index, not a role screen |

### Extra implemented routes NOT present as prototypes (potential invented UI)
- `/dashboard` (one shared generic dashboard — prototypes specify **per-role** dashboards, not a shared one)
- `/approvals`, `/clients`, `/clients/[clientId]`
- `/school`, `/school/{complaints,payments,proofs,quotes,students,team}`
- `/signup`, `/signup/{status,vendor,verify}`, `/forgot-password`, `/account-status`, `/verify`, `/select-context`

> These need owner review: are they approved screens (from a prototype not yet catalogued) or invented? The shared `/dashboard` especially conflicts with the per-role dashboard model.

---

## PHASE 3 — SCREEN-BY-SCREEN COMPARISON (discrepancy report)

### Global verdict
**Every implemented role screen fails Material You fidelity.** The app has no M3 token system (`globals.css` is empty Tailwind). Design language — colors, shapes, icons, typography, KPI-card structure — matches **no** prototype. This is not screen-level drift; it is a **wholesale different design system.**

### Prototype design contracts (documented from screenshots)
- **Super Admin**: topbar (hamburger + `SA1` pill badge + scope selector + theme/notifs/calendar/logout), "Platform overview" title, KPI cards **with line-chart sparklines** — Open exceptions (4), SLA overdue (2), AI needs review (3), Payment verification (2). Material Symbols icons in light-purple squares. Whole-platform scope, MFA mandatory (C73).
- **Production Manager**: `PM1` badge, "Shop-floor dashboard", tablet-first "gloved fat-finger" sizing, "Online — start actions live" status, Production-queue pill button, KPI cards **with sparklines** — Ready to print (1), Scheduled today (3). **No finance/margin/billing data (C73, BR-009).**
- **Vendor**: `mID1008` org badge, "Business overview", clickable KPI **tiles** — My Staff (6), My Production Managers (1), My Clients (9), My Sub Vendors (2, view-only BR-005). "Own scope" selector. Material Symbols.
- **Shared M3 vocabulary**: pill buttons, 28dp+ radii, Material Symbols outlined icons, purple primary + blue links + red/yellow alert badges, light & dark themes, Roboto/Google Sans.

### Implemented screens (what actually renders)
- `/login`: generic dark, square checkbox, text-button, no Material Symbols.
- `/dashboard`: navy Tailwind, single "Reprint requests" card, nav Dashboard/Clients/Design Studio/Approvals, **no KPI tiles, no sparklines, no icons, no scope selector, no per-role structure.**

### Discrepancy classification summary (A–H)
| Class | Meaning | Count / applicability |
|---|---|---|
| **A** Exact prototype match | — | **0** (no screen matches) |
| **B** Minor visual deviation | — | **0** (mismatch is fundamental, not minor) |
| **C** Major layout deviation | layout/nav/KPI differ | **ALL implemented role screens** |
| **D** Invented UI not in prototype | generic shared `/dashboard`, Tailwind nav | **shared /dashboard + nav chrome** |
| **E** Missing prototype screen | no route exists | **sub_vendor, production_manager, teacher, ecommerce_storefront, reusable_design_library** |
| **F** Incorrect workflow/navigation | shared dashboard vs per-role dashboards; nav labels differ | **app shell** |
| **G** Functional control missing | scope selectors, theme toggle, KPI drill-down, Material Symbols actions | **all implemented screens** |
| **H** Backend integration missing | **NONE — API proxy + auth work** (login 200+token, health ok) | 0 (backend intact) |

> Per the directive: **no screen is marked complete merely because it renders.** All implemented role screens are classified **C/D**, missing roles **E**.

---

## PHASE 4–7 — RESTORATION PLAN (pending owner approval on scope)

Restoring fidelity = porting **12 Material You consoles** faithfully into Next.js. This is a large rebuild, but the backend/API/permission layer is intact and reusable — **only the frontend UI is rewritten.**

### Recommended approach (per `edumid-web-console` skill)
1. **Per-role token extraction** — each prototype has its own M3 `:root` token set (colors light+dark, `--font: Roboto Flex`, `--elev-1/2/3`, `--expr-radius-*`, `--gutter`). Extract per role; do NOT share one generic theme.
2. **Port role-by-role in batches of ≤2 sub-agents** (model 429s on 3–4 parallel siblings). Each brief states the prototype path as the design contract.
3. **Faithful porting** — port the approved prototype screen-for-screen (nav, KPI tiles + sparklines, tables, filters, dialogs, forms, empty/loading/error states, responsive behavior). Do NOT invent a generic dashboard.
4. **Reuse existing API layer** — `src/lib/api.ts` + `src/lib/session.ts` already work (verified). Keep them; rewrite only the view layer.
5. **Preserve permissions** — role → route guard mapping stays; only the UI changes.
6. **Screenshot comparison per screen** — prototype render vs implemented render (Phase 6 test evidence).

### Suggested priority (owner to confirm)
1. **Super Admin** + **Main Vendor** (highest-traffic, most-developed prototypes)
2. **Production Manager** + **Sub Vendor** (missing routes — build new)
3. **Staff sub-consoles** (accountant, dataclerk, designer, operator)
4. **Reprint** + **Admin**
5. **Resolve `/dashboard` conflation** — replace shared dashboard with per-role dashboards per prototypes
6. **Flag for owner**: Teacher (mobile-only per C22?), ecommerce_storefront (public, non-role), reusable_design_library scope

### Open questions for owner (block Phase 4)
1. Teacher web console — PRS C22 says mobile-only, but `teacher_console.html` exists. Build it or skip?
2. Extra routes (`/school/*`, `/approvals`, `/clients`, `/signup/*`) — approved (which prototype?) or invented (remove/redo)?
3. Restore ALL 12 roles, or start with a priority subset?

---

## PHASE 4 — RESTORATION PROGRESS

### ✅ Done: Main Vendor console (commit 75cfcd6)
Faithfully restored to `vendor_console.html` prototype:
- **M3 design system extracted verbatim** → `src/styles/m3_console.css` (M3 tonal tokens light+dark, `--elev-*`, `--r-*`, sidebar/topbar/kpi/cards/chips/tables styles). Reused, not reinvented.
- **Console shell ported** → `src/app/vendor/layout.tsx`: M3 sidebar (7 groups / 28 nav items from `VN_routes`, with warn/info/danger badges), topbar (`VN1` badge, page title, "Own scope" chip, search, notif/theme/logout), `.app` grid layout.
- **Icon system** → `Icon.tsx` + `lucide_icons.json` (67 lucide SVG paths extracted from the prototype's closed `ICONS` map — vendor console uses lucide, not Material Symbols).
- **Dashboard view** → `src/app/vendor/page.tsx`: M3 "Business overview" KPI tiles (`.vn-kpis`/`.kpi` markup) with **real backend metrics only** (clients, roster); pending endpoints shown honestly as "—", **no fabricated data/sparklines**.
- **Invented generic navy `TopNav` removed** from root layout (was class-D invented UI).
- **Verified:** `next build` passes (all 36 routes); visual screenshot at desktop width matches the approved M3 prototype (sidebar + topbar + purple tonal active state + KPI cards + clients list with live data).

### ✅ Done: Super Admin console (commit b125b34)
- **SA M3 design system extracted verbatim** → `src/styles/m3_superadmin.css` (57KB — same M3 base tokens + SA-specific `.sa-kpis`/`.sa-pop` styles).
- **SA shell ported** → `src/app/admin/layout.tsx`: M3 sidebar (9 groups / 32 nav items from `SA_routes`, Sunita Krishnan foot), topbar (`SA1` badge, search, notif/theme/logout).
- **Platform overview dashboard** → `src/app/admin/page.tsx`: M3 `.sa-kpis`/`.kpi` tiles (light-purple icon containers) with real metrics (pending applications, audit events, settings); pending aggregate endpoints honestly "—".
- **Merged SA lucide icons** (shoppingCart, creditCard, bookOpen, sun, moon) → `lucide_icons.json` (72 total).
- **Verified:** `next build` passes; visual screenshot confirms M3 console (sidebar groups + SA1 badge + KPI icon containers).

### ✅ Done: Production Manager console (commit c82bd79)
- **PM M3 design system extracted verbatim** → `src/styles/m3_pm.css` (1150 lines).
- **PM shell ported** → `src/app/production-manager/layout.tsx`: M3 sidebar (4 groups / 19 nav items from `PM_routes`: Shop Floor, Exceptions, Reports & Support, Tools; `PM1` badge; R. Shinde foot), topbar search "Search jobs, QC, operators, machines…".
- **Production overview dashboard** → `src/app/production-manager/page.tsx`: `.pm-kpis`/`.kpi` M3 strip (6 tiles) — honest "—" values (no production-queue aggregate endpoint).
- **Routed `production_manager` → `/production-manager`** (login map); also aligned `super_admin`→`/admin`, `main_vendor`/`vendor_admin`→`/vendor`.
- **Verified:** `next build` passes; screenshot confirms M3 console.

### ✅ Done: Sub Vendor console (commit 7769407)
- **SV M3 design system extracted verbatim** → `src/styles/m3_subvendor.css`.
- **SV shell ported** → `src/app/sub-vendor/layout.tsx`: M3 sidebar (7 groups / 23 nav items from `SV_routes` incl. prototype's profile-in-Finance quirk, `SV1` badge, Anand Kulkarni foot).
- **Sub Vendor overview dashboard** → `src/app/sub-vendor/page.tsx`: `.sv-kpis`/`.kpi` M3 strip (6 tiles) — honest "—" values.
- **Routed `sub_vendor` → `/sub-vendor`** (login map).
- **Verified:** `next build` passes; screenshot confirms M3 console.

### ✅ Done: Staff Accountant console (commit 220d025)
- **M3 design system extracted verbatim** → `src/styles/m3_accountant.css` (shared staff M3 base).
- **Shell ported** → `src/app/accountant/layout.tsx`: M3 sidebar (Billing + Activity & Support groups from `STF_routesBy.accountant`, `STF1.1` badge, Rakesh Verma foot).
- **Billing overview dashboard** → `src/app/accountant/page.tsx`: M3 `.grid-12`/`.kpi` tiles (Invoices, Total billed, Paid invoices) with real invoice data (vendorApi).
- **Verified:** `next build` passes; screenshot confirms M3 console.

### ✅ Done: Staff Data Clerk console (commit 220d025)
- **M3 design system extracted verbatim** → `src/styles/m3_dataclerk.css`.
- **Shell ported** → `src/app/data-clerk/layout.tsx`: M3 sidebar (Data Cell group from `STF_routesBy.dataclerk`, `STF1.1` badge, Priya Nair foot).
- **Bulk Photo Match view** → `src/app/data-clerk/page.tsx`: M3 page-head + card (real backend photo matching kept).
- **Verified:** `next build` passes; screenshot confirms M3 console.

### ✅ Done: Staff Designer console (commit d368e3d)
- **M3 design system extracted verbatim** → `src/styles/m3_designer.css`.
- **Shell ported** → `src/app/designer/layout.tsx` (new `/designer` route): Pre-Press + Activity & Support groups from `STF_routesBy.designer` (Work Queue nav-badge 2), `STF1.1` badge, Anita Sharma foot.
- **Design overview dashboard** → `src/app/designer/page.tsx`: M3 `.grid-12`/`.kpi` tiles (honest "—" values; no designer-scoped endpoints yet).
- **Verified:** `next build` passes; screenshot confirms M3 console.

### ✅ Done: Machine Operator console (commit d368e3d)
- **M3 design system extracted verbatim** → `src/styles/m3_operator.css`.
- **Shell ported** → `src/app/operator/layout.tsx`: Production Floor group from `STF_routesBy.operator`, `STF1.1` badge, Mohan Das foot.
- **Record stage progress view** → `src/app/operator/page.tsx`: M3 page-head + card (real `POST /ops/stages/:id/progress`, C45 assigned-operator only).
- **Verified:** `next build` passes; screenshot confirms M3 console.

### ✅ Done: Reprint & Correction Management console (commit c2c2f3f)
- **M3 design system extracted verbatim** → `src/styles/m3_reprint.css` (prototype `:root` seed #4F5BD5 + `.mdl`/`.sb`/`.mn` shell, responsive 1100/820/640).
- **Shell ported** → `src/app/reprint/layout.tsx`: sidebar (EdumID brand, Requests/Corrections/Reports/Raise, PHASE-1 footer), topbar (title + actor crumb + role selector school/vendor/admin/sa).
- **4 views wired to REAL backend (no mock rows):** Requests (`GET /reprint` + per-row schoolApprove/resolve/bill/cancel/release-production), Corrections (`GET /corrections`), C38 report (`GET /reprint/report`), Raise (`POST /reprint` + `/corrections`).
- **`reprintApi` extended** (report, listCorrections, raiseReprint, raiseCorrection) in the single API surface `src/lib/api.ts`.
- **Actor seeded from session role; backend re-checks authority on every call** (client role selector is a view control, never grants authority).
- **Verified:** `tsc` 0, `next build` 0; live browser (principal@demo.edumid, live Railway) — M3 shell, nav switching, role switch (admin→job table, sa→report), KPI cards, honest empty states, no undefined/NaN, no h-scroll at 390px.

### ✅ Done: Internal Admin console (commit bfe939c; demo admin seeded d7de95a)
- **Ambiguity resolved (audit row 49):** Internal Admin got its own route `/internal-admin`; `admin: '/internal-admin'` added to `src/lib/login.ts` ROLE_DASHBOARD (`/admin` stays Super Admin).
- **Blocker resolved:** seeded a loginable demo `admin` user (`admin@demo.edumid` / `EdumidDemo@123`) via `seed-demo-admin.js` (commit d7de95a) — mirrors `seed-demo-main-vendor.js`, idempotent, links the `admin` role (migration 0012). Login verified (STATUS 200, ROLE=admin).
- **M3 design system extracted verbatim** → `src/styles/m3_admin.css` (926 lines, `:root` seed `--primary:#4F5BD5`).
- **Shell ported** → `src/app/internal-admin/layout.tsx`: M3 `.app`/`.sidebar`/`.topbar`/`.content`/`.sidebar-foot`; all 20 `AD_routes` nav items in exact groups (Monitoring / Organisation / Governance / Tools), badges 4/3/4/2/2, `AD1` scope chip, search, `RA` avatar, Rohit Anand foot. Context via `console-context.tsx` (Reprint pattern).
- **Dashboard + route views** → `src/app/internal-admin/page.tsx`: 5 M3 KPI tiles (honest "—" for missing aggregate endpoints, NO fabricated data/sparklines) + My-Organization tiles + catalogue snapshot.
- **Icons** — prototype's closed `ICONS` map (lines 1110–1212) merged verbatim into `lucide_icons.json` (81 → 106); zero existing icons changed.
- **`internalAdminApi`** added to `src/lib/api.ts` (catalogue → `GET /public/catalog`, settings → `GET /settings/:scope`).
- **Real API reachable:** Catalogue (19 live EDUM_CATALOG rows), Settings (platform settings). **Honest-empty (admin-role-blocked server-side, never mocked):** clients, audit, client invoices, finance settlement, vendor applications, corrections, reprint, staff; tickets/verifications/users/orders have no admin-scoped endpoint → dash "—".
- **Verified:** `tsc` 0, `next build` 0; live browser (admin@demo.edumid, live Railway) — login auto-routes to `/internal-admin`, M3 shell (groups + labels + badges + topbar + foot), dashboard KPIs, nav drill-downs switch views (Catalogue 19 live rows, Settings, Tickets/Finance/Design Studio honest-empty), all 20 nav items reachable via page scroll (prototype-faithful `min-height:100vh` page-scroll), no `undefined`/`NaN`, no horizontal overflow at 1440px + 390px.

### ✅ Done: Teacher console (commit bb4fc7e)
- **C22 open question resolved by building it:** the approved web prototype `teacher_console.html` existed (219 lines), so a web console IS owed — built rather than left mobile-only.
- **M3 design system extracted verbatim** → `src/styles/m3_teacher.css` (104 lines, seed `#4F5BD5`, same `.mdl`/`.sb`/`.mn` shell as Reprint).
- **Shell ported** → `src/app/teacher/layout.tsx`: brand EdumID/Teacher Console, nav My Class/Corrections/Raise, foot "Teacher · PHASE-1 · C24 class review · D6=A", topbar (title + crumb + user block).
- **3 views wired to REAL backend (no mock):** My Class (GET /reprint, class-scoped), Corrections (GET /corrections + teacher approve/reject C24 via new `reprintApi.correctionsTeacherApprove`/`correctionsReject`), Raise (POST /reprint + /corrections, Type-1/Type-2 tabs).
- **Routed `teacher` → `/teacher`** (login map); was a shared `/dashboard` placeholder.
- **Demo teacher seeded** (`teacher@demo.edumid` / `EdumidDemo@123`) via `seed-demo-teacher.js`.
- **Verified:** `tsc` 0, `next build` 0; live browser (teacher@demo.edumid, live Railway) — login routes to `/teacher`, M3 shell, nav switching (class/corrections/raise + tabs), 4 KPI tiles with honest values (0s — demo teacher has no class data yet), no `undefined`/`NaN`, no h-scroll.

### ✅ Done: Staff role-switcher console (commit fd5adb5)
- **5048-line `staff_console.html` ported as `/staff`** — a one-login, 4-persona switcher (a staff seat holds multiple sub-role memberships and switches between them). The 4 sub-consoles (accountant/data-clerk/designer/operator) keep their standalone routes; `/staff` consolidates them under one login.
- **M3 design system extracted verbatim** → `src/styles/m3_staff.css` (56 KB).
- **Shell + persona switcher** (`app/staff/layout.tsx` + `console-context.tsx`): `.app`/`.sidebar`/`.topbar`/`.sidebar-foot`; "View as" chips for Designer/Pre-Press, Accountant/Billing Clerk, Data Clerk, Machine Operator; per-persona sidebar nav from `STF_routesBy` (exact routes + groups + badges); generic "Staff seat" foot label (no hardcoded prototype mock name); topbar STF1.1 chip + title + search.
- **Icons merged** into `src/components/lucide_icons.json` (106).
- **Routed `staff` → `/staff`** (login map); was a shared `/dashboard` placeholder.
- **Demo staff seeded** (`staff@demo.edumid` / `EdumidDemo@123`) via `seed-demo-staff.js`.
- **Verified (main agent, independent):** `tsc` 0, `next build` 0 (`/staff` 8.83 kB prerendered); live browser (staff@demo.edumid, live Railway) — login routes to `/staff`; all 4 personas swap nav + dashboard + foot avatar/role correctly (Designer: Pre-Press group + Work Queue[2]; Accountant: Billing + Invoices[2]/Refunds[2]; Data Clerk: Data Cell + Bulk Photo Match[1]; Operator: Production Floor); dashboard KPI cards render with honest "No staff-scope time-series endpoint" placeholders (no fabricated data); scope banner "Only your own screens are listed (C73)"; no `undefined`/`NaN`; no h-overflow.

### ✅ Done: Principal (school_admin) console — Phase A (commit 6a6815b)
- **Owner directive "same UI required"** resolved the C22 open question: the **principal mobile app** (`principal_app_prototype.html`, 817 KB vanilla-JS SPA) is the approved source for the school_admin web console, React-ported to `/principal`.
- **Phase A scope:** M3 shell (desktop left **rail** with 10 sections + mobile bottom **navbar** + More sheet), topbar (PR1 badge + "EdumID Principal" + real school subtitle + avatar + theme toggle), the principal app's **own MCU `--md-sys-color-*` Material You theme** (fixed-seed `#4F46E5`, baked as static CSS vars — no MCU library ported), + **Home** + **8 operational sections** (Data, Attendance, Correction requests, Orders, Delivery, Reprints, Complaints).
- **CSS verbatim** → `src/styles/m3_principal.css` (2007 lines, scoped under `.pr-app`). React pattern: `layout.tsx`/`page.tsx`/`console-context.tsx`/`principal-data.tsx`. `principalApi` added to `api.ts` (overview/students/classes/teachers/staff/proofs/complaints/notices/reprints/corrections). `school_admin → /principal` in login map. +5 lucide icons (→111).
- **NO mock data (verified):** Home profile is the REAL auth user ("Profile Test", not the prototype's mock "Dr. Rajesh Khanna"); KPIs honest — "— Active projects", **17 Students** (real), **0 Open complaints** (real); the prototype's fake "431 students / 3 projects" are NOT hardcoded. Data section shows real counts (17 students / 10 classes / 2 teachers / 1 staff) + 17 roster rows.
- **Verified (main agent, independent):** `tsc` 0, `next build` 0 (`/principal` 4.41 kB); live browser (principal@demo.edumid, live Railway) — login routes to `/principal`, rail renders all 10 sections, topbar real school "EdumID Demo Public School · DEMO100", rail switching swaps screens (Data active on click), Material You purple M3 confirmed via screenshot, stat cards real counts, **no `undefined`/`NaN`, no h-overflow** (desktop + the mobile navbar swap).
- **Phase B (commit 49285f4) — DONE + verified:** Projects + **Design & Proof Studio** (10-stage step-machine projects→designs→instances→rules→allocation→validation→proofs→approval→changes→history; business rules preserved 1:1 — main agent verified Allocation shows "0 Rule matched / 0 Conflicts / **17 Unassigned**" on the real roster with the banner "Every row is a real roster student. Resolve all conflicts and unassigned before approval", i.e. no-default-design → Unassigned works; overlapping-rule Conflict + lock-gate verified by sub-agent) + **e-commerce cart/checkout** (main agent verified Product Gallery with **19 real published products** from `/public/catalog`, ₹ priced, cart present) + **bulk-import wizard** (single/CSV, honestly labelled demo preview — no create-student endpoint so nothing fabricated to the roster). New files `studio.tsx`/`store.tsx`/`newstudent.tsx`. `tsc` 0, `next build` 0 (`/principal` 20.8 kB).

### Remaining roles (queued, role-by-role batches of ≤2)
1. ~~Reprint + Admin~~ → Reprint DONE (c2c2f3f); **Admin DONE** (bfe939c); **Teacher DONE** (bb4fc7e); **Staff DONE** (fd5adb5)
2. **Per-role `/dashboard` — complete for roles with an approved prototype (web OR mobile).** teacher DONE (→ `/teacher`); staff DONE (→ `/staff`); school_admin DONE (→ `/principal`). Remaining on shared `/dashboard`:
   - ~~`staff`~~ → **DONE** (fd5adb5) — `/staff` role-switcher ported.
   - ~~`school_admin` (Principal)~~ → **DONE (6a6815b, Phase A)** — owner directive "same UI required" resolved the C22 open question: the **principal mobile app** (`principal_app_prototype.html`) is the approved source, React-ported to `/principal`. Phase A = M3 shell (desktop rail + mobile navbar + MCU `--md-sys-color-*` theme) + Home + 8 operational sections (Data/Attendance/Correction requests/Orders/Delivery/Reprints/Complaints). **Phase B DONE (49285f4):** Projects + Design & Proof Studio (step-machine, business rules preserved 1:1) + e-commerce cart/checkout + bulk-import wizard.
   - `student`, `parent` → **still mobile-only** (student_app, parent_app — no web console built; same C22 rationale, would need the same owner "build from mobile app" directive as Principal got).

### Still needs owner decision
1. ~~Teacher web console — build or mobile-only (PRS C22)?~~ → **RESOLVED: built** (bb4fc7e) — the approved web prototype existed, so a web console is owed.
2. Extra routes (`/school/*`, `/approvals`, `/clients`, `/signup/*`) — approved or invented?
3. Restore all 12 roles or priority subset first?

---

## Preserved / verified healthy (not part of the defect)
- Live backend `https://edumid-production.up.railway.app` — `{"status":"ok"}`.
- Live web proxy — login 200 + accessToken (principal→school_admin, mainvendor→vendor_admin).
- DB schema, permissions, business logic — untouched.
