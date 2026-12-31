# Manual Live Proof — Principal P4A (Edge DevTools)

## Prerequisites:
- Edge browser running with CDP on :9222 ✅
- Flutter web app at http://127.0.0.1:8184 ✅
- Backend at http://127.0.0.1:3000/api/v1 ✅

## Steps:

### 1. Open Edge and navigate
- Edge already running at http://127.0.0.1:8184/
- Open Edge DevTools: F12 (or ⌘+Option+I)

### 2. Login as Principal
- URL bar: ensure `http://127.0.0.1:8184/`
- Credentials: `principal@demo.edumid` / `EdumidDemo@123`
- Click Sign in / Log in button

### 3. Capture screenshots (Edge DevTools → 📸 Capture full screenshot):
- `principal_home.png` — Home dashboard (all 12 snapshot tiles, class-wise summary, quick actions, attendance, production summary, notices)
- `principal_classes.png` — Classes screen (class list, Add Class button, Student List chevrons)
- `principal_classdetail.png` — Class detail / student roster screen
- `principal_students.png` — Students / Data screen (student tracker roster)
- `principal_student.png` — Student detail popup (8-stage journey, action buttons)

### 4. Animation gap (2 screenshots 0.6s apart on Home):
- `principal_anim_gap1.png` — Home screen, first capture
- Wait exactly 0.6 seconds
- `principal_anim_gap2.png` — Home screen, second capture
- Compare bytes: non-identical = animation running ✅

### 5. Dark mode:
- Edge DevTools → F12 → Rendering tab → Emulation → Add to cached images → prefs-color-scheme → dark
- `principal_dark.png` — Home screen in dark mode
- Restore to light mode (toggle off)

### 6. Node maps (Edge DevTools → Application tab → Service Workers → Fetch → right-click a request → Save as HAR):
- Save node maps for each screen to verify CDP coverage
- Store in _visual_audit/principal/ as *.json files

### 7. Verify each button performs a real action (no dead buttons):
- Home: tap on stat cards, quick action tiles, nav items → verify navigation
- Classes: tap on class tile → open class detail, tap "Student List" → open tracker
- Class detail: tap on student → open detail popup
- Students: tap on student row → detail actions (Send Print, Edit Profile, Mark Received)
- Student detail: tap Send Print → verify POST /school/students/:id/send-print, Mark Received → POST /orders/shipments/:id/receipt

