# Product Catalog & Mockup — Cross-App Consistency Audit

Scope: Web_Console (storefront + 8 role consoles), Public Portal (website), Mobile prototypes.
Method: read-only audit, no files modified. Findings cite file:line (paths relative to D:\EDUMID).

## VERDICT: INCONSISTENT (materially)

There is **no single product catalog**. Each surface hardcodes its own product set —
names, prices, IDs and product visuals all diverge. The same conceptual product
("Student ID Card") exists at ₹35 / ₹95 / ₹106 / ₹125 / ₹140 / ₹220 across six consoles.

---

## A. WEB CONSOLE (storefront + role consoles)
Reference catalog = `ecommerce_storefront.html:210-219` (`var PRODUCTS`), 8 items P-101…P-108, **emoji-rendered**.

| Surface | Catalog ID scheme | Products | Product visual |
|---|---|---|---|
| ecommerce_storefront.html | P-101…P-108 | 8 | emoji |
| super_admin_console.html (:1899-1970 master) | P-1001…P-1010 | 10 | SVG icon |
| admin_console.html (:1398-1406, :1316) | CAT-041…CAT-047 | 7 | SVG icon |
| vendor_console.html (:1769-1787) | own rate array | — | text rate table |
| sub_vendor_console.html (:1697-1702) | own SV_products | — | text rate table |
| staff_* (×5) (:1623-1640) | hardcoded invoice lines | — | text |
| production_manager_console.html | rates locked (C73, :3698) | — | text |

**Critical price drift (same product):** Student ID card ₹35 (storefront P-101) → ₹95 (admin CAT-041) → ₹140 (super-admin portal P-1001) → ₹106 (staff invoice) → ₹220 (sub-vendor).
**Intra-console bug:** staff_* consoles show the identical line "Student ID Card (PVC, CR80)" at **₹95 (INV-2026-0184, :1624)** AND **₹106 (INV-2026-0176, :1640)**.
**Lanyard split:** storefront ₹28 "Lanyard — School Colour" vs admin ₹25 "Lanyard & Strap (ID)" vs master ₹32 "Lanyard + Hook".
**Orphan order SKUs:** super_admin orders (:1719-1725) quote lanyard-pack ₹50/unit and photobook ₹700/unit with no matching master rate.

## B. PUBLIC PORTAL (website)
**Self-inconsistent — TWO catalogs:**
- Catalog A `_build_shop.py:80-108` → `products-cat.html` (document SVG, "From ₹X").
- Catalog B `assets/site.js:247-262` → `products.html` (15 products, ID-card SVG, "From ₹X · MOQ 50").

| Concept | A (_build_shop.py) | B (site.js) | Mismatch |
|---|---|---|---|
| PVC ID card | "School ID Card — PVC" ₹24 :81 | "School ID Card — PVC" ₹18 :248 | **price** (same name) |
| Staff ID | "Staff ID Card" ₹30 :82 | "Staff ID + Lanyard Combo" ₹59 :251 | name+price |
| A4 certificate | "Academic Certificate — A4" ₹24 :86 | "Certificate — A4 Premium" ₹42 :252 | name+price |
| Marksheet | "Term Marksheet" ₹28 :91 | "Marksheet — Tabbed" ₹34 :255 | name+price |
| Hard diary | "Hard-bound Diary" ₹140 :96 | "School Diary — Hard Bound" ₹168 :257 | name+price |
| Yearbook (hard) | "Hard-cover Yearbook" ₹450 :106 | "Yearbook — Hard Cover" ₹640 :261 | name+price |

**BUILD BUG:** all six `cat_page()` calls render to the SAME `products-cat.html` (`_build_shop.py:78`), overwriting each other — only **Yearbooks** survives on disk; the other category links in `_shell.py:36-43` all land on the yearbooks page (no `?cat=` handling).
**Flagship SKU cross-page clash:** product.html:146 "Starts at ₹18" (matches B) vs category page "From ₹24" (matches A) for the same product name.
**Mockups:** 3 different renderers, none category-aware — catalog A = document SVG; catalog B = ID-card-with-avatar SVG (same SVG for all 15, incl. yearbooks); detail page = gradient hero + 11 angle thumbs + 360° video (`_build_site.py:312-313`).

## C. ORDER PAGES (portal) — don't echo catalog
- confirmation.html:103-104 — no line-items, "—" placeholders (filled from cart).
- account-orders.html:316 — line items are "`<name> (custom)`" with SKU `CUSTOM-…` from the calculator (`product.html:226`), never the catalog name/price.
- track.html:184 — item count only, no name/price.

## D. MOBILE role-apps
- student/parent/vendor_fe/driver/operator/designer dashboards: **no prices/catalog/galleries/order line-items** (0 matches).
- A separate mobile catalog exists in principal (:4085-4102), teacher (:1542-1553), staff (:1706-1717), vice_principal (:3993-4004), super_principal (:4575-4586), school_coordinator (:3988-3999), product_awareness (:255-258). Internally consistent: **Smart NFC ID Card ₹120**, QR Digital Certificate ₹40, Photo Merit Certificates ₹60. Visual = **emoji-on-gradient** (4th style).
- **Mobile ↔ portal: ZERO product overlap.** Portal = 15 printed-goods SKUs (SVG); mobile = 3 digital products (emoji, ₹120/₹40/₹60). Mutually exclusive.

## ROOT CAUSE
No shared source of truth at runtime. Storefront (`PRODUCTS`), Super Admin (`SA_productCatalog`), Admin (`AD_catalogue`+`AD_sharedCatalog`), vendor/sub-vendor rate arrays, staff invoice lines, portal `_build_shop.py` + `site.js`, and the mobile `PR_PRODUCTS` are all independently authored. The Blueprint's "one catalog, Super-Admin mastered" intent (admin_console.html:1393) is not enforced.

## RECOMMENDED FIX (needs owner decision — material to pricing/business rules)
1. Pick ONE canonical catalog (recommend Super Admin `SA_productCatalog`) as the single source of truth; make storefront, admin, vendor, sub-vendor and portal read/derive from it.
2. Fix staff_* ₹95 vs ₹106 duplicate-rate bug.
3. Fix `_build_shop.py` category-page overwrite bug (6 `cat_page()` → one file); add `?cat=` handling.
4. Reconcile portal catalogs A & B (names + prices); make the flagship PVC card one price everywhere.
5. Make product mockups category-aware (one visual style, driven by category).
6. Decide portal↔mobile relationship: printed-goods (portal) vs digital-products (mobile) — one roadmap or intentionally separate.
