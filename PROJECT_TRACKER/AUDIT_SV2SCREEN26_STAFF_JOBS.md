# AUDIT — EdumID Sub-Vendor Console v2, Screen 26 "Staff and jobs" (`SvV2Screen26.tsx`)

**Auditor role only — no code edited, no commit made.** Checkout: `D:/_edumid_main_all` (branch `feat/main-consolidated`). Skills used: `edumid-prototype-parity`, `superpowers:verification-before-completion`. Verdict language per parity skill: DONE / UI ONLY / SAMPLE / BLOCKED_SCOPE / NOT BUILT — applied per screen; overall verdict below.

## Verdict: PARTIAL

Screen is **built and wired to a real backend read**, tsc passes, honest `—` gaps with reasons, no fake values, no writes fired. **Not DONE because:** (a) the prototype source it cites does not exist in this checkout, so side-by-side prototype parity cannot be verified here; (b) live vendor-token HTTP is unverified because local `/auth/login` returns 500 on both :3000 and :3033 (server-side, pre-existing — not a screen defect); no-token 401 IS verified. Screen itself: code-correct and honest.

## Evidence checklist (verification-before-completion gate)

| Claim | Command / check | Result |
|---|---|---|
| Route `ao-staff` registered | grep `sv2Routes.ts` + `SvV2Shell.tsx` | `sv2Routes.ts:63` `{ id:'ao-staff', label:'Staff and jobs', group:'Commercial' }`; `:130` `'ao-jobs':'ao-staff'` redirect; `SvV2Shell.tsx:1737` renders `<SvV2Screen26 onNav={onNav} />`; nav actions `:440-441`, `:931-932`; dashboard tile `SvV2Dashboard.tsx:399` |
| API method exists | `api.ts` grep `staff` | `schoolApi.staff` at `api.ts:1155-1158`: `GET /school/staff`, `headers: auth(token)`; base `API_BASE = '/api/v1'` (`api.ts:12`) |
| Backend route exact path+verb | `school-data.controller.ts` | `@Controller('school')` `:37`; `@Get('staff')` `:363` (HEAD:337-341), `@RequireScope('client')` `:364`, `@RequirePermission('staff.view')` `:365`, handler `:366-367` → `this.schoolData.roleUsers(user,'staff')` |
| Backend response shape | `school-data.service.ts` | `roleUsers` `:1496-1541` returns `{ data: rows }`; fields `id, fullName, email, phone, status, role (p.role), assignedClasses, ...`; **no `meta.reason`** |
| tsc | `node node_modules/typescript/bin/tsc --noEmit` (web) | **exit 0** |
| Live: no token | curl `GET /api/v1/school/staff` :3000 | **401** `{"code":"NO_TOKEN","message":"Missing bearer token"}` — verified |
| Live: vendor token | curl `POST /auth/login` vendor+vendorCode mID9003 | **500** on :3000 and :3033 — no token obtainable; vendor-token + school-token (403) checks **UNVERIFIED** (local auth broken pre-existing) |
| Prototype file cited | ls `02_DESIGN/Web_Console/`; grep all `02_DESIGN` | `sub_vendor_console_v2.html` **does not exist**; zero hits for `ao-staff`/`screenStaff`/`Staff and jobs` in all of `02_DESIGN`; `Vendor-Staff` key absent from SV_PROTO. Side-by-side parity **impossible from this checkout** |
| Screen file git state | `git status` / `git ls-files` | `SvV2Screen26.tsx` is **tracked + committed**, working tree unmodified (task file's "untracked, new" is wrong for this checkout) |
| Dependency files git state | `git status --short` | `school-data.controller.ts` **M** (+25 lines), `school-data.service.ts` **M** (+204/-8) — uncommitted, but `git show HEAD` proves `@Get('staff')` and `roleUsers` are already in HEAD, so the endpoint is not working-tree-only |
| Stale comment citations | screen `:49-69` vs reality | Screen claims `school-data.controller.ts:232 → service.ts:1022` + `meta.reason`; actual route `:363-368`, service `:1496-1541`, no `meta.reason`. Comments are stale |

## Findings table (`file:line` → evidence)

| # | file:line | Finding | Evidence |
|---|---|---|---|
| 1 | `SvV2Screen26.tsx:144-498` | Screen built: 3 tabs (Staff / My workers' jobs / Send out), staff table loads via `schoolApi.staff(token)` on mount, empty-state honest, all write actions disabled + inline gap notes. | Call site `:156`; mount effect `:173-181`; row render `:357-386` |
| 2 | `SvV2Screen26.tsx:103-110` | `StaffRow` type has `id, fullName, email, phone, status` only — **omits `role` and `school`** though backend sends `role` (`p.role` at service.ts:1528). Screen renders Role/School as `—`. | Under-using: backend sends `role`; screen ignores it; school not sent by endpoint |
| 3 | `SvV2Screen26.tsx:160-164` | `meta.reason` handling is dead code — service returns `{ data: [] }` with no `meta`. | service.ts:1519-1540 returns only `{ data: ... }` |
| 4 | `SvV2Screen26.tsx:49-69` | Doc comment cites wrong lines (`controller.ts:232`, `service.ts:1022`) and invents `meta.reason`. | Actual: controller `:363-368`, service `:1496-1541` |
| 5 | `SvV2Screen26.tsx:250-262`, `:438-450`, `:474-485` | Add staff / Assign job / Send out buttons `disabled` with `title` reasons; `onClick` names the gap, sends nothing. | Honest — no fake success, no writes |
| 6 | `SvV2Screen26.tsx:196-202` | Row click → inline note "No staff detail route exists yet", no fabricated profile. | Honest |
| 7 | `SvV2Screen26.tsx:387-394` | Empty list rendered as honest empty ("real empty list, not a sample"), no seed data. | Honest |
| 8 | `SvV2Screen26.tsx:369-376`, `:292-305` | Role → `—` (title: backend sends no role column — **partially wrong**, backend does send `p.role`); School → `—` (correct, no school column); Open jobs / Jobs done → `—` (no jobs route). | Mixed: school gap correct; role is sent but ignored |
| 9 | `sv2Routes.ts:63`, `:130` | Route table has `ao-staff` (visible, Commercial) and `ao-jobs` hidden redirect → `ao-staff`. Matches prototype nav number claim (prototype file itself absent — see #13). | Verified |
| 10 | `SvV2Shell.tsx:1729-1737` | Shell route branch renders `SvV2Screen26` for `route === 'ao-staff'`. | Wiring complete |
| 11 | `SvV2Shell.tsx:440-441`, `:931-932` | Palette/actions "Add staff member", "Assign a job to staff" → `navTo('ao-staff')`. | Reachable from nav |
| 12 | `api.ts:1155-1158` | `schoolApi.staff` defined and **called** (1 hit at screen :156) — not a defined-but-unused method. | Wired |
| 13 | Prototype | `02_DESIGN/Web_Console/sub_vendor_console_v2.html` **missing from this checkout** (also cited by `sv2Routes.ts:5`, shell `:36`, all SvV2Screen*.tsx headers). `Vendor-Staff` key not in SV_PROTO. Gap map `SUB_VENDOR_V2_PARITY_MAP.md:64-65` still marks screen 26 **NOT BUILT** (stale — this file exists and is wired). | Prototype parity **UNVERIFIABLE here** |
| 14 | Backend scope | `GET /school/staff` is school-scoped (`resolveReadCampuses` + `WHERE u.client_id = ANY($1)` at service.ts:1503-1516) + `@RequirePermission('staff.view')`. Screen text says "client-scoped: the caller's OWN account staff only". What a Sub Vendor token actually receives (empty list / staff of linked schools / 403) could not be tested (no token — see #15). | Honest gap / scope verification pending |
| 15 | Live server | `:3000` and `:3033` both up (`GET /api/v1/health` → 200 `{"status":"ok"}`). Login `POST /auth/login` → **500** for vendor (`subvendor@demo.edumid` + `vendorCode:mID9003`) and principal (`principal@demo.edumid`) — same on both ports. | Local checkout auth broken; vendor-token 200/403 and school-token 403 checks **UNVERIFIED**; not a screen defect |

## Honest gaps (screen already renders them correctly as `—` + reason)

1. **Role** — backend sends `profile.role` but screen shows `—` (screen ignores available field; minor, not blocking).
2. **School** — endpoint sends no school; renders `—`. Correct per contract.
3. **Suspend / Activate / Remove** — no staff-write route called from this screen (data-safety rule honored).
4. **Jobs (task/school/due)** — no jobs route; Jobs tab is an honest empty table.
5. **Send out to EdumID** — no send-out route; button disabled, gap named inline.
6. **Staff detail/profile** — no detail route; row click shows gap note, no fake profile.

## What this changes

- Screen 26 is **NOT "NOT BUILT"** (contradicts `SUB_VENDOR_V2_PARITY_MAP.md:65`): it exists, is routed, wired to `GET /school/staff`, and tsc-clean. The parity map row is stale and should be moved to PARTIAL with the evidence above once the prototype file is located in `02_DESIGN/Web_Console/` and side-by-side compared.
- The live checks the task demanded (vendor token → 200 body; school token → 403) cannot be completed in this checkout until `/auth/login`'s 500 is fixed server-side. No-token 401 is verified.

## Files consulted (no edits made to any)

`03_SOURCE_CODE/web/src/components/sub-vendor/v2/SvV2Screen26.tsx`, `SvV2Shell.tsx` (:1729-1737, :440-441, :931-932), `SvV2Dashboard.tsx:399`, `sv2Routes.ts` (:63, :130), `03_SOURCE_CODE/web/src/lib/api.ts` (:12, :1155-1158), `03_SOURCE_CODE/backend/src/modules/school/school-data.controller.ts` (:37, :363-368; HEAD :337-341), `school-data.service.ts` (:1496-1541; HEAD :1496), `02_DESIGN/Web_Console/` listing, `PROJECT_TRACKER/SUB_VENDOR_V2_PARITY_MAP.md` (:64-65, :123, :254, :688).
