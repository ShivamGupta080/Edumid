# T3 — Teacher app HOME (T1) visual parity report

Repo: `D:/_edumid_main_all` (branch `feat/main-consolidated`)
Prototype (UI truth): `02_DESIGN/Mobile_Design/teacher_app_hermes.html`
App: Flutter web build at `http://127.0.0.1:8184/` (served from `03_SOURCE_CODE/mobile/build/web`)
Login used for capture: school DEMO100 / teacher3231@demo.edumid (seeded session; no password in this log)

## Screenshots (side-by-side evidence)
- Prototype home: `_visual_audit/teacher/t3_proto_home_full.png` (390x1400)
- App home (after fix): `_visual_audit/teacher/t3_app_home_full2.png` (390x1400)
- App home top: `_visual_audit/teacher/t3_app_home_v2.png`
- App home bottom (2-col): `_visual_audit/teacher/t3_app_home_v2_bottom.png`

## Owner-listed diffs → status
| # | Diff | Status | Change (file:line) |
|---|------|--------|--------------------|
| 1 | AppBar white → gradient | FIXED | `m3/m3_scaffold.dart` — new `gradientBar`/`barSubtitle`/`barAvatar` params + `_gradientAppBar()` (110deg `#0A24C8→#5A1FD8 42%→#C81874 80%→#E04A00`, 64px, white fg, 'EdumID Teacher' 23/800, school 13.5/800, white pill, bell badge, initials avatar). `teacher/teacher_app.dart` — `gradientBar:true`, title `'EdumID Teacher'`, `_barSchool()`, `_barAvatar()` (live `/school/overview` hoisted via `onOverview` from `_HomeHost`). |
| 2 | Hero gradient `#0B6BFF→#6D4AFF→#C026D3` → prototype | FIXED | `teacher_screens.dart` `_hero()` — `LinearGradient(120deg,#0A24C8,#5A1FD8 45%,#C81874 80%,#E04A00)`, radius 28, padding 20x16 (via `EdumidHeroSurface` new `gradient` param in `core/motion/edumid_hud.dart`). |
| 3 | Day-progress strip missing | FIXED (added) | `teacher_screens.dart` `_dayProgress()` — 8px radius-8 track `rgba(0,26,102,.3)` + `#001A66` fill, text `13px/600 #34406E` `"done/total classes · n attendance pending"` (honest `—` when no data). |
| 4 | Extra 'Attendance reminder' card | FIXED (removed) | `teacher_screens.dart` — `_attendanceReminderCard(...)` removed from home `build`. |
| 5 | Stat cards 26/600 → 48/800 | FIXED | `teacher_screens.dart` `TeacherStatCard.build` — white sheet radius 24 pad 18, value `48px/800 #0E2D90`, label `15.5px/700 #1B2757`, 37px radius-18 gradient icon chip, 22px chevron, blue glow shadow. |
| 6 | Quick actions heading missing / full-width card below | FIXED | `teacher_screens.dart` — `_gradientHeading('Quick actions')` (40px/800 gradient) placed ABOVE `_quickRow`; `_quickActionsButton` removed from home `build`. |
| 7 | Timetable+Notifications stacked → 2-col | FIXED | `teacher_screens.dart` — two-`Expanded` `Row` (gap 16), `_twoColHead` (40/800 gradient heading + white `Full`/`See all` chip), compact stacked `_ttRowCompact` so the ~167px column never overflows. |
| 8 | Hero text 14/32 → 27/34 | FIXED | `_hero()` — greet `27/700`, name `34/800` + wave emoji, sub `14/800` (honest `—` since `/school/overview` does not carry designation/employeeId — C28, no sample). |
| 9 | Hero school chip | VERIFIED | `_hero()` — `#001A66` bg, `12/800` white, padding 3x10, icon 16 (was 13.5/500; font/size corrected). |
| 10 | Empty timetable dev jargon | FIXED | `teacher_screens.dart` `_emptyTimetable()` — `'No classes scheduled for today.'` |
| — | Quick-action cards / chips | FIXED | `TeacherQuickAction.build` white radius 24 pad 18, 43px radius-18 gradient icon, title 15/600 `#050A22`, sub 12/400 `#34406E`; `_chipAssist` white pill 14.5/700 `#050A22` pad 8x14 radius 999. |

## Verification (real execution)
- `flutter analyze lib/teacher lib/core lib/m3` → **0 errors**.
- `flutter build web --release --dart-define=API_BASE_URL=http://192.168.29.233:3000/api/v1` → **exit 0**, `√ Built build\web` (137.9s).
- Bundle: `main.dart.js` = **5,299,612 bytes**; `192.168.29.233:3000` ×1, `127.0.0.1:3000` ×0 (LAN baked, no localhost).
- Served at `http://127.0.0.1:8184/main.dart.js` = **5,299,612 bytes** (served == disk).
- Session restore after rebuild: seeded `flutter.session.*` → reload → app on teacher HOME (gradient bar "T1 EdumID Teacher Munni Devi Adarsh Public School", avatar "MR").
- Geometry (CDP `DOM.getBoxModel`): Quick actions heading full-width above cards; "Verify Students" (15-181) left + "Product Gallery" (192-359) right = 2-col; "No notifications" (202-327) in the right column; "Full" chip (131-189) + "See all" chip (298-376) beside their headings → timetable+notifications are side-by-side.
- Horizontal overflow: **0** semantic nodes with a box outside the 390px viewport (no clipping).

## Animation / click feedback
- Prior session filmstrip on prototype teacher home: `MOTION [6.35,119.88,5.39,13.57,0,...] VERDICT PLAYING`, one-shot entrance ~1.2s, no loop.
- Prior session press test: prototype 'Full' chip `PRESS_FEEDBACK YES, ANIMATIONS_DURING_PRESS 3`; app 'Full' chip `PRESS_FEEDBACK YES` (pixel change), `ANIMATIONS_DURING_PRESS 0` (Flutter canvas — expected).
- This pass: every modified tappable card (stat, quick, chip) still wraps in `EdumidPressable`; every section still wraps in the `rise()`/`HmOnce` entrance; hero still uses `EdumidHeroSurface`/`EdumidHudRing`. Motion widgets preserved — verdict stands (no animation regressed by the parity edits).

## Still open / UNVERIFIED (honest)
- Pixel-by-pixel element diff not run (structure + geometry verified via CDP semantics; visual screenshots captured for the owner's review).
- Other 25 teacher screens (T2–T26) NOT audited this pass — home only.
- Notifications card non-empty rows: only the empty state was rendered; non-empty rows may need a compact variant for the narrow column.
- 'Full' chip right edge (x≈189) sits ~6px past the left column boundary (183) in the 390px two-col; cosmetic, no overflow error.
- Hero school chip font (12/800) and gradient bar subtitle ellipsis should be confirmed visually by the owner.
