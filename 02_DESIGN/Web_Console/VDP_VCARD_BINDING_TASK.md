# EdumID — Public Digital V-Card System (QR → Encrypted Link) — Task Spec

> Approved by owner (Shivam) 2026-11-29. Implements PRS §15.4 (QR verification),
> §15.3 (Student ID / vCard), SOW deliverable "digital vCard system", and the
> staff "digital staff ID with QR" (PRS staff section). No new business rule.

## Goal

Generate a custom digital V-card for **every student, teacher and staff** that:
1. is **printed on the physical ID card** as a QR code,
2. anyone can **scan with a phone** to open a public web page,
3. shows **only the details allowed by form settings** (the same fields the print
   card carries — the template design's field set),
4. the web link is **encrypted** (HMAC-signed, expiring, never a raw DB id) so a
   link cannot be modified to read another user's detail.

## Owner decisions (locked)

- **Design:** the current V-card design file (`edumid_vdp_templates.html`, 100
  unique templates) stays the V-card viewer design.
- **Detail shown:** the form-settings-allowed fields only (same as the printed card).
- **Access:** public (no login) — PRS §15.4: any user can scan and read.

## What already exists (reuse, don't rebuild)

- `backend/src/modules/student-identity/card-token.ts` — HMAC-SHA256 signed,
  expiring token (`mintCardToken` / `verifyCardToken`), constant-time compare,
  7-day TTL, never a raw DB id. Exactly the encryption required.
- `GET /api/v1/verify-card/:token` — public, rate-limited verify (student only,
  minimal projection). **Leave its contract untouched** (mobile tracker uses it).
- `backend/src/modules/cards/cards.service.ts` `getCardBundle()` — render-ready
  card bundle; `card.fields` = the form-settings-allowed field set (same as print).
- `edumid_vdp_templates.html` — 100-template V-card design (mock `STUDENTS`/`SCHOOL`).

## Scope

1. **Backend — public V-card endpoint** `GET /api/v1/identity/vcard/:token`
   - Public (no auth), rate-limited. Verifies the HMAC token, resolves the person
     (student from `students`; staff/teacher from `users`), returns the
     form-settings-allowed fields (card bundle fields for students; staff
     identification projection for staff) + school branding (name/logo) + template.
   - Token payload gains an optional `kind` discriminator (`student` default,
     `staff`). Existing student tokens remain valid (no `kind` ⇒ student).
2. **Backend — staff/teacher identity** — staff resolve via `users` (role key),
   staff projection: name, role/designation, staff/employee id, photo, school.
3. **Frontend — bind `edumid_vdp_templates.html`** to `?token=`:
   fetch the vcard endpoint, render the person's V-card in the current design.
   Mock `STUDENTS` stays as the no-token fallback. `?pick` gallery / `?admin`
   studio unchanged.
4. **QR on printed card** — the card's QR field encodes the encrypted link
   `https://<host>/edumid_vdp_templates.html?token=<token>` instead of the raw
   student id. Batch: mint a token per student/staff and embed the link.

## Out of scope (this task)

- Editing the 100-template designs / gallery (unchanged).
- Public website storefront integration.
- Replacing `verify-card` (kept for the mobile tracker).

## Files

- Modify: `backend/src/modules/student-identity/card-token.ts`
- Modify: `backend/src/modules/student-identity/student-identity.controller.ts`
- Modify: `backend/src/modules/student-identity/student-identity.service.ts`
- Modify: `backend/src/modules/cards/cards.service.ts` (QR field = token link)
- Modify: `02_DESIGN/Mobile_Design/edumid_vdp_templates.html` (bind `?token=`)
- New tests: `backend/test/student-identity-vcard.e2e-spec.ts` (or unit)

## Acceptance

- `npm run build` (tsc) passes.
- Existing tests still pass.
- `GET /api/v1/identity/vcard/:token` returns allowed fields for a valid token,
  401 for invalid/expired, rate-limits after N requests.
- `edumid_vdp_templates.html?token=...` renders a real student V-card.
- A forged/modified token returns 401 (no cross-user detail leak).

## Implementation status (2026-11-29)

DONE + verified:
- `card-token.ts`: added `kind` discriminator (`student` default | `staff`) +
  `mintIdentityToken(pid, cid, kind, ttl)`. `mintCardToken` delegates (backward-compatible).
- `student-identity.service.ts`: `getPublicVcard(token)` → student (card-bundle
  fields = form-settings-allowed) or staff (`users` role-key projection) + school branding.
- `student-identity.controller.ts`: `GET /api/v1/identity/vcard/:token` (public,
  rate-limited, 401 on invalid/expired). `verify-card` contract untouched.
- `edumid_vdp_templates.html`: `?token=` → fetch vcard endpoint → render real
  person in the current 100-template design; page QR encodes the encrypted link.
  Mock `STUDENTS`/`SCHOOL` remain the no-token fallback. Browser-verified both
  student + staff tokens.
- `cards.service.ts`: card bundle emits `qr.data` = encrypted V-card link
  (long-lived token, `PUBLIC_VCARD_TTL_DAYS` default 1825d; `PUBLIC_VCARD_BASE`
  points the QR at the V-card page). DEFAULT_DESIGN gains a `qr` box.

BACKEND e2e: identity/vcard (student+staff+tampered 401) + cards/templates-proofs/
mobile-sync suites green. One PRE-EXISTING failure `orders.e2e-spec.ts:143`
(print-order release via Razorpay webhook) unrelated to this task.

FOLLOW-UP (next task):
- Web `CardPreview.tsx` does not yet RENDER the `qr.data` as a scannable QR image
  (no QR lib in `03_SOURCE_CODE/web`). Backend emits the link; the renderer needs
  a QR dependency (e.g. `qrcode`) — dependency decision + Next.js build verify.

DONE 2026-11-29 (follow-up): `react-qr-code@2.2.0` added; `CardPreview.tsx` renders
the card's `qr.data` as a scannable QR at the design's qr box; `api.ts` adds
`QrSpec`. `next build` green (all routes incl. /design-studio), page loads without
hydration error. Committed `e199371`. pnpm-workspace.yaml gained `packages: ['.']`
(the web pkg is the single workspace root — required for `pnpm add` to resolve).

## Concurrency note

My earlier V-card backend+frontend+tests were committed by a CONCURRENT worker
bundled into their unrelated commit `4a17d51` (message describes roster work, but
it swept in my card-token / student-identity / vdp_templates / task-spec / test
files). I did not author that commit. The `cards.service.ts` QR work is committed
separately and cleanly as `b316e26`. Parallel tasks should use separate worktrees
(.hermes.md governance) — flagging so the bundled commit's message is understood.

## School-configurable V-card extras — fee / payment (DONE 2026-11-29)

Schools can now control their own **fee/payment block** (and hero video, YouTube
link) on the public V-card **without code changes**, via the client-scoped
settings store (`settings` table, `scope='client'`, key `vcard_extras`):

- **Extras keys** (`student-identity.service.ts getSchoolExtras()`): `heroVideo`,
  `feeQr`, `upiId`, `feeAmount`, `paymentLink`, `youtube` — returned in BOTH the
  authenticated `GET /api/v1/student/id-card` payload and the public
  `GET /api/v1/verify-card/:token` payload under `school.extras`.
- **Fee section rendering** (both `edumid_vdp_templates.html` studio/preview and
  `edumid_student_vdp.html`): if the school sets a `upiId`, the page **auto-generates
  an `upi://pay?pa=…&am=…` deep-link QR** (qrserver) — no image upload needed; else it
  uses an uploaded `feeQr` image. `feeAmount` shows a "💰 Amount" line; `paymentLink`
  renders a "💳 Pay Online" button. Section hides when all are empty.
- **UI inputs:** templates-page Studio "Fee / Payment" card (UPI ID / QR image /
  amount / payment link) and student-vdp setup form both write the extras; the
  live-token path (`vcardToSchool`) maps `d.school.extras` → SCHOOL.
- **Verified:** backend extras round-trip e2e (19/19); browser DOM check on both
  pages — fee section renders generated UPI QR + amount + Pay Online.
- Committed `d2184b8`.

## Integration into mobile app + vendor / sub-vendor UI (DONE 2026-11-29)

The school-configurable fee/payment extras are now surfaced across the product:

- **Student mobile app** (`Mobile_Design/student_app_prototype.html`): `schoolExtras`
  config + `feeBlock()` renders a "Pay Fees Online" card on the **student ID-card
  screen** — generated UPI QR (`upi://pay` deep-link via qrserver), fee amount,
  Pay Online button; hides when all extras empty.
- **Vendor console** (`Web_Console/vendor_console.html`) + **Sub-vendor console**
  (`Web_Console/sub_vendor_console.html`): new **"V-card Fee / Payment"** nav route
  with a per-school config form (UPI ID, fee-QR image, fee amount, payment link,
  hero video, YouTube) + a live fee-block preview; saves per-school
  (localStorage `vn_vcard_fee` / `sv_vcard_fee`) with a save handler + toast.
- **Verified:** browser on all three — student id-card shows fee block
  (₹2500 + UPI QR + Pay Online); vendor + sub-vendor forms save per-school and
  preview ₹ + QR + Pay Online.
- Committed `5d82192`.
