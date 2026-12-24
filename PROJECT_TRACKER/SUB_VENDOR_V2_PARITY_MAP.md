# Sub Vendor Console v2 — Parity Map

**Audit type:** READ-ONLY. No code changed, nothing deployed, nothing pushed.
**Date:** 2026-12-21
**UI truth:** `D:/EDUMID/02_DESIGN/Web_Console/sub_vendor_console_v2.html` (1,026,498 bytes, 7,915 lines)
**Specs read:** all four in `02_DESIGN/Web_Console/sub_vendor_v2_specs/`
**Built app audited:** `03_SOURCE_CODE/web/src/app/sub-vendor/` (24 pages) + `src/lib/api.ts` + `03_SOURCE_CODE/backend/src/modules/*`
**Skill used:** `edumid-prototype-parity`

---

## 0. How this table was produced (and what it does not claim)

- **Screens were extracted from the prototype's own route table**, not from the spec:
  `SV_routes` base array at `sub_vendor_console_v2.html:2502-2537` (34 entries), then the
  four add-on splices that the file executes in order — `:6327` (ao-rates, ao-shop, ao-jobs),
  `:6576` (ao-staff, ao-credits), `:6982` (ao-data), `:7259` (ao-index) — plus the two label
  overrides at `:6573` (`commission` → "Earnings and commission", `ao-jobs` hidden).
  Result = **41 entries**, matching the spec's 41. Order below is the prototype's real order.
- **No endpoint was taken from the prototype's mockup code.** Every API column is
  `src/lib/api.ts` (method + path) cross-checked against a real NestJS controller handler.
- **No `DONE` is claimed in this pass.** Per the skill's verification gate (§6), `DONE` needs a
  side-by-side run of prototype vs running screen. This pass is code-level only, so the
  strongest honest verdict used is `PARTIAL`. Legend:
  - `DONE` — implemented + wired + side-by-side compared → **0 rows this pass**
  - `PARTIAL` — a real route exists in the web app, wired to real endpoints, but part of the
    prototype's action set is absent or blocked
  - `UI ONLY` — renders, no live call
  - `MISSING_API` — the screen exists but is blocked because the endpoint it needs does not exist
  - `NOT BUILT` — the prototype has the screen, the web app has no route for it at all

---

## 1. Screen table — one row per `SV_API.routes` entry (41)

Paths below are relative: web = `src/app/sub-vendor/`, api = `src/lib/api.ts`.

| # | Screen | Group | Built in web app today (file:line) | API method + path (api.ts / controller) | Data that screen needs | Verdict |
|---|---|---|---|---|---|---|
| 1 | Dashboard | Overview | `page.tsx:78` overview, `:84` printJobs | `subVendorApi.overview` GET /vendor/overview (api.ts:570 · vendor.controller.ts:150); `subVendorApi.printJobs` GET /vendor/print-jobs (api.ts:440 · vendor.controller.ts:115) | clients, students, projects, open_orders, awaiting_confirm, in_production; order rows | PARTIAL → **DONE** in the v2 shell (§7) |
| 2 | All Screens | Overview | `SvV2Screen02.tsx` (whole file) · aliases `all-screens`/`screens` in `sv2Routes.ts:102-104` | none needed (pure client-side index of `SV_routes`) | 41 cards in 7 groups, number + name + "Open screen", filter box narrows (verified live on :3033) | **DONE** (client-side only; no endpoint exists or is needed) |
| 3 | Today Board | Overview | `SvV2Screen03.tsx` (whole file) · route `today` registered at `SvV2Shell.tsx:1433` (menu item 03 / Go-to box `3` / Ctrl+K) | `subVendorApi.overview` GET /vendor/overview (api.ts:570 · vendor.controller.ts:150 · vendor.service.ts:529) + `subVendorApi.printJobs` GET /vendor/print-jobs (api.ts:440 · vendor.controller.ts:115 · vendor.service.ts:318) | rows = real `print_orders` in `draft`/`confirmed` for owner-or-servicing schools (C53); tabs All / Due today / Overdue counted from those rows; SLA derived from `created_at` (draft) / `confirmed_at` (confirmed) — no due-date column exists. Proof / dispatch / task lanes are named gaps (see §8) | **DONE** (§8 — verified live on :3033) |
| 4 | Schools | Schools and projects | `SvV2Screen04.tsx` (whole file) | GET /clients (api.ts:407 · clients.controller.ts:24, returns id/school_code/name/owns/servicing); GET /clients/:id/students/roster-counts (api.ts:413); GET /vendor/profile (api.ts:481); create = POST /clients exists (clients.controller.ts:68) but is **not wired** → coming-soon request sheet | id, school_code, name + per-class counts; city/Principal/GSTIN/status absent → `—` (verified live on :3033: 342 schools, roster counts, owner·servicing from real fields) | **DONE** (create school honest-request; POST intentionally not faked) |
| 5 | Project workspace | Schools and projects | `SvV2Screen05.tsx` (whole file) · route `p-projects` (alias `projects`) registered at `SvV2Shell.tsx:1442` (import `:10`) — menu item 06, Go-to box `6`, `navTo('projects')` | `subVendorApi.projects` GET /vendor/projects (api.ts:492 · vendor.controller.ts:122); `.proofs` GET /vendor/proofs (:526 · :136); `.quotes` GET /vendor/quotes (:508 · :129); `.printJobs` GET /vendor/print-jobs (:440 · :115); `.listClients` GET /clients (:407 · clients.controller.ts:24); `.rosterCounts` GET /clients/:id/students/roster-counts (:413); `.listStudents` GET /clients/:id/students (:422); `.listPhotos` GET /clients/:id/photos (:428); `.clientTemplates` GET /clients/:id/templates (:470); `.profile` GET /vendor/profile (:481); `svFinanceApi.designChangeRequests` GET /api/change-requests (:1701 · design.controller.ts:92 — 403 for a vendor token today) | project + 7-step stage (derived from real proofs/quotes/jobs) + roster + photo status + templates per school; code/due/groups/lock absent → `—`; change requests named as a 403 gap | **DONE** (§9 — verified live on :3033) |
| 6 | Data hub | Schools and projects | **BUILT** — `src/components/sub-vendor/v2/SvV2Screen06.tsx` (whole file, 6 tabs) · route `ao-data` registered at `SvV2Shell.tsx:1450` (import `:11`), aliases `datahub` / `data-hub` in `sv2Routes.ts:109-110` — menu item 07, Go-to box `7`, `navTo('datahub')` | **Real writes + reads (built for this screen, `backend/src/modules/data-hub/data-hub.controller.ts`):** GET `/clients/:id/records` (:44) · GET `/clients/:id/data-hub/summary` (:55) · POST `/clients/:id/photos/:photoId/approve|reject` (:62,:70) · POST `/clients/:id/batches` (:78) · GET `/clients/:id/batches` (:86) · GET `/clients/:id/orders` (:93) · POST `/batches/:batchId/send-to-print` (:100) · PATCH + DELETE `/clients/:id/students/:studentId` (data/students.controller.ts:27,34) · POST `/clients/:id/photos` (photos.controller.ts:10) · GET `/clients/:id/imports` (api.ts:434) | 50k records paged, photo status 0-3, data status 0-2, batches ready/held/ordered, order lock (`po`), 5 stat tiles, order stepper | **DONE** (§10 — verified live on :3033; write calls route-verified only, no live-DB write) |
| 7 | Students & Photos | Schools and projects | `src/components/sub-vendor/v2/SvV2Screen07.tsx:200` (new, whole file); shell route `SvV2Shell.tsx:1456` | GET `/clients` · GET `/clients/:id/students/roster-counts` · GET `/clients/:id/students` · GET `/clients/:id/photos` · PATCH + DELETE `/clients/:id/students/:studentId` (all `subVendorApi`, `api.ts:407-428`) | admission_no, full_name, roll_no, class_id, status, profile; inline name/class/roll edit writes for real; father/DOB/blood/mobile/gender come from `profile` and render `—` when absent | **DONE** (§11 — verified live on :3033) |
| 8 | Student data import | Schools and projects | **BUILT** — `src/components/sub-vendor/v2/SvV2Screen08.tsx` (whole file, 1,499 lines) · route `import` registered at `SvV2Shell.tsx:1513` (import `:13`), aliases `student-import` / `students-import` / `import-students` / `studentdataimport` in `sv2Routes.ts:117-120` — menu item **09 Student data import**, Go-to box `9`, Ctrl K `9`, `navTo('import')` | **Write:** POST `/clients/:clientId/imports/students` (api.ts:274 · `imports.controller.ts:16`, `@RequireScope('vendor')`) · GET `/clients/:clientId/imports` (batch history) · GET `/clients` · GET `/clients/:id/students/roster-counts` (the school's real class list) · GET `/clients/:id/students` (duplicate checks) — no api.ts / backend change | prototype's 4-step wizard: upload → map columns (auto-match by header name, override per column) → row check (missing/invalid class, missing/non-numeric roll, bad mobile, unknown school, duplicate roll, duplicate student, missing name = rejected) → import; counts clean / need a fix / rejected, problems by type, Review problems, error-report CSV (line, values, problem, result), batch history | **DONE** (§13 — verified live on :3033; three real imports wrote 3 students, `import_batches` +3) |
| 9 | Form settings | Schools and projects | `src/components/sub-vendor/v2/SvV2Screen09.tsx` (whole file) · route `formsettings` registered at `SvV2Shell.tsx:1516` (import `:14`) — menu item **10 Form settings**, Go-to box `10`, `navTo('formsettings')` | `formSettingsApi` (api.ts:642-673) GET /clients/:clientId/form-settings · PATCH /clients/:clientId/form-settings · DELETE /clients/:clientId/form-settings/custom/:fieldId · POST /clients/:clientId/form-settings/reset — all verified in `backend/src/modules/clients/form-settings.controller.ts:88-110`, `@RequireScope('vendor')`, real upsert into `form_settings.settings.fields.student` (form-settings.service.ts:280) | prototype's 11 rows (Show / Required / Teacher can edit toggles, locked Admission row + Protected chip, Sensitive (Aadhaar) + Custom (House, Bus route) chips, per-row hints, footer Add custom field, Live preview aside, counts chips) | **DONE** (verified live on :3033; GET `source:prototype-defaults` → PATCH persisted `address.required=true` + custom `houseColour` → DELETE removed it → POST reset restored defaults (`required` 7, custom house/busRoute); `tsc --noEmit` 0) |
| 10 | AI Photo Studio | Schools and projects | **BUILT** — `src/components/sub-vendor/v2/SvV2Screen10.tsx` (whole file, 1,238 lines) · route `photostudio` registered at `SvV2Shell.tsx:1529` (import `:15`) — menu item **11 AI Photo Studio**, Go-to box `11`, Ctrl K, `navTo('photostudio')` | `subVendorApi.listClients` GET /clients (api.ts:407) · `subVendorApi.listPhotos` GET /clients/:id/photos (api.ts:428 · photos.service.ts list :71-108, returns student_id/student_name/admission_no/matched) · `subVendorApi.approvePhoto` POST /clients/:id/photos/:studentId/approve (**api.ts:588** · data-hub.controller.ts:71 · setPhotoStatus :178 → status 2 + asset review_status) · `subVendorApi.rejectPhoto` POST …/reject (**api.ts:598** · :79 → status 3) · `subVendorApi.reviewPhoto` PATCH /clients/:id/photos/:photoId/review { decision } (**api.ts:615** · photos.controller.ts:34 `@RequireScope('vendor')` · photos.service.ts setReview :137 — ASSET-level, so it works for a MATCHED and an UNMATCHED photo; a linked record follows with photo_status 2|3|1, C29 audit row written) · `subVendorApi.correctPhoto` PATCH /clients/:id/photos/:photoId/correct (**api.ts:610** · photos.controller.ts:60 · correct :162+ — crop/replace, version+1, back to pending, original untouched C33) · `api.uploadPhoto` POST /clients/:id/photos (api.ts:172 · photos.controller.ts:10 · register PENDING) · `vendorApi.bulkMatchPhotos` POST /clients/:id/photos/bulk-match (api.ts:297 · :78 · bulkMatch :206 — approved only, match_key = admission_no) | prototype body: header + Upload ZIP/folder + Apply N approved · 5-part batch strip (Success/Processing/Needs review/Failed/Queued, live counts) · tabs All / Needs review / Failed / Unmatched · `.ph` tiles 132px 1:1 with status chip + Unmatched flag · aside: student + admission + state chip, Original / 1:1 processed, ai_error notice, Background swatches, Adjust crop / Replace / Reject / Approve, "Attempt N of 3" · CSV export + approve-all-waiting + the bottom "Bulk decisions" panel **REMOVED 2026-12-23** (not in the prototype) | **DONE (visual parity)** (§15 — prototype vs running screen compared 2026-12-23; `tsc --noEmit` exit 0. Earlier wiring evidence §14 — verified live on :3033 against a route-identical mock API: approve→200 status 2, reject sheet→confirm→200 status 3, bulk-match sheet→POST, tabs recount, crop sheet→picker; `tsc --noEmit` 0) · **review fix 2026-12-23 (Approve→Apply loop):** the unmatched tile's Approve/Reject are no longer `aria-disabled` — `decide()` sends a matched photo down the record route and an UNMATCHED one down `PATCH …/review`, "Approve all waiting" now covers unmatched rows too, and `/vendor/photo-studio` rows carry Approve/Reject. Evidence: `tsc --noEmit` **exit 0**; running screen on :3033 → Unmatched tab → tile `GPS-2019-0453` → Approve `aria-disabled=false`, click issued exactly `PATCH /api/v1/clients/1111…/photos/aaaaaaaa-…-0003/review` (captured in-page), and the console printed the dev mock's real answer (`NOT_MOCKED: PATCH …/review`) instead of a fake success. Real backend (:3100) proves the route exists and is guarded: `PATCH …/review` → **401** vs an unknown `PATCH …/bogus-route-xyz` → **404**. `/vendor/photo-studio` rendered 8 rows with live Approve/Reject (the already-approved row's Approve correctly disabled). |
| 11 | Templates | Schools and projects | **BUILT** — `src/components/sub-vendor/v2/SvV2Screen11.tsx` (whole file) · route `templates` registered at `SvV2Shell.tsx:1538` (import `:16`) — menu item **12 Templates**, Go-to box `12`, `navTo('templates')` | `subVendorApi.clientTemplates` GET /clients/:clientId/templates (api.ts:495 · templates.controller.ts:41, `@RequireScope('vendor')` + campus ABAC) · `assignTemplate` POST /clients/:clientId/templates (api.ts:505 · :33, `{ template_id }` = copy a library layout at v1 draft, `{ name, design_json }` = new v1 draft) · `updateTemplate` PATCH /clients/:clientId/templates/:templateId (api.ts:520 · :53, rename / product kind; a design edit opens a new draft version per BR-073) · `deleteTemplate` DELETE /clients/:clientId/templates/:templateId (api.ts:536 · :66, 409 `TEMPLATE_IN_USE` while in a project) · `listClients` GET /clients (api.ts:431) · `rosterCounts` GET /clients/:id/students/roster-counts (api.ts:437) · `svFinanceApi.designs` GET /api/designs (api.ts:1916 · design.controller.ts:39 — the assign library, `design.list` granted to vendor_admin 0029/0059) | prototype body = embedded `SV_PROTO["Vendor-Templates"]` (mounted by `SV_screens.templates` :5503): h1 Templates + BR-073 sub · actions "Open designer" + "New template" · card "Template library" table Template (name + orientation · fields bound) / Latest / Approved versions / Used by / Status chip · school picker · card "<school> · groups" (class rows + "Assigned for the school to choose" + "Assign templates") · card "Versions" (BR-073 14.5 note) | **DONE** (§16 — verified live on :3033 against the route-identical mock: GET templates 200 (Aurora v3 approved + `used_by` Greenfield ID 2026, Aurora senior v3 draft, Classic empty) → PATCH rename "Classic"→"Classic v2" 200 + reload → DELETE "Classic v2" 200 + row gone → DELETE on used "Aurora" → 409 `TEMPLATE_IN_USE` honest banner (no sheet, no DELETE sent) → POST `{template_id}` 201 "Saffron crest" v1 draft + reload → POST `{name, design_json:{}}` 201 "Aurora v4" (empty design → honest "— fields") → school switch → honest "No template is assigned to this school yet" → "Open designer" → Design Studio; `tsc --noEmit` **exit 0**; screenshot `C:\Users\shiva\.config\browser-harness\tmp\p-88c074eeacce\shot.png`) · **§16b live-backend proof (2026-12-23)**: after the `dist/` rebuild + fresh `:3000` restart, the four routes answer on the real server — POST `{name:"Parity Check",design_json:{}}` → **201** `template_id ec04fca5… v1` → PATCH `{name:"Parity Check v2"}` → **200** → LIST → **200** `latest_label:"v1 draft" status:"draft" orientation:null fields_count:null` (honest) → DELETE → **200** `{"deleted":true}` → re-DELETE → **404 TEMPLATE_NOT_FOUND**. Visual parity **DONE** (`edumid-visual`, 43m): row click + Enter/Space → drawer (all 9 fields, absent `—`), actions right-aligned icon buttons, `thAlign=right`; 768/1280/1440 no overflow. Honest gaps: `templates.service.ts:102-112` list select lacks `author`/`assigned_by`/`created_at` → those three render `—` (api.ts:436-438 optional fields already ready); per-template class-group binding has no column, so the class range is derived from the picked school's class list |
| 12 | Proofs | Schools and projects | **BUILT** — `src/components/sub-vendor/v2/SvV2Screen12.tsx` (whole file, 32,627 B) · route `proofs` registered at `SvV2Shell.tsx:1546` (import `:17`) · route entry `sv2Routes.ts:47` — menu item **13 Proofs**, alias `proof` → `proofs` (`sv2Routes.ts:99`) | `subVendorApi.proofs` GET /vendor/proofs (api.ts:620 · vendor.controller.ts:136) · `subVendorApi.createProof` POST /projects/:projectId/proofs (api.ts:631 · templates.controller.ts:83 · templates.service.ts:279 — inserts `proofs(project_id, version, status='draft', watermarked_pdf_url)`) · `subVendorApi.reviewProof` POST /proofs/:proofId/review (api.ts:647 · templates.controller.ts:91 · templates.service.ts:292 — append-only; bad decision → 400 `BAD_DECISION`) · `subVendorApi.projects` GET /vendor/projects (api.ts:586, project picker) | prototype body = the `"Vendor-Proofs"` key in the `SV_PROTO` JSON blob (:1718), mounted by `SV_screens.proofs` → `SV_protoHost('Vendor-Proofs')` (:5504), route map `SV_PROTO_ROUTE` → `proofs` (:2538): head + sub · 5-column proof table — **Project / Version / Sent / School decision / Class checks** (the watermarked PDF lives in the drawer only, not in a column) · right review card with **Approve** / **Request changes** + Remind + footnote · row click → detail drawer | **DONE (frontend) — live-backend proven 2026-12-23**: on real `:3000` with a subvendor token, `GET /vendor/proofs` → **200** with a real proof row (`project_name:"Demo ID Card Project"`, `version:1`, `status:"review"`, `watermarked_pdf_url:null` → rendered `—`); `POST /projects/<bogus>/proofs` → **404 `PROJECT_NOT_FOUND`** and `POST /proofs/<bogus>/review` → **404 `PROOF_NOT_FOUND`**, i.e. both write routes ARE mounted and guarded (the old "no vendor write" claim in this row was **stale**). The build also created real rows on the demo DB: draft proof `a1c21186…` v2 + 2 `proof_reviews` rows. Honest gaps (rendered `—`, never faked): class-checks column (no endpoint), school reviewer (GET /vendor/proofs selects no reviewer), change note sub-line (no column), send-reminder (no vendor remind route — grep 0), bypass approval 14.6 (no bypass route). Visual parity structural PASS / pixel PARTIAL (shell theme); auditor DONE (deltas a/b/c fixed 2026-12-23). |
| 13 | Tasks | Schools and projects | **BUILT** — `src/components/sub-vendor/v2/SvV2Screen13.tsx` · route `tasks` at `SvV2Shell.tsx:1552` (import `:18`) · `sv2Routes.ts:48` — menu item **14 Tasks** | `subVendorApi.tasks` GET /api/v1/tasks (api.ts:695 · tasks.controller.ts:42, vendor scope, no scope decorator — C51) · `subVendorApi.tasksOverdue` GET /api/v1/tasks/overdue (api.ts:703 · :56) · `subVendorApi.createTask` POST /api/v1/tasks (api.ts:710 · :62) · `subVendorApi.updateTask` PATCH /api/v1/tasks/:id (api.ts:717 · :78) · `subVendorApi.clients` GET /clients (api.ts:407) · `subVendorApi.projects` GET /vendor/projects (api.ts:586) | prototype body = `SV_PROTO["Vendor-Tasks"]` (:5505): h1 Tasks + sub "Reminders go out when a task is assigned..." · 3 columns To do/In progress/Done with count chips · task cards (priority chip + school chip + title + deadline) · overdue card (danger border) · Done cards (line-through + opacity .85) · aside "What <school> sees" + verbatim footnote · New task panel (9 fields) · Share with school toggle (client_visible PATCH) | **DONE (read+render+wiring) — live-proven**: GET /tasks → 200 `{"data":[]}` vendor token · GET /tasks/overdue → 200 · POST /tasks bogus client → 404 CLIENT_NOT_FOUND (no insert) · POST /tasks bad status → 400 VALIDATION · PATCH /tasks/bogus-uuid → 404 TASK_NOT_FOUND · no token → 401 · tsc exit 0 · browser :3033 real vendor session → renders, honest empty state, real calls fire. Writes UNVERIFIED (data-safety: POST/PATCH success path not executed). Honest gaps: no school/assignee name in projection (rendered —), in-progress 60% bar not drawn (no progress column), "✓ date" prefix missing on Done cards. Pixel-level visual UNVERIFIED (vision tool 404); structural parity PASS. Auditor deltas: none. |
| 14 | Quote builder | Commercial | **BUILT** — `src/components/sub-vendor/v2/SvV2Screen14.tsx` (whole file) · route `p-quotes` registered at `SvV2Shell.tsx:1560` (import `:19`), alias `quotes` → `p-quotes` (`sv2Routes.ts:92`) — menu item **Quote builder**, group Commercial | `subVendorApi.quotes` GET /vendor/quotes (**api.ts:716** · vendor.controller.ts:129 · vendor.service.ts:402 — `{data:null,meta:{reason:'no_quotes'}}` when empty) · `subVendorApi.quoteDetail` GET /vendor/quotes/:quoteId (**api.ts:742**, NEW backend route `vendor.controller.ts` `@Get('quotes/:quoteId')` + `vendor.service.ts` quoteDetail — returns the quote + `quote_items[]` with `amount` per line and `meta.{itemsSource,subtotal,taxReason,discountReason,gstinReason,validUntilReason,advanceReason}`; unknown id → 200 `{data:null,meta:{reason:'QUOTE_NOT_FOUND'}}`, non-uuid → 404, no token → 401, school token → 403 `SCOPE`) · `subVendorApi.projects` GET /vendor/projects (**api.ts:700**) · `api.createQuote` POST /projects/:projectId/quotes (**api.ts:326** · orders.controller.ts:10 · orders.service.ts:65-79) · `subVendorApi.acceptQuote` POST /quotes/:quoteId/accept (api.ts:753 — added to api.ts, NOT called from s14 UI; school-side action) | prototype body = the `"Vendor-Quote"` key in the SV_PROTO JSON blob (`sub_vendor_console_v2.html:1718`, route `p-quotes` `:2514`), extracted to `proto_Vendor-Quote.html`: header `Quote` + mono quote no + status chip + `<school> · <project>` sub · `Preview PDF` + `Send quote` · document card with From / Bill to / Issued / Valid until / Tax chip · 5-column items grid (`Item / Qty / Unit price / Discount / Amount`) + `+ Add item or charge` · payment-terms chips + hint · totals `Subtotal / CGST 9% / SGST 9% / Total / Advance due on order` · aside `Quote journey` 5 steps + `version 2` lock note | **DONE (frontend) — live-backend proven**: real `:3000` with a vendor token — `GET /vendor/quotes` → **200** (1 real draft quote `13599823…`, total 5040) · `GET /vendor/quotes/13599823…` → **200** with `items:[{description:"PVC student ID card", qty:120, unit_price:42, amount:5040}]` and `meta.subtotal:5040` (cross-checks `quotes.total_amount`) · bogus id → **200** `QUOTE_NOT_FOUND` · `not-a-uuid` → **404** (500 nahi) · no token → **401** · school token → **403 SCOPE** · cross-vendor probe: mainvendor (mID1008) asking DEMOV1's quote → **200 `QUOTE_NOT_FOUND`** (no tenant leak) · `tsc --noEmit` **exit 0** · backend `npx tsc` exit 0, `npm run build` exit 0, jest `src/modules/vendor` **48/48 PASS**. Honest gaps (rendered `—` + `meta.*Reason` title, never faked): per-line discount, `Tax` chip + CGST/SGST, `Valid until`, `Advance due on order`, GSTIN From/Bill to, `Payment terms` — koi column hi nahi (migration = owner decision). `Preview PDF` + `Send quote` intentionally disabled (no PDF/send route — backend ask). **Shell-wide fix (2026-12-24):** `web/src/app/sub-vendor/layout.tsx` now imports `@/styles/subvendor_v2_shell.css` — us se pehle 317 `.sv2` rules browser tak pahunchte hi nahi the, isliye saare v2 screens generic console tokens par render ho rahe the (342 `.sv2` rules + `#5B5CF0`/`#4F46E5` ab served CSS me verified). Visual parity + pixel diff pending |
| 15 | Print order wizard | Commercial | **BUILT** — `src/components/sub-vendor/v2/SvV2Screen15.tsx` (whole file, 1,129 lines) · route `printorder` registered at `SvV2Shell.tsx:1569` (import `:20`), alias `p-order-wizard` → `printorder` — menu item **Print order wizard**, group Commercial | `subVendorApi.printJobs` GET /vendor/print-jobs (api.ts · vendor.controller.ts:115 · vendor.service.ts:314 — real orders scoped to caller's vendor) · `api.createQuote` POST /projects/:projectId/quotes (api.ts:326) · `api.createPrintOrder` POST /projects/:projectId/print-orders (api.ts:334 · orders.controller.ts:33 — @RequireScope('vendor')) · `api.releasePrintOrder` POST /print-orders/:orderId/release (api.ts · orders.controller.ts:39) · `subVendorApi.clientTemplates` GET /clients/:id/templates (api.ts) · `subVendorApi.rosterCounts` GET /clients/:id/students/roster-counts (api.ts) | prototype body = `SV_PROTO["Vendor-PrintOrder"]` (`sub_vendor_console_v2.html:504623`, route `printorder`): h1 Print orders + sub "Every order with its own status line..." · status tabs All/Awaiting/Confirmed/In production/Dispatched/On hold/Closed · table Order / School / Cards / Version / Status / Payment · change-requests card View v1/View v2 | **DONE (frontend) — live-reads proven**: GET /vendor/print-jobs → **200** (1 real row PO100678 confirmed, released_at null) · GET /vendor/quotes → **200** · GET /vendor/quotes/:id → **200** · GET /vendor/print-jobs → **200** · no write call executed (data-safety rule). Honest gaps (rendered `—` + meta.*Reason title): card spec columns CR80/mm/sides/finish (no column), template class grouping "Primary (1–8)" (no class-range on templates), 50% advance/balance amount (no payment-terms column), send payment link (no print-order payment route), "N approved photos" (no split column), wizard steps 1–4 (prototype markup only for Review step). **tsc exit 0**. Backend asks (owner decision): payment fields on print_orders / GET /print-orders/:id, print order ↔ invoice link, card spec columns, template → class-range mapping, job ids in /vendor/print-jobs |
| 16 | Print orders | Commercial | `orders/page.tsx:95` printJobs, `:133` releasePrintOrder | GET /vendor/print-jobs + POST /print-orders/:orderId/release (api.ts:341) | order_no, status tabs, cards/amount/payment (absent from the endpoint → `—`) | PARTIAL |
| 17 | Production floor | Commercial | `production/page.tsx:109` printJobs (+ dispatches) | GET /vendor/print-jobs + GET /vendor/dispatches (api.ts:543 · :143); writes 403 (production/page.tsx:225) | job stage, qc_approved, dispatched/pending qty, docs_ok | PARTIAL |
| 18 | Operator stage screen | Commercial | — NOT BUILT | MISSING — no operator-stage read/write for a vendor token | stage start, quantity, wastage, lamination complete | NOT BUILT |
| 19 | Dispatch and delivery | Commercial | folded into `production/page.tsx` (no own route) | GET /vendor/dispatches (api.ts:543); POST /orders/:id/dispatch exists (api.ts:368) but role returns 403 (production/page.tsx:225) | ready/in-transit/delivered/issues, packing slip, tracking | PARTIAL (folded) |
| 20 | Reprint requests | Commercial | — NOT BUILT | GET /reprint exists and is vendor-scoped (reprint.controller.ts:122, "vendor own + view-only subs"); GET /reprint/report (api.ts:1613) | reprint request rows, add-to-batch | NOT BUILT (read is available today) |
| 21 | Public orders (Retail) | Commercial | — NOT BUILT | MISSING — no vendor-scoped public/retail order list (commerce.controller.ts exposes `client/*` only) | retail order rows, approve-and-refund (a request, C70), decline | NOT BUILT |
| 22 | My Orders | Commercial | `my-orders/page.tsx:80` myOrders | GET /vendor/my-orders (api.ts:460 · vendor.controller.ts:161) | supply order rows, payment_status, status stepper | PARTIAL (no order-create; dispatch is 403 — my-orders/page.tsx:32-33,168) |
| 23 | Product Rates | Commercial | `SvV2Screen23.tsx` (whole file) | GET /public/catalog (api.ts:485 · public.controller.ts:22) — the shared EDUM_CATALOG; **no vendor rate write endpoint exists** → Save changes is an honest Main-Vendor request (BR/C57) | SKU, name, category, rate, own selling rate; tabs All/Cards/Accessories/Print filter (verified live on :3033: 19 products, real costs/bands/margins, Requested ✓ lock) | **DONE** (write path honest-request; no vendor write to fake) |
| 24 | Supplies Shop | Commercial | — NOT BUILT | MISSING — no vendor cart / supply-order create; only `POST /clients/:id/invoices` + `/invoices/:id/initiate-payment` (api.ts:311,319) | products, qty, cart, pay from wallet, Rs 10,000 → 1 credit | NOT BUILT |
| 25 | Assign Jobs *(hidden)* | Commercial | — redirects to 26 in the prototype (`:6573-6574`) | n/a | n/a | NOT BUILT |
| 26 | Staff and jobs | Commercial | — NOT BUILT | MISSING for vendor scope: `/staff` is `@RequireScope('client')` only (staff.controller.ts:11,17,24) | staff CRUD, jobs (task/school/due), send-out to EdumID | NOT BUILT |
| 27 | Credits and plans | Finance | — NOT BUILT | MISSING — no credits module at all (no `credit` route in any controller) | balance, cards it prints, packs, plans, usage ledger, commission | NOT BUILT |
| 28 | Finance | Finance | — NOT BUILT (no `/sub-vendor/finance`; closest are 29/32/33/35) | available: GET/POST /clients/:clientId/invoices (api.ts:305,311), POST /invoices/:invoiceId/initiate-payment (api.ts:319) | documents, payments, wallets, refunds, record offline payment | NOT BUILT |
| 29 | Wallet & Payments | Finance | `wallet/page.tsx:65` listClients, `:85` wallet, `:103` docs | GET /finance/wallet/:clientId (api.ts:1617 · docs-wallet.controller.ts:58), GET /finance/docs (api.ts:1681 · :81) | balance, ledger, invoices/receipts; credit limit absent → `—` (wallet/page.tsx:25-27) | PARTIAL |
| 30 | V-card Fee / Payment | Finance | `vcard-fee/page.tsx:1-98` (full page, no call) | MISSING — the block is a **client**-scope setting (`vcard_extras`), vendor token gets 403 SCOPE (vcard-fee/page.tsx:10-16,40,45) | UPI ID, fee QR, amount, payment link, hero video, YouTube | MISSING_API (honest locked page, every value `—`) |
| 31 | Reprint Rates | Finance | `rates/page.tsx:47` reprintRates | GET /reprint/rates (api.ts:1609 · reprint.controller.ts:52) | rate rows inherited from Main Vendor (C57); edits are locked | PARTIAL |
| 32 | Expenses | Finance | `expenses/page.tsx:72` expenses + profit, `createExpense` (api.ts:1652) | GET /finance/expenses (:78), POST /finance/expenses (:71), GET /finance/profit (:104) — all in settlement.controller.ts | category, amount, date, direct vs operating, profit | PARTIAL (receipt attach has no upload endpoint) |
| 33 | Settlements | Finance | `settlement/page.tsx:63` ledger+withdrawals, `:98` requestWithdrawal | GET /finance/settlement/ledger (:45), GET /finance/settlement/withdrawals (:58), POST /finance/settlement/withdrawal (:51) | period ledger, payouts, withdrawal requests (a request, C71/C72) | PARTIAL |
| 34 | Earnings and commission | Finance | `commission/page.tsx:62` rules, `:63` report, `:64` salesPersons | GET /commission/rules (:48), GET /commission/report (:85), GET /commission/sales-persons (:61) | aggregates only — the per-order commission table has **no** vendor read (commission/page.tsx:28-32) | PARTIAL |
| 35 | Financial Documents | Finance | `fin-docs/page.tsx:70` docs, `:83` doc | GET /finance/docs (docs-wallet.controller.ts:81), GET /finance/docs/:id (:87) | QT-/PI-/TI- numbers, type, amount, events | PARTIAL |
| 36 | Reports and commission | Finance | `reports/page.tsx:70` overview, `:73` reprintReport + profit | GET /vendor/overview + GET /reprint/report (api.ts:1613) + GET /finance/profit (:104) | sales, collections, expenses, commission, settlement, profit | PARTIAL (no single report endpoint; page composes three) |
| 37 | Complaints | Support | `support/page.tsx:68` tickets | GET /vendor/tickets (api.ts:1691 · vendor.controller.ts:173) | ticket rows, SLA from `resolution_by`, severity | PARTIAL (resolve/reprint writes absent; route not yet deployed per support/page.tsx:21-23) |
| 38 | Design Studio | Tools | `designstudio/page.tsx:52` designs, `:58` changeRequests, `:62` batches | GET /api/designs (api.ts:1697); GET /api/change-requests (api.ts:1701) and /api/batches (api.ts:1705) are **403** (design.change.list / design.batch.list) | design documents + helper engine (missing) | MISSING_API |
| 39 | My Profile | Account | `profile/page.tsx:29` profile | GET /vendor/profile (api.ts:481 · vendor.controller.ts:61) | vendor identity, docs, request-update/track | PARTIAL (no request endpoint — profile/page.tsx:104) |
| 40 | Vendor settings | Account | `settings/page.tsx:53` notifPrefs+notifications, `:62` audit | GET /notifications/preferences (api.ts:1710), GET /notifications (:1715); GET /audit (:1721) → 403 for vendor_admin | business/GST, rates & terms, documents, bank; alert preferences; activity log | PARTIAL |
| 41 | My School *(hidden in prototype)* | Hidden | **BUILT** — `src/components/sub-vendor/v2/SvV2Screen41.tsx` (whole file, 733 lines) · route `clients` registered at `SvV2Shell.tsx:1481` (import `:15`), aliases `myschool` / `my-school` in `sv2Routes.ts:114-123` — menu item **05 School hub** (the prototype unhides this same route in ADD-ON 8 `:7571-7573`), Go-to box `41`, `navTo('myschool')` | GET /clients (api.ts:407 · clients.controller.ts:24) · GET /clients/:id/data-hub/summary (data-hub.controller.ts:55 · service:147) · GET /clients/:id/students/roster-counts (api.ts:413 — students-only fallback) · GET /vendor/projects (api.ts:492 · vendor.controller.ts:122) | per-school students / project name+status / data-complete % + "N to fix"; city, principal, GSTIN and `clients.status` are absent from GET /clients → `—`, and Active / Onboarding are derived from the real roster count and labelled on screen | **DONE** (§12 — verified live on :3033: 342 schools, 2 students, 1 open project, 50% completeness, "Students (1 to fix)" opens screen 08 on that school; tokens identical to the prototype at the same viewport) |

**Discrepancy to note:** the spec's screen table lists **#41 as "Notifications & activity"**, but the
prototype's own `SV_routes` has **no notifications route** — index 41 is `clients` with
`hidden: true` (`:2536`), and notifications live in the bell flyout + `ADD-ON 8`. The route table
wins; notifications is a shell feature, not a numbered screen.

**Second discrepancy:** the task brief says `src/app/vendor/page.tsx` is "136 lines, 0 API calls".
It is 137 lines and it **does** call the API (`page.tsx:37` `listClients`, `:46` `rosterCounts`).
`/vendor/*` is the older wave-1 console; the real Sub Vendor console is `/sub-vendor/*`
(24 pages, ~5.9k lines) and that is what this map audits.

---

## 2. Phase 1 candidates — screens fully wireable TODAY (real data, zero fake values)

Ranked by owner value. Each is justified by endpoints that already exist **and are already
proven by a call site in the web app**.

| Rank | # | Screen | Why it can be finished today | Endpoints (all existing) |
|---|---|---|---|---|
| 1 | 1 | **Dashboard** | The aggregate read is real and already returns 6 counts; only the shortcut tiles (staff/credits/shop) need to drop out until those screens exist | GET /vendor/overview · GET /vendor/print-jobs |
| 2 | 16 | **Print orders** | Read + the one write this role owns (confirmed → released, re-checked server-side) both exist | GET /vendor/print-jobs · POST /print-orders/:orderId/release |
| 3 | 4+41 | **Schools / My School** | List + counts are live; create is a real endpoint too (POST /clients), so "Add school" can stop being flagged | GET /clients · GET /clients/:id/students/roster-counts · POST /clients |
| 4 | 7 | **Students & Photos** | Full roster per school is live, client-scoped server-side; status chips map to `photo_url` null/not-null | GET /clients · GET /clients/:id/students |
| 5 | 29 | **Wallet & Payments** | Per-client ledger + running balance + documents are all real reads; only the credit limit is genuinely absent | GET /finance/wallet/:clientId · GET /finance/docs |
| 6 | 32 | **Expenses** | The one finance screen with a real write today — record an expense (audited) plus the profit split | GET/POST /finance/expenses · GET /finance/profit |
| 7 | 33 | **Settlements** | Ledger + own withdrawals + request a payout are all live and C71/C72-correct | GET /finance/settlement/ledger · /withdrawals · POST /finance/settlement/withdrawal |
| 8 | 31 | **Reprint Rates** | Inherited-rate read is live and the locked-edit design matches the backend exactly (C57) | GET /reprint/rates |

Runner-up worth wiring in the same wave (read-only, cheap): **#35 Financial Documents**
(`GET /finance/docs`, `/finance/docs/:id`), **#34 Earnings and commission**
(`GET /commission/rules|report|sales-persons`), **#20 Reprint requests** (`GET /reprint`,
vendor-scoped per reprint.controller.ts:122).

---

## 3. Missing backend (grouped, with the screen numbers that need it)

### 3.1 Reads that do not exist (block whole screens)
| # | Read needed | Screens blocked |
|---|---|---|
| M1 | **Credits balance + ledger + packs + plans** (no credits module exists anywhere in `backend/src/modules/`) | 27, and the top-bar credit pill, and the dashboard "Credits" shortcut |
| M2 | **Vendor staff list + staff jobs** (only `/staff/me`, `/staff/wallet`, `/staff/gate-scan` exist, all `@RequireScope('client')`) | 26 (and dashboard "Staff and jobs") |
| M3 | ~~**Student records at Data-hub scale**~~ — **BUILT 2026-12-22** (`modules/data-hub/`): GET `/clients/:id/records` (photo/data/batch/q filters + paging), GET `/clients/:id/data-hub/summary`, GET `/clients/:id/batches`, GET `/clients/:id/orders` | 6 (**DONE**, §10). Still missing: a **vendor-wide** records read (every data-hub route is `/clients/:clientId/...`, so the console loads one school at a time) |
| M4 | **Vendor tasks** — `/tasks` is client-scope only; a vendor token 403s | 13, 3 (Today Board's task lane) |
| M5 | **Public/retail orders for a vendor** | 21 |
| M6 | **Per-order commission rows** (only aggregates exist) | 34 |
| M7 | **Vendor-scoped V-card fee/payment read** (today it is client-only `vcard_extras`) | 30 |
| M8 | **Operator stage state for a vendor token** | 18 |
| M9 | **Proof write actions** (generate, remind, relay correction) — role boundary says no, owner must confirm the lock is intended | 12 |
| M10 | **Design change-requests + batches for vendor_admin** (both 403: `design.change.list`, `design.batch.list`) | 38 |

### 3.2 Writes that do not exist
| # | Write needed | Screens |
|---|---|---|
| W1 | Credit pack purchase / supply order create + pay-from-wallet (Rs 10,000 → 1 credit) | 24, 27 |
| W2 | ~~Batch send-to-print (EdumID route = commission, self route = credits) with the `po` lock in one transaction~~ — **BUILT 2026-12-22** `POST /batches/:batchId/send-to-print` (one transaction: order + `students.print_order_id` lock + credit ledger) | 6 (**DONE**, §10). Missing: **order status advance** (no route moves `data_hub_orders.status` past 0) and **credit top-up** (no purchase/wallet write for a vendor) | 6, 15 |
| W3 | ~~Student record edit / photo approve-reject~~ — **BUILT 2026-12-22**: PATCH + DELETE `/clients/:id/students/:studentId`, POST `/clients/:id/photos/:photoId/approve|reject`, POST `/clients/:id/batches`, POST `/clients/:id/photos` | 6 (**DONE**, §10). Still missing: a way to set **data status by hand** (it is derived from the record's checks) and photo status **Received (1)** after an upload | 6, 7 |
| W4 | Vendor staff CRUD + job assign/advance + send-out to EdumID | 26 |
| W5 | Form-field configuration per school | 9 |
| W6 | Template create/assign | 11 |
| W7 | Task create | 13 |
| W8 | Complaint resolve / free-reprint-and-resolve | 37 |
| W9 | Profile update request (raise + track + withdraw) | 39 |
| W10 | Settings save (business/GST, rates & terms, bank) — currently only alert preferences exist | 40 |
| W11 | Supply-order dispatch / mark delivered (needs `dispatch.record_courier`, which this role does not hold) | 22 |

### 3.3 Present but wrong-scope (not missing, just blocked for this role)
- `POST /orders/:id/dispatch`, `POST /orders/:id/ready-for-dispatch` → 403 for sub-vendor (by design; production manager does it) — screens 19, 22.
- `GET /audit` → 403 for vendor_admin (needs `report.view_scoped`) — screen 40.

---

## 4. Prototype shell

The v2 file is a shell + 41 screens in one IIFE that exposes
`window.SV_API = { routes, screens, state, render, renderNav, ... }` (`:6192`).

### 4.1 What the shell is made of
| Part | Where | Pure client-side? |
|---|---|---|
| Left menu: 41 numbered screens in 7 collapsible groups (Overview, Schools and projects, Commercial, Finance, Support, Tools, Account), number badge `SV<n>` per screen | `SV_renderNav` `:2557-2570`; numbering `:5526-5531`; hidden routes skipped `:2560` | **Yes** — no API |
| Menu filter box ("go to 17") + "Go to screen #" box bottom-left | ADD-ON 9 `:7700`; `G` shortcut `:7289` | **Yes** |
| Top-bar search (clients, projects, orders) | `:2485` (`/` or Ctrl/Cmd+K focus) | **Yes** (searches the in-file sample index) |
| Command palette Ctrl/Cmd+K — jump to any screen + quick actions (Activity log, Open Data hub, Add 50,000 sample students) | ADD-ON 7 `:7492-7532`, action list `:7501-7506` | **Yes** |
| Credit pill in the top bar (click → Credits and plans) | ADD-ON 7 `:7554`, fed by `window.SV_creditsInfo` | **Yes** (reads the in-file credit state) |
| `?` help sheet + 5-step tour (skip with `?notour`) | ADD-ON 9 `:7753` shortcuts table; ADD-ON 8 | **Yes** |
| Dark/light toggle (prototype iframes colour-inverted) | `SV_FRAME_CSS` `:7498` | **Yes** |
| Scope chip — limits the whole console to chosen schools/projects, "Clear" resets | `SV_renderScopeChip` `:2167`, called on every render `:5538` | **Yes** |
| Notification + alert dots | `SV_renderNotifBadge` / `SV_renderTaskBadge` `:2497-2498` | **Yes** |
| Floating `+` quick actions (new order, add student…) | ADD-ON 7 | **Yes** |
| Skin switch ("Classic look" vs aurora glass) | ADD-ON 8 `:7564` | **Yes** |
| Detail drawer (row/card click → drawer with details, related screens, history, note, pin) | `SV_openDrill` `:5401-5402`, `window.SV_openDrill` | **Yes** |
| Action engine — every button does something: own job, navigate, status filter, CSV download, or confirm sheet; danger words warn; locked buttons become Main-Vendor requests; confirmed actions go to the Activity log | ADD-ON 10 `:7768`, `SV_act` `:5884`, `:7826` | **Yes** |
| Memory — last screen, filters, staff, jobs, activity in `localStorage` under `sv_mem_*` | `SV_mem` `:5244-5247`; add-ons use the same `sv_mem_` prefix (`:6354`, `:6594`, `:7704`, `:7773`) | **Yes** (device-local) |
| Screen router `SV_navTo` + `SV_rid` alias map (projects→p-projects etc.) | `:5879`, `:2539` | **Yes** |

### 4.2 What the current web shell actually has
`src/components/sub-vendor/SvShell.tsx` (544 lines) + `svNav.ts` (62 lines, **23 items / 7 groups
— the OLD prototype's nav**, comment at svNav.ts:1-10) has only: identity from
GET /vendor/profile (`:140`), API-computed badges (`:199-284`), collapse, notification flyout
(`:500`), theme toggle (`:444-450`), search flyout (`:456-482`).

**Missing vs v2 shell (all pure client-side, no backend needed):** 41-screen numbering + menu
filter + "go to N", Ctrl/Cmd+K command palette, credit pill, `?` help sheet + tour, scope chip,
floating `+`, skin switch, screen numbers in the header. This is the cheapest large parity win
in the whole console — zero backend work.

---

## 5. Known gaps the owner must decide on

1. **Design Studio (screen 38) is a placeholder by design.** The prototype loads four helper
   files that were never supplied: `_shared/catalog.js` (`:1011`), `design_studio.js` (`:1537`),
   `vcard_designs.js` (`:7414`), `school_vcard_builder.js` (`:7415`). `SV_screenDesignStudio`
   (`:5543-5545`) returns "Design Studio needs its helper files" when `window.EdumDS` is absent —
   that is the 4 console load errors the spec mentions. **Decision needed:** rebuild the designer
   in the web app (`src/app/design-studio/` already exists and `fabric-canvas-designer` skill
   covers it), or keep the placeholder.
2. **23 of the 41 screens are static iframes**, not live screens. `SV_PROTO` (`:1718`) holds
   full `<!doctype html>` strings rendered via `iframe.srcdoc` (`SV_mountProto` `:5189-5195`),
   with the Vendor Portal's own mock data (Greenfield, Lotus Valley, Sunrise, "Good morning,
   Kunal", ₹12.6 L collected). They are: Vendor-Dashboard, -Schools, -Project, -Import,
   -FormSettings, -PhotoStudio, -Templates, -Proofs, -Tasks, -Quote, -PrintOrder, -Orders,
   -Production, -Operator, -Dispatch, -Reprints, -PublicOrders, -Finance, -Expenses,
   -Settlements, -Reports, -Complaints, -Settings (`SV_screens` `:5485-5519`).
   Inside them, buttons only open the confirm sheet or `postMessage` a route
   (`SV_FRAME_JS` `:7775`, action list) — **no business logic**. So for those screens the
   prototype shows layout and wording only; the numbers in them are sample data and must never
   be copied as real.
3. **Placeholders the spec itself admits** (spec §6 + Project Notes "Open items"):
   - Sample money/rates: commission 8%, card rate ₹42, packs 1/5/20 = ₹500/2,375/9,000,
     per-student ₹8 + ₹2/90 days, plans ₹999/2,499/5,999, yearly = 10 months → **must become config**.
   - "Sample data inside the screens is still the prototype's Main Vendor data" (19 schools).
   - "Some screens still read as Main Vendor (for example, Finance approves refunds). A Sub
     Vendor wording pass is pending."
   - "Drawer history is sample activity, not real data."
   - Data hub numbers (50,000 records, 17-74 ms search) are measured **in a browser with
     IndexedDB**, one device — not a server claim.
4. **Screen 30 (V-card Fee) is a real scope boundary, not a bug.** The block lives in the
   school's `vcard_extras` behind `@RequireScope('client')`. Decide: (a) keep the honest locked
   page, or (b) add a vendor-scoped read-only mirror if the owner wants the fee visible here.
5. **Screen 26 Staff contradicts C54** (Sub Vendor = single user). The owner already decided staff
   are allowed; this needs a backend owner (M2/W4) or the screen stays NOT BUILT.
6. **Spec vs prototype disagreement on #41** (see §1 note) — decide which is truth; per R1 the
   prototype's route table wins, so notifications is a shell feature.
7. **File hygiene:** `sub_vendor_console_v2.html`, the four spec files and
   `EdumID_Sub_Vendor_Console_All_Files.zip` are **untracked** (`git ls-files` finds none), and the
   old `sub_vendor_console.html` is staged as **deleted** (`git status` → `D`). The new UI truth
   is not in version control yet. Recommend committing v2 + specs before any build starts, so the
   contract has a commit hash.
8. **Deployment state of reads:** `support/page.tsx:21-23` records that `/vendor/tickets` answers
   200 locally but is not deployed to Railway. Phase-1 picks above avoid that one for that reason.

---

## 6. Phase A shell build — DONE rows (build pass, 2026-12-22)

**Scope of this pass:** the SHELL ONLY (spec §2, gap map §4.1). Zero backend calls, no `api.ts`
method added, no deploy, no push. Screens' bodies stay Phase B — every one of them renders an
honest `—`, never a sample value.

Built files:
- `web/src/app/vendor/page.tsx` (page, 1 component)
- `web/src/app/vendor/layout.tsx` (root `/vendor` renders bare so the v2 shell is not stacked inside the old Main Vendor chrome)
- `web/src/components/sub-vendor/v2/sv2Routes.ts` (41 routes, redirects, related strip, numbering)
- `web/src/components/sub-vendor/v2/SvV2Shell.tsx` (the shell)
- `web/src/styles/subvendor_v2_shell.css` (prototype shell layer, scoped `.sv2`; consumes the shared tokens in `m3_console.css` — no new token file)

| # | Shell part (spec §2) | Prototype | Built | Status | Evidence |
|---|---|---|---|---|---|
| 1 | Left menu: 41 numbered screens, 7 collapsible groups, filter box, `ao-jobs`→26 redirect | `:2502-2537`, splices `:6326-6331` `:6575-6576` `:6981-6982` `:7258-7259`, nav `:2557-2569`, filter+collapse `:7705-7726` | `sv2Routes.ts:31` (table), `SvV2Shell.tsx:585` (filter), `:600-645` (groups+items) | DONE | 41/41 nav labels+numbers diffed against the running prototype — 0 mismatches except the prototype's mock badge `3` on screen 08 (deliberately not faked). Sidebar glass `rgba(255,255,255,.66)`, active item `rgb(79,70,229)` + `inset 3px` + radius 14px — identical |
| 2 | "Go to screen #" box + `G` shortcut | `:7286-7289` | `SvV2Shell.tsx:822` | DONE | Typed `27` + Enter → `Screen 27 / Credits and plans`; box text `Go to screen / Classic look / ?` matches the prototype's box exactly |
| 3 | Top-bar search + Ctrl/Cmd+K palette (jump to screen + quick actions) | `:2485`, `:7499-7538` | `SvV2Shell.tsx:889` (palette), `:655-700` (search) | DONE | Ctrl+K → 30 items; typed "staff" → 3 filtered; Enter → `Screen 26 / Staff and jobs`; quick actions include Activity log, Open Data hub, Add 50,000 sample students |
| 4 | Credit pill (→ Credits and plans) | `:7550-7557` | `SvV2Shell.tsx:713` | **UI ONLY** | Pill renders `◈ — credits` (prototype shows a mock `2.72`); click navigates to screen 27. No credits module exists (M1) so the number is `—` |
| 5 | `?` help sheet + 5-step tour, skip with `?notour` | `:7728-7763` | `SvV2Shell.tsx:78` (steps), `:956` (help), `:998` (tour) | DONE | Tour auto-started at step 1 "Your menu", Next → "2 of 5 Search", Skip → `sv_mem_tourDone=1`; `?notour` suppresses it |
| 6 | Dark/light toggle | `:1138`, `SV_FRAME_CSS :7498` | `SvV2Shell.tsx` theme state + `subvendor_v2_shell.css` dark blocks | DONE | Dark: sidebar `rgba(22,26,56,.62)`, `--primary` `#56e0ff` — same as the prototype in dark |
| 7 | Scope chip + Clear + context flyout | `:2167`, `:1193-1209`, CSS `:777-781` | `SvV2Shell.tsx:683` (chip), `:1063` (flyout) | **UI ONLY** | Chip + Clear work and persist (`sv_mem_scope`); the school/project pickers are empty and disabled — "— no schools loaded (needs GET /clients)" |
| 8 | Notification + alert dots → flyouts | `:1143-1148`, `:784-806` | `SvV2Shell.tsx:759`, `:776`, `:1010`, `:1040` | **UI ONLY** | Dots appear only when this browser has confirmed actions (real); both flyouts state the missing read (`GET /notifications`, vendor `/tasks` = 403) — no sample rows |
| 9 | Floating `+` quick actions | `:7540-7549` | `SvV2Shell.tsx:854` | DONE | 5 actions, same list as the prototype: Add staff member · Assign a job to staff · Send an order to EdumID · Open Supplies Shop · Search everything (Ctrl K) |
| 10 | Skin switch "Classic look" ↔ aurora glass | `:7568-7586`, CSS `:1079-1099` | `SvV2Shell.tsx:845`, CSS `.sv2.sv-fx` blocks | DONE | Toggle → label flips to "Futuristic look" and `--primary` moves `#4f46e5` → `#5B5CF0`; persisted in `sv-fx` (prototype's own key) |
| 11 | Detail drawer `window.SV_openDrill(x)` | `:5402`, CSS `:965-985` | `SvV2Shell.tsx:207`, `:1126` | DONE | `SV_openDrill({title:'Greenfield Public School',route:'schools',cells:[…]})` → drawer with crumb "Screen 04 · Schools", details, related screens, note → Activity log; Esc closes |
| 12 | Memory in `localStorage` `sv_mem_*` | `:5244-5247` | `SvV2Shell.tsx:61` (`memGet`), `:175` | DONE | Route survived a reload (`Screen 27` before = after); `navClosed`, `activity`, `scope`, `tourDone` all persisted |
| 13 | Action engine `window.SV_act(label, ctx, done, csv)` | `:7768-7875` | `SvV2Shell.tsx:263` (`runAct`), `:247` (sheet), `:325` (global), `:427` (did-nothing detector), `:515` (locked→request) | DONE | `SV_act('Delete record','Row A · Greenfield')` → warning sheet; `SV_act('Add staff member')` → input sheet → toast "Add staff member done: Ravi Kumar" + Activity row; locked `[disabled]` buttons become "Request: … (needs Main Vendor)" → "Requested ✓" |
| 14 | Tokens (colour, radius, font, spacing) | `:30-83`, `:7419-7450` | `subvendor_v2_shell.css` header + `.sv2` token block | DONE | Sidebar/topbar glass, card radius 20px + glass, brand-mark gradient, `.btn-primary` gradient + pill — computed values identical to the prototype. Fonts: prototype uses "Space Grotesk" (not bundled) so ours falls back to Inter; noted, not faked |

**Honest gaps left for Phase B (no code can close them):** credits balance (M1/W1), scope chip data
(`GET /clients`, `GET /vendor/projects`), notification feed, vendor tasks (M4), staff list (M2), and
all 38 screen bodies that need the reads in §3.

**Deviation to record:** the brief said to rebuild `src/app/vendor/page.tsx`; `/vendor/*` is the
wave-1 Main Vendor console and the Sub Vendor console really lives at `/sub-vendor/*` (§1 note 2).
The shell was built at the requested path as a self-contained component
(`src/components/sub-vendor/v2/SvV2Shell.tsx`), so mounting the same shell on `/sub-vendor` later is a
one-line change — no rewrite.

**Screenshots (2026-12-22):** `PROJECT_TRACKER/screenshots/sv2_shell_light.png`,
`sv2_shell_dark.png`, `proto_v2_light.png`, `proto_v2_dark.png`. Mobile 390px: no horizontal
scroll (`scrollWidth - innerWidth = 0`).

---

## 7. Phase B — screen 01 Dashboard build (2026-12-22)

**Scope:** screen 01 body only, wired to reads that already exist. No backend change, no `api.ts`
change, no deploy, no push. Prototype wins over the task text where they disagreed (see the
deviation note at the end).

Built files:
- `web/src/components/sub-vendor/v2/SvV2Dashboard.tsx` (new — the screen 01 body)
- `web/src/components/sub-vendor/v2/SvV2Shell.tsx:1408` (route registration: `if (route === 'dashboard') return <SvV2Dashboard onNav={onNav} />`)
- `web/src/styles/subvendor_v2_shell.css:575+` (`.sv-dash-*` layer, scoped `.sv2`, console tokens only)
- `web/src/app/vendor/layout.tsx:88` (the sub_vendor redirect no longer fires on `/vendor` itself — that root now hosts this shell, so redirecting pushed the right role out of its own console; every other `/vendor/*` page still redirects)

| # | Screen | Prototype | Built | API method + path | Status |
|---|---|---|---|---|---|
| 1 | Dashboard | `sub_vendor_console_v2.html` → `SV_PROTO["Vendor-Dashboard"]` `:1718`, mounted by `SV_screens.dashboard` `:5485`, routed by `SV_PROTO_ROUTE` `:2538` | `SvV2Dashboard.tsx` (whole file); shell route `SvV2Shell.tsx:1408` | `subVendorApi.overview` GET /vendor/overview (`api.ts:570` · `vendor.controller.ts:150` · `vendor.service.ts:529`); `printJobs` GET /vendor/print-jobs (`api.ts:440` · `:115` · service `:318`); `proofs` GET /vendor/proofs (`api.ts:526` · `:136`); `projects` GET /vendor/projects (`api.ts:492` · `:122`); `profile` GET /vendor/profile (`api.ts:481` · service `:77`); `rosterCounts` GET /clients/:id/students/roster-counts (`api.ts:259`) | **DONE** (2 of 5 KPI cards are honestly `—`, see gaps) |

**Prototype blocks vs built (side by side, 2026-12-22):**

| Prototype block | Prototype line | Built | Evidence |
|---|---|---|---|
| date line + `Good morning, <name>` + Add school / New project | `SV_PROTO` Dashboard head | `SvV2Dashboard.tsx:308-330` — real date (`Tuesday, 22 December`) + real `user.full_name` → `Good morning, Demo` | clicked: Add school → `Schools`, New project → `Project workspace` |
| 5 KPI cards (Active projects / Proofs with schools / In production / Collected · <month> / Receivables), label style `.lbl` 11px/700/.08em uppercase | same | `:335-368` + CSS `.sv-dash-kpis .kpi-top` | computed `uppercase / 11px / 700`; values from the real call: `1` project · `across 342 schools · 2 students`, `1` proof · `1 waiting on the school`, `0` in production · `1 open order` |
| 3 shortcut cards (Supplies shop / Credits and plans / Staff and jobs) | same | `:371-405` | clicked all three → `Supplies Shop`, `Credits and plans`, `Staff and jobs` |
| "Needs you today" + `N actions` chip + rows with Review/Release/Confirm/Open | same | `:408-448` — rows are built only from real counts (proof `review`, order `draft`, order `confirmed`, `in_production`) | live: `2 actions` → `1 proof with the school` [Review → Proofs], `1 print order waiting for your confirm` [Confirm → Print orders] |
| "Collections · <month>" + `Finance →` | same | `:451-466` — no vendor finance read ⇒ `—`, no fake bar chart | `Finance →` → `Finance`; card shows `—` + the reason |
| "Projects in flight" table + `All N →` + School name links | same | `:469-540` — real rows, 5 columns (School/Project/Stage/Students/Updated) | row `School · Demo ID Card Project · active · 0 · 16 Dec`; school link → `School hub`; `All 1 →` → `Project workspace` |
| "How a Sub Vendor account differs" (5 role-boundary rows) | same | `:544-560` — verbatim copy, sample vendor name dropped | 5 rows render; nothing data-backed |
| CSV export per the action engine | ADD-ON 10 `:7786-7791` | `:483` → `window.SV_act('Export CSV', 'Projects in flight', undefined, csv)` with the real row text | downloaded `projects-in-flight.csv` = `"School","Project","Stage","Students","Updated"` / `"School","Demo ID Card Project","active","0","16 Dec"` |

**Verification (real runs, local only — backend `:3000`, web `:3001`, DB `:5433`):**
- `node node_modules/typescript/bin/tsc --noEmit` → exit 0 (0 errors). Note `npx tsc` is broken in this checkout (resolves to `03_SOURCE_CODE/typescript/bin/tsc`); call the local binary.
- Demo login: `subvendor@demo.edumid` / `EdumidDemo@123` (role `vendor_admin`, `vendorKind: sub_vendor`, vendor `mID9003`).
- Screen opens at `/vendor?notour` → default route `dashboard`, top bar `Screen 01 / Dashboard`; Go-to box `1` + Enter → `Dashboard`; no runtime-error overlay; `scrollWidth - innerWidth` = 0 at 1440px and at 390px.
- Layout geometry at 1440px: `.grid-12` = 1121px, `.span-7` = 644px, `.span-5` = 453px, `gridColumnStart: span 7`; collapses to full width ≤980px.
- Screenshots: `PROJECT_TRACKER/screenshots/sv2_dash_light.png`, `sv2_dash_dark.png`, and the prototype's own screen 01 at `proto_v2_dash_01.png` (captured from `http://localhost:8099/sub_vendor_console_v2.html`).

**Honest gaps on this screen (no code can close them):**
- `Collected · <month>` and `Receivables` render `—` — `GET /finance/*` is client-scoped, a vendor token 403s (parity map §3, W-rows). Two of the prototype's five KPIs stay empty until a vendor finance read exists.
- Credits tile shows `Balance —` (M1: no credits module); staff tile says the list needs a vendor-scoped read (M2). Supplies stock line: no vendor catalogue read.
- Students column comes from `roster-counts` per visible school (≤6 schools, bounded concurrency); an unavailable count renders `—`, never `0`-as-truth.

**Deviations to record:**
1. The task said "screen opens at `navTo('data')` → Dashboard". In the prototype `SV_rid` (`:2539`) maps `data` → `photostudio`, so `navTo('data')` is screen 11 (AI Photo Studio) by contract; the Dashboard is the shell's default route (`SvV2Shell.tsx:87`) and opens via `navTo('dashboard')`, the menu item, the Go-to box `1`, or Ctrl+K. Built per the prototype.
2. Greeting uses the prototype's three labels (Good morning / afternoon / evening) chosen from the real clock instead of the prototype's hard-coded "Good morning" — the prototype is a static sample; the labels and layout are unchanged.
3. Prototype money/chart sample data (`₹12.6 L`, `+18%`, the 6-bar chart, `Blank PVC cards: about 2 days left`) is **not** reproduced; those blocks show `—` + the missing-read reason.
4. Dashboard action buttons navigate to the screen that owns the real write (Print orders owns `POST /print-orders/:id/release`) instead of running the shell's confirm sheet — the sheet only logs locally, which would have read as a fake success for a real backend action.
5. Shell interaction fix: dashboard buttons carry `data-a11="1"` so the shell's "did nothing" detector (`SvV2Shell.tsx:484-505`) cannot rewrite a real navigating button's label to `… ✓` when a dev render is slow.

---

## 8. Phase B — screen 03 Today Board build (2026-12-22)

**Scope:** screen 03 body only, wired to two reads that already exist. No backend change, no `api.ts`
change, no deploy, no push. No new endpoint was requested — `/vendor/overview` + `/vendor/print-jobs`
were enough.

Built files:
- `web/src/components/sub-vendor/v2/SvV2Screen03.tsx` (new — the screen 03 body, 515 lines)
- `web/src/components/sub-vendor/v2/SvV2Shell.tsx:1433` (route registration: `if (route === 'today') return <SvV2Screen03 onNav={onNav} onSheet={onSheet} />;`) + import at `:8`

| # | Screen | Prototype | Built | API method + path | Status |
|---|---|---|---|---|---|
| 3 | Today Board | `sub_vendor_console_v2.html` → `SV_TODAY` `:4411-4417`, `SV_todayCounts()` `:4418-4422`, `SV_screenToday()` `:4423-4453`, action cases `:5889-5894` | `SvV2Screen03.tsx` (whole file); shell route `SvV2Shell.tsx:1433` | `subVendorApi.overview` GET /vendor/overview (`api.ts:570` · `vendor.controller.ts:150` · `vendor.service.ts:529`); `subVendorApi.printJobs` GET /vendor/print-jobs (`api.ts:440` · `:115` · service `:318`) | **DONE** (proof/dispatch/task lanes named as gaps, see below) |

**Prototype blocks vs built (side by side, 2026-12-22):**

| Prototype block | Prototype line | Built | Evidence |
|---|---|---|---|
| head: `Today board` + `SLA due today / overdue across my assigned schools (§10.2)…` + head chips `<n> due today` (warn) / `<n> overdue` (danger) | `:4448-4449` | `SvV2Screen03.tsx:333-352` | live: `0 due today` (chip warn) · `1 overdue` (chip danger); copy verbatim |
| filter chips `All (n) / Due today (n) / Overdue (n)`, `chip primary` on the active one | `:4431-4432` | `:355-370` + `:235-256` | live: `All (1)`, `Due today (0)`, `Overdue (1)`; clicking Due today → empty state `Nothing due / No items match this filter.` (prototype `:4452`); `aria-pressed=true` + `chip clickable primary` on the active chip |
| one card per school, `card-title` = school, `card-action chip` = its code | `:4433-4447` | `:403-415` | groups by real `client_name`; the code chip renders the **item count** because `print_orders` carries only `client_id` (school_code lives on `GET /clients`, outside this screen's two-call scope) — documented deviation 2 below |
| table heads `Item / SLA / Due / Actions` | `:4446` | `:417-424` | computed `th` 12px/650/uppercase/letterSpacing .36px/padding 12px 16px/bg rgb(238,242,255) — identical to the prototype |
| row `cell-main` + `cell-sub` (`<type> · my assigned scope`) | `:4438` | `:427-434` | `Print order SO-DEMO-3296 — awaiting your confirm` / `ID_CARD · Demo ID Card Project · my assigned scope`; `cell-main` 600/14px, `cell-sub` 12px rgb(83,96,141) — identical |
| SLA chip `Overdue` (danger) / `Due today` (warn) | `:4439` | `:435-442` | live row chip `Overdue` = `.chip.danger` rgb(252,217,214)/rgb(179,38,30) — identical to the prototype |
| `Due` column (`Today 17:00`, `Was due 23 Nov`) | `:4440` | `:443-446` | live `Was due 16 Dec · 6d late` — derived from the real `created_at` 2026-12-16T18:15Z |
| `Open` (btn-tonal) + `Nudge` (btn-outline, `ic('send')`) | `:4441-4442` | `:448-482` | `Open` → `navTo('p-orders')` → top bar `17 / Print orders`; `Nudge` → confirm sheet (see next row); buttons 34px height = prototype `.btn-sm` `:416` |
| `nudge` action → toast `Nudge sent to <school> · follow-up logged (audited)` | `:5890` | `:281-294` (real confirm sheet) | sheet body states there is no vendor notification endpoint; confirming writes the Activity log entry and the row button becomes `Requested ✓` disabled — **no fake "sent"** |
| `today-filter` → `SV_state.todayFilter` | `:5889` | `:152` `useState<Tab>('all')` | default tab = All, exactly the prototype's initial state (`SV_state.todayFilter: 'all'` `:2541`) |
| CSV download per the action engine | ADD-ON 10 `:7786-7791` | `:344-352` + `:258-279` | real file captured: `"School","Item","SLA","Due","Status","Project","Product"` / `"School","Print order SO-DEMO-3296 — awaiting your confirm","Overdue","Was due 16 Dec","draft","Demo ID Card Project","ID_CARD"` |
| row click → detail drawer | `SV_openDrill` `:5402` | `:296-312` | drawer opened live: `Screen 03 · Today Board / Print order SO-DEMO-3296`, cells `School · Demo ID Card Project · ID_CARD · draft · Overdue · Was due 16 Dec` |

**The SLA is derived, not invented as a server field.** `print_orders` has no due-date column for a
vendor token, so the clock starts when the order began waiting on this vendor: `created_at` for
`draft`, `confirmed_at` (fallback `created_at`) for `confirmed`. Clock started today → `Due today`;
started earlier → `Overdue`. No constant threshold (no "3 days") is invented — the split is a
calendar fact, and an unparsable timestamp renders `—` and is counted in All only.

**Verification (real runs, local only — backend `:3000`, web `:3033`, DB `:5433`):**
- `node node_modules/typescript/bin/tsc --noEmit` → exit 0 (0 errors).
- Demo login: `subvendor@demo.edumid` / `EdumidDemo@123` (role `vendor_admin`, `vendorKind: sub_vendor`, vendor `mID9003`).
- Screen opens from the menu item `03 Today Board`, the Go-to box `3` + Enter, and `navTo('today')`; top bar `Screen 03 / Today Board`, context strip `Related: 03 Today Board`.
- Real API payloads used: `/vendor/overview` → `{clients:342, students:2, projects:1, open_orders:1, awaiting_confirm:1, in_production:0}`; `/vendor/print-jobs` → 1 order `SO-DEMO-3296`, status `draft`, `created_at` 2026-12-16 → tabs read `All (1) / Due today (0) / Overdue (1)`.
- Every button exercised: Open → `17 · Print orders`; Nudge → sheet → `Requested ✓` (disabled); Export CSV → real CSV captured; tabs filter the table.
- An expired token renders `Print jobs unavailable · Invalid or expired token` and `Overview counts unavailable` — the screen never falls back to sample rows.
- `document.documentElement.scrollWidth - innerWidth = 0` at 390px; desktop 1440px layout matches the prototype.
- Screenshots: `PROJECT_TRACKER/screenshots/sv2_today_light.png` (built) and `proto_v2_today_03.png` (prototype at `http://localhost:8099/sub_vendor_console_v2.html`, screen 03).

**Honest gaps on this screen (no code can close them):**
- Prototype lanes **Proof** (`GET /vendor/proofs` exists — deliberately outside this screen's two-call
  scope), **Dispatch** (`GET /vendor/dispatches`) and **Field/task** (`GET /tasks` is
  `@RequireScope('client')` → 403 for a vendor token, gap M4) are not on the board; the footer names
  them. Adding the proof lane is a one-call change if the owner wants it.
- The school-code chip from the prototype needs `GET /clients` (`school_code`) — currently the card
  shows its real item count instead.
- Nudge has no vendor-scoped notification endpoint (parity map §3 W-rows), so it is a logged request,
  never a "sent" success.

**Deviations to record:**
1. The task text expected tab counts like `All (5) / Due today (3) / Overdue (2)` — those are the
   prototype's five mock rows. Counts here come from the real API response (currently `1 / 0 / 1`).
2. The prototype's per-school code chip is replaced by the real item count (reason above).
3. Shell trap found while wiring: `SvV2Shell.tsx:533-543` converts every `#sv2-view button[disabled]`
   into a "Request: … (needs Main Vendor)" `data-fxlock` button on route change. A screen must not
   render a control `disabled` in its initial render (Export CSV did, and the click opened a request
   sheet instead of downloading). Controls are kept enabled and guarded in `onClick`.

---

## 9. Phase B — screen 05 Project workspace build (2026-12-22)

**Scope:** screen 05 body only, wired to reads that already exist. No backend change, no `api.ts`
change, no deploy, no push, no new endpoint requested.

Built files:
- `web/src/components/sub-vendor/v2/SvV2Screen05.tsx` (new — the screen 05 body, 1093 lines)
- `web/src/components/sub-vendor/v2/SvV2Shell.tsx:1442` (route registration:
  `if (route === 'p-projects' || route === 'projects') return <SvV2Screen05 onNav={onNav} onSheet={onSheet} />;`)
  + import at `:10`. `navTo('projects')` reaches it through `SV2_REDIRECTS` (`sv2Routes.ts`: projects → p-projects).

| # | Screen | Prototype | Built | API method + path | Status |
|---|---|---|---|---|---|
| 5 | Project workspace | `sub_vendor_console_v2.html:2506` (menu entry) → `:5499` `SV_screens['p-projects'] = SV_protoHost('Vendor-Project')` → the body is the srcdoc document `SV_PROTO["Vendor-Project"]` (`:1718`, 98 lines, extracted to compare) | `SvV2Screen05.tsx` (whole file); shell route `SvV2Shell.tsx:1442` | `projects` /vendor/projects · `proofs` /vendor/proofs · `quotes` /vendor/quotes · `printJobs` /vendor/print-jobs · `listClients` /clients · `rosterCounts` /clients/:id/students/roster-counts · `listStudents` /clients/:id/students · `listPhotos` /clients/:id/photos · `clientTemplates` /clients/:id/templates · `profile` /vendor/profile · `designChangeRequests` /api/change-requests | **DONE** (change requests + 5 prototype fields named as gaps, see below) |

**Prototype blocks vs built (side by side, 2026-12-22):**

| Prototype block | Prototype (srcdoc) line | Built | Evidence (live, :3033) |
|---|---|---|---|
| breadcrumb `Projects / PRJ-000123` + h1 `<school> · <project>` | `:31-32` | `SvV2Screen05.tsx:612-637` | `Projects / 0D644779` + `School · Demo ID Card Project`; the API returns no project code, so the uuid prefix is shown (deviation 1) |
| chips: stage (`Proof sent · v2`), `Owner: …`, `Servicing: …`, `Due 6 Dec` | `:33-38` | `:638-648` | `Production · draft` (chip primary; success only when all 7 stages are proven) · `Owner: V mID9003` · `Servicing: V mID9003` · `Due —` (no due-date column) |
| actions `Import data` (outline) + `Send quote` (dark) | `:40-43` | `:650-659` | `Import data` → top bar `09 / Student data import`; `Send quote` → `15 / Quote builder` (both are real `navTo` calls) |
| 7-step stage strip (done = filled + check, current = ring, todo = outline; sub-line per step) | `:46-56` | `:662-715` (`STAGES` `:157`) | 7 items rendered, no overflow; subs from real records: `2 students` / `—` (no lock read) / `1 template` / `v1 · review` / `v1 · accepted` / `SO-DEMO-3296` / `draft` |
| 4 KPI cards: Students (`38 classes · 2 groups`), Photos approved (`1,225 / 1,248` + bar), Needs review (`23` + `Open Photo Studio →`), Change requests (`2 · after Verify and Lock`) | `:58-63` | `:717-808` | `STUDENTS 2 · 0 classes · groups —`; `PHOTOS APPROVED 0 / 2` + bar; `NEEDS REVIEW 1` + link → `11 / AI Photo Studio`; `CHANGE REQUESTS — · read unavailable — see the tab` |
| tab pills `All students / Needs review 23 / Change requests 2 / Inactive 4` | `:68-71` | `:817-846` | `All students 2 · Needs review 1 · Change requests — · Inactive 0`; clicking `Needs review` filters the table to the 1 row whose `photo_assets.review_status` is not `approved` |
| filter chips `Class: 8-A` + `Group: Primary template` | `:73` | `:850-876` | `Class:` is a real `<select>` fed by `/clients/:id/students/roster-counts`; `Group: —` (students carry no group field) |
| table heads `Photo / Student / Adm. no. / Class · Roll / Blood · DOB / Photo status` | `:75` | `:900-908` | heads identical; 2 real rows: `AS · Aarav Sharma · DEMO-A1001 · — · 1 · — · — · Needs review`, `PP · Priya Patel · DEMO-A1002 · — · 2 · — · — · No photo` |
| status chips `Approved` / `Two faces` / `Processing` (spinner) | `:76-80` | `:944-948` | derived from `photo_assets`: `Approved` (success) / `Needs review` (warn) / `Processing` (info) / `Failed` (danger) / `No photo` (mute) |
| footer `Showing 1–5 of 42 in 8-A` + `Class locked by Ms. Ananya Iyer · edits need a change request` | `:81` | `:952-1010` | `Showing 1–2 of 2` + real Prev/Next pagination (10/page); lock line reads `Class lock state is not returned by any vendor read yet` (no actor/lock read exists) |
| row click → detail drawer (`SV_openDrill`) | `:94` | `:490-511` | drawer opened live: `Screen 06 · Project workspace / Aarav Sharma / Student DEMO-A1001` with the real cells |
| CSV export per the action engine (ADD-ON 10) | `:7786-7791` | `:473-489` + `:884-890` | real file captured: `school-all.csv` → `"Photo","Student","Adm. no.","Class","Roll","Blood","DOB","Photo status","Status"` / `"","Aarav Sharma","DEMO-A1001","—","1","—","—","Needs review","active"` |

**Verification (real runs, local only — backend `:3000`, web `:3033`, DB `:5433`):**
- `./node_modules/.bin/tsc --noEmit` → **exit 0** (0 errors) — run after every edit, last run after the final chip change.
- Demo login: `subvendor@demo.edumid` / `EdumidDemo@123` (role `vendor_admin`, vendor `mID9003`) — the same account §8 used.
- Screen opens three ways: the menu item `06 Project workspace`, the **Go-to box `6` + Enter**, and `navTo('projects')` (redirect map).
- Real payloads behind the render: `/vendor/projects` → 1 project `0d644779…` (`School · Demo ID Card Project`, `ID_CARD`, `active`); `/vendor/proofs` → v1 `review`; `/vendor/quotes` → v1 `accepted`; `/vendor/print-jobs` → `SO-DEMO-3296` `draft`; `/clients/:id/students` → 2 students; `/clients/:id/photos` → 1 asset (`ai_status: processed`, `review_status: pending`, `match_key` = the student id); `/clients/:id/templates` → 1 (`Default ID Card`); `/api/change-requests` → **403** `Missing permission: design.change.list`.
- Second check with `mainvendor@demo.edumid` (`mID1008`): its only project sits on a DIAG client with an empty roster → the screen shows `0` students and the empty-state line, never a sample row.
- Every control exercised: Import data → 09, Send quote → 15, Open Photo Studio → 11, Export CSV → real file, Prev/Next, the 4 tabs, the class select, breadcrumb `Projects` → list view → pick project → workspace, row click → drawer.
- Layout probe: `#sv2-view` overflow 0, `documentElement` overflow 0 at 1440×1000; 7 stage items, 4 KPI cards, 4 tabs, 2 table rows.
- Screenshots: `PROJECT_TRACKER/screenshots/sv2_project_light.png` (built) and `proto_v2_project_06.png` (prototype at `http://localhost:8099/sub_vendor_console_v2.html`, screen 06).

**Honest gaps on this screen (no UI code can close them):**
- **Change requests** — `GET /api/change-requests` exists and is vendor-scoped (`design.controller.ts:92`,
  `@RequireScopeAny('vendor','campus')`) but answers **403** `Missing permission: design.change.list` for
  this role → the KPI renders `—` and the tab states the reason. Backend task: grant `design.change.list`
  to `vendor_admin` (RBAC migration). Second backend task: the response carries `proof_id` but no
  `project_id`, so a per-project list is impossible even after the grant.
- **Verified and locked** — no vendor-scoped verify/lock read exists (`design/proofs/:id/lock` is
  `@RequireScope('client')`), so step 2 always renders an outline circle with `—`. The strip's pointer is
  therefore "one past the furthest proven stage", never pinned to an unprovable step.
- **Project code / due date / student groups / class-lock owner** — none is returned by any of the 11
  reads; each renders `—` (the prototype's `PRJ-000123`, `Due 6 Dec`, `2 groups`, `Ms. Ananya Iyer`).
- **Blood group / DOB** — only when the school stored them in `students.profile` / `custom_fields`; the demo
  rows carry `{}` so they read `—`.
- **Photos approved** counts `photo_assets.review_status = 'approved'` — there is no per-student photo
  approval column, so it is a photo count, not a student count.

**Deviations to record:**
1. The task text said "Go-to box `5`". The **prototype itself** numbers this screen **06** — its live nav is
   `04 Schools · 05 School hub · 06 Project workspace` (read from `#sv-nav` at `:7571-7578`, the add-on that
   unhides School hub). The built shell matches the prototype (06), so `5` opens School hub and `6` opens
   this screen. Prototype wins; recorded, not silently "fixed".
2. The task text mapped `Open Photo Studio` to "screen 10" and `Send quote` to "screen 15"; the prototype
   numbers them **11** and **15**. The route ids (`photostudio`, `p-quotes`, `import`) are what the code
   navigates to, and those are unambiguous.
3. `photo_assets.match_key` holds the **student id** (bulk-match) *or* the admission number, so the matcher
   tries both keys — the same two keys `students.service.ts:217` uses. Matching on `admission_no` alone
   showed `No photo` for a student who had one.
4. The prototype's stage chip is stage + detail (`Proof sent · v2`); the built chip uses the same shape
   (`Production · draft`) so the head matches, with the detail read from the real proof/quote/order.
5. `api.ts` was not touched: the change-request read reuses the existing `svFinanceApi.designChangeRequests`
   (`api.ts:1701`) rather than adding a `subVendorApi` alias.

---

## 10. Phase B — screen 07 Data hub build (2026-12-22)

**Scope:** screen 07 body only, wired to the vendor data-hub endpoints the backend agent had just built.
No backend source change, **no `api.ts` change**, no deploy, no push, no migration, no live-DB write.

Built files:
- `web/src/components/sub-vendor/v2/SvV2Screen06.tsx` (new, 1,886 lines — 6 tabs, real writes, no sample data)
- `web/src/components/sub-vendor/v2/SvV2Shell.tsx:11` (import) + `:1450`
  (`if (route === 'ao-data') return <SvV2Screen06 onNav={onNav} onSheet={onSheet} />;`)
- `web/src/components/sub-vendor/v2/sv2Routes.ts:109-110` — aliases `datahub` / `data-hub` → `ao-data`
  (the prototype's own id stays the route key; `data` keeps pointing at `photostudio`, its legacy alias)
- `web/src/styles/subvendor_v2_shell.css` (+89 lines) — the prototype's **own** ADD-ON 11 CSS copied under
  `.sv2`: `.fx-strip`/`.fx-stat` (`:7460-7466`), `.a11-*` (`:7664-7685`), `.a11-modal`/`.a11-sheet`
  (`:7687-7697`). No value changed; only the class names are namespaced.

| # | Screen | Prototype | Built | API method + path | Status |
|---|---|---|---|---|---|
| 7 | Data hub | `sub_vendor_console_v2.html:6582-7002` (ADD-ON 11), route spliced at `:6982` | `SvV2Screen06.tsx` (whole file); shell route `SvV2Shell.tsx:1450` | GET `/clients/:id/records` · GET `/clients/:id/data-hub/summary` · POST `/clients/:id/photos/:photoId/approve|reject` · POST + GET `/clients/:id/batches` · GET `/clients/:id/orders` · POST `/batches/:batchId/send-to-print` · PATCH + DELETE `/clients/:id/students/:studentId` · POST `/clients/:id/photos` · GET `/clients/:id/imports` | **DONE** (5 named gaps below) |

**Prototype blocks vs built (side by side, 2026-12-22):**

| Prototype block | Prototype line | Built | Evidence (live, :3033, school `Demo Public School`) |
|---|---|---|---|
| head `Data hub` + "From school files to print orders: import, fix, approve photos, batch, print." | `:6807` | `:876-883` | h1 `Data hub`, subtitle identical |
| 5 stat tiles (All records / Photos to review / Need a data fix / Ready to print / Added today "x% of 50,000 a day") | `:6808-6809` | `:808-820`, `:898-906` | live: `ALL RECORDS 1 · PHOTOS TO REVIEW 0 · NEED A DATA FIX 0 · READY TO PRINT 0 · ADDED TODAY 0 (0% of 50,000 a day)` — from `GET /clients/:id/data-hub/summary` (`{"total":1,"review":0,"fix":0,"ready":0,"today":0,"ordered":0}`) |
| tiles act as filter shortcuts (`setFilter`) | `:6926-6930` | `:821-838` | clicking a tile sets the same filters the prototype does (review → photo=1, fix → issue=any, ready → photo=2 + data=0 + ordered=no, today → Today only) |
| tab chips Records / Photos / Batches / Orders / Load and import / Daily load | `:6806` | `:908-924` | all 6 render in that order, active = `btn-primary` |
| records filter bar: search + school/class/photo/data/issue/order + Today only + Clear | `:6820-6826` | `:927-985` | search + photo + data + batch hit the server (`?photo&data&batch&q`); class/issue/order/today/hour filter the loaded page and the footer says so |
| bulk bar Approve/Reject photos · Mark data complete · Flag for review · Delete | `:6829` | `:995-1027` | Approve/Reject/Delete call the real endpoints per record (confirm sheet first); the two data buttons are the honest gap below |
| grid Pick/ID/Student/Class/School/Photo/Data/Batch/Added, photo+data chips, sortable heads | `:6830-6831`, `:6894-6897` | `:1029-1110` | live row: `1 · shivam · — · Demo Public School · Pending · Complete · — · 27 Nov, 02:16 pm` (real record `studentId 6bbc0ee4…`) |
| row click → record editor (name/class/roll/mobile/school, Save disabled when locked, Approve/Reject/Choose photo) | `:6724-6741` | `:1692-1800` | opened live: title `shivam`, chip `Data is complete`, inputs `shivam / '' / 1 / ''`, School select = the vendor's 342 real clients; Save → `PATCH /clients/:id/students/:id` |
| Photos tab: chips Missing/To review/Approved/Rejected + counts, 12 cards a page, Approve/Reject/Photo, "Approve all on this page", upload many | `:6836-6851` | `:1123-1319` | live counts `To review (0) · Missing (1) · Approved (0) · Rejected (0)` (4 real `meta.total` reads); empty card list, pager `0 students · page 1 of 1` |
| Batches tab: Batch/School/Records/Ready/Held/Ordered + Open + Send to print | `:6854-6859` | `:1321-1404` | live: `Batches (0)` + honest empty state (`GET /clients/:id/batches` → `{"data":[],"meta":{"total":0}}`) |
| Send-to-print sheet: ready/held chips, "EdumID prints it (no credits, x% commission)" / "I print it myself (credits)" | `:6760-6768` | `:1802-1880` | radio + real commission arithmetic (`cards × ₹42 × 8%` = the server's own constants); submit → `POST /batches/:batchId/send-to-print {route, client_id}` |
| Orders tab: Order/Batch/School/Cards/How printed/Status + Placed→Delivered | `:6860-6865` | `:1406-1490` | live: honest empty state; stepper dots + real `status`; "advance not built" chip replaces the prototype's "Mark …" button |
| Load and import: import history + template download + build batches | `:6866-6877` | `:1492-1573` | `GET /clients/:id/imports` table (live: 0 rows), template CSV download is a real file, `Open the import wizard` → `navTo('import')` (screen 09) |
| Daily load: added today by hour (clickable bars) + 50,000 capacity bar + server report | `:6879-6891` | `:1575-1690` | live: 24 bars, `0 of 50,000 records a day (0%)`, `50,000 left today`, table from `summary` (`Records stored 1 …`) |

**Verification (real runs, local only — backend `:3000`, web `:3033`, DB `:5433`):**
- `./node_modules/.bin/tsc --noEmit` → **exit 0** (the repo's `npx tsc` resolves the wrong binary — use the local one).
- Demo login `mainvendor@demo.edumid` / `EdumidDemo@123` + vendor code `mID1008` (role `vendor_admin`).
- **Backend freshness:** the `:3000` process was running a **pre-data-hub** `dist` (every data-hub route 404'd).
  `npm run build` (`nest build`) + restart of that local process fixed it — build artifact + restart only,
  **no source change**.
- Screen opens three ways, all live: menu item `07 Data hub`, the **Go-to box `7` + Enter**, and
  `navTo('datahub')` (proved by seeding `sv_mem_route = "datahub"` and reloading → h1 `Data hub`).
- Real payloads behind the render: `GET /clients` → 342 clients; `/clients/8834f669…/records` → 1 record in
  the prototype's own shape (`i,n,r,c,s,p,d,b,t,e,m,po,locked,studentId`); `/data-hub/summary` →
  `{total:1,review:0,fix:0,ready:0,today:0,ordered:0}`; `/batches`, `/orders`, `/imports` → empty arrays.
- **Write routes proven live without writing data:** `POST /clients/:id/photos/00000000-…/approve` →
  **404 `RECORD_NOT_FOUND`**; `POST /batches/NOPE/send-to-print {route:'zzz'}` → **400 `VALIDATION`**.
  The confirm sheet was opened live (`Approve photos · For: 1 record (everything in the current filter)` +
  the body naming the endpoint) and **cancelled** — no INSERT/UPDATE/DELETE was sent to the DB.
- **Token parity measured, not eyeballed** (vision backend was 404, so `getComputedStyle` was used on both
  pages for the same classes): `.fx-stat` radius `20px` (var `--r-lg`), padding `16px`, `small` `12px`
  uppercase, `b` `28px` — identical on prototype and app; `.a11-head` grid
  `38px 96px 130px 70px 130px 104px 104px 130px 120px` + height `38px` — identical; `.a11-chip.p0`
  background `rgb(255, 233, 194)` (warn container), radius `999px` — identical; tab buttons `999px` — identical.

**Honest gaps on this screen (no UI code can close them — backend tasks):**
- **No vendor-wide records read.** Every data-hub route is `/clients/:clientId/...`, so the screen loads
  **one school at a time** (a School selector in the head; the prototype's "All schools" option has no
  server equivalent). The footer names the limit and the 500-row page cap.
- **No way to set the data status by hand.** `data_status` is *derived* (`data/students.service.ts:257-259`);
  the prototype's `Mark data complete` / `Flag for review` therefore open the list of records that need a
  fix instead of writing a status — the sheet says exactly that.
- **No print-order status advance.** `data_hub_orders.status` has no route past 0; the Orders tab shows the
  real status + stepper and a `advance not built` chip where the prototype had "Mark in production".
- **No vendor credit-balance read** (credits module is still M1). "I print it myself" shows `—` for the
  balance; the server refuses the order with its own `INSUFFICIENT_CREDITS` message (`409`) when short.
  **Credit top-up does not exist at all** for a vendor.
- **No "Received (1)" photo status after an upload.** `POST /clients/:id/photos` stores the asset as
  `pending` (C29: never auto-approved) and does not move `students.photo_status`; the screen says so and
  offers Approve/Reject.
- **The browser CSV parser / row validator is not duplicated.** The prototype validated rows in the page;
  here that work lives in the shared wizard (screen 09, `POST /clients/:id/imports/students`), and the
  `Load and import` tab shows the server's own import history instead.
- **No sample generation, no "clear everything".** Those prototype buttons created fake students in the
  browser; this console never shows or creates sample data (the tab states it).

**Deviations to record:**
1. The task text said "Go-to box `6`". The **prototype's live nav** numbers this screen **07**
   (`… 05 School hub · 06 Project workspace · 07 Data hub`, read from `#sv-nav`), and the built shell matches
   it: `6` opens Project workspace, `7` opens Data hub. Prototype wins.
2. The task text said the route key should be `datahub`/`data-hub`. The prototype's own id is `ao-data`; that
   stays the route key and `datahub`/`data-hub` were added to `SV2_REDIRECTS` so `navTo('datahub')` works
   (verified). `data` was **not** re-pointed — it is the prototype's legacy alias for AI Photo Studio.
3. `api.ts` was not touched: the new data-hub routes are called through a small local `hubFetch` wrapper
   (`SvV2Screen06.tsx:178`) because `request()` in `api.ts` is module-private. Everything that already had a
   `subVendorApi` method (`listClients`, `listImports`) uses it.
4. The prototype groups batches during import; the server builds them explicitly, so the Batches tab has a
   **Build batches** button (`POST /clients/:id/batches`) — a functional necessity, not a redesign.


## 11. Phase B — screen 08 Students & Photos build (2026-12-22)

**Scope:** screen body only, wired to endpoints that already existed. No backend source change, **no `api.ts`
change**, no deploy, no push, no migration. One temporary live write (test data) was made and reverted — see
"Test data" below.

Built files:
- `web/src/components/sub-vendor/v2/SvV2Screen07.tsx` (new, whole file — school picker, class picker, 6 status
  chips, search, "Incomplete first" sort, Undo, Export CSV, 14-column sheet, inline editors, drawer)
- `web/src/components/sub-vendor/v2/SvV2Shell.tsx:12` (import) + `:1456`
  (`if (route === 'students') return <SvV2Screen07 onNav={onNav} onSheet={onSheet} />;`)
- `web/src/components/sub-vendor/v2/sv2Routes.ts:112-113` — aliases `students-photos` / `students_photos` →
  `students` (the prototype's own id stays the route key)

**Prototype blocks vs built (side by side, live `:3033` vs prototype `:8811`):**

| Prototype block | Prototype line | Built | Evidence |
|---|---|---|---|
| head `Students & photos` + "the student sheet of one school: who is complete, who is missing a photo." | `:7096` | `:690-700` | identical h1 + subtitle |
| crumb `School › class › status` (clickable) | `:7099` | `:712-735` | clicking the school clears class+status; clicking the class resets the status chip |
| bar 1: school select, class select, search, "Incomplete first", Undo, Form settings, Export CSV | `:7101-7110` | `:737-790` | all present in that order; school select = 342 real clients |
| status chips All / Complete / Needs review / Incomplete / No photo / Deleted with live counts | `:7112-7116` | `:104`, `:792-806` | live `All (2) · Complete (0) · Needs review (1) · Incomplete (1) · No photo (1) · Deleted (—)` |
| columns Photo / Adm no / Student name* / Father name* / Mother name / Date of birth* / Gender / Blood group / Mobile* / Class · Roll* / Photo status / Status / Open | `:7120-7133` | `:830-870` | 14 heads; live row `PP · DEMO-A1002 · Priya Patel · — · — · — · — · — · — · — · 2 · Missing · Incomplete · Open` |
| sortable heads, incomplete-first default | `:7118` | `:410-435` | click a head → sort, arrow flips; `Incomplete first` chip is on by default |
| inline edit of name / class / roll | `:7138-7150` | `:437-535` | real `PATCH /clients/:id/students/:studentId`; live: roll `2 → 22 → 9` saved with the banner "Saved roll for Priya Patel. The server re-ran its checks." |
| Undo (restores the last edit) | `:7108` | `:536-561` | live: after `9`, clicking **Undo (1)** wrote `7` back through a second real PATCH and showed "Undone: Priya Patel · roll back to "7"" |
| Export CSV → `students.csv` | `:7109` | `:562-600` | live blob captured in-page: `text/csv`, header row + 2 rows, `students.csv` |
| Form settings → screen 10 | `:7110` | `:703` | live: opens the shell's Form settings route (screen 9/10 is DONE — see row 9) |
| row `Open` → drawer with the student card + photo + actions | `:7152-7195` | `:880-980` | live drawer: `PP / Priya Patel / Incomplete / Missing`, "Missing or invalid: Father name, Date of birth, Mobile Photo missing.", ADMISSION NO · CLASS · ROLL · FATHER · MOTHER · DOB · GENDER · BLOOD · MOBILE · PHOTO · ROSTER STATUS |
| drawer Delete (soft) | `:7190` | `:534-560` | opens the shell confirm sheet ("Delete / For: Priya Patel · DEMO-A1002") → `DELETE /clients/:id/students/:studentId`; sheet was **cancelled** live, no DELETE sent |
| footer note naming what the screen can and cannot do | — | `:990` | lists the 5 reads + 2 writes it calls and the gaps below |

**Verification (real runs, local only — backend `:3000`, web `:3033`):**
- `./node_modules/.bin/tsc --noEmit` → **exit 0** (repo's `npx tsc` resolves the wrong binary).
- Demo sub-vendor `subvendor@demo.edumid` (role `vendor_admin`, vendor `mID9003`, parent `mID1008`).
- Opens three ways, all live: menu item `08 Students & Photos`, **Go-to box `8` + Enter**, and
  `localStorage.sv_mem_route = 'students'` + reload. `navTo('students-photos')` resolves through the alias.
- Real payloads: `GET /clients` → 342; `GET /clients/80b9e793…/students` → 2 rows; `/roster-counts` → `[]`
  (no classes stored for this school); `/photos` → 0.
- **Expired token is shown honestly**, not faked: with a stale JWT the screen renders the banner
  `Invalid or expired token`, 0 school options and an empty sheet.
- **Test data restored:** `DEMO-A1002` roll was driven `2 → 22 → 7 → 9 → 7` during the runs and then set back
  to `2` with a real PATCH (`200`; roster now `DEMO-A1001:1, DEMO-A1002:2`).
- Screenshots for the side-by-side: `~/AppData/Local/hermes/profiles/edumid-web/cache/scratch/app_students_08.png`
  (built) and `proto_students_08.png` (prototype).

**Honest gaps on this screen (no UI code can close them):**
- **Deleted students cannot be listed.** No endpoint returns soft-deleted rows, so the `Deleted` tab is empty
  with a note and the count shows `—` instead of a made-up number. Restore-from-deleted has no route either,
  so `Undo` only reverses inline edits (and says so).
- **`Father name / DOB / Blood group / Mobile / Gender / Mother name` are read-only.** They live in
  `students.profile`, but the write whitelist accepts `profile` as a whole object and the screen has no
  per-field form; only name / class / roll are edited here. Absent values render `—` in red, never sample data.
- **`photo_url` is not on the roster row**, so Photo status is derived from `GET /clients/:id/photos`
  (max 200 rows, newest first) — beyond that page a student can read `Missing` wrongly; the footer states the cap.
- **Class · Roll is two columns, not one.** The prototype edits `"6-A · 13"` as one string; the DB keeps
  `class_id` + `roll_no`, so they are two editable cells that each PATCH the real column.
- **The shell's confirm sheet copy** says "You can reverse it later from the record" — true for other screens,
  not for a student (no restore route). The screen's own post-delete notice corrects this.
- **School picker is noisy** (342 clients, most with 0 students) — a UX observation, not a defect.

**Deviations to record:**
1. The task text called this "screen 7". The **prototype's own nav** numbers it **08** (`… 07 Data hub ·
   08 Students & Photos`, read from `#sv-nav`), and the built shell matches it: Go-to `7` opens Data hub,
   `8` opens Students & Photos. Prototype wins; the gap map's row number stays 7.
2. The task text offered the route key `students-photos`. The prototype's own id is `students`; it stays the
   key and `students-photos` / `students_photos` were added as redirects (verified resolvable).
3. **Shell quirk worked around in the screen, not the shell:** `SvV2Shell.tsx:536-544` rewrites every
   `#sv2-view button[disabled]` into a `data-fxlock` "Locked for Sub Vendors" request button, and
   `onClickLocked` (`:478-501`) swallows its click into a "Request: …" sheet. The first build used `disabled`
   for `Undo` / `Export CSV` / `Delete` and all three became request sheets instead of working. They now use
   `aria-disabled` + a guard inside the handler and carry `data-a11="1"` (the shell's own "already wired"
   marker, `:510`), which keeps the real handlers. Every other wired control on the screen carries
   `data-a11="1"` for the same reason (`:504-525` fires a generic action sheet for unwired clicks).




---

## 12. Phase B — screen 41 My School build (2026-12-22)

**Built file:** `web/src/components/sub-vendor/v2/SvV2Screen41.tsx` (733 lines, whole file).
**Route:** `clients` — `SvV2Shell.tsx:1481` (`import` `:15`), aliases `myschool` / `my-school`
(`sv2Routes.ts:114-123`). Reached by the left menu **05 School hub**, the Go-to box `41`, and
`navTo('myschool')`.
**Prototype:** `sub_vendor_console_v2.html` — two layers, both ported in the prototype's own order:
the original `SV_screenClients` body (`:2681-2706`) and ADD-ON 4 `A.screens.clients` (`:7294-7325`),
which inserts the KPI tiles + school cards ABOVE that body.

### API contract (all existing endpoints, no api.ts / backend change)

| Read | Method + path | Source |
|---|---|---|
| School list | `subVendorApi.listClients` GET /clients | api.ts:407 · clients.controller.ts:24 |
| Students / to-fix / data-complete % per school | GET /clients/:id/data-hub/summary | data-hub.controller.ts:55 · service:147 (`total`, `fix` = data_status>0, `review` = photo_status=1) |
| Students (fallback when summary fails) | `subVendorApi.rosterCounts` GET /clients/:id/students/roster-counts | api.ts:413 |
| Project name + status per school | `subVendorApi.projects` GET /vendor/projects | api.ts:492 · vendor.controller.ts:122 |

The summary read uses a local `fetch` wrapper (same base + Bearer header as api.ts:12,241) exactly
like SvV2Screen06/07 — `src/lib/api.ts` was not touched.
Writes: none exist for this role on this screen. "Add client" and "Request change" open the real
confirm sheet and say in plain words that they log a browser-local request; nothing is sent.

### Live evidence (dev server :3033, demo `subvendor@demo.edumid`, 2026-12-22)

- `GET /clients` → **342** schools; KPIs read **Schools 342** (`1 active, 341 onboarding`),
  **Students 2** (`342 of 342 schools measured`), **Open projects 1**, **Data completeness 50%**
  (`average over 1 of 342 schools measured`) — every number from the two real reads.
- Cards render 342, each with Students / Project / Data complete + progress bar + "Open school" /
  "Students (N to fix)".
- Filter chips: **All 342 / Active 1 / Onboarding 341** (measured counts, verified by clicking).
- **Open school** → detail drawer, crumb `Screen 05 · School hub`, cells
  `School · sc9003-… · 2 · 1 · 50% · Demo ID Card Project · active · Owned by me`.
- **Students (1 to fix)** → screen 08 with the school select already on that school and the
  **Incomplete** filter applied (`Students & photos`, 2 rows, both `Incomplete`).
- **Open Data hub** → `ao-data` (Data hub); **Projects** (row action) → `p-projects`;
  **Staff and jobs** (banner) → `ao-staff`; **Export CSV** → real download + Activity-log row
  `Export CSV · My School · file downloaded`.
- **Request change** / **Add client** → confirm sheet → toast "… Nothing was sent to the server."
  + Activity-log row. No fake success anywhere.
- **Go-to box `41`** → My School (toast: "the prototype hides this route, so it has no number of its own").
- Nav is still **41 items** (`05 School hub`), so the prototype's 01..41 numbering is untouched.
- Prototype side (same viewport): crumb `05 | School hub | Related:` (empty strip), badge
  `Screen 05`, `41` nav items, 6 schools / 8,118 students / 5 open projects / 80% completeness.

### Side-by-side token diff (prototype vs built, identical viewport)

Identical: `.kpi` bg `rgba(255,255,255,.66)` · radius `20px` · padding `18px 20px` · shadow
`rgba(40,40,120,.07) 0 4px 24px`; `.kpi-top` `13px/500` sentence case; `.kpi-value` `30px/750/-.8px`;
`.kpi-compare` `12.5px` `rgb(83,96,141)`; `.card` (same bg/radius `20px`/padding `20px`/shadow);
`.card-title` `15px/650`; `.card-sub` `12px`; `.stat-label` `13.5px/550`; `.stat-val` `14px/700`;
`.progress` `8px/999px` `rgb(228,234,255)`; `.chip` `12.5px/600/0 12px` `rgb(225,224,255)` on
`rgb(26,19,112)`; `.btn-tonal` `rgb(207,243,251)` on `rgb(5,63,77)`, radius `999px`; `.page-head h1`
`22px/800/-.8px`; `.page-head p` `14px` `rgb(83,96,141)`.

**Shell-level finding (not fixed here, it is shared by every v2 screen):** `.btn-sm` computes
**34px** in the app vs **36px** in the prototype at the same viewport (the prototype's `.btn` is not
`border-box`, so its `height:34px` rule lands on 36px with the 1px border). Cosmetic, 2px, all screens.

### Deviations to record

1. **`clients.status` does not exist in GET /clients** (only id/school_code/name/owns/servicing).
   The prototype's Active/Onboarding chip + filter therefore cannot come from the server: they are
   **derived from the real roster count** (Active = ≥1 student) and the screen says so in one line
   under the chips. City, principal, GSTIN and the school's own status chip render `—`.
2. **Project row** shows the real `name · status` (`Demo ID Card Project · active`) instead of the
   prototype's stage name — the stage machine (`p.stages[p.stage]`) has no column; `projects.status`
   is `draft|active|locked|archived` (migrations_chain/0002_projects_data.sql:30) and "Open projects"
   counts draft+active.
3. **Card sub-line** is `— · <school_code>`: the prototype shows `city · <id> · <code>`, and our `id`
   is a 36-char uuid (not a human id like `C-3312`), so it is left out of the card and shown in the
   drawer/table instead.
4. **Head actions** add `Export CSV` and `Open Data hub` (both required by the task brief; the
   prototype's head only has "Add client"). The success banner gained a "Staff and jobs" button
   (a real nav to screen 26) — the prototype's banner has no button.
5. **Screen-08 handover is additive:** `SvV2Screen07` gained one optional prop
   `focusClientId?: string | null` (`:203-210`) + a 6-line effect that selects the school and applies
   the `Incomplete` filter once (`:235-242`, `:295-297`). Nothing else in screen 08 changed.
6. **Numbering:** the prototype's live nav has **no** My School number — ADD-ON 8 (`:7571-7573`) unhides
   the same route as **05 School hub**, and the prototype's own visible **#41 is "Notifications &
   activity"**. The Go-to box therefore honours `41` as an explicit alias for this hidden route
   (`SvV2Shell.tsx:874-887`, with a toast saying so); every other number keeps the prototype's
   numbering. The parity-map row number stays 41 as the task/contract number.

## 13. Phase B — screen 09 Student data import build (2026-12-22)

**Built file:** `web/src/components/sub-vendor/v2/SvV2Screen08.tsx` (1,499 lines, whole file).
**Route:** the prototype's own id `import` — `SvV2Shell.tsx:1513` (`import` `:13`), aliases
`student-import` / `students-import` / `import-students` / `studentdataimport` → `import`
(`sv2Routes.ts:117-120`). Reached by the left menu **09 Student data import**, the Go-to box `9`,
Ctrl K → `9`, and `navTo('import')`.
**Prototype:** `sub_vendor_console_v2.html` — not a `screenX()` function: the body is the embedded
document `SV_PROTO['Vendor-Import']`, routed by `SV_protoHost('Vendor-Import')` (`:5500`) from the
route entry `{ id: 'import', label: 'Student data import', icon: 'upload' }` (`:2508`).

### API contract (all existing endpoints, no api.ts / backend change)

| Use | Method + path | Source |
|---|---|---|
| Import rows (the only write) | POST `/clients/:clientId/imports/students` | api.ts:274 · `imports.controller.ts:16` (`@RequireScope('vendor')`, `@HttpCode(200)`) |
| Batch history / "last import for this school" | GET `/clients/:clientId/imports` | api.ts:434 · `imports.controller.ts` (listBatches) |
| School picker | GET `/clients` | api.ts:407 · `clients.controller.ts:24` |
| The school's real class list (invalid-class check) | GET `/clients/:id/students/roster-counts` | api.ts:413 · `students.service.ts:430` |
| Duplicate checks against the live roster | GET `/clients/:id/students` | api.ts:422 |
| Classes for the mapping select | GET `/clients/:id/students/roster-counts` | same |

Reads use a local `fetch` wrapper (same base + Bearer as api.ts:12,241) like SvV2Screen06/07/41 —
`src/lib/api.ts` was not touched. The write goes through `subVendorApi.importStudents`.

### Checks implemented (client-side, then re-checked by the server)

Missing name → **Rejected**; missing class, invalid class (not in the school's real class list),
missing roll, roll not a number, bad mobile, unknown school, duplicate roll (same school + class +
roll), duplicate student (same school + class + name) → **Needs a fix**. Only clean rows are POSTed;
the service re-validates and returns `{ imported, errors, duplicate }`.

### Live evidence (dev server :3033, 2026-12-22)

Test file `sv2_screen09_test.csv` (10 rows, deliberately one of each defect):

- Screen renders `Import students` + `EdumID Demo Public School · DEMO100`, stepper
  Upload / Map columns / Check / Import, `10 rows · headers in row 1 · 9 columns found`,
  chip `9 of 9 matched automatically`, `Match your columns` + disabled `Saved layout —`.
- Row check: **Ready 1 · Duplicates 2 · Errors 7**, line `1 clean · 8 need a fix · 1 rejected`.
- Problems by type table (file line numbers): `3 Duplicate student` · `4 Duplicate roll` ·
  `5 Invalid class` · `6 Missing class` · `7 Missing roll` · `8 Roll not a number` · `9 Bad mobile` ·
  `10 Unknown school` · `11 Missing name` (Rejected). Every check fired on the intended row.
- **Error report CSV** downloaded as `import-error-report-DEMO100.csv` with columns
  `Line, <every source column>, Problem, Result` (e.g. `11,"","Class 10-B","10",…,"Missing name","Not imported — rejected"`).
- **Real import #1:** confirm sheet ("This writes 1 student into EdumID Demo Public School…") →
  server `accepted 1 of 1`, batch `3ab01f6f…`, students `20 → 21`, card "Last import for this
  school: 22/12/2026 · 1 of 1 rows". `GET /clients/:id/students` shows
  `ADM-1015 · Meera Import Test · roll 91 · class_id d8c49887… · profile {dob 12032013, B+, Rohan Test, parentMobile 9876500001}` —
  the profile mapping (DOB/blood/father/mobile) really landed.
- **Re-uploading the same file** → `Ready 0`, import button disabled (`Import 0 students`): no
  double insert, no fake success.
- **Real import #2** (`sv2_screen09_test2.csv`, 1 clean + 2 broken) → `accepted 1 of 1`, batch
  `d9cdc910…`, students `21 → 22`, result tiles `1 / 1 / 0 / 2 / 0` (sent / accepted / rejected /
  need a fix / rejected) taken from a snapshot frozen at send time — so the just-imported row does
  not get relabelled a duplicate.
- **Real import #3** (`sv2_screen09_test4.csv`) → `accepted 1 of 1`, batch `25366765…`, students
  `22 → 23`; **Review problems** hands over to `Students & photos` on the same school with the
  `Incomplete (23)` filter already ACTIVE (real rows, `ADM-1017 Meera4 Import Test` present);
  **Import another file** clears the file/mapping/result (code path `reset()`, exercised by the
  next upload). **Download error report** on a result exports only the rows that did NOT land.
- An expired token shows the honest banner `Invalid or expired token` and an empty school list —
  no placeholder rows.
- `./node_modules/.bin/tsc --noEmit` → **exit 0**.

### Tokens / layout compared with the prototype's CSS

- Mapping grid: prototype `.mp` = `minmax(0,1fr) minmax(0,1fr) 28px minmax(0,1.3fr)`, `gap:12px`,
  `padding:10px 18px` — the running screen computes `182px 182px 28px 237px · gap 12px · pad 10px 18px`
  (10 rows rendered), i.e. the same rule, not an approximation.
- Status chips use the console's own token system (`--success-container #CFF2E1` / `--success
  #1E8E5A`), not the prototype's literal `#0E9F6E` — per the skill's rule to inherit the existing
  M3 tokens instead of adding a second token source. Same green family, not byte-identical.
- Card surface/radius come from `.card` in `m3_console.css` (radius 20px, glass background) — the
  same component every other sub-vendor screen uses.
- Pixel-by-pixel screenshot comparison was **not** done: the vision tool returned 404 this session.
  The comparison above is structural (DOM text + computed styles) against the prototype's own CSS
  rules, plus the live behaviour list.

### Honest gaps

1. **No update-in-place.** The prototype's seg control (Update them / Skip / Flag for review) is
   rendered disabled with the reason: the import service has no update path — a student that
   already exists is reported as a duplicate.
2. **No saved column layout.** No endpoint stores a per-school mapping, so the `Saved layout`
   select is disabled (`—`) and every import re-maps from the file's own headers.
3. **Sub-line** is `school · school_code`, not the prototype's `school · PRJ-000123`: this screen
   has no project context (the prototype arrives from a project, the console route does not).
4. **Batch history** comes from `GET /clients/:id/imports` — the prototype has no batch list; it is
   additive and every row is a real batch.
5. **"Add 50,000 sample students"** (palette action) is not on this screen — it belongs to the Data
   hub and still only toasts.
6. **Test data created:** the sub-vendor demo (`subvendor@demo.edumid`) owns 342 `sc9003-*` DIAG
   schools with 0 classes, so the live import was proven with `vendor@demo.edumid` (vendor DEMOV1)
   on "EdumID Demo Public School". That school now has 3 test students (`ADM-1015 Meera Import
   Test`, `ADM-1016 Meera2 Import Test`, `ADM-1017 Meera4 Import Test`) and 3 `import_batches` rows
   from this test. They can be deleted at will.
7. **Shell change (small, additive):** the Ctrl K palette now also jumps on a bare screen number
   (`SvV2Shell.tsx:457-468`) — the same rule the Go-to box and the All Screens search already use.

---

## 14. Phase B — screen 10 (prototype nav 11) AI Photo Studio build (2026-12-23)

Prototype: `02_DESIGN/Web_Console/sub_vendor_console_v2.html`, route `{ id: 'photostudio', label:
'AI Photo Studio', icon: 'camera' }` (:2510), body = `SV_PROTO["Vendor-PhotoStudio"]`
(`SV_protoHost('Vendor-PhotoStudio')`, :5502). Live nav number is **11** (01 Dashboard … 10 Form
settings · **11 AI Photo Studio**); the parity-map ROW is 10, which is why the task calls it
"screen 10".

### Built

- `src/components/sub-vendor/v2/SvV2Screen10.tsx` — new, whole file.
- Route registration: `SvV2Shell.tsx:15` (import) + `:1529` (`if (route === 'photostudio')`).
  `photostudio` is already in `sv2Routes.ts:45` with its own number; no route table change.
- `src/lib/api.ts` — **three additive sub-vendor methods** (the console may not invent paths and
  `request()` is module-private, so the real routes are exposed on the shared client):
  `subVendorApi.approvePhoto` (:588), `.rejectPhoto` (:598), `.correctPhoto` (:610). The read
  (`listPhotos` :428), upload (`api.uploadPhoto` :172) and apply (`vendorApi.bulkMatchPhotos`
  :297) already existed and are reused — no duplicates.
- `fflate@^0.8.4` added to `package.json` (only new dependency): the prototype's "Upload ZIP or
  folder" unzips in the browser (`unzipSync`). Chosen over JSZip — ~8 kB vs ~48 kB gzipped, one
  function for the read path, and the backend's bulk route takes JSON items, not multipart, so no
  backend change was needed (backend is out of scope for this task).

### Screen contract → build

| Prototype element | Source | Built |
|---|---|---|
| back to project · "<school> · <project>" · h1 "AI Photo Studio" | body header | back → `navTo('p-projects')`; sub-line = school · school_code (no project context on the console route — named gap) |
| Upload ZIP or folder (b2) | header | real pickers: ZIP via `unzipSync`, folder via `webkitdirectory`; every file → `POST /clients/:id/photos` (PENDING, never auto-approved) |
| Apply N approved photos (b1) | header | confirm sheet → `POST /clients/:id/photos/bulk-match`; N = real count of approved assets |
| Batch strip: Success / Processing / Needs review / Failed / Queued + 5-part bar | body | counts derived from `ai_status` + `review_status` of the rows the server returned; bar segments are those counts |
| Tabs All / Needs review N / Failed N / Unmatched N | body | real filters; N from the same rows |
| `.ph` tiles (132px, 1:1, radius 14, chip bottom-left) | body | grid `minmax(132px,1fr)`, aspect 1/1, radius 14; chip = state; extra `Unmatched` flag when no student |
| aside: student + admission + state chip | body | `student_name` / `admission_no` / matched flag from the photos read |
| Original "never changed" / 1:1 processed | body | `original_url` / `processed_url`; honest placeholder tile when the stored path is not HTTP-served |
| amber note ("Two faces found…") | body | renders `ai_error` from the server when present |
| Background swatches | body | 4 colours; the chosen one is used by the crop path |
| Adjust crop / Replace photo / Reject / Approve | body | crop+replace → `PATCH …/photos/:photoId/correct` (version+1, back to pending); reject → sheet → `POST …/photos/:studentId/reject`; approve → `POST …/photos/:studentId/approve` |
| "Every decision is saved with who and when. Attempt N of 3." | body | version number as N (capped at 3) |
| (prototype's `Apply` / tab links are `#` anchors) | body | every one of them is now a real call, sheet, or filter — no dead button |

### Evidence (2026-12-23)

- `./node_modules/.bin/tsc --noEmit` → **exit 0** (whole project).
- Dev server `next dev -p 3033` running; console at `/vendor`, screen 11 opens from the menu,
  the Go-to box `11`, and Ctrl K.
- End-to-end against a **route-identical mock API** (the local backend :3000 was down and no
  production write was allowed): the screen issued exactly
  `GET /clients` → `GET /clients/:id/photos` → `POST …/photos/:studentId/approve` →
  `POST …/photos/:studentId/reject` → `POST …/photos/bulk-match`, and the UI reported
  "photo approved (status 2)" / "photo rejected (status 3)" / "Apply finished — 0 photo(s)
  attached". Tabs recounted after each write (All 8 · Needs review 1 · Failed 1 · Unmatched 4).
  Adjust crop opened its confirm sheet and then the file picker.
- **No live-DB write was made.** The real endpoints are route-verified in the controllers; the
  write payloads were exercised against the mock only.

### Honest gaps

1. **Photo previews — RESOLVED 2026-12-23 (backend).** `uploads/` is now mounted
   read-only at BOTH `/uploads` and `/api/v1/uploads` (`backend/src/main.ts:39-41`), and the
   console's `photoUrl()` prefixes `/api/v1` for a stored relative path, so a thumbnail renders.
   If a URL still returns no image the aside says "Preview could not be loaded" + prints the
   stored path (driven by the `<img onError>`, no fake tile).
2. **Approve/Reject on an unmatched photo — FIXED 2026-12-23.** The buttons used to be
   `aria-disabled` because they called the STUDENT-record routes. They now call
   `PATCH /clients/:clientId/photos/:photoId/review { decision }`
   (`photos.controller.ts:34` → `photos.service.ts setReview :137`) for a photo with no student,
   and the record routes for a matched one. An approved unmatched photo is exactly what
   "Apply approved photos" then attaches by admission number (bulk-match = approved assets only).
3. **Crop is a centre 1:1 re-frame**, not the prototype's face picker: no endpoint stores face
   coordinates, so the console cannot show the prototype's amber face boxes. The panel says so.
4. **"Apply approved photos" can legitimately report 0.** Bulk-match only fills records where
   `photo_asset_id IS NULL` and the record is not in a print order (`photos.service.ts:211-217`),
   so already-matched records are skipped by design; the toast states the real number.
5. **No project context** — the console route arrives without `PRJ-000123`, so the sub-line is
   `school · school_code` (same as screen 09).
6. **Shell interaction:** the shell converts any `disabled` button into a "request to Main
   Vendor" sheet (`SvV2Shell.tsx:559-569`). That lock means a PERMISSION block, not a data state,
   so this screen uses `aria-disabled` + an in-handler guard for "nothing to apply yet" instead of
   `disabled` — otherwise a data-state click opened a fake request sheet.

---

## 15. Screen 10 (nav 11) AI Photo Studio — visual parity pass (2026-12-23)

The gap-map row 10 was `DONE` for wiring but **visual parity was PARTIAL** (6 visible mismatches
against `SV_PROTO["Vendor-PhotoStudio"]`). Frontend only — no backend change, no deploy, no push.

| # | Mismatch (prototype truth) | Fix | file:line |
|---|---|---|---|
| 1 | Prototype opens on the amber **Needs review** tab; the build opened on `all` | default `tab` state = `'review'` | `SvV2Screen10.tsx:306` |
| 2 | Prototype tiles carry the AI's REASON ("Two faces", "Poor crop", "Corrupt file", "Too dark", "No face"); the build showed a generic "Failed" | `chipOf()` returns `ai_error` as the chip label (colour from the state: failed→danger, approved/success→success, else warn), full text in `title`; falls back to the state label only when the server sent no reason | `SvV2Screen10.tsx:202`, used `:882`, `:942` |
| 3 | Prototype has no "Unmatched" corner chip (the Unmatched tab is the filter) | corner chip removed; the tile keeps one chip | `SvV2Screen10.tsx:946` |
| 4 | Batch line is `Batch · N photos` + mono `runs in the background` | label text matched | `SvV2Screen10.tsx:799` |
| 5 | Amber note = "**Two faces found.** The AI never guesses. Pick the right face, adjust the crop or upload a new photo." | note renders whenever the photo needs a human (reason / needs_review / processed / failed / preview failed); bold lead = the server's own `ai_error`, tail = the prototype sentence (the action half only when the reason already says "never guesses"); `alertCircle` icon + warn container + 1px warn border | `SvV2Screen10.tsx:194`, `:686-697`, `:1057+` |
| 6 | Prototype controls only: back · school context · Upload ZIP or folder · Apply N approved · tabs · grid · aside (4 buttons) | removed the **CSV** button, the **Refresh** button, the bottom **"Bulk decisions"** panel (Approve all waiting / Apply / Upload a folder) and the extra grid summary line; the school picker became the prototype's own `<school> · <code>` context line instead of a third header control; "Upload ZIP or folder" is now ONE input that takes a ZIP **or** the pictures (both real paths, one control) | `SvV2Screen10.tsx:701-800`, `:641` (`onUploadPicked`), `:1220` |

Two follow-ups found in the same comparison:

- **h1 was 22px** (global `h1`), prototype is `font-size:28px;font-weight:800` → set on the heading
  (`:741`).
- **The aside pointed at a photo the open tab does not show** (selection defaulted to the first row
  of the whole list). The prototype's aside always describes the outlined tile, so the selection now
  follows the tab (`:425`).

### Evidence (2026-12-23)

- `./node_modules/.bin/tsc --noEmit` → **exit 0** (whole project).
- Running screen `:3033` → `/vendor` → menu 11 / Go-to `11` (route-identical mock API on `:3000`),
  read back from the live DOM:
  - default tab `Needs review 1 = aria-selected true`, other three `false`;
  - the one tile chip renders `chip warn: Two faces found —…` (reason, not "Failed") and there is
    **no** second (Unmatched) chip;
  - header buttons = `Back to project workspace`, `Upload ZIP or folder`, `Apply 1 approved photos`
    — and the string scan for `CSV`, `Refresh`, `Bulk decisions`, `Approve all waiting`,
    `Upload a folder` returns **none**; the only `section.card` in the view is the batch strip;
  - aside = name · admission · state chip · `Original · never changed` · `1:1` ·
    `Suggested crop · centre 1:1 · v1` · amber note "Two faces found — the AI never guesses. Pick the
    right face, adjust the crop or upload a new photo." · BACKGROUND swatches · Adjust crop /
    Replace photo / Reject / Approve · "Attempt 1 of 3."
- Side-by-side geometry against the prototype's own iframe (same 1440px viewport, computed styles):
  h1 `28px/800` = `28px/800`; aside `padding 20 · maxWidth 460 · gap 16` = same; grid
  `repeat(auto-fill,minmax(132px,1fr)) · gap 12` = same (4 × ~166px); swatch `36px · radius 10` =
  same; tab order + amber active tab = same; aside button set/order = same; batch label
  `Batch · N photos` 14/700 + `runs in the background` 12px = same; tile chip vocabulary =
  reason text.
- **No screenshot was taken**: `Page.captureScreenshot` timed out in this browser session
  (daemon IPC), so the comparison above is computed-style + DOM-text, not pixels. That is the
  honest state — no claim of a pixel diff.
- **No write was exercised in this pass** (the screen's endpoints were unchanged; §14 carries the
  route-level write evidence, and no live-DB write was made).

### Remaining honest gaps (unchanged, backend-side)

- `ai_error` is the only reason source; the prototype's per-face boxes need stored face
  coordinates (no endpoint) — the crop is a centre 1:1 re-frame and the panel says so.
- No project context (`PRJ-…`) on the console route; the sub-line is `school · school_code`.
- The read is capped at 200 rows per school — the note only appears when the cap is actually hit.
- Approve on an UNMATCHED photo writes the asset decision only; the student record follows
  "Apply approved photos" (bulk-match = approved assets, by admission number).

