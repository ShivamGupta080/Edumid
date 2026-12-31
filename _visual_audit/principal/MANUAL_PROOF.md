# Manual Live Proof — Principal P4A

## Steps to perform (manual, using Edge browser):

1. **Open Edge** — the app runs at `http://127.0.0.1:8184/`
   - CDP is active on Edge `:9222` (verified: page registered with websocket URL)

2. **Login as Principal**:
   - URL bar: `http://127.0.0.1:8184`
   - Credentials: `principal@demo.edumid` / `EdumidDemo@123`
   - Click Sign in

3. **Navigate P4A screens** — use bottom navigation or side menu:
   - **Home** (principal) — verify all 12 snapshot tiles, class-wise summary, quick actions (8 tiles), attendance bar, production summary, notices
   - **Classes** — verify class list, "Add Class" button, "Student List" per class chevron
   - **Class detail** (classstudents) — verify student roster for a class, tap on a student
   - **Students** (data) — verify student tracker roster, search, filter chips
   - **Student detail** — tap first student to open detail popup, verify stages, send print, mark received

4. **Screenshots** (via Edge DevTools F12 → 📸 Capture full screenshot):
   - `principal_home.png` — principal home dashboard
   - `principal_classes.png` — classes screen
   - `principal_classdetail.png` — class detail / student roster
   - `principal_students.png` — students/data screen
   - `principal_student.png` — student detail popup

5. **Animation gap** (2 screenshots 0.6s apart on Home):
   - `principal_anim_gap1.png` — home screen first capture
   - Wait 0.6 seconds
   - `principal_anim_gap2.png` — home screen second capture
   - Compare bytes: different = animation running

6. **Dark mode** (Emulation → prefs-color-scheme → dark):
   - `principal_dark.png` — home screen in dark mode
   - Restore to light mode

7. **Node map** (via Edge DevTools → Application → Service Workers → Fetch → Right-click → Save as HAR):

