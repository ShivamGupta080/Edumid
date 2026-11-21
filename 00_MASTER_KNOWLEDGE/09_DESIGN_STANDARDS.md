# EDUMID — DESIGN STANDARDS

> Populated from the approved design principles and design-related requirements.
> Authoritative source: `00_MASTER_KNOWLEDGE/01_MASTER_PRS.md` (Final Developer Handoff PRS, 3 Nov 2026). Do not modify — this file is populated mechanically from the PRS and is subject to the same change control as the PRS.
> Populated by Phase 0.1 Correction Pass · 21 Nov 2026 · Reference: PRS §2.3, §14.5, §15.1, §16

---

# 1. Design principles (PRS §2.3)

### 2.3 Design principles that apply to every module
- Tenant isolation in the backend. Every query and mutation is scoped to the authenticated identity and its server-side relationships. Hiding buttons is never enough. Never trust client-supplied school, vendor or client IDs or headers.
- Visibility is not ownership. A Main Vendor may view Sub Vendor records for fulfilment but does not own or control them.
- Separate steps. Proof approval, quote acceptance, Print Order confirmation, production release and printing start are different steps with different permissions and audit records.
- Roles are permission bundles. Role plus tenant, client, project, class or assignment scope decides each action.
- History is preserved. Approved templates and printed data are versioned, not overwritten. Issued invoices are never silently overwritten.
- Separate state machines for Project, Quote, Print Order, Production Job and Student. Do not use one shared status field.


# 2. Designer, templates and groups (PRS §14.5)

### 14.5 Designer, templates and groups

One shared Fabric.js 6 designer serves the public site and internal staff (Confirmed, SOW); permissions and visible tools differ by user type.
- Canvas: presets 85.6 × 54 mm, A4, A5, custom; 3 mm bleed and safe-zone guides; trim marks; front and back; layers panel with reorder, lock, hide, rename.
- Objects: text, images, shapes, lines, polygons, stars, custom SVG, 500+ SVG clipart, Code128, DataMatrix and QR codes, variable fields.
- Text: 500+ Google Fonts, Hindi and regional Unicode fonts, auto-fit, word wrap with auto size, letter and line spacing, curved, vertical and path text.
- Images and style: upload, URL drag, Unsplash or Pixabay search, 50+ preset masks and custom SVG masks; solid, gradient, image and pattern backgrounds; shadow, blur, opacity, stroke, corner radius; smart guides, distribute, align.
- Workflow: unlimited undo and redo, zoom and pan with pinch, works on phones, exports design JSON, PNG and PDF preview.
- Variables: drag Name, Photo, Roll No, Class, Blood Group, QR and other fields to create placeholders with live preview. "Generate Sample Proof" renders the first records instantly (the SOW says 9 in one place and 10 in another; confirm the number).
- Templates: 250+ for public users; public users need login to save; internal staff auto-save.
- Card layouts, placeholders, margins, bleed and 300 DPI are configured by Main Vendor, Sub Vendor or Super Admin; the Principal only selects an assigned template and reviews proofs (Confirmed).
- A project can have several designs; groups inside a project can each use a different template (for example Class 10A and 10B), and assignment can change at any time with group-wise preview and proofs (Confirmed).
- Versioning: approved template versions are immutable. A material change (logo, layout, background, font, colour, text position) creates a new version, regenerates proofs and needs fresh approval; changes after printing starts put the affected production on hold (Recommended).
- The digital vCard designer supports editable fields and variable data.


# 3. Mobile app design scope (PRS §15.1)

### 15.1 Scope and rules
- Roles: Principal (school admin), Teacher, Student or Parent, and School Staff. Admin, Super Admin, Main Vendor, Sub Vendor and production workflows are not in the app. Vendor Field Executives use the mobile app as a separate vendor-side role limited to assigned schools (C35).
- Login by phone or email, password and school code, plus an OTP screen. Material You design, dark and light mode, 60 fps target. Rooted devices are blocked (C42).
- After login the token role decides the home route; a route outside the role redirects to the user's own home.
- Every API call carries tenant context, but the server derives access from the authenticated identity. Headers such as x-school-code and x-client-id are hints only.
- Settings persist: theme and biometric toggle on the device; notification channels and default language sync through PUT /api/auth/profile.
- Distribution: Google Play listing, APK for direct install if needed, automatic update mechanism.
- The mobile framework is not yet chosen (C5).


# 4. Public eCommerce design (PRS §16)

## 16. Public eCommerce website
- Stack: Next.js 15, React, Tailwind CSS, Fabric.js 6; mobile-first; PageSpeed above 90.
- Homepage: 5-slide hero with countdown offers, six category cards (ID Cards, Certificates, Marksheets, Diaries, Lanyards, Yearbooks), trust indicators, floating WhatsApp button, live chat (Tawk.to or Crisp), testimonials, four-step How It Works, Instagram feed. Trust claims such as customer counts must be backed by real data before launch.
- Listing pages: filters (quantity range, material, finishing, shape, add-ons), grid or list, lazy loading, price-starts-at with a bulk calculator, sorting by price, newest, most popular, best selling.
- Product page: gallery with 10+ mockup angles and video, specification table, live price calculator updating in under 200 ms, add-ons with price impact, 250+ template gallery, Use This Template opening the designer preloaded, reviews with schema markup.
- Other pages: About, FAQ, Contact with file attachment, Privacy, Terms, Return and Refund; SEO meta tags, structured data, sitemap, Google Analytics 4, Facebook Pixel.
- Checkout: guests can order without login and track by a signed token; registered users get saved designs, order history, address book, reorder and shipment tracking. Guest order recovery is Pending.
- Payments: Razorpay as in 14.11. The retail subsidiary is the seller of record (C79).
- Handoff to the internal system: after the verified payment, a public order creates the customer identity, payment state, product and configuration, design JSON and variable data, and an internal project and Print Order in the Default Main Vendor's dashboard, using an idempotent job (C67). No manual re-entry is the success metric.
- Shipping integrations are optional: DTDC, Shiprocket, Delhivery.


---

## Verification
This file is a mechanical population from the authoritative PRS. No requirement was invented and no approved decision was modified. Any change must go through PRS change control (§26).
