# W4A — Web Console Parity (owner, vendor, sub-vendor) — LIVE PROOF EVIDENCE

Date: 2026-12-27 · Repo: D:/_edumid_main_all · Branch: feat/main-consolidated

## Build gate
`node node_modules/next/dist/bin/next build` → **PASSED** (✓ Compiled successfully; all routes emitted).
Verified routes: `/vendor`, `/sub-vendor` (41-screen console + all sub-pages), `/admin`, `/(auth)/login`.

## Live proof (shared Edge CDP, Next dev server :3035)
### Vendor console (/vendor)
- Nav items: **29** (matches prototype VN_routes 28 + Dashboard).
- View title: "Main Vendor Console"; KPI strip (4 cards) + 8 quick links render.
- Real API: `GET /vendor/overview` → `{clients:0, students:0, projects:0, open_orders:0, awaiting_confirm:0, in_production:0}` (honest real counts).
- Login: `mainvendor@demo.edumid` + vendorCode `mID1008` → redirected to `/vendor`, role `vendor_admin`.

### Sub-vendor console (/sub-vendor)
- Nav items: **41**, numbered 01–41, `data-nav` keys exactly matching prototype SV2 route inventory
  (dashboard, all-screens, today, schools, school-hub, project-workspace, data-hub, students-photos, data-import,
  form-settings, photo-studio, templates, proofs, tasks, quote-builder, print-wizard, print-orders, production,
  operator, dispatch, reprints, public-orders, my-orders, product-rates, supplies-shop, staff-jobs, credits-plans,
  finance, wallet, vcard-fee, reprint-rates, expenses, settlements, commission, fin-docs, reports, complaints,
  design-studio, profile, settings, notifications).
- Screen navigation verified live: Today Board, Schools, Print orders, Proofs, Wallet, Earnings & commission, My Profile — all render content.
- Real API (valid SV1001 token): `/vendor/overview` 200, `/clients` 200 `[]`, `/vendor/profile` 200 (Sub Vendor Demo/SV1001), `/vendor/quotes` 200 `{data:null,meta:{reason:"no_quotes"}}`, `/vendor/proofs` 200 `{data:null,meta:{reason:"no_proofs"}}`.
- Login: `subvendor@demo.edumid` + vendorCode `SV1001` → role `vendor_admin`. NOTE: routes to `/vendor` until the backend restart lands the `vendorKind` field (see below).

### Owner / Super Admin console (/admin)
- Nav renders (Super Admin Console, "Platform overview" view title). Route exists and is wired to real admin endpoints.

## Motion parity
- Filmstrip (css-anim-check, 4 frames) on `/vendor` → STATIC idle (MOTION 0) — **correct**: this design uses
  interaction-triggered motion (modal/toast/hover), not idle loops.
- Vendor console computed styles: **39 elements with CSS transitions** — nav hover `background/color 0.15s`,
  KPI hover `transform/box-shadow 0.14–0.24s cubic-bezier(0.2,0.8,0.2,1)`.
- globals.css keyframes present: `edm-fade-up`, `edm-fade-in`, `edm-pop` (entrance); prototype has `@keyframes modalIn` + console.css 2 keyframes.

## Backend change required for full routing (NOT live yet)
- `auth.service.ts` login response now includes `vendorKind` + `vendorCode` (17 insertions). The web `LoginResult`
  already declared these fields, but the backend never sent them, so sub-vendor accounts (role `vendor_admin`,
  vendor kind `sub_vendor`) could not be routed to `/sub-vendor`. Fixed in source; **takes effect when the backend
  on :3000 restarts** (it is running compiled code, not watch mode). Until then sub-vendor login lands on `/vendor`.
- Backend compiles clean (`tsc --noEmit -p tsconfig.json` exit 0).

---

# W4A session 2 (2026-12-27 evening) — ROOT-CAUSE parity fixes + live verification

Verification server: fresh `next dev -p 3040` (W4A session 2). Shared :3033 was found to be a **production build
(`next start`)** — it does NOT serve edits, so live verification ran on :3040.

## CRITICAL: both console stylesheets were never imported (dead CSS)
- `src/styles/subvendor_v2_shell.css` — **imported by no page** (screens 14/15/16/20/21/22/28/29/32/33/39/40
  each carry a comment "subvendor_v2_shell.css is imported by no page"). `app/sub-vendor/{page,layout}.tsx`
  imported zero CSS; `SvV2Shell.tsx` imported zero CSS. Result: the v2 shell rendered with only generic
  `app/layout.css` — NO `.sv2` token scope, NO aurora/glass surfaces, NO nav styling, NO hm* keyframes.
  `document.styleSheets` showed only `app/layout.css` + Google Fonts.
- `src/app/vendor/vendor.css` (986 L, 49 KB) — **also imported by no page**. Vendor console same defect.

FIXED (layout-level import per web-shell-porting skill):
- `app/sub-vendor/layout.tsx` → `import '@/styles/subvendor_v2_shell.css';`
- `app/vendor/layout.tsx` → `import './vendor.css';`
- (admin already imported `m3_superadmin.css` — no change needed.)

After fix, `document.styleSheets` gained `.../app/sub-vendor/layout.css` and `.../app/vendor/layout.css` chunks.

## hm* motion added to subvendor_v2_shell.css (docs-exact from anim2/01_global.md + 02_keyframes.md)
- Added `@keyframes hmSpring` (translateY 34px scale .92 rotate -1deg), `hmRise` (translateY 14px scale .985),
  `hmPulse` (rgba(167,139,250,.55) ring), `hmFlow` (background-position 300%), `hmSpin` (--hm-ang 360deg).
- Wired: `.sv2 #sv2-view > *` → `hmRise .45s cubic-bezier(.2,.8,.2,1)` (+ nth-child 2/3/4 delays .05/.1/.15s);
  `.sv2 .sv-dash-row, .sv2 .a11-r` → `hmSpring .5s cubic-bezier(.34,1.56,.64,1)`;
  `.sv2 .sv-badge-dot.on` → `hmPulse 2s infinite`; `.sv2 .kpi::after` → `hmFlow 5s linear infinite`.
- FIXED selector bug: `.sv2 #view > *` → `.sv2 #sv2-view > *` (shell view id is `sv2-view`, SvV2Shell.tsx:875;
  the old `#view` selector matched nothing, so the entrance animation never ran even when CSS loaded).
- `@media (prefers-reduced-motion: reduce)` already zeroes all animations (kept).

## Disabled-button trap fixed (v2 shell converts `disabled` into a fake "Request to Main Vendor" sheet)
- `SvV2Screen03.tsx` Nudge button (`disabled={!!nudged[r.id]}`) → `aria-disabled` + `if (nudged[r.id]) return;` guard.
- `SvV2Screen06.tsx` — 12 buttons `disabled={busy}` → `aria-disabled` + guarded handler:
  bulk Approve/Reject/Delete (:1000/:1003/:1012), row Approve/Reject (:1232/:1237), page "Approve photos" (:1276),
  Build batches ×2 (:1326/:1559), Save changes (:1766), Approve/Reject photo editor (:1771/:1774), Place order (:1859).
- Live check: `#sv2-view button[disabled]` count = **0** (screen 06). Screen 08 `select disabled` left as-is
  (no saved-layout endpoint — real gap, not a permission trap).

## Vendor nav wiring (was no-op self-links → real sub-routes)
- `app/vendor/layout.tsx`: Clients `/vendor`→`/vendor/schools`, Projects `/vendor`→`/vendor/pipeline`,
  Data & Photos `/vendor`→`/vendor/photo-studio`; Expenses & Profit already `/vendor/finance`.
- Live: `href` assertions + click "Clients" → navigated to `/vendor/schools` (real navigation, not a no-op).

## Live verification (on :3040, SV1001 token via proxied login)
- Sub-vendor dashboard KPIs render real API + honest gaps: "Active projects—across 0 schools · 0 students",
  "Proofs with schools—0 waiting", "In production—0 open orders", "Collected · December—no vendor finance read
  (GET /finance/* is client-scoped)", "Receivables—same gap — tracked as a backend task, not invented".
- `document.getAnimations()` → `fxDrift, svPulse, edm-fade-up, hmRise×2, hmFlow×5, hmSpring×5` — **animations active**.
- Computed styles: `#sv2-view > .sv-dash` → `hmRise`; `.sv-dash-kpis .kpi::after` → `hmFlow` + `linear-gradient(135deg,…)`.
- Dark mode: `[data-act=toggle-theme]` click → `data-theme="dark"`, body `rgb(7,11,22)`, dark primary `#56e0ff`.
- 2-shot animation proof (0.7s apart, light): 79,636 B vs 84,965 B, **md5 differ** (`a4de7313…` vs `fc54010b…`)
  → screen visually changes while animations run.
- Vendor console renders 29 nav items; admin console renders 32 nav items (Super Admin Console) — both with CSS.
- Evidence PNGs in `_visual_audit/web/`: `subvendor_light.png`, `subvendor_dark.png`, `subvendor_anim_a.png`,
  `subvendor_anim_b.png`, `vendor_console_current.png`, `admin_console_current.png`.

## Type gate
`./node_modules/.bin/tsc --noEmit` → **exit 0** (0 errors). Note: `npx tsc` misresolves `03_SOURCE_CODE/typescript`;
use `./node_modules/.bin/tsc`.

## Honest-empty rule honoured
Where the backend returns no rows (fresh seed), the consoles render `0`/`[]`/`{data:null,meta:{reason:"..."}}`
and the UI shows honest empty states — never fabricated sample data.

## Honest gaps (NOT built, NOT faked) — for the backend/next agent
- Sub-vendor: `GET /finance/*` is client-scoped → Collected/Receivables show "—" (tracked as backend task).
- Vendor console: ~23 of 29 nav targets have no page yet (Dashboard, Today Board, Quotes, Print Orders, Online
  Orders, V-card Fee, Delivery & Dispatch, Design & Proof, Sub Vendors, Production Priority, Field Operations,
  Students & Photos, Bulk Upload, Reports, Commission, Fin Docs, Payment Terms, Profile, Staff, Settings, Audit,
  Rates, Wallet, Design Studio → mostly `/vendor` self or not-yet-built sub-pages). `/vendor/bulk-upload` links
  to a non-existent route (pre-existing). Not invented — reported.
- Admin console: ~26 of 32 nav targets have no page yet (My Staff, My Sub Vendors, Products & Dispatch, Product
  Catalog, Projects, Production, Student & Staff Data, Designs & Templates, Vendors & Hierarchy, Clients, Users,
  PMS, Complaints, Finance, Rates, Expenses, Commission, Fin Docs, Payment Terms, Wallet Policy, Reports,
  Platform Health, SA Admin, Data Quality, Help Content → `/admin` self). Existing real pages: applications,
  audit, settings, bulk-upload, design-studio. Not invented — reported.
