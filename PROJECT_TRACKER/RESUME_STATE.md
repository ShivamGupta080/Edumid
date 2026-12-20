# RESUME STATE — EdumID (PC restart snapshot)

**Saved:** 2026-12-20 (before PC restart by owner)
**Repo:** `D:\_edumid_main_all` · branch `feat/main-consolidated`
**HEAD:** `34f8426` feat(principal): home 'Design Studio' quick tile
**WIP snapshot commit:** `2061f35` "WIP snapshot (pre-restart): photo pipeline in progress" — backend photo lane ka adhoora kaam yahan safe hai (uncommitted code 0 risk ab).

---

## 1. Restart ke baad servers chalao (exact commands)

| Kya | Command | Port |
|---|---|---|
| **Postgres** (portable, service nahi hai — manual start). **`pg_ctl start` mat use karo — hang ho jaata hai aur shell kill hone par DB bhi mar jaata hai.** Seedha `postgres.exe` background me chalao | `"C:/Users/shiva/AppData/Local/pg/pgsql/bin/postgres.exe" -D "C:/Users/shiva/AppData/Local/pg/pgdata" -p 5433` (background, persist) | **5433** |
| **Backend** (DB = `edumid_pr8`) | `cd /d/_edumid_main_all/03_SOURCE_CODE/backend && npm run build && set -a && . /d/EDUMID/03_SOURCE_CODE/backend/.env && set +a && export DATABASE_URL=$(echo "$DATABASE_URL" \| sed 's#/edumid$#/edumid_pr8#') && export PORT=3100 && node dist/src/main.js` | **3100** |
| **App (web build)** | `cd /d/_edumid_main_all/03_SOURCE_CODE/mobile/build/web && python3 -m http.server 8181 --bind 0.0.0.0` | **8181** |

App URL: **http://192.168.29.233:8181/** · API base build me baked: **http://192.168.29.233:3100/api/v1**
Health: `curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:3100/api/v1/health` → 200, `.../8181/` → 200

---

## 2. Restart se jo lanes MAR jayengi (dobara dispatch karni hain)

| Lane (proc id) | Profile | Task file (scratch) | State |
|---|---|---|---|
| `proc_072b295adf4d` | edumid-backend | `photo_pipeline_task.txt` | **DONE (2026-12-20, backend)** — WIP `2061f35` finished: migration `0078` applied (teacher/staff grant + `photo_jobs.meta`), no review gate + instant profile link, in-process worker (crop+beautify+imgly BG removal) live-proven, unit suite green. Client wiring (Flutter "Processing…" UI) still pending. |
| `proc_a4975d53d8e6` | edumid-flutter | `push_flutter_task.txt` | **bas shuru hua tha** — poora dobara dispatch karo |

Task files path: `C:\Users\shiva\AppData\Local\hermes\profiles\edumid-lead\cache\scratch\`

---

## 3. Aaj ke owner rulings (binding)

1. **Teacher correction Endorse/Reject — RESOLVED, buttons rahenge.** Prototype `teacher_app_prototype.html:2459-2485` (C36 two-tier: raised → teacher endorsement → principal sign-off). Matrix §19.4 fixed (`f9a23d2`).
2. **Photo (owner ruling):**
   - Teacher/staff upload → **turant dikhegi, koi review gate nahi**
   - Parent upload → sirf jab `parents.photo_upload` ON (principal ne allow kiya); ON → turant
   - Student → `students.photo_upload` ON par turant
   - Same photo **tenant-wide** visible (ek hi student record)
   - Upload → **queue** → **crop + beautification + background removal** → profile **self-update with NEW link**
3. **Products module naya banega:** sub-vendor (vendor_staff/vendor_admin/main_vendor) pricing likhega, **teacher/staff/principal** dekhenge, do kinds: **VDP** (variable data printing) + **static**. Prototype truth `teacher_app_prototype.html:1475,1727-1740`. Task file ready: `products_module_task.txt`.
4. **Push A+B approved:** A = Web Push (self-hosted VAPID, free, HTTPS/localhost only) · B = Android native FCM + full-screen intent (Firebase Spark free, card nahi chahiye).

---

## 4. Lanes ka agla order (queue)

1. **backend**: photo pipeline resume (`2061f35` WIP) → phir **push backend** (`push_backend_task.txt`: migration `push_subscriptions`, `/push/*` routes, web-push + FCM v1 sender, `/parent/notices` me `readAt` fix)
2. **flutter**: push A+B (`push_flutter_task.txt`)
3. **backend**: **products module** (`products_module_task.txt`, migration 0079-ish → number check karo: photo lane 0078, push 0080)
4. **flutter**: photo UI (turant avatar + "Processing…" state) → products screens (gallery teacher/staff/principal + sub-vendor editor)
5. **baaki 9 roles ka parity audit** (owner, coordinator, super_principal, vice_principal, staff, driver, operator, bulk_upload, dashboards)
6. **Web console parity** (`03_SOURCE_CODE/web`) — abhi tak koi audit nahi

---

## 5. Owner ke pending actions

- **Firebase (B ke liye, ₹0):** console.firebase.google.com → project `edumid` → Add Android app, package **`com.edumid.edumid_app`** → `google-services.json` → `D:\_edumid_main_all\03_SOURCE_CODE\mobile\android\app\` → Build → Cloud Messaging → Enable → Project settings → Service accounts → Generate new private key → JSON ka **path** batao (chat me key paste mat karna)
- **Railway deploy** — prod `pgmigrations` 0065 par hai, local 0077+ → deploy se pehle reconcile (owner permission chahiye)
- `D:\_edumid_baseline` junction manually delete karna hai

---

## 6. UNVERIFIED (aaj tak)

- Incoming call screen ka **asli aawaz** (headless Chrome me audio device nahi; element+blob+`paused=false` proven)
- Design Studio home tile ka **live browser walk**
- Native (Android/iOS) clip playback — abhi honest message + download
- Photo pipeline **backend ab VERIFIED** (2026-12-20): upload → instant profile link → queue → crop/beautify/imgly BG removal → new `?v=<photoId>` link; fail path `failed` + original intact. **Baaki:** Flutter/web client wiring ("Processing…" UI) + `@imgly/background-removal-node` **AGPL-3.0 license** — prod se pehle owner ko batana
- Web Push LAN HTTP par **kaam nahi karega** (secure context) — localhost ya Railway HTTPS par hi

---

## 7. Demo credentials

- principal@demo.edumid / EdumidDemo@123 / DEMO100 (role school_admin)
- teacher@demo.edumid / EdumidDemo@123
- parent@demo.edumid / EdumidDemo@123 (ward Aarav Sharma · DEMOADM001 · Class 10-A)
- student: identifier `9876500001` / EdumidDemo@123 / DEMO100 / admissionNo DEMOADM001
- mainvendor@demo.edumid / EdumidDemo@123 + vendorCode (vendor login)

## 8. Test baseline (restart se pehle)

- flutter: **542/542 pass**, analyze 0 errors, build md5 **`1eaa8407aea1ada5dbc11bb6fd8d8cdd`** (5,030,197 B), served == disk ✓
- backend: unit **930/930** (photo lane ke WIP ke baad re-run karna hoga)
