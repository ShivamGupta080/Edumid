#!/usr/bin/env python3
# Generator for the EdumID public website prototype (static output, no framework at runtime).
# Shares one header/footer/widget block across all pages. Run from this folder: python3 _build_site.py
import pathlib, json

HERE = pathlib.Path(__file__).parent

ACTIVE = {
    "index.html": "", "products.html": "products.html", "product.html": "products.html",
    "checkout.html": "", "about.html": "about.html", "faq.html": "faq.html",
    "contact.html": "contact.html", "privacy.html": "", "terms.html": "", "returns.html": "",
}

def nav(active):
    items = [("products.html", "Shop"), ("about.html", "About"),
             ("faq.html", "FAQ"), ("contact.html", "Contact")]
    out = []
    for href, label in items:
        cur = ' aria-current="page"' if href == active else ""
        out.append(f'      <a href="{href}"{cur}>{label}</a>')
    return "\n".join(out)

HEAD = """<!DOCTYPE html>
<html lang="en" data-theme="light" class="no-js">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{title}</title>
<meta name="description" content="{desc}">
<meta name="robots" content="index,follow">
<link rel="canonical" href="https://shop.edumid.example/{canon}">
<meta property="og:type" content="{ogtype}">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:url" content="https://shop.edumid.example/{canon}">
<meta property="og:image" content="assets/og-placeholder.svg">
<meta name="twitter:card" content="summary_large_image">
{jsonld}
<link rel="stylesheet" href="assets/site.css">
<!-- GA4 (gtag.js) placeholder — replace G-XXXXXXX; Facebook Pixel placeholder — replace PIXEL-ID. No external calls in this offline prototype. -->
</head>
<body>
<a class="skip" href="#main">Skip to content</a>

<header class="site-header">
  <div class="header-in">
    <button class="icon-btn nav-toggle" aria-label="Open navigation menu" aria-expanded="false" aria-controls="main-nav">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
    </button>
    <a class="brand" href="index.html" aria-label="EdumID home">
      <span class="brand-mark" aria-hidden="true">E</span>
      <span class="brand-txt"><b>EdumID</b><span>Custom school printing</span></span>
    </a>
    <nav id="main-nav" class="main-nav" aria-label="Primary">
{nav}
    </nav>
    <div class="header-actions">
      <button class="icon-btn theme-toggle" aria-label="Switch to dark theme" aria-pressed="false">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>
      </button>
      <a class="icon-btn cart-btn" href="checkout.html" aria-label="Cart and checkout">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2 3h3l2.6 12h11L21 7H6"/></svg>
        <span class="cart-count" hidden>0</span>
      </a>
    </div>
  </div>
</header>
<div class="scrim"></div>

<main id="main">
"""

FOOT = """
</main>

<footer class="site-footer">
  <div class="wrap">
    <div class="foot-grid">
      <div class="foot-brand">
        <a class="brand" href="index.html"><span class="brand-mark" aria-hidden="true">E</span><span class="brand-txt"><b>EdumID</b><span>Custom school printing</span></span></a>
        <p>Design and order ID cards, certificates, marksheets, diaries, lanyards and yearbooks online — with live pricing and pan-India delivery.</p>
        <div class="mock-note">Design prototype. All products, prices, reviews and offers are mock/sample data for demonstration only.</div>
      </div>
      <div class="foot-col">
        <h3>Shop</h3>
        <a href="products.html">All products</a>
        <a href="product.html">ID Cards</a>
        <a href="product.html">Certificates</a>
        <a href="product.html">Diaries &amp; Yearbooks</a>
        <a href="checkout.html">Checkout</a>
      </div>
      <div class="foot-col">
        <h3>Company</h3>
        <a href="about.html">About us</a>
        <a href="faq.html">FAQ</a>
        <a href="contact.html">Contact</a>
        <a href="returns.html">Returns &amp; Refunds</a>
      </div>
      <div class="foot-col">
        <h3>Legal</h3>
        <a href="privacy.html">Privacy Policy</a>
        <a href="terms.html">Terms &amp; Conditions</a>
        <a href="returns.html">Shipping Policy</a>
        <a href="contact.html">Report an issue</a>
      </div>
    </div>
    <div class="foot-bottom">
      <span>© 2026 EdumID (retail subsidiary is seller of record). Prototype — not a live store.</span>
      <span><a href="sitemap.xml">Sitemap</a> · GA4 &amp; Facebook Pixel placeholders</span>
    </div>
  </div>
</footer>

<div class="floaters">
  <a class="fab fab-wa" href="https://wa.me/910000000000" target="_blank" rel="noopener" aria-label="Chat with us on WhatsApp (sample number)">
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.5 15.3L2 22l4.8-1.4A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.2 1.2-1.7 1.2-.5.1-1 .1-1.7-.1-.9-.3-3-1.2-4.6-3.3-1.2-1.6-1.4-2.6-1.5-3.1 0-.5.3-1.3.8-1.7.3-.2.6-.2.8-.2h.5c.2 0 .3.1.5.5l.7 1.6c.1.2 0 .4-.1.5l-.5.6c-.1.2-.1.3 0 .5.4.7 1.6 2 2.7 2.4.2.1.4.1.5-.1l.6-.7c.2-.2.3-.2.5-.1l1.6.8c.3.2.4.3.4.5s0 .8-.2 1z"/></svg>
  </a>
  <button class="fab fab-chat" type="button" data-chat-toggle aria-label="Open live chat widget" aria-expanded="false">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/></svg>
    <span class="ping" aria-hidden="true"></span>
  </button>
</div>
<div class="chat-panel" data-chat-panel role="dialog" aria-label="Live chat (sample widget)">
  <div class="chat-head">
    <span class="avatar" style="background:rgba(255,255,255,.2);width:34px;height:34px;font-size:13px">E</span>
    <span><b>EdumID Support</b><span>Typically replies in a few minutes</span></span>
    <button class="x" type="button" data-chat-close aria-label="Close chat">×</button>
  </div>
  <div class="chat-body" data-chat-body>
    <div class="msg bot">Hi there 👋 Need help choosing a product, checking bulk pricing, or tracking an order? Ask away — this is a sample chat widget.</div>
  </div>
  <form class="chat-foot" data-chat-form>
    <label class="sr-only" for="chat-in">Type your message</label>
    <input id="chat-in" data-chat-input type="text" placeholder="Type a message…" autocomplete="off">
    <button type="submit" aria-label="Send message">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 12l16-8-6 16-2.5-6z"/></svg>
    </button>
  </form>
  <div class="chat-demo">Sample widget — no live agent connected</div>
</div>

<script src="../_shared/catalog.js" defer></script>
<script src="assets/site.js" defer></script>
</body>
</html>
"""

def page(fname, title, desc, canon, body, ogtype="website", jsonld=""):
    html = HEAD.format(title=title, desc=desc, canon=canon, ogtype=ogtype,
                       jsonld=jsonld, nav=nav(ACTIVE.get(fname, ""))) + body + FOOT
    (HERE / fname).write_text(html, encoding="utf-8")
    print("wrote", fname, len(html), "bytes")

# ---------------------------------------------------------------- products.html
PRODUCTS_BODY = """
<section class="page-hero">
  <div class="wrap">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> › Shop</nav>
    <h1>All products</h1>
    <p>Configure quantity, material, finishing and add-ons. Every price shown is a “starts at” figure — use the bulk calculator for your exact total.</p>
  </div>
</section>

<div class="wrap catalogue">
  <aside class="filters" aria-label="Product filters">
    <h3>Filters</h3>
    <button class="chip" type="button" data-filter-reset style="width:100%;justify-content:center;margin-bottom:14px">Reset all filters</button>

    <div class="fgroup">
      <label class="flabel" for="fsearch">Search</label>
      <input id="fsearch" data-filter-search type="search" placeholder="e.g. ID card, foil" style="width:100%;height:40px;border:1px solid var(--outline-variant);border-radius:10px;background:var(--surface-low);padding:0 12px">
    </div>

    <fieldset class="fgroup">
      <legend class="flabel">Quantity range (per-unit price)</legend>
      <div class="range-row">
        <input type="range" data-filter-qty min="10" max="650" value="650" step="10" aria-label="Maximum per-unit price">
        <output class="range-out" data-filter-qty-out>Up to ₹650/pc</output>
      </div>
      <p class="muted" style="font-size:12px;margin-top:8px">Drag to hide premium items above your budget.</p>
    </fieldset>

    <fieldset class="fgroup">
      <legend class="flabel">Category</legend>
      <label class="check"><input type="checkbox" name="cat" value="id-cards"> ID Cards</label>
      <label class="check"><input type="checkbox" name="cat" value="certificates"> Certificates</label>
      <label class="check"><input type="checkbox" name="cat" value="marksheets"> Marksheets</label>
      <label class="check"><input type="checkbox" name="cat" value="diaries"> Diaries</label>
      <label class="check"><input type="checkbox" name="cat" value="lanyards"> Lanyards</label>
      <label class="check"><input type="checkbox" name="cat" value="yearbooks"> Yearbooks</label>
    </fieldset>

    <fieldset class="fgroup">
      <legend class="flabel">Material</legend>
      <label class="check"><input type="checkbox" name="material" value="PVC"> PVC</label>
      <label class="check"><input type="checkbox" name="material" value="Card stock"> Card stock</label>
      <label class="check"><input type="checkbox" name="material" value="Paper"> Paper</label>
      <label class="check"><input type="checkbox" name="material" value="Polyester"> Polyester</label>
      <label class="check"><input type="checkbox" name="material" value="Recycled"> Recycled</label>
    </fieldset>

    <fieldset class="fgroup">
      <legend class="flabel">Finishing</legend>
      <label class="check"><input type="checkbox" name="finish" value="Gloss"> Gloss</label>
      <label class="check"><input type="checkbox" name="finish" value="Matte"> Matte</label>
      <label class="check"><input type="checkbox" name="finish" value="Premium foil"> Premium foil</label>
    </fieldset>

    <fieldset class="fgroup">
      <legend class="flabel">Shape</legend>
      <label class="check"><input type="checkbox" name="shape" value="Standard"> Standard</label>
      <label class="check"><input type="checkbox" name="shape" value="Rounded"> Rounded</label>
      <label class="check"><input type="checkbox" name="shape" value="Die-cut"> Die-cut</label>
    </fieldset>

    <fieldset class="fgroup">
      <legend class="flabel">Add-ons</legend>
      <label class="check"><input type="checkbox" name="addon" value="qr"> QR code</label>
      <label class="check"><input type="checkbox" name="addon" value="lanyard"> Lanyard</label>
      <label class="check"><input type="checkbox" name="addon" value="foil"> Foil</label>
      <label class="check"><input type="checkbox" name="addon" value="signature"> Signature</label>
    </fieldset>
  </aside>

  <div>
    <div class="toolbar">
      <span class="count" data-count>Showing 6 of 15 products</span>
      <label class="sr-only" for="sort">Sort products</label>
      <select id="sort" data-sort style="margin-left:auto">
        <option value="popular">Most popular</option>
        <option value="price-asc">Price: low to high</option>
        <option value="price-desc">Price: high to low</option>
        <option value="newest">Newest</option>
        <option value="best-selling">Best selling</option>
      </select>
      <div class="view-toggle" role="group" aria-label="View">
        <button type="button" data-view="grid" aria-pressed="true" aria-label="Grid view">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg></button>
        <button type="button" data-view="list" aria-pressed="false" aria-label="List view">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button>
      </div>
    </div>

    <div class="prod-grid" data-product-grid aria-live="polite" aria-busy="true"></div>
    <div class="empty" data-empty hidden>No products match those filters — try resetting.</div>
    <div class="center mt-24"><button class="btn btn-o" type="button" data-load-more>Load more products</button></div>

    <div class="calc-inline" data-mini-calc>
      <h3>Bulk price calculator</h3>
      <p class="muted" style="font-size:14px;margin-bottom:14px">Enter a quantity to preview per-unit pricing. Full configuration on the product page.</p>
      <div class="qty-row">
        <div class="qty-ctl">
          <button type="button" data-qty-step="-50" aria-label="Decrease quantity by 50">−</button>
          <input type="number" data-mini-qty value="100" min="50" max="100000" aria-label="Quantity">
          <button type="button" data-qty-step="50" aria-label="Increase quantity by 50">+</button>
        </div>
        <output data-mini-out style="font-size:15px">—</output>
      </div>
    </div>
  </div>
</div>
"""

# ---------------------------------------------------------------- product.html
ANGLES = ["Front", "Back", "Angle L", "Angle R", "Top", "Corner", "Stack", "In hand", "With lanyard", "Macro print", "360° Video"]
thumb_html = "".join(
    f'<button type="button" class="thumb" aria-current="false" aria-label="View {a}"{" data-video=\"360\"" if i == len(ANGLES)-1 else ""}>{a}</button>'
    for i, a in enumerate(ANGLES)
)
ADDONS = [
    ("Lanyard + hook", 32, "unit"), ("QR / barcode print", 2, "unit"),
    ("Magnetic stripe", 6, "unit"), ("Express production (48h)", 250, "order"),
    ("Premium gift box", 40, "order"),
]
addon_html = "".join(
    f'''<label class="addon"><input type="checkbox" data-addon-price="{price}" data-addon-per="{per}">
        <span>{name}</span><span class="impact">+ ₹{price}{' /pc' if per=='unit' else ' one-time'}</span></label>'''
    for name, price, per in ADDONS
)
SPEC = [("Material", "0.76 mm PVC (eco / recycled options)"), ("Size", "85.6 × 54 mm (CR80)"),
        ("Print", "CMYK, 300 dpi, edge-to-edge"), ("Finishing", "Matte / Gloss / Premium foil"),
        ("Shape", "Standard, rounded, custom die-cut"), ("Data", "Photo, QR, barcode, magnetic stripe"),
        ("MOQ", "50 pieces"), ("Production", "3–5 working days (48h express optional)"),
        ("Shipping", "Pan-India, tracked, 2–4 days"), ("Template library", "250+ ready designs")]
spec_html = "".join(f"<tr><th scope='row'>{k}</th><td>{v}</td></tr>" for k, v in SPEC)
REVIEWS = [(5, "A. Krishnan", "Sample review", "Cards arrived sharp and the QR codes scan first time. Calculator matched the invoice to the rupee."),
           (5, "S. Menon", "Sample review", "Matte finish feels premium. The designer made it easy to drop in our crest."),
           (4, "R. Patel", "Sample review", "Great value at 1000 pcs. Delivery took a day longer than estimated but support kept me posted."),
           (5, "J. Thomas", "Sample review", "Reordered for the new batch using saved designs — took two minutes.")]
review_html = "".join(
    f'''<article class="review"><div class="who"><span class="avatar" style="background:{grad}">{ini}</span>
        <span><b>{name}</b><span class="stars" aria-label="Rated {r} out of 5">{'★'*r}{'☆'*(5-r)}</span></span></div>
        <p>{txt}</p></article>'''
    for (r, name, _lbl, txt), grad, ini in zip(REVIEWS,
        ["linear-gradient(135deg,#4F5BD5,#8B5CF6)","linear-gradient(135deg,#0EA5A4,#06B6D4)",
         "linear-gradient(135deg,#F59E0B,#EF4444)","linear-gradient(135deg,#22C55E,#0EA5A4)"],
        ["AK","SM","RP","JT"])
)
TPLS = ["Classic Blue", "Modern Minimal", "Campus Crest", "Bold Stripe", "Watercolour",
        "Geometric", "Vintage", "Gradient Wave", "Mono Line", "Playful Kids"]

PRODUCT_BODY = f"""
<section class="page-hero">
  <div class="wrap">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> › <a href="products.html">Shop</a> › ID Cards</nav>
    <h1>School ID Card — PVC</h1>
    <p>Configure your card below. The price calculator updates live as you change quantity, finishing and add-ons.</p>
  </div>
</section>

<div class="wrap pdp">
  <div>
    <div class="gallery-main" data-gallery-main style="background:linear-gradient(135deg,#4F5BD5,#8B5CF6)">
      <span class="badge badge-info tag gallery-tag">Angle 1 / {len(ANGLES)}</span>
    </div>
    <div class="thumbs" role="group" aria-label="Product angles">{thumb_html}</div>
    <div class="video-ph">▶ &nbsp;Product video placeholder — 360° spin &amp; print-quality demo</div>
  </div>

  <div class="pdp-info">
    <h1>School ID Card — PVC</h1>
    <p class="sub">Crisp 0.76 mm PVC card with photo, QR attendance option and lanyard add-on. Starts at ₹18 per card.</p>
    <div class="rating-row">
      <span class="stars" aria-label="Rated 4.8 out of 5">★★★★★</span><span>4.8 · 132 sample reviews</span>
      <span class="badge badge-ok">In production</span>
    </div>

    <form class="live-price" data-calc novalidate aria-label="Live price calculator">
      <div class="lp-head">
        <h2>Live price calculator</h2>
        <span class="live-dot"><i aria-hidden="true"></i>Updates instantly</span>
      </div>
      <span class="muted" data-latency style="font-size:11.5px"></span>

      <div class="field">
        <label class="flabel" for="qty">Quantity</label>
        <div class="qty-row">
          <div class="qty-ctl">
            <button type="button" data-qty-step="-50" aria-label="Decrease quantity by 50">−</button>
            <input id="qty" type="number" data-calc-qty value="100" min="1" max="100000" inputmode="numeric">
            <button type="button" data-qty-step="50" aria-label="Increase quantity by 50">+</button>
          </div>
          <span class="muted" style="font-size:13px">Volume discounts apply from 250 pcs.</span>
        </div>
      </div>

      <div class="field">
        <label class="flabel" for="fin">Finishing</label>
        <div class="seg">
          <label><input type="radio" name="fin" value="Gloss" data-pct="0" checked><span>Gloss</span></label>
          <label><input type="radio" name="fin" value="Matte" data-pct="8"><span>Matte +8%</span></label>
          <label><input type="radio" name="fin" value="Premium foil" data-pct="22"><span>Premium foil +22%</span></label>
        </div>
      </div>
      <input type="hidden" data-calc-finishing value="Gloss">
      <div class="field">
        <label class="flabel" for="shape">Shape</label>
        <select id="shape" data-calc-shape style="width:100%;height:42px;border:1px solid var(--outline-variant);border-radius:10px;background:var(--surface-low);padding:0 12px">
          <option value="Standard" data-fee="0">Standard CR80 (85.6 × 54 mm)</option>
          <option value="Rounded" data-fee="60">Rounded corners (+₹60 setup)</option>
          <option value="Die-cut" data-fee="240">Custom die-cut (+₹240 setup)</option>
        </select>
      </div>

      <div class="field">
        <span class="flabel">Add-ons (price impact shown)</span>
        <div class="addon-list">{addon_html}</div>
      </div>

      <div class="price-breakdown" data-calc-out>
        <div class="pb-row"><span>Quantity</span><span data-out="qty">—</span></div>
        <div class="pb-row"><span>Per-card base</span><span data-out="unit">—</span></div>
        <div class="pb-row"><span>Finishing</span><span data-out="finish">—</span></div>
        <div class="pb-row"><span>Add-ons &amp; setup</span><span data-out="addons">—</span></div>
        <div class="pb-row"><span>Subtotal</span><span data-out="subtotal">—</span></div>
        <div class="pb-row"><span>GST (18%)</span><span data-out="gst">—</span></div>
        <div class="pb-row" data-out="save" hidden><span class="badge badge-ok">Bulk discount 5%</span><span data-out="discount">—</span></div>
        <div class="pb-row total"><span>Total</span><span data-out="total">—</span></div>
        <div class="pb-row"><span>Effective per card</span><span data-out="perunit">—</span></div>
      </div>

      <div class="pdp-cta">
        <button type="button" class="btn btn-p" data-add-cart>Add to cart</button>
        <a class="btn btn-o" href="checkout.html">Checkout as guest</a>
      </div>
    </form>
  </div>
</div>

<section class="section section-alt">
  <div class="wrap">
    <h2 style="font-size:24px;font-weight:800;letter-spacing:-.5px;margin-bottom:14px">Specification</h2>
    <div class="grid-2">
      <table class="spec-table"><tbody>{spec_html}</tbody></table>
      <div>
        <div class="panel" style="margin:0">
          <h2>Artwork &amp; data</h2>
          <p class="hint" style="margin-bottom:10px">Upload a spreadsheet for variable data (names, photos, IDs). We never store student data beyond order fulfilment.</p>
          <ul class="muted" style="font-size:14px;display:grid;gap:8px">
            <li>✓ CSV / Excel variable-data import</li>
            <li>✓ Photo upload or on-site capture guide</li>
            <li>✓ Digital proof before printing</li>
            <li>✓ Data deleted after dispatch</li>
          </ul>
        </div>
      </div>
    </div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="sec-head">
      <span class="eyebrow">Template gallery</span>
      <h2>Start from 250+ designs</h2>
      <p>Tap “Use” to load a template into the designer, pre-filled with this product’s size and bleed.</p>
      <p class="muted" data-tpl-count style="font-size:13px"></p>
    </div>
    <div class="tpl-grid" data-templates></div>
    <div class="panel mt-24" style="display:flex;gap:18px;align-items:center;flex-wrap:wrap">
      <div class="tpl-art" data-designer-preload hidden style="width:150px;border-radius:12px;min-height:96px"></div>
      <div>
        <h3 style="font-size:16px;font-weight:750">Designer preview</h3>
        <p class="muted" style="font-size:14px" data-tpl-note>Select a template above to preload it into the designer (mock).</p>
        <a class="btn btn-p btn-sm mt-8" href="#" onclick="return false">Open in designer →</a>
      </div>
    </div>
  </div>
</section>

<section class="section section-alt">
  <div class="wrap">
    <h2 style="font-size:24px;font-weight:800;letter-spacing:-.5px;margin-bottom:22px">Reviews</h2>
    <div class="reviews">
      <div class="review-summary">
        <div class="big">4.8</div>
        <div class="stars" aria-hidden="true">★★★★★</div>
        <p class="muted" style="font-size:13.5px">Based on 132 sample reviews</p>
        <p class="muted" style="font-size:12px;margin-top:10px">Sample data for design prototype — not real customer ratings.</p>
      </div>
      <div>{review_html}</div>
    </div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="cta-band">
      <h2>What happens after you order</h2>
      <p style="opacity:.95">Once payment is verified, your order automatically becomes an internal project and a Print Order on our production vendor’s dashboard — no manual re-entry, so nothing gets lost.</p>
    </div>
  </div>
</section>
"""

product_jsonld = json.dumps({
    "@context": "https://schema.org", "@type": "Product",
    "name": "School ID Card — PVC", "description": "Custom printed 0.76mm PVC school ID card with photo, QR and lanyard options.",
    "brand": {"@type": "Brand", "name": "EdumID"},
    "offers": {"@type": "Offer", "priceCurrency": "INR", "price": "18.00",
               "availability": "https://schema.org/InStock", "url": "https://shop.edumid.example/product.html"},
    "aggregateRating": {"@type": "AggregateRating", "ratingValue": "4.8", "reviewCount": "132"},
    "review": [{"@type": "Review", "author": {"@type": "Person", "name": n},
                "reviewRating": {"@type": "Rating", "ratingValue": str(r)},
                "reviewBody": t} for (r, n, _, t) in REVIEWS],
}, indent=1)

# ---------------------------------------------------------------- checkout.html
CHECKOUT_BODY = """
<section class="page-hero">
  <div class="wrap">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> › <a href="products.html">Shop</a> › Checkout</nav>
    <h1>Checkout</h1>
    <p>Order as a guest — no account required. You’ll get a signed token to track your order.</p>
  </div>
</section>

<div class="wrap checkout">
  <form data-checkout data-total="2496" data-token-seed="seed" novalidate>
    <div class="panel">
      <h2>Your details</h2>
      <p class="hint">Guest checkout — an account is optional and only created if you choose to save your designs.</p>
      <div class="form-grid">
        <div class="input" data-required><label for="fn">First name</label><input id="fn" autocomplete="given-name"><span class="err">Required</span></div>
        <div class="input" data-required><label for="ln">Last name</label><input id="ln" autocomplete="family-name"><span class="err">Required</span></div>
        <div class="input" data-required><label for="em">Email</label><input id="em" type="email" autocomplete="email" placeholder="you@school.edu"><span class="err">Enter a valid email</span></div>
        <div class="input" data-required><label for="ph">Phone</label><input id="ph" data-phone type="tel" autocomplete="tel" placeholder="+91 98765 43210"><span class="err">Enter a valid phone</span></div>
        <div class="input full"><label for="org">School / organisation (optional)</label><input id="org" autocomplete="organization"></div>
      </div>
    </div>

    <div class="panel">
      <h2>Shipping address</h2>
      <div class="form-grid">
        <div class="input full" data-required><label for="a1">Address line 1</label><input id="a1" autocomplete="address-line1"></div>
        <div class="input full"><label for="a2">Address line 2</label><input id="a2" autocomplete="address-line2"></div>
        <div class="input" data-required><label for="city">City</label><input id="city" autocomplete="address-level2"></div>
        <div class="input" data-required><label for="st">State</label>
          <select id="st" autocomplete="address-level1"><option value="">Select…</option><option>Maharashtra</option><option>Karnataka</option><option>Delhi</option><option>Tamil Nadu</option><option>Gujarat</option><option>West Bengal</option><option>Other</option></select></div>
        <div class="input" data-required><label for="pin">PIN code</label><input id="pin" inputmode="numeric" autocomplete="postal-code"></div>
        <div class="input full"><label for="note">Delivery note (optional)</label><input id="note" placeholder="Gate 2, office hours 9–4"></div>
      </div>
    </div>

    <div class="panel" data-pay-panel>
      <h2>Payment</h2>
      <p class="hint">Payments processed by Razorpay (mocked in this prototype). The retail subsidiary is the seller of record.</p>
      <div class="pay-methods">
        <label class="pay-opt"><input type="radio" name="pay" checked><span>UPI / Razorpay Checkout</span><span class="note">Cards, UPI, netbanking, wallets</span></label>
        <label class="pay-opt"><input type="radio" name="pay"><span>Bank transfer (NEFT)</span><span class="note">Order starts after clearance</span></label>
        <label class="pay-opt"><input type="radio" name="pay"><span>Purchase order (schools)</span><span class="note">Approved institutions only</span></label>
      </div>
      <button type="button" class="btn btn-p mt-16" data-pay-btn style="width:100%;height:52px;font-size:16px">Pay ₹2,496 securely →</button>
      <p class="muted" style="font-size:12px;margin-top:10px;text-align:center">Mock gateway — no real payment is taken in this prototype.</p>
    </div>

    <div class="panel" data-order-result hidden>
      <h2>✓ Order placed (mock)</h2>
      <p class="hint">Payment verified. Save your signed tracking token — no login needed to track.</p>
      <p style="font-size:15px">Tracking token: <code data-token style="background:var(--surface-low);padding:3px 9px;border-radius:7px;font-weight:800;color:var(--info)">—</code></p>
      <div class="token-box">
        <b>Track by token</b><br>
        Enter this token on the <a href="contact.html">contact page</a> or quote it to support to get live status. The token is signed — only EdumID can issue or verify it.
      </div>
      <div class="after-order mt-16">
        <b>What happens next</b>
        <ol>
          <li>Your order creates a customer identity, payment state and product configuration in our system.</li>
          <li>An internal project and a Print Order appear on the production vendor’s dashboard automatically.</li>
          <li>Production starts, and you can track it with the token above.</li>
        </ol>
      </div>
      <div class="pdp-cta"><a class="btn btn-p" href="products.html">Continue shopping</a><a class="btn btn-o" href="contact.html">Need help?</a></div>
    </div>
  </form>

  <aside class="summary-card">
    <div class="panel">
      <h2>Order summary</h2>
      <div class="sum-item">
        <span class="art" style="background:linear-gradient(135deg,#4F5BD5,#8B5CF6)">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.9)" stroke-width="1.5" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10.5" r="1.8"/></svg></span>
        <span><span class="nm">School ID Card — PVC</span><span class="qt">100 pcs · Gloss · QR add-on</span></span>
      </div>
      <div class="sum-item">
        <span class="art" style="background:linear-gradient(135deg,#0EA5A4,#06B6D4)">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.9)" stroke-width="1.5" aria-hidden="true"><path d="M4 9c4-2 12-2 16 0M6 9v8M10 9v8M14 9v8M18 9v8"/></svg></span>
        <span><span class="nm">Woven Lanyard — 20mm</span><span class="qt">100 pcs</span></span>
      </div>
      <div class="sum-totals">
        <div class="pb-row"><span>Subtotal</span><span>₹2,115.00</span></div>
        <div class="pb-row"><span>GST (18%)</span><span>₹380.70</span></div>
        <div class="pb-row"><span>Shipping</span><span class="badge badge-ok">Free</span></div>
        <div class="pb-row total"><span>Total</span><span data-summary-total>₹2,495.70</span></div>
      </div>
      <div class="token-box">
        <b>No account needed</b><br>
        Registered users can also save designs, keep an address book, view order history and reorder in one tap.
      </div>
    </div>
  </aside>
</div>

<div class="panel" data-pay-modal hidden style="position:fixed;inset:0;margin:0;border-radius:0;background:rgba(0,0,0,.5);display:grid;place-items:center;z-index:60;padding:20px">
  <div style="background:var(--surface-card);border-radius:var(--r-lg);max-width:400px;width:100%;padding:26px;text-align:center;box-shadow:var(--elev-3)">
    <div style="width:56px;height:56px;border-radius:14px;background:color-mix(in srgb,var(--info) 14%,transparent);color:var(--info);display:grid;place-items:center;margin:0 auto 14px;font-size:24px">🔒</div>
    <h2 style="font-size:19px;font-weight:800">Razorpay Checkout (mock)</h2>
    <p class="muted" style="font-size:14px;margin-top:8px">Pay ₹2,495.70 to EdumID Retail. This simulated gateway confirms payment after a moment.</p>
    <p class="muted" data-pay-timer style="font-size:12.5px;margin-top:6px"></p>
    <div class="pdp-cta" style="justify-content:center;margin-top:20px">
      <button type="button" class="btn btn-p" data-pay-confirm>Confirm payment</button>
      <button type="button" class="btn btn-o" data-pay-cancel>Cancel</button>
    </div>
  </div>
</div>
"""

# ---------------------------------------------------------------- about.html
ABOUT_BODY = """
<section class="page-hero">
  <div class="wrap">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> › About</nav>
    <h1>We make school printing <span class="grad">effortless</span></h1>
    <p>EdumID started as an internal tool for schools and grew into a public store where any school can order ID cards, certificates and more — designed online, priced instantly, delivered anywhere in India.</p>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="prose center" style="max-width:820px">
      <p style="font-size:17px">Running a school office means juggling hundreds of small print jobs — ID cards for new admissions, certificates for annual day, diaries for every student. EdumID brings all of it into one simple store with transparent, live pricing.</p>
    </div>
    <div class="value-grid">
      <div class="value reveal"><h3>Transparent pricing</h3><p>Live calculators show your exact total before you order — no waiting for quotes.</p></div>
      <div class="value reveal"><h3>Design made easy</h3><p>250+ templates and a browser designer mean no design team or software needed.</p></div>
      <div class="value reveal"><h3>Privacy first</h3><p>Student data used for printing is handled carefully and deleted after dispatch.</p></div>
    </div>
  </div>
</section>

<section class="section section-alt">
  <div class="wrap">
    <div class="sec-head"><span class="eyebrow">Our journey</span><h2>How EdumID grew</h2><p class="muted">Illustrative timeline for this prototype.</p></div>
    <div class="timeline" style="max-width:760px;margin-inline:auto">
      <div class="tl-item reveal"><span class="yr">2023</span><span><b>Idea</b><br><span class="muted">Built as an internal ID-card tool for a single school group.</span></span></div>
      <div class="tl-item reveal"><span class="yr">2024</span><span><b>Platform</b><br><span class="muted">Designer, templates and bulk pricing added.</span></span></div>
      <div class="tl-item reveal"><span class="yr">2025</span><span><b>Public store</b><br><span class="muted">Opened to any school with guest checkout and tracking.</span></span></div>
      <div class="tl-item reveal"><span class="yr">2026</span><span><b>Six categories</b><br><span class="muted">ID cards to yearbooks — one studio for the whole academic year.</span></span></div>
    </div>
  </div>
</section>

<section class="section">
  <div class="wrap center">
    <div class="cta-band reveal">
      <h2>Let’s print something</h2>
      <p>Browse the catalogue or talk to us about a custom quote for your school.</p>
      <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap;margin-top:22px">
        <a class="btn" href="products.html">Shop now</a>
        <a class="btn btn-o" href="contact.html">Contact us</a>
      </div>
    </div>
  </div>
</section>
"""

# ---------------------------------------------------------------- faq.html
FAQS = [
    ("Ordering", "Can I order without creating an account?",
     "Yes. Guest checkout lets you order with just your contact and shipping details. You’ll receive a signed tracking token so you can follow your order without logging in."),
    ("Ordering", "How do I track my order?",
     "Use the signed token from your confirmation on the contact page or share it with support. Registered users can also see live status under order history."),
    ("Pricing", "How is bulk pricing calculated?",
     "Per-unit price drops as quantity rises. Open any product and use the live calculator — it updates instantly as you change quantity, finishing and add-ons."),
    ("Pricing", "What taxes and shipping costs apply?",
     "GST at 18% is shown separately in the calculator. Shipping is free above the minimum order value shown at checkout; otherwise standard tracked shipping applies."),
    ("Design", "Do I need my own artwork?",
     "No. Start from 250+ templates and edit text, colours and your logo in the browser designer. You can also upload print-ready files or a spreadsheet for variable data."),
    ("Design", "Can I use student photos and names?",
     "Yes — upload them securely for variable-data printing. We process this data only to produce your order and delete it after dispatch."),
    ("Delivery", "How long does production take?",
     "Most orders are produced in 3–5 working days; express 48-hour production is available as an add-on. Shipping adds 2–4 days depending on location."),
    ("Delivery", "Do you deliver outside India?",
     "Currently we ship pan-India. For international enquiries, contact us and we’ll check feasibility case by case."),
    ("Payments", "Which payment methods are accepted?",
     "UPI, cards, netbanking and wallets through Razorpay, plus bank transfer and purchase orders for approved institutions."),
    ("Returns", "What if my order is wrong or damaged?",
     "See our Return &amp; Refund policy — reprint or refund options are available for production errors, damaged goods and non-delivery."),
]
faq_items = "".join(
    f'''<div class="faq-item"><button type="button" class="faq-q" aria-expanded="false">{q}
        <svg class="ic" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>
        <div class="faq-a">{a}</div></div>'''
    for _cat, q, a in FAQS
)
FAQ_BODY = f"""
<section class="page-hero">
  <div class="wrap">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> › FAQ</nav>
    <h1>Frequently asked questions</h1>
    <p>Everything about ordering, pricing, design, delivery and payments. Still stuck? <a href="contact.html" style="color:var(--primary);text-decoration:underline">Contact us</a>.</p>
  </div>
</section>
<section class="section">
  <div class="wrap">
    <div class="faq-list">{faq_items}</div>
  </div>
</section>
"""
faq_jsonld = json.dumps({
    "@context": "https://schema.org", "@type": "FAQPage",
    "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for _c, q, a in FAQS],
}, indent=1)

# ---------------------------------------------------------------- contact.html
CONTACT_BODY = """
<section class="page-hero">
  <div class="wrap">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> › Contact</nav>
    <h1>Contact us</h1>
    <p>Questions, bulk quotes, artwork help or order issues — attach a file if it helps us help you faster.</p>
  </div>
</section>

<div class="wrap contact-grid">
  <form class="panel" data-validate data-success-msg="Message sent (mock — nothing is stored or transmitted in this prototype)." novalidate>
    <h2>Send a message</h2>
    <p class="hint">We usually reply within one working day.</p>
    <div class="form-grid">
      <div class="input" data-required><label for="cn">Name</label><input id="cn" autocomplete="name"><span class="err">Required</span></div>
      <div class="input" data-required><label for="ce">Email</label><input id="ce" type="email" autocomplete="email"><span class="err">Valid email required</span></div>
      <div class="input" data-required><label for="cp">Phone</label><input id="cp" data-phone type="tel" autocomplete="tel"><span class="err">Valid phone required</span></div>
      <div class="input"><label for="cs">Subject</label>
        <select id="cs"><option>General enquiry</option><option>Bulk / institutional quote</option><option>Order or tracking issue</option><option>Artwork help</option><option>Privacy request</option></select></div>
      <div class="input full" data-required><label for="cm">Message</label><textarea id="cm" placeholder="Tell us what you need…"></textarea><span class="err">Required</span></div>
      <div class="input full">
        <span class="flabel" id="fl">Attach a file (artwork, spreadsheet, photo — optional)</span>
        <div class="file-drop" data-file-drop tabindex="0" role="button" aria-labelledby="fl">
          <b>Click to choose a file</b> or drag it here<br><span class="muted" style="font-size:12.5px">JPG, PNG, PDF, CSV, XLSX · up to 10 MB</span>
        </div>
        <input type="file" accept=".jpg,.jpeg,.png,.pdf,.csv,.xlsx" class="sr-only" aria-label="Choose file to attach">
        <div class="file-name" data-file-name aria-live="polite"></div>
      </div>
    </div>
    <div class="badge badge-ok mt-16" data-form-success hidden></div>
    <button type="submit" class="btn btn-p mt-16" style="width:100%;height:50px;font-size:16px">Send message</button>
    <p class="muted" style="font-size:12px;margin-top:10px">Prototype form — submission is simulated and no data leaves your browser.</p>
  </form>

  <div class="contact-info">
    <div class="ci-row"><span class="ico"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 5h16v14H4z"/><path d="M4 7l8 6 8-6"/></svg></span>
      <span><b>Email</b><br><span class="muted">hello@edumid.example</span></span></div>
    <div class="ci-row"><span class="ico"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z"/></svg></span>
      <span><b>Phone / WhatsApp</b><br><span class="muted">+91 00000 00000 (sample)</span></span></div>
    <div class="ci-row"><span class="ico"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 21s7-6 7-11a7 7 0 1 0-14 0c0 5 7 11 7 11z"/><circle cx="12" cy="10" r="2.4"/></svg></span>
      <span><b>Office</b><br><span class="muted">Sample address — Prototype Lane, Bengaluru 560001</span></span></div>
    <div class="ci-row"><span class="ico"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></span>
      <span><b>Hours</b><br><span class="muted">Mon–Sat, 9:30 am – 6:30 pm IST</span></span></div>
    <div class="token-box"><b>Have an order token?</b><br>Paste it in your message and we’ll pull up your order instantly — no login required.</div>
  </div>
</div>
"""

# ---------------------------------------------------------------- legal pages
def legal(title, canon, updated, sections):
    body = f"""
<section class="page-hero">
  <div class="wrap">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> › {title}</nav>
    <h1>{title}</h1>
  </div>
</section>
<section class="section"><div class="wrap"><div class="prose">
  <p class="updated">Last updated: {updated} · Sample document for design prototype — not legal advice.</p>
  {''.join(f'<h2>{h}</h2>{c}' for h, c in sections)}
</div></div></section>"""
    return body

PRIVACY = legal("Privacy Policy", "privacy.html", "November 2026", [
    ("Overview", "<p>This policy explains what information EdumID collects when you browse the store or place an order, and how it is used. This is a sample document for a design prototype.</p>"),
    ("Information we collect", "<ul><li><b>Order details</b> — name, contact, shipping address and order configuration.</li><li><b>Design data</b> — artwork you upload and variable data such as names or photos for printing.</li><li><b>Technical data</b> — device, browser and anonymous analytics events (GA4 / Facebook Pixel placeholders).</li></ul>"),
    ("How we use it", "<p>To produce and deliver your order, provide support, prevent fraud and improve the store. Student data submitted for printing is used only for fulfilment and is deleted after dispatch.</p>"),
    ("Payments", "<p>Payments are processed by Razorpay; card and banking details are handled by the payment processor and are not stored on EdumID systems. The retail subsidiary is the seller of record.</p>"),
    ("Cookies &amp; analytics", "<p>Essential cookies keep your session and theme preference (stored locally as <code>edumid-theme</code>). Analytics and advertising pixels load only where permitted and are placeholders in this prototype.</p>"),
    ("Your rights", "<p>You may request access, correction or deletion of your data by contacting us. Orders placed as a guest can be managed with your signed tracking token.</p>"),
    ("Contact", "<p>Privacy requests: <a href='contact.html'>contact page</a> · hello@edumid.example</p>"),
])

TERMS = legal("Terms &amp; Conditions", "terms.html", "November 2026", [
    ("Agreement", "<p>By using this store you agree to these terms. This sample document is provided for a design prototype and is not legal advice.</p>"),
    ("Orders", "<p>Orders are offers to purchase. Acceptance occurs when we confirm your order and payment is verified. Guest orders are tracked by a signed token issued at confirmation.</p>"),
    ("Pricing &amp; taxes", "<p>Prices are shown “starting at” and are confirmed in the live calculator and at checkout. GST is applied at 18%. Obvious pricing errors may be corrected before dispatch.</p>"),
    ("Artwork &amp; IP", "<p>You confirm you own or are licensed to use all artwork, logos, photos and names you submit. We may refuse content that is unlawful or infringes third-party rights.</p>"),
    ("Production &amp; delivery", "<p>Estimated production and delivery times are indicative, not guarantees. Risk passes on delivery to the address you provide.</p>"),
    ("Payment", "<p>Payments are taken via Razorpay; the retail subsidiary is the seller of record. Bank transfer and purchase-order options are available for approved institutions.</p>"),
    ("Liability", "<p>To the extent permitted by law, our liability is limited to the value of the affected order.</p>"),
    ("Governing law", "<p>These terms are governed by the laws of India, with exclusive jurisdiction in the courts at our registered office.</p>"),
])

RETURNS = legal("Return &amp; Refund Policy", "returns.html", "November 2026", [
    ("Our promise", "<p>If something is wrong with your order we will make it right — through a reprint, credit or refund. Sample policy for a design prototype.</p>"),
    ("Eligible for reprint or refund", "<ul><li>Production errors — wrong text, misprints, wrong product or quantity.</li><li>Damaged or defective items on arrival.</li><li>Non-delivery where tracking shows no movement for an extended period.</li></ul>"),
    ("Not eligible", "<ul><li>Approved digital proofs — please check your proof carefully before approving.</li><li>Variable data errors caused by the uploaded spreadsheet or artwork.</li><li>Change of mind on personalised items after production has started.</li></ul>"),
    ("How to claim", "<p>Contact us within 7 days of delivery with your order token and photos of the issue. We’ll assess and confirm the remedy — reprint, partial credit or refund to the original payment method.</p>"),
    ("Refund timelines", "<p>Approved refunds are initiated within 3 working days and typically reflect in 5–7 working days, depending on your bank or payment provider.</p>"),
    ("Shipping", "<p>We ship pan-India with tracked carriers. If a shipment is lost in transit, we reprint and reship at no cost to you.</p>"),
])

if __name__ == "__main__":
    page("products.html", "Shop All Products — ID Cards, Certificates, Lanyards & More | EdumID",
         "Browse EdumID’s full range of school printing with filters, sorting and a bulk price calculator.",
         "products.html", PRODUCTS_BODY,
         jsonld=json.dumps({"@context": "https://schema.org", "@type": "ItemList",
                            "name": "EdumID products", "itemListElement": []}))
    page("product.html", "School ID Card — PVC | Live Pricing & 250+ Templates | EdumID",
         "Custom printed PVC school ID cards from ₹18. Configure quantity, finishing and add-ons with a live price calculator.",
         "product.html", PRODUCT_BODY, ogtype="product", jsonld=f'<script type="application/ld+json">\n{product_jsonld}\n</script>')
    page("checkout.html", "Checkout — Guest Order & Secure Payment | EdumID",
         "Order as a guest with Razorpay (mock) payment and track your order by signed token.",
         "checkout.html", CHECKOUT_BODY)
    page("about.html", "About EdumID — School Printing Made Effortless",
         "Learn how EdumID helps schools design and order ID cards, certificates and more with live pricing.",
         "about.html", ABOUT_BODY)
    page("faq.html", "FAQ — Ordering, Pricing, Delivery & Payments | EdumID",
         "Answers to common questions about ordering, bulk pricing, design, delivery and payments.",
         "faq.html", FAQ_BODY, jsonld=f'<script type="application/ld+json">\n{faq_jsonld}\n</script>')
    page("contact.html", "Contact EdumID — Support, Bulk Quotes & Artwork Help",
         "Contact the EdumID team with a file attachment for support, bulk quotes or artwork help.",
         "contact.html", CONTACT_BODY)
    page("privacy.html", "Privacy Policy | EdumID",
         "How EdumID collects, uses and protects your information. Sample document for design prototype.",
         "privacy.html", PRIVACY)
    page("terms.html", "Terms & Conditions | EdumID",
         "Terms governing use of the EdumID store and ordering. Sample document for design prototype.",
         "terms.html", TERMS)
    page("returns.html", "Return & Refund Policy | EdumID",
         "Return, reprint and refund conditions for EdumID orders. Sample document for design prototype.",
         "returns.html", RETURNS)
