# VISUAL PARITY AUDIT — prototype (Hermes) vs running build

Date: 2026-12-21 · READ-ONLY audit (no code edit, no build, no deploy)
Build: http://127.0.0.1:8184 (Flutter web, built 17:52 today from `D:\_edumid_main_all\03_SOURCE_CODE\mobile`)
Prototype served at http://127.0.0.1:8199 (folder `D:\EDUMID\02_DESIGN\Mobile_Design`)
Viewport: 390x844 CSS @ dsf 2 (PNG 780x1688). Headless Chrome 143, `--headless=new --enable-unsafe-swiftshader`.
Login used: parent@demo.edumid / EdumidDemo@123 / DEMO100 (prod API), teacher@demo.edumid, principal@demo.edumid (all `EdumidDemo@123`, from `backend/scripts/seed-demo-*.js`).

---

## 1. Screenshots (all under `D:\_edumid_main_all\_visual_audit\`)

| Role | Prototype #full | Prototype #ultra | Build |
|---|---|---|---|
| Parent (home) | `parent\home_proto_full.png` | `parent\home_proto_ultra.png` | `parent\home_build.png` |
| Parent (dark, same theme as build) | `parent\home_proto_dark_top2.png` | — | `parent\home_build.png` |
| Parent (scrolled) | `parent\home_proto_full_s2.png`, `..._s3.png` | — | `parent\home_build_p2.png`, `_p3`, `_p4` |
| Teacher (home) | `teacher\home_proto_full.png` (+`_s2`,`_s3`) | `teacher\home_proto_ultra.png` | `teacher\home_build.png` |
| Principal (home) | `principal\home_proto_full.png` | `principal\home_proto_ultra.png` | `principal\home_build.png` |
| Student (home) | `student\home_proto_full.png` | `student\home_proto_ultra.png` | **NOT CAPTURED** (see §5) |

Side-by-side sheets (owner ko dikhane ke liye): `parent\cmp_home_small.png`,
`parent\cmp1_header_hero.png`, `parent\cmp2_wards_status.png`,
`parent\mont_build_pages.png`, `parent\mont_proto_pages.png`.

Prototype #ultra ka matlab (verified): layout same, saare glow/shadow/gradient-border/aurora OFF
(`parent_app_hermes.html:2104-2131` — `html.hm8-ultra *{animation:none;box-shadow:none}`,
`#hmAurora` display:none). Ultra screenshot me cards flat hain, koi glow nahi.

---

## 2. Top-20 diffs — PARENT home (priority HIGH → LOW)

| # | Screen | Diff | Prototype evidence | Flutter fix | Impact |
|---|---|---|---|---|---|
| 1 | Parent home | Theme default: prototype **light** (`#EAF0FF`), build **dark** by default | `parent_app_hermes.html:2` (`data-theme="light"`), `:1651` (`background:#EAF0FF`) | `lib/main.dart:152-155` — `darkTheme` + `themeMode` default DARK (comment: "owner ruling 2026-12-21"). Prototype wins → default light karo, ya owner se ruling confirm karao | HIGH |
| 2 | Parent home | Hero card me **holographic conic-gradient border + glow missing**; build me sirf solid hairline border | `:1845` & `:1910` (`conic-gradient(from var(--hm-ang),…)` border-box), `:666` (`.id-hero{box-shadow:0 10px 24px}`) | `lib/parent/parent_hermes.dart:55-70` `ParHeroCard` — `Border.all(color: ext.glassBorder)`; conic gradient border chahiye (ShaderMask / gradient BorderSide), Full tier par | HIGH |
| 3 | Parent home | Hero sub-line: build `"— · Green Valley Public School"` vs prototype `"Father / Guardian 1 · Green Valley Public School"` | `:3158` `hero-sub = parent.relation + ' · ' + student.school` | `lib/parent/parent_screens.dart:444` `Text('$kParEmpty · ${w.school}')` — relation field API me nahi hai → **backend gap** (parent relation) | HIGH |
| 4 | Parent home | Hero chips: build me phone + session **dash (`—`)** aur low-contrast translucent white; prototype me masked phone `+91 98•••••543` + `2026–27` white-on-dark chips | `:3159-3162` (`.hm-chip` phone + session) | `parent_screens.dart:452-461` `PrActionChip(live.phone…)`, `PrActionChip(w.session…)` + `container:0x33FFFFFF` — data null (API) + chip contrast `0x33FFFFFF` → prototype `onPrimaryContainer` | HIGH |
| 5 | Parent home | Card surfaces: build ke cards flat (solid border), prototype me har card par glass + holographic gradient border + hover glow | `:1835-1858` (holographic HUD card block), `:1407` (`[data-theme=light] .card`) | `parent_hermes.dart:71+` `ParGlassCard` — border solid `cs.outlineVariant`; glassBorder + gradient border add karo | HIGH |
| 6 | Parent home | Build me **"Call alerts" banner** (extra element) jo prototype home me nahi hai | prototype home `:3152-3176` me banner nahi | `lib/parent/parent_app.dart:557` `Text('Call alerts'…)` — prototype ke hisaab se home se hatao ya sirf notification screen par rakho | HIGH |
| 7 | Parent home | Wards: build `My wards (1)` + ek chip (icon + "Aarav"); prototype `My wards (4)` + 4 chips jisme initials (AS/DS/KS), name, status dot, selected state | `:3164` `wardChips()`, `:3826-3835` ward chip markup | `parent_screens.dart:476-482` `CountUpText('My wards (${wards.length})')` + `parWardChips(...)` — count/data gap (demo DB me 1 ward) + chip design (initials + dot missing) | HIGH |
| 8 | Parent home | ID-card project status rows: build me 3 rows **red pill + "—"**, prototype me green `Captured` / amber `Ready for Review` / `Proof Ready` | `:3166` `statusSummary()`, pills `:685-687` (`.pill.ok/.warn/.bad`) | `parent_screens.dart:144-170` `parStatusSummary` — status data API se nahi aa raha (backend gap); pill colour mapping bhi check | HIGH |
| 9 | Parent home | Card title: build `"Workflow"` vs prototype `"ID Card Status"` (same 6-step tracker) | `:3167` `statusFlow()`, step labels `:3171` area | `parent_screens.dart:178` `Text('Workflow')` → `'ID Card Status'` | MED |
| 10 | Parent home | Next step: build `1 of 4 done` / "Verify student data"; prototype `2 of 4 done` / "Proof ready — review it" | `:3168` `nextSteps(student)` | `parent_screens.dart:250` — data-driven (proof status API), text hi nahi | MED |
| 11 | Parent home | Quick action tile **text truncate**: build me "Correction Requ…"; prototype me pura "Correction Request" | `:423` `.quick-grid`, `:426-442` `.quick-card`, `:1856` padding 18px | `parent_screens.dart:494-505` `GridView.count(childAspectRatio:1.18)` + tile label — ratio badhao / FittedBox / maxLines 2 | MED |
| 12 | Parent home | Quick tile icons: build me coloured rounded-square icon tile (flat, koi glow nahi); prototype me glossy icon tile with pulsing glow ring + gradient | `:436-441` `.quick-card .qc-ic`, `:1858-1860` glossy icon tiles (`box-shadow` + inset) | `ParentQuickAction` (parent_screens.dart ~:2060) — icon container par glow shadow + inset highlight | MED |
| 13 | Parent home | Avatar: build 60px (r:30) translucent white fill; prototype 72px solid fill + ring | `:409-412` `.id-hero .avatar{width:72px;height:72px}` | `parent_screens.dart:438` `parAvatar(context, live.fullName, r: 30)` → 36 | MED |
| 14 | Parent home | App bar: prototype me `Rakesh` (name) + bell with red badge `9` + palette (theme) button; build me sirf title + bell (badge count dikhai nahi deta) | `:82-94` `.appbar`, `:660` rail theme button | `lib/parent/parent_app.dart:518` appbarFor titles — sub-title (name) + bell badge count + theme action missing | MED |
| 15 | Parent home | Bottom nav active item: build **teal** pill; prototype purple/secondary-container pill | `:129-131` `.nav-item.active .nav-ic{background:var(--md-secondary-container)}` | parent_app.dart:111-113 `M3Destination` — active indicator colour token se aata hai; secondaryContainer par set karo | MED |
| 16 | Parent home | Hero radius: build 28 vs prototype 24; padding 16 vs 20/16 | `:399-403` `.id-hero{border-radius:24px;padding:20px 16px}` | `parent_screens.dart:437` `ParHeroCard(radius: 28)` → 24, padding 20/16 | LOW |
| 17 | Parent home | "Verified Parent" pill: build dark-purple pill, prototype light `on-primary-container` pill with verified icon | `:416-420` `.id-hero .hero-tag` | `parent_screens.dart:462` `PrPill('Verified Parent', tone: PillTone.ok)` — hero par onPrimaryContainer tone | MED |
| 18 | Parent home | Tier chip: build me content ke andar "Animations · Full (auto)"; prototype me sirf bottom-left dev control "Anim: Auto · Full" | `:4706` dev button; prototype content me chip nahi | `parent_hermes.dart:159` — production me chip optional; parity ke liye hide karo (dev-only affordance) | LOW |
| 19 | Parent home | `⇄ Roles` button prototype me hai, build me nahi — **par ye prototype ka dev link hai** (`role_hub.html`, position:fixed), app UI nahi | `:4378-4386` (`a.textContent='⇄ Roles'; a.href='role_hub.html'`) | koi fix nahi chahiye — build me na hona sahi hai | NONE (false positive) |
| 20 | Parent home | Ultra tier: prototype ultra me aurora + glow + gradient border off (`box-shadow:none`); build ka ultra code path `mp.off` hai par conic border kabhi add hi nahi hua → ultra/full me visual farq nahi aayega | `:2104-2131` ultra CSS | `parent_hermes.dart:62-67` — border add karne ke baad `mp.flatSurfaces` par solid `outlineVariant` rakho | LOW |

---

## 3. Teacher home — main diffs (short)

Prototype: `teacher\home_proto_full.png` · Build: `teacher\home_build.png`

| # | Diff | Prototype evidence | Flutter fix | Impact |
|---|---|---|---|---|
| T1 | Build login ke baad **"Data" screen** par land karta hai (`T3 · Data`, school card, "Data Sections"), prototype ka landing **home hero** hai | `teacher_app_hermes.html:2253` (`screen:'login'` → login ke baad `'home'`), `T_SCREENS:2289` me `home` pehla | `lib/teacher/*` ka default route (RoleRouter / teacher shell) → `home` set karo | HIGH |
| T2 | Prototype hero: "Good evening Priya Verma", "Senior Teacher · EMP-GVPS-0421", school pill, `1/2 classes · 1 attendance pending` progress bar — build ke Data screen par ye sab nahi | `teacher_app_hermes.html` hero markup (screenHome) | teacher home widget — hero + progress bar add (agar home route fix ho jaye to already hai, verify karo) | HIGH |
| T3 | Header: prototype `T1` + "EdumID Teacher" + school + bell(3) + theme palette; build `T3` + "Data" + bell | `:2660` rail/theme button | appbar title/subtitle + bell badge | MED |
| T4 | Stat cards: prototype glowing gradient border cards (2 cards); build school card plain gradient | same holographic block (`:1845`) | teacher card widgets → gradient border | MED |

Note: teacher build screenshot **Data screen** ka hai, home ka nahi — isliye T2 ke pixels
verify nahi ho paye (route fix ke baad dobara shot lena hoga). UNVERIFIED: teacher home.

## 4. Principal home — main diffs (short)

Prototype: `principal\home_proto_full.png` · Build: `principal\home_build.png`

| # | Diff | Prototype evidence | Flutter fix | Impact |
|---|---|---|---|---|
| P1 | Theme: prototype light, build dark (same as parent #1) | `principal_app_hermes.html` `data-theme="light"` | main.dart:152-155 | HIGH |
| P2 | Hero: prototype light blue→white gradient card, dark navy avatar `DR`, dark navy school pill; build dark teal gradient + cyan avatar `DP` | hero CSS same `.id-hero` family | principal hero widget — gradient stops + avatar fill | HIGH |
| P3 | Stat cards: prototype glowing gradient borders (blue→orange, purple) + numbers 3 / 355; build flat teal/purple cards + 2 / 6 | holographic card block `:1845` | principal stat card widget | MED |
| P4 | Header: prototype "EdumID Principal" + school name; build "PR1 · Home" + menu + bell(4) — title text mismatch | `:82-94` `.appbar` | principal appbar title | MED |

---

## 5. Jo compare NAHI kar paya (honest)

1. **Student build** — koi student credential nahi diya gaya. Student login = school code + admission no + student password
   (prototype demo: `ADM-2024-0871`), aur woh password mere paas nahi. Isliye `student\home_build.png` **nahi** hai → UNVERIFIED.
   Student prototype (`#full`, `#ultra`) capture ho gaye hain.
2. **Teacher home pixels** — build ne "Data" screen dikhaya, home route par nahi pahuncha → UNVERIFIED (T1 ke baad re-shoot).
3. **Side-by-side vision compare** — `vision_analyze` par composite (do screenshots ek image me) lagatar
   "Request timed out" de raha tha (8 tries). Isliye **per-image region analysis** kiya (dono side ka detailed
   read), aur diffs usse nikale. Dono original screenshots + composite sheets `_visual_audit\` me hain — owner khud
   side-by-side dekh sakta hai.
4. **Scroll-depth**: prototype home content 2756 px hai (`main.scrollHeight`), build ~4 screens — poora bottom
   (last quick-action tiles + footer) dono taraf capture hua, par exact scroll offsets match nahi kiye.
5. **Large text scale / 360 / 414 / 768 / 1280** — is audit me nahi kiya (sirf 390x844). UNVERIFIED.

---

## 6. Backend / data gaps (Flutter fix nahi — @edumid-lead ko)

| Field | Prototype | Build | Kahan |
|---|---|---|---|
| Parent relation ("Father / Guardian 1") | dikhta hai | `—` | parent_screens.dart:444 |
| Parent phone (masked) | `+91 98•••••543` | `—` | parent_screens.dart:452 |
| Session/year | `2026–27` | `—` | parent_screens.dart:455 |
| Wards count | 4 | 1 (demo DB) | parent_screens.dart:476 |
| Photo / Data / Proof / ID card status | Captured / Complete / Ready for Review / Proof Ready | Captured / — / — / — | parent_screens.dart:144-170 |
| Proof "next step" text | "Proof ready — review it", 2 of 4 | "Verify student data", 1 of 4 | parent_screens.dart:250 |

Ye prototype-vs-build data gap hai, UI bug nahi — screen bani hui hai aur absent field `—` render karta hai (rule ke mutabik sahi).

---

## 7. Verdict

Parent home ka **structure** (hero → wards → status → workflow → next step → quick actions → 4-tab nav)
prototype ke saath match karta hai — **visual language match nahi karta**: prototype ka
holographic border + glow + glass (Full tier) build me nahi hai, hero chips/wards/status demo data se
khali hain, aur default theme ulta hai (light vs dark). Owner ka "90x better" verdict isi gap se aata hai.

Sabse bada single win: **#2 + #5 (gradient border + glass) aur #1 (theme default)** — in 3 se screen
turant prototype jaisi lagegi. Uske baad #3/#4/#7/#8 backend data.
