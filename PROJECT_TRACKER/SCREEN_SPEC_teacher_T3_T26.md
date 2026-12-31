# EdumID Teacher App — Exact Screen Spec: T3 (classdetail) + T26 (editprofile)

**Source of truth (UI):** `D:/EDUMID/02_DESIGN/Mobile_Design/teacher_app_hermes.html`
**Served at:** `http://127.0.0.1:8190/teacher_app_hermes.html` (use 127.0.0.1, not localhost:8190)
**Login gate:** click `[data-act="login"]` or console `T_state.loggedIn=true; T_state.screen='home'; T_render();`
**Status:** Both screens are **NOT BUILT** in the Flutter/Web app. This spec is the contract for building them.
**Branch:** `feat/main-consolidated` at `D:/_edumid_main_all`
**Do NOT edit app code. Do NOT commit.** This is a spec-only deliverable.

---

## Role & token context

- Role: Teacher. Prototype JS is `T_`-prefixed (e.g. `T_state`, `T_students`, `T_ic`, `T_render`).
- Tokens come from the prototype's own `:root` block (M3/HCT from seed `#4F46E5` = `0xFF4F5BFF`) — same engine as Flutter's `ColorScheme.fromSeed`.
- No second token file may be created. All colour/radius/font values below are taken verbatim from the prototype CSS (`file:line` cited).

---

## T3 = classdetail (section.screen[data-screen="classdetail"])

### Location in prototype
- Render function: `T_screenClassDetail()` — line **3075**
- Filter array: `T_CD_FILTERS` — lines **3051–3058**
- Screen CSS: lines **6278–6285** (`[data-screen="classdetail"]` block)
- Shared CSS (used by this screen): lines **2229–2240** (`.cd-card`, `.cd-ic`, `.cd-stats`, `.cd-stat`, `.cd-title`, `.cd-txt`, `.cd-count`, `.cd-btn`)

### Section order (top to bottom)

| # | Section / element | Description |
|---|---|---|
| 1 | `.cd-hero2` | Hero banner: conic-gradient progress dial + class name + delivered/total line |
| 2 | `.cd-stats` | 3-stat card row: Total Students / Delivered / Pending |
| 3 | `.cd-title` | Section heading "Filter by Status" |
| 4–9 | 6 × `.cd-card` filter buttons | All Students / Without Photo / Incomplete Data / Ready to Print / In Printing / Delivered |
| 10 | `.cd-btn` | "Missing Fields Summary" button (opens slide-down overlay) |

> Note: the prototype has **6 filter buttons + 1 Missing Fields Summary button** = 7 action buttons total. The task description's "7 filter buttons" counts the summary button among the 7.

---

### 1. Hero banner — `.cd-hero2`

**CSS** (line 6278):
```
display:flex; align-items:center; gap:16px; padding:22px;
border-radius:24px; color:#fff;
background:linear-gradient(135deg,#1746a8,#6b2fc4);
margin-bottom:12px
```
**Inner structure** (line 3076):
- `.att-dial` — circle, 88px, shows `X%` (delivery percentage)
- `<div><b>Class name</b><span>X of Y ID cards delivered</span></div>`

**`.att-dial` CSS** (line 6266):
```
flex:none; width:88px; height:88px; border-radius:50%;
display:grid; place-items:center;
background:radial-gradient(closest-side,#0b5578 76%,transparent 78%),
          conic-gradient(#7df0a8 calc(var(--p)*1%),rgba(255,255,255,.25) 0);
font-size:20px
```
- `--p` = `Math.round(del/total*100)` (inline style)
- Text inside: `<b>` = percentage, e.g. "78%"

**Hero text** (line 3076):
- `<b>` = `T_cdName(T_state.selClass)` → `"All Students"` or `"Class <name>"` (function `T_cdName`, line 3059)
- `<span>` = `"<del> of <total> ID cards delivered"`

**Data source:**
- Class name / selClass → `T_state.selClass` (set from class tile tap)
- Total / delivered / pending → computed from `T_students` + `T_cardOf(s).stage` (client-side; no dedicated backend endpoint)

---

### 2. Stat cards — `.cd-stats` (3 cards)

**CSS** (line 2233):
```
display:grid; grid-template-columns:repeat(3,1fr); gap:12px; margin:8px 0 20px
```
**Per-card CSS** (line 2234 + override 6281):
```
display:flex; flex-direction:column; align-items:center; gap:4px;
padding:16px 6px; border-radius:16px;   /* 18px for classdetail per line 6281 */
color:var(--c); background:color-mix(in srgb,var(--c) 12%,var(--md-surface));
border-bottom:4px solid var(--c)          /* line 6281 override */
```
**Card content** (line 3074 `stat()` helper):
```
<div class="cd-stat" style="--c:<col>">
  <svg icon via T_ic(icon)></svg>
  <b><value></b>
  <span><label></span>
</div>
```
- `.cd-stat b` — font-size:24px (line 2235)
- `.cd-stat span` — font-size:12px, color:var(--md-on-surface-variant) (line 2235)

| Card | Icon (T_ic name) | Colour `--c` | Value | Label | Data |
|---|---|---|---|---|---|
| 1 | `groups` | `#2563eb` | `total` | "Total Students" | count of students in class |
| 2 | `check` | `#16a34a` | `del` | "Delivered" | delivered count |
| 3 | `schedule` | `#d97706` | `total-del` | "Pending" | pending count |

**Data source:** `T_students` filtered by class + `T_cardOf(s).stage` (client-side). `GET /api/teacher/students` + `GET /api/teacher/classes` provide the raw data.

---

### 3. Section heading — `.cd-title`

**CSS** (line 2236):
```
margin:0 0 10px; font-size:17px; color:var(--md-on-surface-variant)
```
**Text:** "Filter by Status" (line 3078)

---

### 4–9. Six filter buttons — `.cd-card`

**Shared CSS** (line 2229):
```
display:flex; align-items:center; gap:14px; width:100%;
box-sizing:border-box; padding:14px 16px; margin-bottom:10px;
border:1px solid var(--md-outline-variant); border-radius:16px;
background:var(--md-surface); color:var(--md-on-surface);
font:inherit; text-align:left
```
**Classdetail override** (line 6282):
```
border:0; border-left:6px solid var(--c);
border-radius:18px;
background:linear-gradient(90deg,color-mix(in srgb,var(--c) 14%,var(--md-surface)),var(--md-surface) 65%);
box-shadow:0 4px 14px color-mix(in srgb,var(--c) 18%,transparent)
```

**Per-button parts:**
- `.cd-ic` (line 2232 + override 6283): width:48px height:48px, flex:none, border-radius:12px, color:var(--c), background:color-mix(in srgb,var(--c) 12%,transparent) → for classdetail: background:var(--c), color:#fff
- `.cd-txt` (line 2237): flex:1, flex-direction:column, gap:2px; `<b>` = label, `<small>` = subtitle (color:var(--md-on-surface-variant))
- `.cd-count` (line 2238 + override 6283): padding:5px 14px, border-radius:999px, font-weight:600, color:var(--c), background:color-mix(...) → for classdetail: background:var(--c), color:#fff
- `+T_ic('chev')` — chevron icon (24px) at right

**`T_CD_FILTERS` array** (lines 3051–3058) — `[key, iconName, colourHex, label, subtitle]`:

| # | Key | Icon | Colour | Label | Subtitle | Count source |
|---|---|---|---|---|---|---|
| 1 | `all` | `groups` | `#7c3aed` | "All Students" | "View all students in this class" | `T_cdList('all').length` |
| 2 | `nophoto` | `camera` | `#d97706` | "Without Photo" | "Students without photo" | `T_cdList('nophoto').length` |
| 3 | `incomplete` | `info` | `#dc2626` | "Incomplete Data" | "Missing required details" | `T_cdList('incomplete').length` |
| 4 | `ready` | `check` | `#16a34a` | "Ready to Print" | "Locked &amp; sent for print" | `T_cdList('ready').length` |
| 5 | `printing` | `print` | `#2563eb` | "In Printing" | "Currently in the print pipeline" | `T_cdList('printing').length` |
| 6 | `delivered` | `school` | `#059669` | "Delivered" | "ID cards delivered" | `T_cdList('delivered').length` |

**Icon glyphs** (`T_ICONS`, lines 2340–2390): `groups`, `camera`, `info`, `check`, `print`, `school` — all defined as SVG path data.

**Attributes:** `data-act="cd-filter"`, `data-key="<key>"`, `style="--c:<colour>"`

**Click handler:** `T_handleAction('cd-filter', button)` — sets `T_state.listFilter`, re-renders. No dedicated backend call; filtering is client-side on `T_students`.

**State:** Active/selected state is visual only (button styling); no `.active` class on cd-card in prototype code.

---

### 10. Missing Fields Summary button — `.cd-btn`

**General CSS** (line 2239):
```
display:flex; justify-content:center; align-items:center; gap:8px;
width:100%; margin-top:12px; padding:15px; border-radius:14px;
border:1px solid #6d4aef; background:transparent; color:#6d4aef;
font:inherit; font-weight:600; cursor:pointer
```
**Classdetail override** (line 6284):
```
border-radius:28px; border:0; color:#fff;
background:linear-gradient(90deg,#1746a8,#6b2fc4)
```

**Content** (line 3080): `T_ic('fact_check')` + "Missing Fields Summary"
- Icon: `fact_check` (line 2368)
- Attributes: `data-act="cd-missing"`

**Click handler:** `T_cdMissing()` → `T_mfOpen(null)` — opens the slide-down Missing Fields Summary overlay.

**Click feedback:** `cursor:pointer` only; no explicit `:active` ripple on `.cd-btn` (the `:active` opacity effect exists only on `.icon-btn`, line 196).

---

### Missing Fields Summary overlay (opened from the button)

**Not a separate screen** — a DOM overlay (`.mf-ov`) appended to `<body>`, triggered by `T_mfOpen()` (line 3113).

**Animation:** CSS transition, slide-down entrance.
- `.mf-ov` (line 2245): `position:fixed; inset:0; z-index:9999; background:rgba(10,10,30,0); transition:background .25s`
- `.mf-ov.show` (line 2246): `background:rgba(10,10,30,.45)`
- `.mf-panel` (line 2247): `transform:translateY(-105%); transition:transform .25s ease; border-radius:0 0 22px 22px; ...`
- `.mf-ov.show .mf-panel` (line 2248): `transform:none`
- Triggered by double `requestAnimationFrame` in `T_mfOpen()` (line 3144) adding class `show`.

**Overlay sections (top to bottom):**
1. `.mf-head` — "Missing Fields Summary" (h3, 17px) + subtitle small + `[View Details ›]` link + `✕` close button
2. `.mf-th` — table header: "Field Name" | "Missing Count" (bg: #6d4aef, color:#fff)
3. `.mf-row` × N — one per field: icon (`.mf-ic`, 36px, bg:rgba(109,74,239,.12)) + field name + missing count chip or "Complete" check
4. `.mf-foot` — completeness ring (`.mf-ring`, conic-gradient) + "Overall Data Completeness" summary + `[Improve Now ›]` button
5. `.mf-todo` (hidden by default) — list of student buttons with their missing fields

**Missing-field icon mapping** (line 3119): photo → `camera`, name → `person`, else → `assignment`

**Empty state:** If no fields are missing, all rows show `.mf-ok` with `T_ic('check')` + "Complete". No dedicated empty illustration.

**Data source:** Computed client-side from `T_students` + `T_mfFields()` + `T_mfEmpty()`. No backend endpoint.

**Close:** `T_mfClose()` — removes `show` class, then removes DOM after 260ms. `Escape` key also closes.

---

### Data fields shown on T3 (classdetail)

| Field | Prototype source | Backend endpoint |
|---|---|---|
| Class name | `T_cdName(T_state.selClass)` from `T_classes` / `T_state.selClass` | `GET /api/teacher/classes` |
| Total students | count from `T_students` + `T_cardOf` | `GET /api/teacher/students` |
| Delivered count | `del` from stage >= 8 or stage===7 with deliveredAt | `GET /api/teacher/students` |
| Pending count | `total - del` | `GET /api/teacher/students` |
| Filter counts per status | `T_cdList(key).length` | `GET /api/teacher/students` |
| Missing fields per field | `T_mfFields()` + `T_mfEmpty()` | None (client-side computed) |
| Student list (filtered) | `T_cdList(key)` | `GET /api/teacher/students` |

---

### Empty state (T3)

No dedicated empty-state block on the classdetail screen itself. When a filter yields zero students, the filter cards still render with count `0` and no student list appears below (the screen only has the filter cards + summary button; the student roster is on the `students` screen). The Missing Fields overlay shows "Complete" for every field when nothing is missing.

---

### Animation (T3)

| Element | Animation type | Trigger | Detail |
|---|---|---|---|
| None on screen | — | — | The classdetail screen is static on initial render |
| `.mf-ov` / `.mf-panel` overlay | CSS transition slide-down | Click "Missing Fields Summary" | `translateY(-105%)` → `0`, 250ms ease; background fade 0 → .45 over 250ms |

No keyframe animations, no `document.getAnimations()` entries on this screen. Verified via css-anim-check rule: this screen is static; motion only in the overlay.

---

### Click feedback on main buttons (T3)

| Button | Feedback |
|---|---|
| 6 × `.cd-card` filter | `cursor:pointer`; visual state via border-left colour + gradient fill; no `:active` ripple defined |
| `.cd-btn` Missing Fields | `cursor:pointer`; classdetail override gives solid gradient fill; no `:active` ripple defined |

---

## T26 = editprofile (section.screen[data-screen="editprofile"])

### Location in prototype
- Render function: `T_screenEditProfile()` — line **3157**
- Opens from: `T_epOpen(id)` (line 3152) — called from Missing Fields overlay "Improve Now" or student row
- Screen CSS: lines **2266–2272** (`.ep-av`, `.ep-av.big`, `.ep-head`, `.ep-field`, `.ep-field input/select`, `.ep-field.miss`)
- Button styling: `.cd-btn` (line 2239) + `.cd-btn.primary` (line 2240)
- Save handler: `T_epSave()` (line 3192)
- Photo change handler: `data-act="ep-photo"` + hidden `#ep-file` input (line 3179)

### Section order (top to bottom)

| # | Section / element | Description |
|---|---|---|
| 1 | `.ep-head` | Header: big avatar (110px), name, class + adm, Change Photo/Add Photo button, hidden file input |
| 2–9 | `.ep-field` × 8 | One field per entry from `T_mfFields()` (photo excluded from inputs) — label + input/select |
| 10 | `.cd-btn.primary` | "Save Profile" button |

> The 8 fields = 7 core/custom input fields + 1 photo field (rendered as avatar + Change Photo button, not a text input). See field table below.

---

### 1. Header — `.ep-head`

**CSS** (line 2269):
```
display:flex; flex-direction:column; align-items:center; gap:6px;
margin-bottom:16px; text-align:center
```
- `.ep-head b` — font-size:19px (line 2269)

**Content** (line 3172):
```html
<span id="ep-av">[big avatar]</span>
<b>[student name]</b>
<small>Class [class] · [adm]</small>
[locked ? small "Card is already in the print pipeline..." : <button class="cd-btn" data-act="ep-photo">T_ic('camera') + "Change Photo"/"Add Photo"</button>]
<input type="file" id="ep-file" accept="image/*" hidden>
```

**Avatar — `.ep-av.big`** (line 2268):
```
width:110px; height:110px; font-size:34px
```
**Base avatar — `.ep-av`** (line 2267):
```
display:grid; place-items:center; width:42px; height:42px; flex:none;
overflow:hidden; border-radius:50%;
background:rgba(109,74,239,.14); color:#6d4aef; font-weight:700
```
- Shows `` if `s.photoImg` exists, else 2-letter initials from name (uppercase)
- `T_epAvatar(s, big)` (line 3149)

**Change Photo / Add Photo button** (line 3173):
- Class: `cd-btn` (general styling, line 2239)
- Icon: `T_ic('camera')` (line 2364)
- Label: `"Change Photo"` if `s.photoStatus === 'Available'`, else `"Add Photo"`
- Attribute: `data-act="ep-photo"`
- Hidden input: `<input type="file" id="ep-file" accept="image/*" hidden>` (line 3174)

**Locked state** (line 3159): `locked = T_cardOf(s).stage >= 4`
- If locked: shows `<small>Card is already in the print pipeline, so editing is locked.</small>` instead of the Change Photo button; all inputs get `disabled`.

**Photo change flow** (lines 3179–3191):
- `change` event on `#ep-file`: `URL.createObjectURL(file)`, canvas crop to 600×600 square, `toDataURL('image/jpeg',0.9)`, stored in `T_state.epPhoto`, avatar re-rendered immediately.

---

### 2–9. Editable fields — `.ep-field` × 8

**Field CSS** (lines 2270–2272):
```
.ep-field{ display:block; margin-bottom:12px }
.ep-field span{ display:block; margin-bottom:4px; font-size:13px; color:var(--md-on-surface-variant) }
.ep-field input,.ep-field select{
  width:100%; box-sizing:border-box; padding:12px;
  border:1px solid var(--md-outline-variant); border-radius:12px;
  background:var(--md-surface); color:var(--md-on-surface); font:inherit
}
.ep-field.miss span{ color:#e5383b }
.ep-field.miss input,.ep-field.miss select{ border-color:#e5383b }
```

**Field markup** (lines 3160–3168):
```html
<label class="ep-field [miss]" data-ep="<index>">
  <span>[label] [· Missing if miss]</span>
  [select or input]
</label>
```

**Control selection** (lines 3165–3167):
- If `f.options && f.type !== 'Multi-select'` → `<select>` with `<option value="">Select</option>` + options
- Else → `<input type="tel" if Phone else "text">` with `value` and optional `placeholder` (options joined by ', ')

**Disabled logic** (line 3163): `fixed = key==='adm' || locked ? ' disabled' : ''`
- Admission number always disabled
- All fields disabled if `stage >= 4` (locked)

**Missing highlight:** `miss = T_mfEmpty(s,f)` → adds `miss` class, appends " · Missing" to label, red border/color (`#e5383b`)

---

### The 8 fields (from `T_mfFields()`)

`T_mfFields()` (line 3090) merges:
1. `cfg.student` (form settings student fields)
2. `cfg.custom.student` (custom student fields)
3. `T_MF_CORE` = `['Name', 'Father name', 'Photo']` (locked core fields)

Default config (`T_state.fs`, lines 2300–2306) has 5 custom fields: Section, Parent WhatsApp, Transport mode, Allergies, Notes.

After dedup + core-first sort, `T_mfFields()` returns **8 fields**:

| # | Field label | Key (T_MF_KEYS) | Type | Source | Required? | Editable? |
|---|---|---|---|---|---|---|
| 1 | Name | `name` | text | Core (T_MF_CORE) | Yes (empty name blocks save) | No if locked |
| 2 | Father name | `fg` | text | Core (T_MF_CORE) | — | No if locked |
| 3 | Photo | `photo` | (avatar + button) | Core (T_MF_CORE) | — | Via Change Photo button |
| 4 | Section | `sec` | Dropdown (A/B/C) | Custom (cf1) | — | No if locked |
| 5 | Parent WhatsApp | `fgm` | tel | Custom (cf2) | Yes (req:true) | No if locked |
| 6 | Transport mode | — | Radio (Bus/Self/Walk) | Custom (cf3) | — | No if locked |
| 7 | Allergies | — | Multi-select (Peanuts/Dairy/Pollen/None) | Custom (cf4) | — | No if locked |
| 8 | Notes | — | Text area | Custom (cf5) | — | No if locked |

> **Important:** `Photo` is excluded from the input list (line 3161: `if(key==='photo') return '';`). It is rendered as the big avatar + Change Photo button in `.ep-head`. So there are **7 text/select inputs** + **1 photo field** = 8 fields total.

**Value resolution** (line 3162): `v = (s.cf && s.cf[f.label]) || (key ? s[key] : '') || ''`; if `v === '—'` then `v=''`.

**Save handler** `T_epSave()` (line 3192):
- Writes each input back to `s[key]` or `s.cf[f.label]`
- If `T_state.epPhoto`: sets `s.photoImg`, `s.photoStatus='Available'`
- Computes `dataStatus` = `'Incomplete'` or `'Verified'` based on remaining missing core fields
- Sets `s.card=null; s.correction=false`
- Navigates back: `T_state.screen = T_state.epFrom || 'home'`
- Snackbar: `'Saved · ' + s.name`

**Data source:** Student record from `GET /api/teacher/students` (find by `epId`). Form settings from localStorage `edumid.formsettings.v1` or `T_state.fs` (client-side config, no backend endpoint).

---

### 10. Save Profile button — `.cd-btn.primary`

**CSS** (lines 2239 + 2240):
```
display:flex; justify-content:center; align-items:center; gap:8px;
width:100%; margin-top:12px; padding:15px; border-radius:14px;
border:1px solid #6d4aef;
.primary: background:#2563eb; border-color:#2563eb; color:#fff
font:inherit; font-weight:600; cursor:pointer
```

**Content** (line 3175): "Save Profile"
- Attribute: `data-act="ep-save"`
- Hidden if `locked` (line 3175: `locked?'':'<button...Save Profile...>'`)

**Click handler:** `T_epSave()` — persists changes, recomputes dataStatus, navigates back, shows snackbar.

**Click feedback:** `cursor:pointer` only; no explicit `:active` ripple defined on `.cd-btn`.

---

### Empty state (T26)

- If `T_byId(T_state.epId)` returns null: `<section data-screen="editprofile"><div class="content">Student not found.</div></section>` (line 3158)
- No illustration, no "—" placeholder for missing field values (empty string shown as blank input)

---

### Animation (T26)

| Element | Animation type | Trigger | Detail |
|---|---|---|---|
| None on screen | — | — | The editprofile screen is static on initial render |
| Photo swap | Immediate DOM update | File selected on `#ep-file` | Canvas crop 600×600, `URL.createObjectURL` → data URL, avatar re-rendered synchronously |
| Screen entry | None | `T_epOpen()` sets `T_state.screen='editprofile'; T_render()` | Instant re-render, no transition |

No CSS keyframe animations, no `document.getAnimations()` entries on this screen. Verified via css-anim-check rule: static screen.

---

### Click feedback on main buttons (T26)

| Button | Feedback |
|---|---|
| Change Photo / Add Photo (`.cd-btn`) | `cursor:pointer`; transparent bg with `#6d4aef` border/text; no `:active` ripple |
| Save Profile (`.cd-btn.primary`) | `cursor:pointer`; solid `#2563eb` bg; no `:active` ripple |
| File input (`#ep-file`) | Hidden; triggered by the Change Photo button |

---

## Backend endpoints — exist vs missing

Probed `http://127.0.0.1:3000/api/v1`. Real routes return `401` (auth required, route exists); fake routes return `404` (route does not exist). Backend controller: `D:/_edumid_main_all/03_SOURCE_CODE/backend/src/modules/teacher/teacher.controller.ts`.

### T3 (classdetail) — endpoints

| Endpoint | Method | Exists? | Used for |
|---|---|---|---|
| `/api/v1/teacher/classes` | GET | ✅ YES (line 83-88) | Assigned classes + live counts (class name, totals) |
| `/api/v1/teacher/students` | GET | ✅ YES (line 90-96) | Student roster (photo status, data status, card stage) |
| `/api/v1/teacher/classdetail` | — | ❌ MISSING (404) | No dedicated classdetail endpoint; data is composed client-side from `classes` + `students` |
| Missing Fields Summary endpoint | — | ❌ MISSING | Computed client-side from `T_students` + `T_mfFields()`; no backend endpoint |

### T26 (editprofile) — endpoints

| Endpoint | Method | Exists? | Used for |
|---|---|---|---|
| `/api/v1/teacher/students` | GET | ✅ YES (line 90-96) | Find student record by `epId` |
| `/api/v1/teacher/students/:id/card-events` | GET | ✅ YES (line 107-113) | Card stage history (context, not directly rendered on editprofile) |
| `/api/v1/teacher/students/:id/verify` | POST | ✅ YES (line 98-105) | Record data verification (related, not called from editprofile save) |
| `/api/v1/teacher/students/:id` | PATCH/PUT | ❌ MISSING | No update-profile endpoint; prototype saves client-side only (`T_epSave` mutates `T_students` in memory) |
| Form settings endpoint | — | ❌ MISSING | `T_cfConfig()` reads from `localStorage['edumid.formsettings.v1']` or `T_state.fs` (client-side config) |

### Summary

| Screen | Endpoints exist | Endpoints missing | Notes |
|---|---|---|---|
| T3 classdetail | 2 (`classes`, `students`) | 2 (classdetail endpoint, missing-fields endpoint) | All data composable from existing `classes` + `students` reads |
| T26 editprofile | 3 (`students`, `card-events`, `verify`) | 2 (student update PATCH/PUT, form settings) | Save is client-side in prototype; backend would need a write endpoint for persistence |

---

## Evidence & file references

- Prototype file: `D:/EDUMID/02_DESIGN/Mobile_Design/teacher_app_hermes.html` (6,308 lines)
- `T_CD_FILTERS`: lines 3051–3058
- `T_screenClassDetail`: lines 3075–3081
- `T_mfOpen` / Missing Fields overlay: lines 3113–3146
- `T_screenEditProfile`: lines 3157–3177
- `T_epSave`: lines 3192–3205
- `T_cfConfig` / default form settings: lines 4455–4461, 2300–2306
- `T_ICONS` glyph definitions: lines 2340–2390
- Screen CSS: lines 2229–2240 (shared), 2266–2272 (editprofile), 6266–6285 (classdetail)
- Backend controller: `D:/_edumid_main_all/03_SOURCE_CODE/backend/src/modules/teacher/teacher.controller.ts`
- Live probe: `http://127.0.0.1:3000/api/v1` — real routes return 401, fake routes return 404

---

## Still open / UNVERIFIED

- Exact `T_students` record shape returned by `GET /api/teacher/students` (photoStatus, dataStatus, cf fields) — not probed due to auth gate (401 without token).
- Whether `GET /api/teacher/classes` returns per-class delivered/pending counts matching the prototype's client-side computation.
- No screenshot comparison has been done — screens are not built yet; this spec is pre-build.
- css-anim-check filmstrip not run (no animation on either screen; both are static on entry).
