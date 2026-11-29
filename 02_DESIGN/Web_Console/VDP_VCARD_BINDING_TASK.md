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
