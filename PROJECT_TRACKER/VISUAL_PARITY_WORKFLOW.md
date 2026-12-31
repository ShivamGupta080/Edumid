# FAIL-PROOF VISUAL PARITY WORKFLOW (EdumID)

**Rule 0 — "NUMBER KE BINA MATCH NAHI."** Koi bhi verdict (MATCH / DIFF / FIXED) sirf **measured
number** ke saath. Code-read se "gradient present in build ✓ → MATCH" = **BANNED** (ye exactly
wahi galti thi jo T3 fixes ko 45% tak le gayi).

---

## 0. PRE-FLIGHT (state check) — 30 seconds, har gate se pehle

```bash
cd /d/_edumid_main_all
git log -1 --format="%h %ci"
git status --short | wc -l                    # uncommitted?
git reflog -3                                   # reset hua?
stat -c "%y" 03_SOURCE_CODE/mobile/build/web/main.dart.js   # build ts
stat -c "%y" 03_SOURCE_CODE/mobile/lib/teacher/*.dart       # source ts
# served == disk?
D=$(md5sum build/web/main.dart.js|awk '{print $1}'); S=$(curl -s :8184/main.dart.js|md5sum|awk '{print $1}')
```

| Check | Fail → kya karo |
|---|---|
| **build ts >= source ts** | source newer → **rebuild first** (stale build compare = fake diff) |
| **served md5 == disk md5** | mismatch → redeploy |
| **git reflog mein `reset`** | good state wipe ho sakta → `git stash list` / re-apply T3 report |
| **uncommitted verified fixes** | verify hone par **turant @edumid-git se commit** — warna reset se ud jaata hai (Dec 28 14:41 mein hua) |

## 1. REFERENCE CAPTURE (prototype = UI truth)
- 390×1400, fresh, cache disabled, `T_state.loggedIn=true; T_state.screen='<s>'; T_render()`
- Save `_visual_audit/teacher/ref_<screen>.png`
- **Regression reference** = last verified screenshot (e.g. `t3_app_home_full2.png` — same data,
  100% match state) — prototype screenshot ka data alag hota hai, isliye band compare noisy hai.

## 2. APP CAPTURE
- fresh tab :8184, login (teacher3231@demo.edumid / EdumidDemo@123, DEMO100), same 390×1400
- `ignoreCache`, motion settle ke baad capture
- Save `_visual_audit/teacher/app_<screen>.png`

## 3. NUMERIC GATE (THE GATE — pass/fail yahin)
```bash
python3 pixel_parity.py ref_<s>.png app_<s>.png     # band-wise mean + MAD
```
Bands: topbar / hero / stats / quick / lists / nav — mean-abs-diff per channel, tol 14–18.
**PASS = saare bands PASS.** Ek bhi FAIL = screen FAIL.

Plus **spot hex** (sampled pixels, ±2 per channel):
- topbar y=0 row (gradient, white nahi)
- hero center
- stat card fill (white, page bg nahi)
- nav active pill

## 4. EVIDENCE → MATRIX
Har row mein number likho:
```
topbar  proto #675ad9  app #675ad9  MAD 2.1  PASS
```
Number nahi = **UNVERIFIED** (MATCH nahi).

## 5. CALL-SITE CHECK (widget definition nahi)
```bash
grep -n "gradientBar" lib/teacher/teacher_app.dart     # call site
grep -n "_gradientAppBar" lib/m3/m3_scaffold.dart     # definition
```
Definition hone se kuch nahi hota — **call site pass karta hai ya nahi** wahi truth hai.

## 6. LOOP
```
FAIL band → flutter fix → analyze 0 errors → build exit 0 → deploy (served==disk)
→ Step 0 pre-flight → Step 2 capture → Step 3 numeric gate → repeat (max 4 rounds)
4 rounds ke baad bhi FAIL → stage 0 (spec dobara)
```

## 7. ONLY AFTER PASS
1. @edumid-auditor (buttons / API / taps) — colours nahi dekhta, isliye step 3 pehle.
2. @edumid-git commit — **turant**, taaki verified state reset se na ude.

---

## ANTI-PATTERNS (jo pichhli baar toote)

| Anti-pattern | Kya hua |
|---|---|
| Code-read → "gradient present in build ✓" → MATCH | top bar WHITE tha, `gradientBar: true` call site pe missing |
| `probe_sbs.py` (mean RGB of halves) | blank detect only — white top bar vs gradient pakda nahi |
| Auditor only (buttons/API) | "home PASS" jabki stat cards invisible the |
| Stale build compare (10:15 build, 11:13 source) | fake diff |
| Uncommitted verified fixes | `git reset --hard HEAD` (Dec 28 14:41) ne 11 T3 fixes wipe kiye |
| Exit gate hang (3h18m) | 0-diff confirm kabhi nahi hua |

## TOOLS
- `pixel_parity.py` — band-wise numeric diff (lead scratch; repo mein `03_SOURCE_CODE/mobile/tool/`)
- `probe_sbs.py` — **sirf blank detect** (mean of halves) — gate ke liye kaafi nahi
