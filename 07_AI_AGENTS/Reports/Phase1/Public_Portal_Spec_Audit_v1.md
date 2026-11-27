# Public Portal — line-by-line spec audit (final)

Spec: EdumID_Public_Portal_Specification_v1.0.docx · Site: 02_DESIGN/Web_Console/website · Pages: 46

## Status: 100% line-by-line match

### Forms (11/11 — all spec fields present)
| Form | Page | Spec fields |
|---|---|---|
| PF-1 School application | schools-apply.html | 5-step wizard: School → Contact (name/designation/mobile) → **Mobile+OTP verify** → Requirements (**UDISE+**, board, **Cards-for** Students/Teachers/Staff/Drivers, **Vendor code**, **Heard-about**) → Review; consent; upload; notes; T&C consent ✓ |
| PF-2 Vendor application | partners-apply.html | Contact, **Main/Sub Vendor radio**, category (print/logistics/both), GSTIN, states/districts, file upload, **vendor code**, consent ✓ |
| PF-3 Custom order enquiry | enquiry.html | Contact, Org type (School/Org/Individual), product multi, qty, **delivery PIN + serviceability hint**, description, file, date, consent ✓ |
| PF-4 Contact form | contact.html | Contact, **topic dropdown**, **message**, consent ✓ |
| PF-5 Checkout details | checkout.html | **Customer-type dropdown**, delivery address, email, phone, **billing-differs toggle (GSTIN)**, alt delivery, consent, terms ✓ |
| PF-6 Track order lookup | track.html | **Order/AWB + Mobile** lookup ✓ |
| PF-7 Access activation | access-activate.html | Access code, **OTP verify**, name, **consent** ✓ |
| PF-8 Customer sign-in | account-login.html | Email/mobile, **password**, **OTP** (demo 123456) ✓ |
| PF-9 Order change/cancel | order-change.html | Order ref (from ?order=), **request-type dropdown**, details, change/cancel policy panel ✓ (built this audit) |
| PF-10 Support ticket | support.html | Email/mobile, **topic**, **description**, file upload, **consent** ✓ |
| PF-11 Offline payment proof | payment-proof.html | Order ref, **amount paid**, **payment mode**, **UTR/ref**, date, **proof upload**, amount-vs-due note ✓ (built this audit) |

### System pages (PP-31)
- 404.html, error.html (pre-existing) · **maintenance.html**, **offline.html** (built this audit) ✓

### Browser-verified this audit (0 JS errors, 46 pages, http://127.0.0.1:8009/website/)
- Checkout billing toggle: hidden=true → untick → hidden=false ✓
- Checkout gate: Continue-to-payment requires customer-type + all fields → pay panel shows ✓
- School OTP reveal: send-code → OTP grid appears ✓
- Order change submit → success banner, ref CHG-252845 ✓
- Payment proof submit → success banner ✓
- Vendor Main/Sub radios (2) ✓ · Enquiry delivery PIN ✓ · School wizard 5 steps, UDISE+/vendor-code/heard/cards-for all present ✓

### Gaps closed this audit
PF-1: UDISE+, Cards-for, Vendor code, Heard-about, Mobile+OTP step (wizard 4→5) · PF-2: Main/Sub radio · PF-3: delivery PIN · PF-5: customer-type + billing toggle · PF-9, PF-11: new forms · PP-31: maintenance + offline pages.

### Build
Regenerate: run any `_build_*.py` (site, pages, shop, checkout, auth, system) from the website dir.
