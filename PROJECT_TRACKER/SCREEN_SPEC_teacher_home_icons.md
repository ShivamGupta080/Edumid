# Teacher Home — Logo/Avatar + Quick-Action Icons + Icon Movement Parity (Stage 0)

**Comparison:** Prototype `D:/_edumid_main_all/02_DESIGN/Mobile_Design/teacher_app_hermes.html` vs Running build `http://127.0.0.1:8184/`

---

## Hero Avatar

| Element | Prototype (truth) | App (current) | Status |
|---|---|---|---|
| **Shape** | Person icon in circle (`T_teacherPhotoSvg()`) | Circular container with `m3Initials` text | ❌ Different content |
| **Size** | 72px (prototype `.id-hero .avatar` width/height) | 64px (code: `width: 64, height: 64`) | ❌ Different size |
| **Border/Radius** | `border-radius: 50%` via `.id-hero .avatar` | `BoxDecoration(shape: BoxShape.circle)` | ✅ Same circular shape |
| **Background/Gradient** | `var(--hm-grad)` — conic gradient from hero (line 1516) | `Colors.white.withOpacity(.18)` | ❌ Different fill |
| **Border** | `1.5px white opacity .35` (line 511) | `1.5px white opacity .35` (line 511) | ✅ Same |
| **Animation** | `animation:hmPulseRing 2.6s ease-out infinite` (line 1702) — pulse ring around avatar | `HmOnce` 900ms one‑time rotation wiggle (line 521-531) — no pulse ring | ❌ Different animation |
| **Initials/Content** | `T_teacherPhotoSvg()` (person SVG) | `m3Initials(_liveName)` — text initials | ❌ Different content |

**Hex / token refs:**
- Prototype avatar gradient: `--hm-grad` (line 1516): `linear-gradient(135deg,#4de3ff,#a78bfa,#ff6fd8,#5effc4)` conic
- Prototype pulse ring: `--hm-cyan` `#4de3ff` used in box-shadow (line 1516): `0 0 28px rgba(77,227,255,.5)`
- Chip gradient: `--hm-grad-soft` (line 1508, 1434): `linear-gradient(135deg,rgba(77,227,255,.16),rgba(167,139,250,.16))`

---

## Quick-Action Cards

| Element | Prototype (truth) | App (current) | Status |
|---|---|---|---|
| **Count** | 3 cards (Verify Students, Product Gallery, Recognition) (lines 2772‑2774) | 3 cards (same titles) | ✅ Same count |
| **Order** | 1. Verify Students (fact_check)<br>2. Product Gallery (storefront)<br>3. Recognition (share) | 1. Verify Students<br>2. Product Gallery<br>3. Recognition | ✅ Same order |
| **Card layout** | `quick-row` grid: 2 columns, `gap:12px`, each `.quick-card` with padding 16px, border radius 16px, hover `transform:translateY(-2px)` | Same `Wrap` + `SizedBox` layout with `spacing:12, runSpacing:12` | ✅ Same layout |
| **Icon per card** | `.qc-ic`: 44×44px, `border-radius:12px`, `var(--md-secondary-container)` fill, `var(--md-on-secondary-container)` icon (lines 444‑448) | `EdumidIconChip` size:44, radius:12, icon: `Icon(Icons.…)` with `color: cs.secondaryContainer` | ⚠️ Color may be near‑invisible |
| **Title** | `qc-title`: 15px, FontWeight 500 | Same `Text(widget.title, fontSize:15, FontWeight:w600)` | ✅ Same |
| **Subtitle** | `qc-sub`: 12px, color `var(--md-on-surface-variant)` | Same `Text(widget.sub, fontSize:12, fontWeight:w400)` | ✅ Same |

**Prototype line refs (2770‑2778):**
- `qc('goto-verify','fact_check','Verify Students',verPending+' pending')`
- `qc('goto-products','storefront','Product Gallery','Browse & order')`
- `qc('goto-social','share','Recognition','Share achievements')`

---

## Icon Chip (stat cards & quick-action chips)

| Element | Prototype (truth) | App (current) | Status |
|---|---|---|---|
| **Size** | 40×40px (stat-card `.st-ic`, line 803: `width:40 height:40`) | 44×44px (EdumidIconChip size:44, line 320) | ⚠️ Different size |
| **Radius** | 12px (line 803: `border-radius:12px`) | 12px (EdumidIconChip radius:12, line 321) | ✅ Same |
| **Fill gradient** | `var(--hm-grad-soft)` (line 1508) — cyan→violet at α .16 | Same `LinearGradient` default in `EdumidIconChip` (line 310‑313) | ✅ Same gradient |
| **Icon color** | `var(--hm-cyan)` `#4de3ff` (line 1508) — bright cyan on soft gradient | `cs.secondaryContainer` — may be near‑invisible on the soft gradient fill | ❌ Different / insufficient contrast |
| **Box‑shadow** | `inset 0 0 0 1px rgba(77,227,255,.3), 0 0 18px rgba(77,227,255,.18)` (line 1508) | Same default shadow in `EdumidIconChip` (line 315‑318) | ✅ Same |
| **Animation** | `hmIcFloat 3.6s ease-in-out infinite` (line 2089, 2101): `50%{transform:translateY(-3px)}` — continuous up‑down float | `IconMotion(kind: IconMotionKind.wiggle)` — 700ms rotation only (rotate −14°↔12°↔−6°), **no translateY** | ❌ Different movement |

**Prototype line refs:**
- `.st-ic` (line 1508): background, color, shadow
- `.st-ic svg` (line 2089): `animation:hmIcFloat 3.6s ease-in-out infinite`
- `@keyframes hmIcFloat` (line 2101): `50%{transform:translateY(-3px)}`

---

## Icon Movement / Animation

| Criterion | Prototype | App | Status |
|---|---|---|---|
| **Animation name** | `hmIcFloat 3.6s ease-in-out infinite` (line 2101) | `IconMotionKind.wiggle` (700ms rotation) | ❌ Different |
| **TranslateY** | `50%{transform:translateY(-3px)}` — moves up 3px, then down 3px continuously | No translateY; wiggle is rotate‑only | ❌ Missing |
| **Duration** | 3.6s, infinite | 700ms, plays once per tap (controlled by `_token`) | ❌ Different |
| **Easing** | `ease-in-out` | `easeInOut` on rotation keys | ⚠️ Same easing shape, different motion |
| **CSS‑anim-check verdict** | Filmstrip must show dy −3px across frames (4‑8 frames) | `ACTIVE_ANIMATIONS` non‑empty but `MOTION ≈ 0` for translateY — **FAIL** (prototype is continuous) | ❌ FAIL |

**Proof requirement:** `css-anim-check` filmstrip on app build must show icon position changing by −3px at 50% across frames. Tap‑only wiggle = FAIL.

---

## Colour Hexes (must match exactly)

| Token | Prototype Hex | App Hex | Match |
|---|---|---|---|
| `--hm-grad-soft` | `linear-gradient(135deg,rgba(77,227,255,.16),rgba(167,139,250,.16))` | Same gradient default in `EdumidIconChip` | ✅ Match |
| `--hm-cyan` | `#4de3ff` (used in `.st-ic` color, line 1508) | `cs.secondaryContainer` (different value) | ❌ Mismatch |
| Chip icon color | `var(--hm-cyan)` `#4de3ff` | `cs.secondaryContainer` (likely grey‑ish on light surface) | ❌ Different |
| Avatar gradient | `var(--hm-grad)` conic `#4de3ff→#a78bfa→#ff6fd8→#5effc4` | `Colors.white.withOpacity(.18)` overlay | ❌ Different |

---

## Summary of Differences (3‑5 lines)

1. **Avatar animation**: Prototype has continuous `hmPulseRing 2.6s ease-out infinite` pulse ring; app has one‑time `HmOnce` wiggle rotation — missing pulse ring.
2. **Avatar content**: Prototype uses `T_teacherPhotoSvg()` (person icon); app uses `m3Initials` text initials — different visual.
3. **Icon chip color**: Prototype uses `var(--hm-cyan)` `#4de3ff`; app uses `cs.secondaryContainer` which is near‑invisible on the soft gradient — contrast issue.
4. **Icon movement**: Prototype has continuous `hmIcFloat 3.6s ease-in-out infinite` with `translateY(-3px)`; app has tap‑only `IconMotionKind.wiggle` (rotate only, no translateY) — motion is broken.
5. **Avatar size**: Prototype 72px; app 64px — minor size mismatch.

---

## Screenshot Evidence

- **SBS (side‑by‑side)**: `D:/_edumid_main_all/_visual_audit/teacher/sbs_teacher_home.png`
- **Filmstrip (css-anim-check)**: `D:/_edumid_main_all/_visual_audit/teacher/anim_teacher_home_motion.json`
- Both captured at 390×844 viewport, teacher login `teacher3231@demo.edumid / EdumidDemo@123`, school `DEMO100`.

**Open/Fixed status:** All 5 items above are **OPEN** — the app does not match the prototype. Flutter agent should implement the spec values exactly.

---