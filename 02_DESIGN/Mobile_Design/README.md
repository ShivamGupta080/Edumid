# EdumID — Student Mobile App · Responsive UI Design Prototype

> Design-phase deliverable for the **Student** role of the EdumID mobile app (PRS §15).
> Authoritative source: `00_MASTER_KNOWLEDGE/01_MASTER_PRS.md` §15 (Android app) and §15.4 (student identity features).
> Note: ADR-002 (Flutter) is **PROPOSED, NOT owner-approved**. This is a **design prototype only** — it is not
> production code, and it does not commit to the mobile framework. When the owner confirms the framework,
> this design maps 1:1 onto it (see "Mapping to the real app" below).

---

## 1. What this is

A high-fidelity, **interactive and responsive** Material You (Material 3) prototype of the EdumID **Student** mobile app.
It implements every Student route from PRS §15.2 with realistic content, working navigation, dark/light mode,
and true dynamic colour (HCT seed → tonal palette), all in a single self-contained HTML file.

**Files**

| File | Purpose |
| --- | --- |
| `student_app_prototype.html` | The entire app, **self-contained**: layout, components, screens, interactions, mock data, and the bundled Material 3 colour engine |

**Open it:** double-click `student_app_prototype.html` (needs no server, no internet, no sibling files).

---

## 2. Screens (PRS §15.2 Student routes)

| Route | Screen | Content |
| --- | --- | --- |
| `/login` | Login | School code + phone/email + password; "forgot password"; School Admin signup link; rooted-device notice (C42) |
| `/verify-otp` | OTP | 6-digit OTP boxes, auto-advance, resend timer |
| `/student` | Home | Identity hero (name, class, roll, ID-verified), quick actions, attendance summary, notices |
| `/id-card` | Digital ID | Card front/back (flip), watermarked "Digital Copy — For Verification Only", PDF + Share, signed link |
| `/qr-verify` | QR Verify | Public read-only verification: enrolment status, name, admission no., photo, academic year |
| `/vcard` | vCard | .vcf download, institution contact, emergency helpline, privacy note (PRS §15.4) |
| `/reprint-requests` | Reprint | Class-scoped reprint list (status pills) + new-request dialog (two-tier flow) |

Bottom navigation (≤5 items per M3): **Home · ID Card · Verify · More**. More menu holds vCard, Reprint,
QR link, preferences (theme, biometric, language), account and logout.

---

## 3. Design system

- **Material You (M3)** throughout: dynamic colour, tonal surfaces, shape tokens (8/12/16/28), 4dp spacing grid,
  state layers, FAB, chips, switches, snackbar, dialog, navigation bar/rail.
- **Dynamic colour** — colours are **generated from a seed** via the official HCT engine
  (`themeFromSourceColor` → `SchemeTonalSpot`) **bundled inline** in the file, exactly like Flutter's
  `ColorScheme.fromSeed`. Light and dark schemes are both derived; the reviewer can change the seed to
  preview the whole app re-themed.
- **Theme** — light/dark toggle; dark scheme uses M3 tone mapping (surface tone 6, onSurface 90, etc.).
- **Type** — Roboto (Material default); M3 type scale (display/headline/title/body/label).
- **ID card** — 1050×675 CR80 proportions, scaled with CSS container queries (`cqw`) so it stays crisp at any width;
  navy header, logo, photo, fields, QR (signed-token placeholder), signature line, diagonal watermark.
- **Icons** — Material Symbols path data (inline SVG, no external dependency).

---

## 4. Responsive behaviour (frame-width driven)

The layout reacts to the **frame width**, not the window width, via CSS container queries, so the
"device preset" controls simulate real breakpoints faithfully.

| Frame width | Layout |
| --- | --- |
| < 600 px | Bottom navigation bar, single column |
| 600–839 px | Navigation rail (left), single column content |
| ≥ 840 px | Navigation rail + 4-column quick actions + two-column (attendance / notices) |

**Reviewer controls** (floating palette button, top-right):
- **Device**: Fill / Phone (400 px) / Tablet (834 px)
- **Theme**: Light / Dark
- **Dynamic colour seed**: 8 presets (re-themes the whole app, light + dark)

---

## 5. Mapping to the real app (when the framework is approved)

- **Flutter (ADR-002 proposal)**: `ColorScheme.fromSeed(seedColor)` reproduces these exact palettes; M3
  components (NavigationBar, NavigationRail, Card, FilledButton, Switch, SnackBar, etc.) map directly;
  `ThemeMode.dark` for the toggle. The screen → widget mapping is 1:1 with the routes above.
- **API contract**: every interactive action here corresponds to a mobile endpoint in PRS §15.3
  (login/signup/verify-otp, profile, id-card/pdf/vcard, verify-card, reprints, attendance/summary, notices, notifications).
- **Security/privacy notes encoded in the UI**: HMAC-signed QR token (no raw DB id), watermarked PDF,
  time-limited share link, server-derived tenant context (headers are hints only), privacy review pending for
  parent phone / national ID in the vCard, no real student data used.

---

## 6. Verification performed

- Rendered in a real Chromium browser at 390×844 (phone), 834×1112 (tablet) and 900×1000 (fill).
- Confirmed: no fatal console/JS errors; all 7 screens render and navigate; bottom nav ⇄ rail switch at the
  correct breakpoints (phone → bottom nav; tablet/fill → rail + 4-column quick grid at ≥840px); light and dark
  schemes; seed re-theme (e.g. `#0D9488` → primary `#006a61`); ID card front/back flip is readable and not
  mirrored; reprint dialog opens and submitting adds a request (status "In Review"); login → OTP flow; logout.
- All 26 Material colour roles resolve to non-empty values in **both** light and dark.
- Card and screen content is illustrative mock data only (no real student data, per development rules).
- Two layout/colour defects found and fixed during review: (a) colour roles were written as camelCase CSS
  custom properties while the stylesheet read kebab-case (now kebab-case, all roles resolve); (b) the app
  column lacked `min-height:0`, so tall screens pushed the bottom navigation bar out of the clipped viewport
  (now the bar stays pinned and content scrolls).

---

## 7. Open items (do not build on these until approved)

- ADR-002 Flutter — **proposed, awaiting owner approval** (blocks the real mobile implementation, not this design).
- M3 surface-container roles were derived from the tonal palette (the bundled 0.3.0 engine exposes the base
  scheme roles; containers use the standard M3 tone mapping). Matches Flutter's default surface behaviour.
- Exact public fields shown on the QR verification page need **privacy approval** (PRS §15.4).
- vCard parent-phone inclusion needs **privacy review** (PRS §15.4).
