# Shared page shell for the EdumID Public Portal prototype.
# Implements spec chapter 3: global header, footer, navigation, floaters.
import pathlib

HERE = pathlib.Path(__file__).parent

# PP page id -> (file, title) used by nav / footer / cross links
PP = {
    "PP-01": ("index.html", "Home"),
    "PP-02": ("how-it-works.html", "How it works"),
    "PP-03": ("schools.html", "For schools"),
    "PP-04": ("schools-apply.html", "School application"),
    "PP-05": ("schools-status.html", "Application status"),
    "PP-06": ("products.html", "Products"),
    "PP-09": ("enquiry.html", "Custom order enquiry"),
    "PP-10": ("cart.html", "Cart"),
    "PP-11": ("checkout.html", "Checkout"),
    "PP-14": ("track.html", "Track order"),
    "PP-16": ("login.html", "Sign in"),
    "PP-17": ("account-login.html", "Customer sign in"),
    "PP-18": ("account.html", "My account"),
    "PP-19": ("account-orders.html", "My orders"),
    "PP-20": ("access.html", "Parent / student access"),
    "PP-21": ("access-activate.html", "Activation"),
    "PP-22": ("partners.html", "For vendors"),
    "PP-23": ("partners-apply.html", "Vendor application"),
    "PP-24": ("partners-status.html", "Vendor status"),
    "PP-25": ("about.html", "About"),
    "PP-26": ("contact.html", "Contact"),
    "PP-27": ("help.html", "Help centre"),
    "PP-28": ("updates.html", "Updates"),
    "PP-29": ("support.html", "Support"),
    "PP-30": ("legal-privacy.html", "Privacy"),
}

CATS = [
    ("products-cat.html?cat=id-cards", "ID Cards"),
    ("products-cat.html?cat=certificates", "Certificates"),
    ("products-cat.html?cat=marksheets", "Marksheets"),
    ("products-cat.html?cat=diaries", "Diaries & Planners"),
    ("products-cat.html?cat=lanyards", "Lanyards"),
    ("products-cat.html?cat=yearbooks", "Yearbooks"),
]

NAV = [
    ("products.html", "Products", "mega"),
    ("schools.html", "For schools", None),
    ("how-it-works.html", "How it works", None),
    ("partners.html", "Partners", None),
    ("help.html", "Help", None),
    ("track.html", "Track order", None),
]


def nav(active):
    out = []
    for href, label, kind in NAV:
        cur = ' aria-current="page"' if href == active else ""
        if kind:
            out.append(
                f'      <div class="nav-drop">\n'
                f'        <a href="{href}"{cur} class="has-mega" aria-haspopup="true" aria-expanded="false">{label}</a>\n'
                f'{mega()}\n'
                f'      </div>')
        else:
            out.append(f'      <a href="{href}"{cur}>{label}</a>')
    return "\n".join(out)


def mega():
    links = "\n".join(
        f'            <a href="{h}">{l}</a>' for h, l in CATS)
    return f'''        <div class="mega" role="menu" aria-label="Product categories">
          <div class="mega-in">
            <div class="mega-col">
              <h4>Shop by category</h4>
{links}
            </div>
            <div class="mega-col">
              <h4>Popular</h4>
              <a href="product.html">School ID Card — PVC</a>
              <a href="product.html">Certificate — A4 Premium</a>
              <a href="product.html">Yearbook — Hard Cover</a>
              <a href="enquiry.html">Custom / bulk order</a>
            </div>
            <div class="mega-col mega-cta">
              <h4>Managed project?</h4>
              <p>Schools get managed data collection, verification and proof approval.</p>
              <a class="btn btn-p btn-sm" href="schools.html">For schools</a>
            </div>
          </div>
        </div>'''


def head(*, title, desc, canon, ogtype="website", jsonld="", robots="index,follow"):
    noindex = "" if "noindex" not in robots else '<meta name="robots" content="noindex,nofollow">'
    return f'''<!DOCTYPE html>
<html lang="en" data-theme="light" class="no-js">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{title}</title>
<meta name="description" content="{desc}">
{noindex}
<link rel="canonical" href="https://shop.edumid.example/{canon}">
<meta property="og:type" content="{ogtype}">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:url" content="https://shop.edumid.example/{canon}">
<meta property="og:image" content="assets/og-placeholder.svg">
<meta name="twitter:card" content="summary_large_image">
{jsonld}
<link rel="stylesheet" href="assets/site.css">
<link rel="stylesheet" href="assets/site2.css">
<!-- GA4 gtag.js placeholder G-XXXXXXX · Facebook Pixel placeholder PIXEL-ID · consent-gated (spec ch.11/12). No external calls offline. -->
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
'''


def header(active="", cta=("schools.html", "Apply as a school")):
    cta_href, cta_label = cta
    return f'''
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
{nav(active)}
      <div class="nav-auth-mobile">
        <a href="login.html">Sign in</a>
        <a href="account.html">My account</a>
      </div>
    </nav>
    <div class="header-actions">
      <button class="icon-btn lang-btn" aria-label="Change language" aria-haspopup="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/></svg>
        <span class="lang-code">EN</span>
      </button>
      <button class="icon-btn theme-toggle" aria-label="Switch to dark theme" aria-pressed="false">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>
      </button>
      <a class="icon-btn cart-btn" href="cart.html" aria-label="Cart">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2 3h3l2.6 12h11L21 7H6"/></svg>
        <span class="cart-count" data-cart-count hidden>0</span>
      </a>
      <a class="btn btn-p btn-s header-cta" href="{cta_href}">{cta_label}</a>
      <a class="btn btn-o btn-s header-signin" href="login.html">Sign in</a>
    </div>
  </div>
</header>
<div class="scrim"></div>
<div class="announce-strip" data-announce hidden>
  <span data-announce-text></span>
  <button type="button" data-announce-dismiss aria-label="Dismiss announcement">×</button>
</div>
<main id="main">
'''


def footer():
    return '''
</main>

<footer class="site-footer">
  <div class="wrap">
    <div class="foot-grid">
      <div class="foot-brand">
        <a class="brand" href="index.html"><span class="brand-mark" aria-hidden="true">E</span><span class="brand-txt"><b>EdumID</b><span>Custom school printing</span></span></a>
        <p>Design and order ID cards, certificates, marksheets, diaries, lanyards and yearbooks online — with live pricing and pan-India delivery.</p>
        <div class="mock-note">Design prototype. Products, prices, reviews and offers are mock/sample data for demonstration only.</div>
      </div>
      <div class="foot-col">
        <h3>Product</h3>
        <a href="products.html">Products</a>
        <a href="how-it-works.html">How it works</a>
        <a href="track.html">Track order</a>
      </div>
      <div class="foot-col">
        <h3>For schools</h3>
        <a href="schools.html">For schools</a>
        <a href="schools-apply.html">Apply</a>
        <a href="schools-status.html">Application status</a>
        <a href="access.html">Parent / student access</a>
      </div>
      <div class="foot-col">
        <h3>Partners</h3>
        <a href="partners.html">For vendors</a>
        <a href="partners-apply.html">Apply</a>
        <a href="partners-status.html">Application status</a>
      </div>
      <div class="foot-col">
        <h3>Support</h3>
        <a href="help.html">Help centre</a>
        <a href="contact.html">Contact</a>
        <a href="support.html">Support ticket</a>
        <a href="updates.html">Announcements</a>
      </div>
      <div class="foot-col">
        <h3>Company &amp; legal</h3>
        <a href="about.html">About</a>
        <a href="legal-privacy.html">Privacy Policy</a>
        <a href="legal-terms.html">Terms &amp; Conditions</a>
        <a href="legal-refund.html">Refund &amp; Cancellation</a>
        <a href="legal-cookies.html">Cookies &amp; preferences</a>
      </div>
    </div>
    <div class="foot-bottom">
      <span>© 2026 EdumID. Company legal name [ ] · GSTIN [ ] · hello@edumid.example · +91 [ ]</span>
      <span><a href="sitemap.xml">Sitemap</a> · <a href="#" data-cookie-prefs>Cookie preferences</a> · Language: EN</span>
    </div>
  </div>
</footer>

<div class="floaters">
  <a class="fab fab-wa" href="https://wa.me/910000000000" target="_blank" rel="noopener" aria-label="Chat on WhatsApp (sample number)">
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.5 15.3L2 22l4.8-1.4A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.2 1.2-1.7 1.2-.5.1-1 .1-1.7-.1-.9-.3-3-1.2-4.6-3.3-1.2-1.6-1.4-2.6-1.5-3.1 0-.5.3-1.3.8-1.7.3-.2.6-.2.8-.2h.5c.2 0 .3.1.5.5l.7 1.6c.1.2 0 .4-.1.5l-.5.6c-.1.2-.1.3 0 .5.4.7 1.6 2 2.7 2.4.2.1.4.1.5-.1l.6-.7c.2-.2.3-.2.5-.1l1.6.8c.3.2.4.3.4.5s0 .8-.2 1z"/></svg>
  </a>
</div>

<script src="../_shared/catalog.js" defer></script>
<script src="assets/site.js" defer></script>
<script src="assets/app.js" defer></script>
</body>
</html>
'''


def render(fname, *, title, desc, canon, body, active="", cta=("schools.html", "Apply as a school"),
           ogtype="website", jsonld="", robots="index,follow"):
    html = (head(title=title, desc=desc, canon=canon, ogtype=ogtype, jsonld=jsonld, robots=robots)
            + header(active, cta) + body + footer())
    (HERE / fname).write_text(html, encoding="utf-8")
    print("wrote", fname, len(html), "bytes")
