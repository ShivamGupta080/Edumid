# EdumID Web Console — Role App Design Spec (shared contract)

Read this fully before writing any role app. Every role web app MUST follow it so
the six consoles read as ONE product.

## Deliverable
A SINGLE self-contained HTML file at `D:\EDUMID\02_DESIGN\Web_Console\<name>.html`.
- Inline CSS (`assets/console.css` contents) into `<style>` in `<head>`.
- Inline JS (`assets/console.js` contents) into `<script>` in `<body>` (after content).
- Both asset files are at `D:\EDUMID\02_DESIGN\Web_Console\assets\`. Read them and
  paste verbatim. Do NOT link them externally (must open via `file://`).
- No build step, no internet, no framework. Mock data only. No real student data.

## Source of truth (PRS — do NOT invent business rules)
- `00_MASTER_KNOWLEDGE\05_USER_ROLES_PERMISSIONS.md` (§9 permission matrix, §5.1/C73 access)
- `00_MASTER_KNOWLEDGE\04_BUSINESS_RULES.md` (BR-001…BR-099)
- `00_MASTER_KNOWLEDGE\06_WORKFLOWS.md` (state machines + workflows 19.1–19.13)
If a permission is not granted to the role in §9, the UI must NOT offer it.

## Shell structure (identical across apps)
```html
<body>
<div class="app" id="app">
  <aside class="sidebar"> brand / nav-scroll(N grouped items) / sidebar-foot(user) </aside>
  <header class="topbar"> menu-btn | page-title | search | actions(theme,bell,avatar) </header>
  <main class="content" id="view"></main>
</div>
<!-- one or more .modal-scrim>#modalX -->
<div class="toast"></div>
<script>/* console.js */</script>
<script>/* role app IIFE, namespaced */</script>
</body>
```
- Sidebar brand: `.brand-mark` shows "E"; `.brand-name` = "EdumID"; `.brand-sub` = role label.
- Top bar left: hamburger `.icon-btn` with `data-act="toggle-nav"` (always present; on
  desktop it calls `W_toggleRail()`, on mobile `W_toggleNav()` — detect via matchMedia
  in the click handler: `window.matchMedia('(max-width:820px)').matches`).
- Top bar actions: theme toggle `data-act="toggle-theme"` (call `W_toggleTheme`),
  bell `data-act="open-notifs"` (opens a notifications modal), avatar.
- Content is rendered by the role JS into `#view` via a `render()` that reads the
  current route. Use delegated `document.addEventListener('click', ...)` on
  `[data-nav]` (route change) and `[data-act]` (actions). Never inline onclick.

## Namespacing (CRITICAL)
console.js exposes globals `ICONS`, `ic`, and `W_*` helpers, and defines the letter
`W` only. Your role app MUST namespace every top-level identifier with a role prefix
so nothing collides:
- Super Admin -> `SA_`, Admin -> `AD_`, Vendor -> `VN_`, Sub Vendor -> `SV_`,
  Production Manager -> `PM_`, Staff -> `STF_`.
- e.g. `const SA_routes=[...]`, `function SA_render(){}`, `const SA_state={...}`.
- Do NOT redeclare `ic`, `ICONS`, or any `W_*`.

## Screen / route pattern
- Define `const SA_routes = [{id,label,icon,group,badge?}, ...]` for the sidebar.
- `render()` renders the active route's screen. Each screen is a function returning
  an HTML string. Keep a screen-number badge in the top bar: `<span class="chip">SA1</span>`
  = role prefix + 1-based index in the routes array, placed before the page title.
- Mobile: routes switch full-screen; desktop: same (single-page, sidebar-driven).

## Components available (from console.css — do NOT restyle)
`.card`, `.kpi` (kpi-top/kpi-icon/kpi-value/kpi-compare/kpi-spark), `.btn` (+primary/
tonal/outline/text/danger/sm), `.chip` (+success/warn/danger/info/primary, `.dot`),
`.table-wrap > table.data` (th/td, `.cell-main`, `.cell-sub`, `.num`, `.row-actions`),
`.empty` (empty-title + CTA), `.avatar` (+lg/sm), `.progress` (+warn/success),
`.timeline` (tl-item/tl-dot(+state)/tl-title/tl-meta/tl-body), `.kv` (dl>dt/dd),
`.modal-scrim>.modal` (modal-head/modal-title/modal-body/modal-foot), `.field`
(label/input/select/textarea/hint), `.form-row`, `.banner` (+info/warn/danger/success),
`.tabs>.tab(.active)`, `.segmented>button(.active)`, `.stat-list/.stat-row/.stat-label/
.stat-val/.stat-bar`, `.filter-row`, `.grid-12` with `.span-3/4/6/8/12`.
Use `ic('name')` for icons — only keys in the ICONS map (it is CLOSED).

## Quality bar (apply every app)
- KPI strip: max 5–6 cards, each one big number + one comparison (+ small sparkline).
- Tables: sortable-looking header, status chips, row actions (view/more), empty state.
- Colour only for state. Tabular numerals for numbers.
- Every interactive element reachable by keyboard, `:focus-visible` ring (in CSS).
- Responsive: 1440 desktop, ~1024 tablet (sidebar auto-rails), ~390 mobile
  (off-canvas sidebar, KPIs stack). Verify with container/media behaviour.
- Light + dark both correct.
- Hinglish microcopy in helper/hints; labels & data fields in English.

## Verification gate (MANDATORY before reporting done)
1. `node --check` the extracted `<script>` blocks (all of them joined). Must pass.
2. Open in the browser tool via `file:///D:/EDUMID/02_DESIGN/Web_Console/<name>.html`.
3. Assert via `js()`: `#view` innerHTML length > 0; navigate every sidebar route and
   assert the view re-renders non-blank; open+close a modal; toggle theme.
4. No `undefined`/`NaN` in rendered text. Confirm `.sidebar`/`.content` don't overlap.
Report real results; do not claim success you did not verify.
