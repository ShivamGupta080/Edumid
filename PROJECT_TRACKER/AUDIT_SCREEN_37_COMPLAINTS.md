# AUDIT REPORT — Sub-vendor console v2: Screen 37 (Complaints)

**Verdict: PARTIAL** — wired to real endpoints, honest-gap discipline followed, tsc clean, but prototype parity is incomplete and live token-bearing HTTP could not be verified (no obtainable token; see §Live).

**Audited files**
- `03_SOURCE_CODE/web/src/components/sub-vendor/v2/SvV2Screen37.tsx` (untracked, new)
- `03_SOURCE_CODE/web/src/components/sub-vendor/v2/SvV2Shell.tsx` (M — route registered)
- `03_SOURCE_CODE/web/src/lib/api.ts`
- Backend: `backend/src/modules/school/school-data.controller.ts`, `backend/src/modules/school/school-data.service.ts`, `backend/src/modules/vendor/vendor.controller.ts`, `backend/src/modules/vendor/vendor.service.ts`
- Prototype (UI truth): `D:/EDUMID/02_DESIGN/Web_Console/sub_vendor_console_v2.html` (SV_PROTO key `Vendor-Complaints`, SV_PROTO_ROUTE :2538 → route `complaints`; extracted doc at scratch `vendor-complaints-proto.html`)
- Status truth: `PROJECT_TRACKER/PROTOTYPE_PARITY_MATRIX.md` row 13 support (GET /vendor/tickets — DONE local / PARTIAL live)

---

## 1. Route wiring — REACHABLE ✓

| Item | Evidence |
|---|---|
| Nav route `complaints` (Support group) | `sv2Routes.ts:78` — `{ id: 'complaints', label: 'Complaints', ... }` |
| Nav number | `sv2Num('complaints')` → `37` (screen 37 badge, `sv2Routes.ts:173-177`) |
| Shell import | `SvV2Shell.tsx:41` — `import SvV2Screen37 from './SvV2Screen37';` |
| Shell render | `SvV2Shell.tsx:1779` — `if (route === 'complaints') return <SvV2Screen37 onNav={onNav} onSheet={onSheet} />;` |
| Shell doc | `SvV2Shell.tsx:1772-1778` names both real reads |
| Screen-Body dispatch | `SvV2Shell.tsx:1779` (inside `ScreenBody`, after `p-reports` at :1770) |

Route is reachable from the nav sidebar (`sv2Groups()`/`sv2Visible()`), palette, and Go-to box (#37).

---

## 2. API contract vs real backend

### Client methods (api.ts)
| Screen call | api.ts line | Method + path | Backend route (controller:line) | Match |
|---|---|---|---|---|
| `schoolApi.complaints(token)` | `api.ts:1176-1179` | `GET /school/complaints` | `school-data.controller.ts:512-516` `@Get('complaints') @RequireScope('client')` | ✓ exact |
| `svFinanceApi.tickets(token)` | `api.ts:2196-2199` | `GET /vendor/tickets` | `vendor.controller.ts:199-203` `@Get('tickets') @RequireScope('vendor')` | ✓ exact |
| `GET /school/complaints/:id` | — | **no client method** (`api.ts:1182` is `updateComplaint`, PATCH) | `complaints.controller.ts:51-55` `GET /complaints/:id` exists but under `@Controller('complaints')` (`/api/v1/complaints/:id`), client-scoped | ✗ not wired (honestly declared) |

### Backend implementation detail
- `GET /school/complaints` — `school-data.service.ts:2792-2819`: `assertAdminOrCoordinator(user)` + campus filter; SELECTs `id, subject, detail, status, created_at` only. **No `severity`, `sla`, `school` (client name), `raised_by`, `priority`, `due`, `updated` columns.** A vendor token fails here → 403 (scope or role gate).
- `GET /vendor/tickets` — `vendor.service.ts:825-862`: real query on `complaints cm JOIN clients c`, `WHERE cm.assigned_to_vendor_id = $1 AND (c.owner_vendor_id = $1 OR c.servicing_vendor_id = $1)`, `deleted_at IS NULL`. Projection: `id, subject, status, priority, client_id, client_name, created_at, updated_at, assigned_at, response_by, resolution_by, responded_at, resolved_at, closed_at, reopen_count`. **No `sla` column.** Empty → `{data: null, meta: {reason: 'no_tickets'}}` or `{reason: 'no_vendor_scope'}`.

### Contract consistency
- `SvTicket` interface `api.ts:2048-2064` exactly matches the `vendor.service.ts:843-859` projection. ✓
- Screen `norm()` (SvV2Screen37.tsx:94-112) reads aliases and falls back to `—`; nothing is invented. ✓
- Screen comment lines 39-42 and 557 honestly declare the missing `:id` client method. ✓

**Minor doc/code notes:** `schoolApi.complaints` backend returns no `meta.reason`, so the screen's `meta.reason` note branch (`SvV2Screen37.tsx:232-236`) never fires — harmless but the comment at :234 implies it can. Backend sends `createdAt` for the register but the screen never maps it (`updated` picks `updated_at/updated/responded_at/resolved_at` only) → `updated` column always `—` (honest, but drops the one timestamp available).

---

## 3. Live HTTP (local :3000 IS UP; Postgres :5433 reachable)

| Call | Token | Status | Body | Evidence |
|---|---|---|---|---|
| `GET /api/v1/school/complaints` | none | **401 Unauthorized** | — | curl, 2026-12-25 11:25 IST |
| `GET /api/v1/vendor/tickets` | none | **401** `{"code":"NO_TOKEN","message":"Missing bearer token"}` | — | curl, 2026-12-25 11:25 IST |

Both routes are mounted on the live local server and the auth guard runs (401 ≠ 404).

**Token-bearing calls — UNVERIFIED.** Local DB is not seeded with known school/vendor credentials (`owner@campus1demo.edumid / EdumidDemo@123` → `INVALID_CREDENTIALS`). Public vendor signup (`POST /auth/signup/vendor`) yields a **pending + RESTRICTED token** (MR-3, `auth.controller.ts:31-39`) with no data access, and creating accounts is a DB write — prohibited for this audit. Per the task rule, live verification with a real token is **UNVERIFIED**; code correctness was checked instead.

Code-determined expectations:
- Vendor token → `GET /school/complaints`: **403** (vendor scope fails `@RequireScope('client')` / `assertAdminOrCoordinator`, `school-data.service.ts:2800`)
- School / client-scope authority token → `GET /school/complaints`: **200** (not live-tested, no creds)
- Vendor token → `GET /vendor/tickets`: **200** (or `{data: null}` when nothing assigned) (not live-tested)

---

## 4. Honest gaps (no fake values, no sample data)

| Gap | Where | Handling |
|---|---|---|
| No write route for this screen | `SvV2Screen37.tsx:507-544` | Escalate / Resolve buttons `aria-disabled="true"`, `style={OFF}`, onClick only states the gap via `say()`; nothing sent to server |
| `GET /school/complaints/:id` no client method | `api.ts:1181-1186` (PATCH only) | Drawer renders list row only; event history cell says `— GET /school/complaints/:id has no client method yet…` (`:341`) |
| SLA column absent from both endpoints | `school-data.service.ts:2804`, `vendor.service.ts:829-838` | `sla` renders `—` (vendor tab by design `:47`; register tab also `—` in practice) |
| Empty register / tickets | backend returns `[]` / `{data: null}` | Real empty-state notes (`:483-486`, `:249-252`) naming `meta.reason`; never sample rows |
| `severity/school/raised_by/linked/category/priority/due/updated` missing from `/school/complaints` | `school-data.service.ts:2804-2807` | Render `—` with field named in drawer titles (`:313-327`) |

---

## 5. Prototype parity — extracted `Vendor-Complaints` doc vs build

Prototype doc (from `sub_vendor_console_v2.html` SV_PROTO `Vendor-Complaints`, route `complaints`):

| Prototype element | Build status | Evidence |
|---|---|---|
| Header `Complaints` 30px/800 | ✓ | SvV2Screen37.tsx:368-369 |
| Sub-line "Every complaint has an owner and a deadline. Overdue ones escalate on their own." | ✓ | :370-371 |
| KPI chips `1 overdue` (g-bad) · `2 due today` (g-warn) · `Avg resolution 1.6 days` (g-mute) — header right | ✗ **NOT RENDERED** | Build renders `Needs attention` / `Open N` / `Waiting for school N` / `Resolved N` / total chips (:376-394). Screen doc comment :16-18 over-claims these three chips. |
| Chips Open / Waiting for school / Resolved (counts from real rows) | ✓ (partial — conditional render) | :278-287, :376-394 |
| Table row: SLA circle with countdown (−2h / 5h / 1d) | ✗ | Build: text SLA chip (`—` in practice) `:157-164`, `:476` |
| Table: ticket id (mono) + severity chip | ✓ | `:466-471`, `sevChip` :138-145 |
| Table: title | ✓ | `:467-471` (subject) |
| Table: school line | ✓ | `:473` (`dash(r.school)`) |
| Table: status chip | ✓ | `:475`, `stChip` :147-155 |
| Row click → shell drawer (`window.SV_openDrill`) | ✓ | `:304-345`, shell :265-267, :391 |
| Drawer: raised by + order line | ✓ (as cells) | `:335-336` |
| Drawer: 3 evidence slots | ✗ | Not built; honest `—` note for missing `:id` read |
| Drawer: `.tl` timeline events | ✗ | Not built; cell :341 names the gap |
| Drawer buttons `Ask school for info` / `Free reprint + resolve` | ✗ | Not built (writes/detail routes absent; honestly disabled instead) |
| Two tabs: School register / Assigned to this vendor | Additive | :56-67 — tabs are a build addition, not in prototype; no regression |
| `—` for anything the endpoint did not send | ✓ | `dash()` :115-117 used everywhere |

**Parity result:** header/sub-line/table row chips match; the three header KPI chips, the SLA circle widget, and the whole detail aside (evidence slots, timeline, action buttons) are missing or rendered differently. All missing items are honestly `—`/disabled with the reason named — nothing faked — but the build is not side-by-side identical with the prototype.

---

## 6. Build

`node node_modules/typescript/bin/tsc --noEmit` in `03_SOURCE_CODE/web` → **exit 0** (2026-12-25). ✓

---

## 7. Verdict table

| Area | Status | Evidence |
|---|---|---|
| Route wiring (nav → shell → screen) | DONE | `sv2Routes.ts:78`; `SvV2Shell.tsx:41,1779` |
| API contract declared in api.ts | DONE | `api.ts:1176-1179`, `:2196-2199` |
| Backend routes exist at exact path + verb | DONE | `school-data.controller.ts:512-516`; `vendor.controller.ts:199-203` |
| Backend implementation real (no mock) | DONE | `school-data.service.ts:2792-2819`; `vendor.service.ts:825-862` |
| Live HTTP (anon) | DONE | 401 on both routes, live :3000 |
| Live HTTP (real vendor/school token) | UNVERIFIED | no obtainable token; writes prohibited |
| Honest gaps (`—`, no fake data, disabled writes) | DONE | SvV2Screen37.tsx `:114-117`, `:304-345`, `:507-544` |
| Prototype parity (side-by-side) | PARTIAL | header/sub-line/table ✓; KPI chips, SLA circle, detail aside ✗ |
| tsc | DONE | exit 0 |
| **OVERALL** | **PARTIAL** | — |

**What blocks DONE:** (1) prototype header KPI chips not rendered and screen comment over-claims them; (2) detail aside (evidence/timeline/action buttons) not built — gated by missing `GET /school/complaints/:id` client method; (3) live token-bearing calls unverifiable without DB writes. No fake data anywhere; every absent field renders `—`. Re-check live calls once a vendor/school token is issuable locally, then re-grade.
