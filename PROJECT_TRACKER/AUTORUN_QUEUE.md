# AUTORUN QUEUE — EdumID full-stack prototype parity

Owner ne 2026-12-27 ko standing order diya: **poore stack ko prototype se match karo, bina sawaal,
aur har lane khatam hone par `edumid-git` se commit.** Koi approval mat maango.

## GENERAL BRIEF (har lane ko yahi text + wave ke screens bhejo)

```
PROJECT: EdumID. Repo D:/_edumid_main_all (branch feat/main-consolidated). D:/EDUMID read-only.
SKILLS (load karo): edumid-prototype-parity (+ references/cdp-button-parity.md, references/animation-docs.md)
  + edumid-flutter-web-build-deploy (mobile lanes) / edumid-ui-enricher (web lane).
UI TRUTH: prototype HTML in 02_DESIGN/Mobile_Design/<role>_app_prototype.html (teacher: teacher_app_hermes.html,
  home section line 2755). Serve: python -m http.server 8190 (sirf http://localhost:8190 chalega).
ANIMATION DOCS: C:/Users/shiva/AppData/Local/hermes/profiles/edumid-lead/cache/scratch/anim2/*.md
  (01_global, 02_keyframes, 03_flutter_guide, 04_dark_theme, aur per-screen <nn>_<screen>.md).

RULES (hard):
- Prototype = UI truth. Screen/field kabhi hide mat karo; data na ho to '—' dikhao.
- `onTap: () {}` / dead button mana. Har button asli API par wired ho.
- Fake/demo data real ki tarah mat dikhao. `lib/teacher/teacher_data.dart` ki const sample lists
  (10A/10B etc.) sirf fallback hain — API data na ho to honest empty state.
- Light + dark dono theme, animations docs ke values ke hisaab se (hmSpring/hmRise/hmPulse/hmFlow/hmSpin).
- Ek time par ek writer: sirf apne wave ke files chhedo.
- Git commit/push NAHI — commit edumid-git karega.

BUILD (mandatory, asli output paste karo):
  export PATH="/c/flutter/bin:$PATH"
  flutter analyze lib/teacher lib/core          -> 0 errors (warnings ok)
  flutter build web --release --dart-define=API_BASE_URL=http://127.0.0.1:3000/api/v1
  (dart-define ZAROORI: iske bina app prod API par jata hai aur demo login 401 dega)

LIVE PROOF (mandatory, shared Edge :9222 CDP — recipe skill reference me):
  - tab filter: type==='page' && /:8184/.test(url), warna PUT /json/new?http://127.0.0.1:8184/
  - fresh login: localStorage.clear -> reload -> DEMO100 / teacher3231@demo.edumid / EdumidDemo@123
  - per screen: node map + screenshot + har button ka tap result (kya khula)
  - 2 screenshots 0.6s gap (byte size different = animation chalu) + 1 dark (prefers-color-scheme dark)
  - evidence save: D:/_edumid_main_all/_visual_audit/teacher/ (screenshots + node map json)

BACKEND: agar endpoint missing/403 ho to code me file:line ke saath likho aur lane ke end me report karo
  (backend fix alag lane karega). Fake success mat likho.
```

## WAVES (ek tick = ek wave; status: todo / running / verify / committed / blocked)

| # | Wave | Lane | Screens / kaam | Status |
|---|---|---|---|---|
| 1 | T4D | edumid-flutter | T2 classes, T3 classdetail, T4 datahome, T5 students, T6 student | running |
| 2 | T4E | edumid-flutter | T7 attendance, T7-scan, T7-manual, T8 attdetail, T9 verify, T10 proof | todo |
| 3 | T4F | edumid-flutter | T25 cards, T11 reprint, T13 reprintdetail, T12 corrections, T14 corrdetail, T15 timetable | todo |
| 4 | T4G | edumid-flutter | T16 reports, T17 support, T18 notifications, T19 profile, T26 editprofile, T20 more, T21 products, T22 product, T23 social, T24 addstudent | todo |
| 5 | P4A | edumid-flutter | Principal: home, classes, classdetail, students, student | todo |
| 6 | P4B | edumid-flutter | Principal: attendance, verify, proof, corrections, cards, reprint | todo |
| 7 | P4C | edumid-flutter | Principal: timetable, reports, notifications, profile, more, products, social | todo |
| 8 | S4A | edumid-flutter | Staff role: saare screens (staff prototype) | todo |
| 9 | V4A | edumid-flutter | Vendor FE role: saare screens (vendor_fe prototype) | todo |
| 10 | D4A | edumid-flutter | Driver role: saare screens (driver prototype) | todo |
| 11 | O4A | edumid-flutter | Owner app: saare screens (owner_app prototype) | todo |
| 12 | W4A | edumid-web | Web console parity: owner_console / vendor_console / sub-vendor console | todo |
| 13 | B4A | edumid-backend | Jo bhi endpoint/403/permission gaps waves 1-12 me mile — fix + jest | todo |
| 14 | AUD4 | edumid-auditor | Sabhi DONE rows ka audit + matrix update | todo |

## TICK PROTOCOL (cron tick ke liye)

1. `PROJECT_TRACKER/AUTORUN_STATE.json` padho.
2. status = `running` ho:
   - log file `mtime` 25 min se kam → lane abhi chal rahi hai → tick chhodo (bas 1 line status).
   - log me `BUILD OK`/`GATES` nahi ya log 25 min purana → lane khatam/killed → step 3.
3. Lane khatam → evidence check karo (`_visual_audit/` me naye screenshots + build size), phir
   `edumid-git` ko background me bhejo: "wave <X> khatam, repo D:/_edumid_main_all, build/test result: <asli>,
   git status/diff dekho, files naam se stage karo, file list + commit message do, **owner ne standing
   approval di hai — commit kar do**". State me status=`committed` likho.
4. status = `idle`/`committed` → queue me pehla `todo` wave lo, brief file likho
   (`cache/scratch/autorun/brief_<wave>.txt` = GENERAL BRIEF + wave ke screens), lane start karo:
   `hermes -p <lane> chat -q "$(cat brief_<wave>.txt)" > cache/scratch/autorun/<wave>.log 2>&1`
   (background + persist_on_release), state me status=`running` + pid/log/wave likho.
5. Koi sawaal nahi. Final response me 3 line: kaun sa wave, kya hua, agla kya.
