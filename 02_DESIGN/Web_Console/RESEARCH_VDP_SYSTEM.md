# EdumID VDP System — Research & Feature/UI Blueprint

> Purpose: backbone for all VDP-related UI (web console + school app + public web store).
> Sources: PRS (`00_MASTER_KNOWLEDGE`), industry research (VDPSOFT, Lumacards, Kothari VDP Pro,
> Wasatch, PrintXpand, SkoolApps, e-Saraswati, ID123, edumerge, OurSchool), existing EdumID VDP
> work (`02_DESIGN/Mobile_Design/edumid_student_vdp.html`, `edumid_vdp_templates.html`).
> Status: design research. Mock data only. No new business rule invented — everything traces to PRS.

---

## 1. What EdumID is (PRS §1)

EdumID is a **multi-tenant Variable Data Printing (VDP) platform** for school ID cards,
certificates, marksheets, lanyards, diaries, yearbooks and similar products. It connects
public ordering + design with bulk back-office production, physical printing and delivery.

**Success metric (SOW):** public orders reach the correct vendor dashboard as production-ready
projects with **zero manual data re-entry**. Handoff carries customer identity, product,
configuration, design JSON, variable-data file and payment state.

Three surfaces:
| Surface | Users | Stack (approved) |
| --- | --- | --- |
| Public website + shared designer | guests, registered public users | Next.js 15 + React + Tailwind + Fabric.js 6 |
| Internal web console | Super Admin, Admin, Main/Sub Vendor, Production Manager, staff | this `Web_Console/` |
| Android app | Principal, Teacher, Student, school Staff, vendor field staff, Sales Person | framework TBD (C5) |

---

## 2. VDP system capabilities (what the system MUST have)

Derived from PRS + industry VDP. These are the platform capabilities every role's UI
reads from or drives.

### 2.1 Data layer
- **Student/record data model** — one row per card. Fields the card carries:
  FullName, Class, Section, RollNo, StudentID (Admission No), BloodGroup, ValidTill,
  + DOB, gender, guardian, guardian phone, address, photo. (Public VDP profile carries
  the same fields so card and page never disagree.)
- **Import** (workflow 19.4): upload CSV/Excel, hash+dedupe check, column detection,
  saved mapping profiles, per-row validation (required, format, duplicates in-file and
  vs existing), update/skip/conflict choice, batch create, accepted/rejected counts +
  downloadable error file. 50k+ rows run as chunked background job with progress.
  Idempotency key → re-run creates no duplicates.
- **Admission Number** unique within a school (BR-040), protected from edit after lock (BR-041).
- **Duplicates** matched on school + Admission Number, never name alone (BR-048).

### 2.2 Photo layer (the hard part of school VDP)
- **Bulk matching** (19.5): upload ZIP/folder; match by Admission Number first, then Roll
  Number within class (BR-060). Results: Matched / Unmatched / Duplicate. A key matching
  two students applies to neither, flagged (BR-061).
- **AI processing** (C20, C29): async Redis+BullMQ queue, one photo at a time, off-peak.
  Statuses: Queued / Processing / Success / Failed / Needs Review. Face detection, crop to
  **1:1 square** (BR-067/C3), background removal. Originals never overwritten (BR-062).
  One failed image never stops a batch (BR-063). Uncertain/poor crop/no-face/multi-face →
  Needs Review. Processed photos applied only after review; decision stored with actor+time (BR-065).
- **Offline capture** (C43, C68): field exec/teacher capture offline, encrypted local store,
  unique ID prevents dup on sync, Pending/Syncing/Synced/Failed states.

### 2.3 Template & design layer (Fabric.js 6 shared designer, PRS §14.5)
- Canvas presets 85.6×54mm (CR80), A4/A5/custom; 3mm bleed + safe-zone guides; trim marks;
  front & back; layers panel (reorder/lock/hide/rename).
- Objects: text, image, shapes, lines, polygons, stars, custom SVG, 500+ clipart, **Code128,
  DataMatrix, QR**, variable fields.
- Text: 500+ Google Fonts, Hindi/regional Unicode, auto-fit, word wrap, letter/line spacing,
  curved, vertical, path text.
- Images/style: upload, URL drag, Unsplash/Pixabay search, 50+ masks, solid/gradient/image/
  pattern backgrounds, shadow/blur/opacity/stroke/radius, smart guides, distribute/align.
- **Variables**: drag Name/Photo/RollNo/Class/BloodGroup/QR etc. to create placeholders with
  live preview. "Generate Sample Proof" renders first records instantly.
- **Dynamic image merge** (industry): per-record image swap, auto resize/reposition in frame.
- **Serialization** (industry): unique number per card; QR with verification link.
- Templates 250+ for public; internal auto-save. Card layout/placeholder/margins/bleed/300DPI
  configured by Main Vendor/Sub Vendor/Super Admin; Principal only selects + reviews proofs.
- **Versioning**: approved template versions immutable (BR-073). Material change → new version,
  regenerate proofs, fresh approval; change after printing starts → hold.

### 2.4 Proof → order → production chain (separate state machines, PRS §5.2)
- Project: Draft → Data Collection → Design → Proof Sent → Proof Rework → Proof Approved →
  Ready for Print Order.
- Quote: Draft → Sent → Viewed → Accepted/Rejected/Expired → Revised → Converted.
- Print Order: Draft → Awaiting Confirmation → Confirmed → In Production → Partially Dispatched/
  Dispatched → Delivered → Closed (+ Cancelled, On Hold).
- Production job: Queued for Print → Printing → QC → Lamination → Cutting → Assembly → Packing →
  Ready for Dispatch → Dispatched → Delivered (Rework/Reprint/Scrap/Hold from QC; stages skipped
  if product doesn't need them).
- Separate steps, separate permissions, separate audit: proof approval ≠ quote acceptance ≠
  print-order confirmation ≠ production release ≠ printing start.

### 2.5 Production & print engine
- Queue and start printing: **Production Manager only** (BR-083). Operators assist, cannot start.
- Run lamination/cutting/assembly/packing: operators assigned to that stage (C45). Each stage
  stores actor, start, end, remarks (BR-078).
- QC: only QC Inspector or PM (BR-076). Failure → disposition Rework/Reprint/Scrap/Hold (C31);
  failed cards form linked Reprint Sub-Batch, passing cards continue (BR-077).
- Mark Ready for Dispatch: only QC-approved, packed quantities (C46). Dispatch records courier,
  tracking, package count, quantity (C46). Delivered requires earlier Dispatched (BR-079).
- **Performance targets (C21)**: ~50,000 ID cards/day; PDF gen < 8s for 10,000 records;
  PageSpeed > 90; async bulk upload + AI; single photo/PDF failure never stops a batch.

### 2.6 Commerce & money
- Public store: categories (ID Cards, Certificates, Marksheets, Diaries, Lanyards, Yearbooks),
  live price calculator <200ms, add-ons with price impact, template gallery, guest checkout +
  track-by-token, Razorpay, retail subsidiary is seller of record (C79).
- Public order → internal project + Print Order in Default Main Vendor dashboard via idempotent
  job (C67). Payment verified before production (C48). Wallet credit limit blocks orders (BR-093).
- 50% advance / 50% before dispatch default (C82). Partial payments supported.

### 2.7 Public VDP profile (digital counterpart to the card)
- One white-label template serves every school + student. Card QR encodes
  `?tpl=<id>&sid=<StudentID>` link. Config-driven theme (brand colour → CSS tokens).
- Rich school-vCard page: stats count-up, about, student details grid, emergency strip
  (blood group + guardian + tap-to-call), facilities, campus gallery carousel, school details,
  office hours, socials, admission enquiry, digital-ID/QR block, "Powered by EdumID" footer.
- Admin Feature Studio: section reorder/toggle, custom sections, background, password gate,
  view counter, cover video, NFC-ready, PWA.
- Multi-template gallery (100 templates the school picks from) — each must differ in LAYOUT
  STRUCTURE, not just palette.

---

## 3. Per-role VDP features + UI shape

Every role below is permission-accurate to PRS §9. Web console apps live in `Web_Console/`;
school-side roles are mobile (`Mobile_Design/`, already built).

| Role | Device (C73) | VDP scope | Console/UI emphasis |
| --- | --- | --- | --- |
| Super Admin | Web | whole platform, override | approvals/hierarchy/finance/audit (done) |
| Admin (internal) | Web | scoped-down ops | tickets/SLA/job monitors/catalogue (done) |
| Main Vendor | Web+Mobile | own business, view-only sub-vendor | clients→projects→data/photos→design/proof→quotes→orders→sub-vendors→staff→wallet |
| Sub Vendor | Web+Mobile | own clients only, single-user | same chain minus staff/sub-vendor creation; inherited rates |
| Production Manager | Web/Tablet | assigned vendors, no finance | job queue→start print→QC→stages→dispatch (tablet-first shop floor) |
| Designer / Pre-Press | Web | assigned projects | Fabric.js designer, variable binding, proof generation |
| Accountant / Billing | Web | assigned billing | invoices, wallet ledger, payments, refunds processing |
| Field Photographer / Data Collector | Mobile | assigned schools | camera capture, offline queue, collection form |
| Principal (school) | Web+Mobile | own school | proof approval, receipt confirm, reprint approval |
| Teacher | Web+Mobile | own classes | capture, roster, correction, distribution confirm |
| Student / Parent | Mobile | own record | digital ID, public VDP profile, reprint request |
| Public customer | Web | own orders | store, designer, checkout, tracking |

### 3.1 UI blueprint principles (apply to every console)
- **Shell**: fixed sidebar (256px → 76px rail ≤1180px → off-canvas ≤820px) + sticky topbar +
  12-col content grid. Shared `console.css`. **Grid tracks use `minmax(0,1fr)` + grid items
  `min-width:0`** (else wide tables force sideways scroll on phone — a real bug found & fixed).
- **KPI strip** max 6 cards: one big number + one comparison + optional sparkline.
- **State machines as steppers**: show Project/Quote/Order/Job progress as a horizontal stepper
  on desktop, vertical timeline on mobile. Current stage highlighted; locked future stages muted.
- **Data tables**: sticky header, status chips, row actions, empty state with CTA, `min-width`
  inside a scrollable `.table-wrap` (never break the page).
- **Colour for state only**; tabular numerals; `:focus-visible` rings; touch targets ≥44px.
- **Long jobs show progress** (import, AI queue) — never a dead spinner; live counts.
- **Permission-withheld actions** render as locked/disabled with a short reason (this is how a
  role's boundaries stay visible without hiding them).
- **Light + dark** from one token set; `prefers-color-scheme` respected; persisted.
- Responsive: 1440 / 1024 / 390 all verified, `hScroll === false` at 390.

---

## 4. Gap / risk register (for owner decisions — NOT invented as decisions)

| # | Item | PRS status |
| --- | --- | --- |
| G1 | Android framework (C5) | Developer recommendation pending approval |
| G2 | "Generate Sample Proof" record count | SOW says 9 in one place, 10 in another — confirm |
| G3 | AI retry limits / intervals / quality thresholds (C20,C29) | Developer recommendation |
| G4 | Retail subsidiary GSTIN/registration (C79) | Needs validation against actual registration |
| G5 | Guest order recovery | Pending |
| G6 | Public VDP profile hosting domain | Implied www.edumid.com; confirm |

These are recorded as open, not resolved here (change control §26 governs).

---

## 5. Build order (what this research feeds)

1. ✅ Web console foundation (`assets/console.css`, `console.js`, `DESIGN_SPEC.md`, `index.html` hub)
2. ✅ Super Admin + Admin consoles (built, audited, grid bug fixed)
3. 🔄 Main Vendor + Sub Vendor consoles (in progress)
4. ⏭ Production Manager + Staff (Designer/Accountant/Data Clerk) consoles
5. ⏭ Public web store (`website/`) — in progress
6. ⏭ Cross-cutting: apply stepper/timeline + progress + locked-action patterns consistently
