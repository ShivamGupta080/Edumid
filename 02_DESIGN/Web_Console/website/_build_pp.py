# Builds PP-01/02/03/25/26 + sitemap for the EdumID Public Portal (spec v1.0).
# Imports the shared shell so header/footer/nav/floaters match every other page.
import pathlib
import re as _re
from _shell import render

HERE = pathlib.Path(__file__).parent

# ---------------------------------------------------------------- helpers
def ico(*paths, sw=1.8, vb="0 0 24 24"):
    """Inline SVG icon, stroke=currentColor. Self-closes any unclosed element."""
    inner = "".join(paths)
    inner = _re.sub(r'<(path|rect|circle|line|polyline|polygon|ellipse)((?:"[^"]*"|[^"<>])*?)(?<!/)>',
                    r'<\1\2/>', inner)
    return (f'<svg viewBox="{vb}" fill="none" stroke="currentColor" stroke-width="{sw}" '
            f'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
            + inner + "</svg>")

CHK = '<path d="M20 6L9 17l-5-5"/>'
CHK_S = ico(CHK, sw=2.2)
ARROW = '<path d="M5 12h14M13 6l6 6-6 6"/>'

# ---------------------------------------------------------------- PP-01 index
# Hero + offer slider preserved verbatim from the current home page.
HERO = '''  <section class="hero">
    <div class="hero-in">
      <div class="hero-copy">
        <span class="eyebrow">\u2726 India's school printing studio</span>
        <h1>Custom ID cards &amp; school printing, <span class="grad">ordered in minutes</span></h1>
        <p class="lead">Design online from 250+ templates, see live bulk pricing as you configure, and track every order to your door \u2014 no design skills needed.</p>
        <div class="hero-cta">
          <a class="btn btn-p" href="products.html">Browse products
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>
          <a class="btn btn-o" href="product.html">Try the live price calculator</a>
        </div>
        <div class="hero-trust">
          <span class="badge badge-ok">\u2713 Sample figures shown below</span>
          <span class="badge badge-info">Secure payments by Razorpay (mock)</span>
        </div>
      </div>

      <div class="slider" data-slider aria-label="Featured offers">
        <button class="slider-nav prev" type="button" aria-label="Previous offer">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
        <button class="slider-nav next" type="button" aria-label="Next offer">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>

        <div class="slide active">
          <div class="slide-art" style="background:linear-gradient(135deg,#4F5BD5,#8B5CF6)">
            <svg width="86" height="86" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.9)" stroke-width="1.2" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10.5" r="1.8"/><path d="M13 9h5M13 12h5M5.5 16c.6-1.6 5-1.6 6 0"/></svg>
          </div>
          <span class="slide-tag">Limited time</span>
          <h3>Flat 20% off on ID card orders above 250 pcs</h3>
          <p>Offer auto-applies in the price calculator. Sample promotion for this prototype.</p>
          <div class="slide-foot">
            <div class="countdown" data-countdown data-hours="37" aria-label="Offer countdown">
              <div class="cd-cell"><b class="cd-d">00</b><span>Days</span></div>
              <div class="cd-cell"><b class="cd-h">00</b><span>Hrs</span></div>
              <div class="cd-cell"><b class="cd-m">00</b><span>Min</span></div>
              <div class="cd-cell"><b class="cd-s">00</b><span>Sec</span></div>
            </div>
            <a class="btn btn-p btn-sm" href="products.html">Shop ID cards</a>
          </div>
        </div>

        <div class="slide">
          <div class="slide-art" style="background:linear-gradient(135deg,#0EA5A4,#06B6D4)">
            <svg width="86" height="86" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.9)" stroke-width="1.2" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9h7M7 13h10M7 17h5"/></svg>
          </div>
          <span class="slide-tag">New season</span>
          <h3>Certificates from \u20b924 \u2014 foil seals included</h3>
          <p>Premium 300gsm stock with optional gold foil. Countdown below is a live demo.</p>
          <div class="slide-foot">
            <div class="countdown" data-countdown data-hours="60" aria-label="Offer countdown">
              <div class="cd-cell"><b class="cd-d">00</b><span>Days</span></div>
              <div class="cd-cell"><b class="cd-h">00</b><span>Hrs</span></div>
              <div class="cd-cell"><b class="cd-m">00</b><span>Min</span></div>
              <div class="cd-cell"><b class="cd-s">00</b><span>Sec</span></div>
            </div>
            <a class="btn btn-p btn-sm" href="products.html">Shop certificates</a>
          </div>
        </div>

        <div class="slide">
          <div class="slide-art" style="background:linear-gradient(135deg,#F59E0B,#EF4444)">
            <svg width="86" height="86" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.9)" stroke-width="1.2" aria-hidden="true"><path d="M4 8h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4z"/><path d="M12 6v2M12 16v2"/></svg>
          </div>
          <span class="slide-tag">Bundle &amp; save</span>
          <h3>Yearbook pre-orders \u2014 save up to 18%</h3>
          <p>Lock this year's memory book early. Sample pricing shown; final quote at checkout.</p>
          <div class="slide-foot">
            <div class="countdown" data-countdown data-hours="120" aria-label="Offer countdown">
              <div class="cd-cell"><b class="cd-d">00</b><span>Days</span></div>
              <div class="cd-cell"><b class="cd-h">00</b><span>Hrs</span></div>
              <div class="cd-cell"><b class="cd-m">00</b><span>Min</span></div>
              <div class="cd-cell"><b class="cd-s">00</b><span>Sec</span></div>
            </div>
            <a class="btn btn-p btn-sm" href="products.html">See yearbooks</a>
          </div>
        </div>

        <div class="slide">
          <div class="slide-art" style="background:linear-gradient(135deg,#22C55E,#0EA5A4)">
            <svg width="86" height="86" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.9)" stroke-width="1.2" aria-hidden="true"><path d="M9 12l2 2 4-4"/><circle cx="12" cy="12" r="9"/></svg>
          </div>
          <span class="slide-tag">Free add-on</span>
          <h3>Free QR code on every ID card this month</h3>
          <p>Turn any card into a digital attendance or verification pass. Sample campaign.</p>
          <div class="slide-foot">
            <div class="countdown" data-countdown data-hours="48" aria-label="Offer countdown">
              <div class="cd-cell"><b class="cd-d">00</b><span>Days</span></div>
              <div class="cd-cell"><b class="cd-h">00</b><span>Hrs</span></div>
              <div class="cd-cell"><b class="cd-m">00</b><span>Min</span></div>
              <div class="cd-cell"><b class="cd-s">00</b><span>Sec</span></div>
            </div>
            <a class="btn btn-p btn-sm" href="product.html">Configure a card</a>
          </div>
        </div>

        <div class="slide">
          <div class="slide-art" style="background:linear-gradient(135deg,#6366F1,#EC4899)">
            <svg width="86" height="86" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.9)" stroke-width="1.2" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h3"/></svg>
          </div>
          <span class="slide-tag">Academic year</span>
          <h3>Custom diaries &amp; planners \u2014 from \u20b996</h3>
          <p>Your school branding on every page. Bulk calculator shows live savings.</p>
          <div class="slide-foot">
            <div class="countdown" data-countdown data-hours="200" aria-label="Offer countdown">
              <div class="cd-cell"><b class="cd-d">00</b><span>Days</span></div>
              <div class="cd-cell"><b class="cd-h">00</b><span>Hrs</span></div>
              <div class="cd-cell"><b class="cd-m">00</b><span>Min</span></div>
              <div class="cd-cell"><b class="cd-s">00</b><span>Sec</span></div>
            </div>
            <a class="btn btn-p btn-sm" href="products.html">Shop diaries</a>
          </div>
        </div>
      </div>
      <div class="slider-dots" data-dots role="tablist" aria-label="Offer slides"></div>
    </div>
  </section>'''

AUDIENCE = '''  <section class="section" aria-labelledby="aud-h">
    <div class="wrap">
      <div class="sec-head reveal">
        <span class="eyebrow">Who are you ordering for?</span>
        <h2 id="aud-h">Choose how you'd like to shop</h2>
        <p>Schools get a managed, verified workflow. Everyone else shops self-service with live pricing.</p>
      </div>
      <div class="audience">
        <div class="aud-card school reveal">
          <div class="aud-ico"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M12 4L2 9l10 5 10-5z"/><path d="M6 11.5V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-4.5"/><path d="M22 9v5"/></svg></div>
          <h3>For schools</h3>
          <p>I'm a school, trust, or coaching \u2014 ordering for many students at once.</p>
          <ul class="aud-points">
            <li>''' + CHK_S + '''<span>Managed data collection</span></li>
            <li>''' + CHK_S + '''<span>Verification &amp; proof approval</span></li>
            <li>''' + CHK_S + '''<span>Bulk pricing &amp; a dedicated coordinator</span></li>
          </ul>
          <div class="aud-cta">
            <a class="btn btn-p" href="schools-apply.html">Apply as a school</a>
            <a class="btn btn-o" href="products.html">Browse products</a>
            <a class="btn btn-o btn-sm" href="schools-status.html">Check application status</a>
          </div>
        </div>
        <div class="aud-card vendor reveal">
          <div class="aud-ico"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="9" cy="8" r="3.4"/><path d="M3 20c.7-3.6 3-5.5 6-5.5s5.3 1.9 6 5.5"/><path d="M16 5.2c1.6.5 2.8 2 2.8 3.8s-1.2 3.3-2.8 3.8"/><path d="M17.5 14.6c2.2.6 3.4 2.3 3.9 4.9"/></svg></div>
          <h3>For customers &amp; vendors</h3>
          <p>I'm a parent, student or individual buyer \u2014 or a print / logistics partner.</p>
          <ul class="aud-points">
            <li>''' + CHK_S + '''<span>Self-service shopping with live pricing</span></li>
            <li>''' + CHK_S + '''<span>Design assistance &amp; 250+ templates</span></li>
            <li>''' + CHK_S + '''<span>Vendor partnership opportunities</span></li>
          </ul>
          <div class="aud-cta">
            <a class="btn btn-p" href="products.html">Shop products</a>
            <a class="btn btn-o" href="partners.html">For vendors</a>
          </div>
        </div>
      </div>
      <div class="aud-strip" aria-label="Popular product lines">
        <span>ID Cards</span><span>Certificates</span><span>Marksheets</span><span>Diaries</span><span>Lanyards</span><span>Yearbooks</span>
      </div>
    </div>
  </section>'''

CATS_BODY = '''  <section class="section" aria-labelledby="cats-h">
    <div class="wrap">
      <div class="sec-head reveal">
        <span class="eyebrow">Shop by category</span>
        <h2 id="cats-h">Everything your school needs, printed</h2>
        <p>Six product lines, one studio. Configure quantity, material and finishing to see live pricing.</p>
      </div>
      <div class="cat-grid">
        <a class="cat-card reveal" href="products.html">
          <div class="cat-art" style="background:color-mix(in srgb,var(--primary) 14%,transparent);color:var(--primary)">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10.5" r="1.8"/><path d="M13 9h5M13 12h5"/></svg>
          </div>
          <h3>ID Cards</h3>
          <p>PVC, eco and premium badges with photo, QR and lanyard options.</p>
          <span class="from">From \u20b914 / card \u2192</span>
        </a>
        <a class="cat-card reveal" href="products.html">
          <div class="cat-art" style="background:color-mix(in srgb,var(--success) 14%,transparent);color:var(--success)">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M4 3h11l5 5v13H4z"/><path d="M15 3v5h5M8 13h8M8 17h5"/></svg>
          </div>
          <h3>Certificates</h3>
          <p>A4, A5 and die-cut awards on premium stock with foil seals.</p>
          <span class="from">From \u20b924 / pc \u2192</span>
        </a>
        <a class="cat-card reveal" href="products.html">
          <div class="cat-art" style="background:color-mix(in srgb,var(--info) 14%,transparent);color:var(--info)">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h4"/><path d="M15 3v3H9V3"/></svg>
          </div>
          <h3>Marksheets</h3>
          <p>Secure tabbed or standard marksheets with official seal layout.</p>
          <span class="from">From \u20b922 / pc \u2192</span>
        </a>
        <a class="cat-card reveal" href="products.html">
          <div class="cat-art" style="background:color-mix(in srgb,#EC4899 14%,transparent);color:#DB2777">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h3"/></svg>
          </div>
          <h3>Diaries</h3>
          <p>Hard-bound and soft-cover planners customised with your branding.</p>
          <span class="from">From \u20b996 / copy \u2192</span>
        </a>
        <a class="cat-card reveal" href="products.html">
          <div class="cat-art" style="background:color-mix(in srgb,#F59E0B 16%,transparent);color:#B45309">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M4 9c4-2 12-2 16 0M6 9v8M10 9v8M14 9v8M18 9v8"/><circle cx="12" cy="19" r="1.4"/></svg>
          </div>
          <h3>Lanyards</h3>
          <p>Woven and printed lanyards with hooks, buckles and safety breaks.</p>
          <span class="from">From \u20b921 / pc \u2192</span>
        </a>
        <a class="cat-card reveal" href="products.html">
          <div class="cat-art" style="background:color-mix(in srgb,#8B5CF6 16%,transparent);color:#7C3AED">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M8 13h8M8 16h5"/></svg>
          </div>
          <h3>Yearbooks</h3>
          <p>Hard and soft cover memory books, fully designed from your photos.</p>
          <span class="from">From \u20b9320 / copy \u2192</span>
        </a>
      </div>
    </div>
  </section>'''

TRUST = '''  <section class="section section-alt" aria-labelledby="trust-h">
    <div class="wrap">
      <div class="sec-head reveal">
        <span class="eyebrow">Why schools choose EdumID</span>
        <h2 id="trust-h">Built for busy school offices</h2>
        <p class="muted">Indicative sample figures \u2014 real trust metrics must be backed by verified data before launch.</p>
      </div>
      <div class="trust-grid">
        <div class="trust-item reveal">
          <div class="ico"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/></svg></div>
          <b>Secure by design</b><span>Signed order tokens &amp; verified payments</span>
        </div>
        <div class="trust-item reveal">
          <div class="ico"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></div>
          <b>3\u20135 day production</b><span>Typical turnaround, pan-India shipping</span>
        </div>
        <div class="trust-item reveal">
          <div class="ico"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 18v-6a8 8 0 0 1 16 0v6"/><rect x="2" y="13" width="4" height="6" rx="1.5"/><rect x="18" y="13" width="4" height="6" rx="1.5"/></svg></div>
          <b>Real human support</b><span>Chat, WhatsApp and email \u2014 sample widget</span>
        </div>
        <div class="trust-item reveal">
          <div class="ico"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 7h13v10H3zM16 10h3l2 3v4h-5z"/><circle cx="7" cy="18" r="1.6"/><circle cx="18" cy="18" r="1.6"/></svg></div>
          <b>Order tracking</b><span>Track any order with your signed token</span>
        </div>
      </div>
    </div>
  </section>'''

TESTI = '''  <section class="section section-alt" aria-labelledby="testi-h">
    <div class="wrap">
      <div class="sec-head reveal">
        <span class="eyebrow">Testimonials</span>
        <h2 id="testi-h">What school coordinators say</h2>
        <p class="muted">Sample testimonials with placeholder names for this design prototype.</p>
      </div>
      <div class="testi-grid">
        <figure class="testi reveal">
          <div class="stars" aria-label="Rated 5 out of 5">\u2605\u2605\u2605\u2605\u2605</div>
          <blockquote>\u201cOrdering 800 ID cards took one afternoon. The live calculator meant no back-and-forth on price.\u201d</blockquote>
          <figcaption class="who"><span class="avatar" style="background:linear-gradient(135deg,#4F5BD5,#8B5CF6)">AK</span><span><b>A. Krishnan</b><span>Admin Coordinator (sample)</span></span></figcaption>
        </figure>
        <figure class="testi reveal">
          <div class="stars" aria-label="Rated 5 out of 5">\u2605\u2605\u2605\u2605\u2605</div>
          <blockquote>\u201cThe certificate templates looked premium and the foil seals arrived exactly as previewed.\u201d</blockquote>
          <figcaption class="who"><span class="avatar" style="background:linear-gradient(135deg,#0EA5A4,#06B6D4)">SM</span><span><b>S. Menon</b><span>Principal (sample)</span></span></figcaption>
        </figure>
        <figure class="testi reveal">
          <div class="stars" aria-label="Rated 4 out of 5">\u2605\u2605\u2605\u2605\u2606</div>
          <blockquote>\u201cDiaries and lanyards in one order, delivered before the session started. Tracking was handy.\u201d</blockquote>
          <figcaption class="who"><span class="avatar" style="background:linear-gradient(135deg,#F59E0B,#EF4444)">RP</span><span><b>R. Patel</b><span>Purchase Officer (sample)</span></span></figcaption>
        </figure>
      </div>
    </div>
  </section>'''

CTA = '''  <section class="section" aria-label="Get started">
    <div class="wrap">
      <div class="cta-band reveal">
        <h2>Ready to print? Start with a template.</h2>
        <p>Configure your product, watch the price update live, and check out as a guest \u2014 no account needed.</p>
        <a class="btn" href="product.html">Open the designer</a>
      </div>
    </div>
  </section>'''

JSONLD = '''<script type="application/ld+json">
{"@context":"https://schema.org","@graph":[
 {"@type":"Organization","name":"EdumID","url":"https://shop.edumid.example/","logo":"assets/logo-placeholder.svg","sameAs":[],"description":"Online printing for school ID cards, certificates, marksheets, diaries, lanyards and yearbooks. Design prototype with sample data."},
 {"@type":"WebSite","name":"EdumID","url":"https://shop.edumid.example/","potentialAction":{"@type":"SearchAction","target":"https://shop.edumid.example/products.html?q={search_term_string}","query-input":"required name=search_term_string"}},
 {"@type":"ItemList","name":"EdumID product categories","itemListElement":[
  {"@type":"ListItem","position":1,"name":"ID Cards","url":"https://shop.edumid.example/products-cat.html?cat=id-cards"},
  {"@type":"ListItem","position":2,"name":"Certificates","url":"https://shop.edumid.example/products-cat.html?cat=certificates"},
  {"@type":"ListItem","position":3,"name":"Marksheets","url":"https://shop.edumid.example/products-cat.html?cat=marksheets"},
  {"@type":"ListItem","position":4,"name":"Diaries & Planners","url":"https://shop.edumid.example/products-cat.html?cat=diaries"},
  {"@type":"ListItem","position":5,"name":"Lanyards","url":"https://shop.edumid.example/products-cat.html?cat=lanyards"},
  {"@type":"ListItem","position":6,"name":"Yearbooks","url":"https://shop.edumid.example/products-cat.html?cat=yearbooks"}
 ]}
]}
</script>'''

index_body = HERO + AUDIENCE + CATS_BODY + TRUST + TESTI + CTA

render("index.html",
       title="EdumID \u2014 Custom ID Cards, Certificates & School Printing | Order Online",
       desc="Design and order school ID cards, certificates, marksheets, diaries, lanyards and yearbooks online. Live pricing, 250+ templates, pan-India delivery. Mock design prototype.",
       canon="", body=index_body, active="products.html", jsonld=JSONLD)

# ---------------------------------------------------------------- PP-02 how-it-works
SS_STEPS = [
    ("Browse products", "Pick a category and product from six lines."),
    ("Configure & live price", "Set quantity, material and finishing; price updates instantly."),
    ("Add to cart", "Build an order with multiple products if you like."),
    ("Checkout & pay", "Guest checkout with UPI/card via Razorpay (mock)."),
    ("Proof & production", "Approve your digital proof, then we print."),
    ("Track", "Follow production and shipping with your order token."),
    ("Delivered", "Delivered to your door, pan-India."),
]
SM_STEPS = [
    ("Apply as a school", "Submit the school program application and get verified."),
    ("Verification", "We confirm your school details and issue program access."),
    ("Data collection", "Import or collect student data with our managed templates."),
    ("Proof approval", "School coordinator reviews and approves each proof."),
    ("Production", "Print, finish and pack your order in 3\u20135 days."),
    ("Delivery", "Delivered in bulk to the school, or per-student as configured."),
]

def mini(i, h, p):
    return (f'<div class="mini-step reveal"><div class="step-num">{i}</div>'
            f'<h3>{h}</h3><p style="margin:0;color:var(--muted-foreground);font-size:.92rem">{p}</p></div>')

def step(i, h, p):
    return (f'<div class="step reveal"><div class="step-num">{i}</div>'
            f'<div><h3>{h}</h3><p>{p}</p></div></div>')

def prop(ico, h, p):
    return (f'<div class="prop reveal"><div class="prop-ico">{ico}</div>'
            f'<h3>{h}</h3><p style="margin:0;color:var(--muted-foreground);font-size:.9rem">{p}</p></div>')

PROPS = [
    (ico('<path d="M12 3v18M5 8l7-5 7 5M5 8v8M19 8v8M5 16l7 5 7-5"', sw=1.7), "Live pricing", "Per-unit price updates as you configure \u2014 no quote requests."),
    (ico('<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"', sw=1.7), "Design assistance", "250+ templates or upload your own artwork; designers on chat."),
    (ico('<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M8 15h3"', sw=1.7), "Secure payments", "UPI, cards and netbanking via Razorpay (mock) \u2014 tokenised, no card stored."),
    (ico('<path d="M4 18v-6a8 8 0 0 1 16 0v6"/><rect x="2" y="13" width="4" height="6" rx="1.5"/><rect x="18" y="13" width="4" height="6" rx="1.5"/>', sw=1.7), "Pan-India delivery", "Tracked shipping to every pin code, with bulk delivery for schools."),
]

how_body = f'''  <section class="page-hero">
    <div class="wrap">
      <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> \u203a How it works</nav>
      <h1>How it works</h1>
      <p>Two ways to order \u2014 shop self-service with live pricing, or let your school run a managed program. Both end at your door.</p>
    </div>
  </section>

  <section class="section" aria-labelledby="ss-h">
    <div class="wrap">
      <div class="sec-head reveal">
        <span class="eyebrow">Flow 1 \u00b7 Self-service</span>
        <h2 id="ss-h">Self-service ordering</h2>
        <p>For parents, students and individual buyers. No account needed to browse or check out as a guest.</p>
      </div>
      <div class="steps-grid">
        {''.join(mini(i + 1, h, p) for i, (h, p) in enumerate(SS_STEPS))}
      </div>
    </div>
  </section>

  <section class="section section-alt" aria-labelledby="sm-h">
    <div class="wrap">
      <div class="sec-head reveal">
        <span class="eyebrow">Flow 2 \u00b7 School-managed</span>
        <h2 id="sm-h">School-managed ordering</h2>
        <p>Schools collect, verify and approve everything in one place \u2014 EdumID handles the printing and delivery.</p>
      </div>
      <div class="steps">
        {''.join(step(i + 1, h, p) for i, (h, p) in enumerate(SM_STEPS))}
      </div>
    </div>
  </section>

  <section class="section" aria-labelledby="props-h">
    <div class="wrap">
      <div class="sec-head reveal">
        <span class="eyebrow">Built into every order</span>
        <h2 id="props-h">Everything, handled</h2>
        <p>The same standards apply whether you order one card or ten thousand.</p>
      </div>
      <div class="props">
        {''.join(prop(i, h, p) for i, h, p in PROPS)}
      </div>
    </div>
  </section>

  <section class="section" aria-label="Get started">
    <div class="wrap">
      <div class="cta-band reveal">
        <h2>Ready to print? Start with a template.</h2>
        <p>Configure your product, watch the price update live, and check out as a guest \u2014 or apply as a school for a managed program.</p>
        <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap;margin-top:24px">
          <a class="btn" href="products.html">Browse products</a>
          <a class="btn" href="schools-apply.html">Apply as a school</a>
        </div>
      </div>
    </div>
  </section>'''

render("how-it-works.html",
       title="How it Works \u2014 Self-Service & School-Managed Ordering | EdumID",
       desc="See how EdumID ordering works: self-service shopping with live pricing, or a school-managed program with data collection, verification and proof approval.",
       canon="how-it-works.html", body=how_body, active="how-it-works.html")

# ---------------------------------------------------------------- PP-03 schools
SCH_BEN = [
    (ico('<path d="M9 5h6M9 5v14M15 5v14M7 19h10"/><rect x="4" y="5" width="16" height="14" rx="2" />', sw=1.7), "Data collection", "Import a student list or collect via shared templates \u2014 no spreadsheets to chase."),
    (ico('<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"', sw=1.7), "Verification", "Student details are checked against school records before anything is printed."),
    (ico('<path d="M9 12l2 2 4-4"/><circle cx="12" cy="12" r="9"/>', sw=1.7), "Proof approval", "Coordinator reviews and approves each proof in one dashboard."),
    (ico('<path d="M3 17l6-6 4 4 8-8"/><path d="M21 7v6M21 7h-6"', sw=1.7), "Bulk pricing", "Tiered per-unit pricing drops as quantity rises \u2014 visible live."),
    (ico('<path d="M17 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2"/><circle cx="10" cy="8" r="3.4"/><path d="M17 8h4M19 6v4"', sw=1.7), "Dedicated coordinator", "One named contact for planning, proofs and delivery."),
]
SCH_STEPS = [
    ("Apply & verify", "Submit the program application; we verify your school."),
    ("Data collection", "Share templates or import a student list."),
    ("Proof approval", "Approve per-student proofs online."),
    ("Production", "We print, finish and pack in 3\u20135 days."),
    ("Delivery", "Bulk delivery to school or per-student as configured."),
]

schools_body = f'''  <section class="page-hero">
    <div class="wrap">
      <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> \u203a For schools</nav>
      <h1>For schools</h1>
      <p>Run ID cards, certificates, marksheets, diaries and yearbooks for the whole school \u2014 collected, verified and approved in one place.</p>
      <div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:24px">
        <a class="btn btn-p" href="schools-apply.html">Apply as a school</a>
        <a class="btn btn-o" href="schools-status.html">Check application status</a>
      </div>
    </div>
  </section>

  <section class="section" aria-labelledby="ben-h">
    <div class="wrap">
      <div class="sec-head reveal">
        <span class="eyebrow">Why managed ordering</span>
        <h2 id="ben-h">Built for busy school offices</h2>
        <p>One coordinator, one dashboard, zero spreadsheet chaos.</p>
      </div>
      <div class="benefit-grid">
        {''.join(prop(i, h, p) for i, h, p in [(b[0], b[1], b[2]) for b in SCH_BEN])}
      </div>
    </div>
  </section>

  <section class="section section-alt" aria-labelledby="prog-h">
    <div class="wrap">
      <div class="sec-head reveal">
        <span class="eyebrow">The school program</span>
        <h2 id="prog-h">How it works</h2>
      </div>
      <div class="steps">
        {''.join(step(i + 1, h, p) for i, (h, p) in enumerate(SCH_STEPS))}
      </div>
    </div>
  </section>

  <section class="section" aria-labelledby="sample-h">
    <div class="wrap">
      <div class="sec-head reveal">
        <span class="eyebrow">Sample status</span>
        <h2 id="sample-h">Proof approval &amp; tracking at a glance</h2>
        <p class="muted">Illustrative static timeline \u2014 live statuses come from your order token.</p>
      </div>
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px;align-items:start" class="tl-cols">
        <div class="panel">
          <h2>Order ED-2026-0417</h2>
          <p class="sub">350 ID Cards \u00b7 PVC \u00b7 QR code add-on \u00b7 proof stage</p>
          <ol class="tl">
            <li class="done"><span class="tl-dot"></span><div><h4>Order placed</h4><div class="tl-meta">2 Nov \u00b7 paid via UPI</div></div></li>
            <li class="done"><span class="tl-dot"></span><div><h4>Proof approved</h4><div class="tl-meta">3 Nov \u00b7 coordinator approved front &amp; back</div></div></li>
            <li class="cur"><span class="tl-dot"></span><div><h4>In production</h4><div class="tl-meta">Expected 5 Nov</div><div class="tl-note">Printing &amp; lamination in progress.</div></div></li>
            <li><span class="tl-dot"></span><div><h4>Shipped</h4><div class="tl-meta">Pending</div></div></li>
            <li><span class="tl-dot"></span><div><h4>Delivered</h4><div class="tl-meta">Pending</div></div></li>
          </ol>
        </div>
        <div class="panel">
          <h2>Proof approval queue</h2>
          <p class="sub">3 of 350 proofs pending review (sample)</p>
          <ol class="tl">
            <li class="done"><span class="tl-dot"></span><div><h4>Batch 1 \u2014 120 proofs</h4><div class="tl-meta">Approved 2 Nov</div></div></li>
            <li class="done"><span class="tl-dot"></span><div><h4>Batch 2 \u2014 180 proofs</h4><div class="tl-meta">Approved 3 Nov</div></div></li>
            <li class="cur"><span class="tl-dot"></span><div><h4>Batch 3 \u2014 50 proofs</h4><div class="tl-meta">Awaiting review</div><div class="tl-note">Re-upload requested for 3 student photos.</div></div></li>
          </ol>
          <div class="mock-note" style="margin-top:16px">Sample dashboard data \u2014 live values appear in your school program.</div>
        </div>
      </div>
    </div>
  </section>

  <section class="section section-alt" aria-labelledby="faq-h">
    <div class="wrap" style="max-width:760px">
      <div class="sec-head reveal">
        <span class="eyebrow">FAQ</span>
        <h2 id="faq-h">Common school questions</h2>
      </div>
      <details class="acc reveal">
        <summary>What does the school program cost?</summary>
        <div class="acc-body">Nothing extra for the program itself \u2014 you pay only the per-unit product price, which gets cheaper at higher quantities. Sample pricing shown throughout this prototype.</div>
      </details>
      <details class="acc reveal">
        <summary>How long does data collection take?</summary>
        <div class="acc-body">Most schools complete collection and proof approval within 3\u20135 days using the shared template. Your coordinator helps you hit the deadline.</div>
      </details>
      <details class="acc reveal">
        <summary>Can parents order individually?</summary>
        <div class="acc-body">Yes \u2014 self-service orders are available for parents and students, or you can opt for a single bulk delivery to the school. See the <a href="how-it-works.html">how it works</a> page.</div>
      </details>
      <details class="acc reveal">
        <summary>What is the turnaround time?</summary>
        <div class="acc-body">Typical production is 3\u20135 business days after proof approval, plus shipping. Larger yearbook runs may take longer \u2014 the quote shows the estimate.</div>
      </details>
    </div>
  </section>

  <section class="section" aria-label="Get started">
    <div class="wrap">
      <div class="cta-band reveal">
        <h2>Ready to set up your school program?</h2>
        <p>Apply in minutes and get a dedicated coordinator from day one.</p>
        <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap;margin-top:24px">
          <a class="btn" href="schools-apply.html">Apply as a school</a>
          <a class="btn" href="schools-status.html">Check application status</a>
          <a class="btn" href="products.html">Browse as customer</a>
        </div>
      </div>
    </div>
  </section>'''

render("schools.html",
       title="For Schools \u2014 Managed Ordering, Data Collection & Bulk Pricing | EdumID",
       desc="EdumID school program: managed data collection, student verification, proof approval, bulk pricing and a dedicated coordinator. Apply as a school.",
       canon="schools.html", body=schools_body, active="schools.html")

# ---------------------------------------------------------------- PP-25 about
about_body = f'''  <section class="page-hero">
    <div class="wrap">
      <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> \u203a About</nav>
      <h1>About EdumID</h1>
      <p>We help schools and families print the things that matter \u2014 ID cards, certificates, marksheets, diaries, lanyards and yearbooks \u2014 with a managed, verified workflow.</p>
    </div>
  </section>

  <section class="section" aria-labelledby="mission-h">
    <div class="wrap" style="max-width:860px">
      <div class="sec-head reveal">
        <span class="eyebrow">Mission</span>
        <h2 id="mission-h">Printing that schools can actually manage</h2>
      </div>
      <p style="font-size:17px;line-height:1.7;color:var(--on-surface-variant);text-align:center;max-width:700px;margin:0 auto 28px">
        EdumID turns the yearly scramble for ID cards, certificates and yearbooks into one ordered, verifiable process. Schools collect and approve in a dashboard; parents and individuals order self-service with live pricing; vendor partners handle print and logistics. Every order is tracked to the door.
      </p>
      <div class="props" style="margin-top:34px">
        {prop(ico('<path d="M12 4L2 9l10 5 10-5z"/><path d="M6 11.5V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-4.5"/>', sw=1.7), "For schools", "Managed collection, verification and proof approval.")}
        {prop(ico('<circle cx="9" cy="8" r="3.4"/><path d="M3 20c.7-3.6 3-5.5 6-5.5s5.3 1.9 6 5.5"/>', sw=1.7), "For individuals", "Self-service shopping with live pricing and design help.")}
        {prop(ico('<path d="M4 6h16M4 12h16M4 18h10"/><path d="M17 16l3 3-3 3"', sw=1.7), "For vendor partners", "Print and logistics partners get a reliable order pipeline.")}
        {prop(ico('<path d="M3 17l6-6 4 4 8-8"/><path d="M21 7v6M21 7h-6"', sw=1.7), "Pan-India", "Tracked delivery to every pin code, with bulk school delivery.")}
      </div>
    </div>
  </section>

  <section class="section section-alt" aria-labelledby="stats-h">
    <div class="wrap">
      <div class="sec-head reveal">
        <span class="eyebrow">Our numbers</span>
        <h2 id="stats-h">Growing one school at a time</h2>
        <p class="muted">Sample figures for this prototype \u2014 replace with verified data before launch.</p>
      </div>
      <div class="trust-grid">
        <div class="trust-item reveal">
          <div class="ico">{ico('<path d="M12 4L2 9l10 5 10-5z"/><path d="M6 11.5V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-4.5"/>')}</div>
          <b>120+</b><span>Schools served (sample)</span>
        </div>
        <div class="trust-item reveal">
          <div class="ico">{ico('<path d="M4 6h16M4 12h16M4 18h10"/>')}</div>
          <b>480k+</b><span>Items delivered (sample)</span>
        </div>
        <div class="trust-item reveal">
          <div class="ico">{ico('<path d="M3 17l6-6 4 4 8-8"/><path d="M21 7v6M21 7h-6"/>')}</div>
          <b>150+</b><span>Cities &amp; towns (sample)</span>
        </div>
        <div class="trust-item reveal">
          <div class="ico">{ico('<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>')}</div>
          <b>4.8/5</b><span>Coordinator rating (sample)</span>
        </div>
      </div>
    </div>
  </section>

  <section class="section" aria-labelledby="legal-h">
    <div class="wrap" style="max-width:860px">
      <div class="sec-head reveal">
        <span class="eyebrow">Legal entity</span>
        <h2 id="legal-h">Registered details</h2>
      </div>
      <div class="banner warn reveal" style="margin-top:10px">
        <span class="b-ico">!</span>
        <div>
          <h4>Prototype \u2014 details to be confirmed</h4>
          <p>Legal entity name: <b>[ Company legal name ]</b> &nbsp;\u00b7&nbsp; GSTIN: <b>[ GSTIN ]</b> &nbsp;\u00b7&nbsp; Registered address: <b>[ ]</b><br>
          These placeholders will be replaced with the seller-of-record details before launch.</p>
        </div>
      </div>
    </div>
  </section>

  <section class="section" aria-label="Contact">
    <div class="wrap">
      <div class="cta-band reveal">
        <h2>Questions or partnership ideas?</h2>
        <p>We reply to every message \u2014 usually within one business day.</p>
        <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap;margin-top:24px">
          <a class="btn" href="contact.html">Contact us</a>
          <a class="btn" href="products.html">Browse products</a>
        </div>
      </div>
    </div>
  </section>'''

render("about.html",
       title="About EdumID \u2014 School Printing, Managed End to End",
       desc="EdumID helps schools, families and vendor partners print ID cards, certificates, marksheets, diaries, lanyards and yearbooks with a verified, managed workflow.",
       canon="about.html", body=about_body, active="")

# ---------------------------------------------------------------- PP-26 contact
contact_body = f'''  <section class="page-hero">
    <div class="wrap">
      <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> \u203a Contact</nav>
      <h1>Contact</h1>
      <p>Questions about an order, a custom job, or the school program? Reach us here \u2014 we reply within one business day.</p>
    </div>
  </section>

  <div class="wrap" style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.2fr);gap:28px;align-items:start;padding-bottom:64px">
    <div style="display:grid;gap:16px">
      <div class="panel">
        <h2>Reach us directly</h2>
        <p class="sub">Sample contact details for this prototype.</p>
        <div style="display:grid;gap:14px">
          <div style="display:flex;gap:12px;align-items:flex-start">
            <div class="aud-ico" style="width:42px;height:42px;border-radius:12px">{ico('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>', sw=1.7)}</div>
            <div><b>Email</b><br><a href="mailto:hello@edumid.example" style="color:var(--primary)">hello@edumid.example</a></div>
          </div>
          <div style="display:flex;gap:12px;align-items:flex-start">
            <div class="aud-ico" style="width:42px;height:42px;border-radius:12px">{ico('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>', sw=1.7)}</div>
            <div><b>Phone</b><br><span>+91 [ ]</span></div>
          </div>
          <div style="display:flex;gap:12px;align-items:flex-start">
            <div class="aud-ico" style="width:42px;height:42px;border-radius:12px">{ico('<path d="M12 2a10 10 0 0 0-8.5 15.3L2 22l4.8-1.4A10 10 0 1 0 12 2z"/><path d="M9 9c0 3 3 6 6 6" />', sw=1.7)}</div>
            <div><b>WhatsApp (sample)</b><br><a href="https://wa.me/910000000000" target="_blank" rel="noopener" style="color:var(--primary)">+91 91000 00000</a></div>
          </div>
          <div style="display:flex;gap:12px;align-items:flex-start">
            <div class="aud-ico" style="width:42px;height:42px;border-radius:12px">{ico('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', sw=1.7)}</div>
            <div><b>Support hours</b><br><span>Mon\u2013Sat, 9:30 am \u2013 7:00 pm IST</span></div>
          </div>
          <div style="display:flex;gap:12px;align-items:flex-start">
            <div class="aud-ico" style="width:42px;height:42px;border-radius:12px">{ico('<path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>', sw=1.7)}</div>
            <div><b>Registered address</b><br><span>[ Address placeholder ]</span></div>
          </div>
        </div>
      </div>
      <div class="banner warn">
        <span class="b-ico">!</span>
        <div>
          <h4>Looking for something else?</h4>
          <p>For <b>custom or bulk orders</b> use the <a href="enquiry.html" style="color:var(--primary)">custom order enquiry</a> form. For <b>support issues</b> (failed payment, wrong item, refund) open a <a href="support.html" style="color:var(--primary)">support ticket</a>.</p>
        </div>
      </div>
    </div>

    <div class="panel">
      <h2>Send an enquiry</h2>
      <p class="sub">Fields marked <span class="req">*</span> are required. This is a prototype \u2014 nothing is sent over the network.</p>
      <div class="banner ok form-ok" hidden style="margin-bottom:18px">
        <span class="b-ico">\u2713</span>
        <div><h4>Message ready</h4><p>Thanks! In the live product this enquiry would be routed to our team. Nothing was sent in this prototype.</p></div>
      </div>
      <form id="contact-form" class="form-grid" novalidate>
        <div class="field">
          <label for="c-name">Name <span class="req">*</span></label>
          <input id="c-name" name="name" type="text" data-req autocomplete="name" placeholder="Your full name">
          <span class="err-msg">Please enter your name.</span>
        </div>
        <div class="field">
          <label for="c-email">Email <span class="req">*</span></label>
          <input id="c-email" name="email" type="email" data-req autocomplete="email" placeholder="you@example.com">
          <span class="err-msg">Please enter a valid email address.</span>
        </div>
        <div class="field">
          <label for="c-phone">Phone</label>
          <input id="c-phone" name="phone" type="tel" autocomplete="tel" placeholder="+91">
          <span class="hint">Optional \u2014 include if you'd like a call back.</span>
        </div>
        <div class="field">
          <label for="c-topic">Topic</label>
          <select id="c-topic" name="topic">
            <option value="general" selected>General</option>
            <option value="order">Order</option>
            <option value="custom">Custom order</option>
            <option value="school">School program</option>
            <option value="vendor">Vendor</option>
          </select>
        </div>
        <div class="field full">
          <label for="c-msg">Message <span class="req">*</span></label>
          <textarea id="c-msg" name="message" data-req placeholder="Tell us what you need \u2014 product, quantity, deadline\u2026"></textarea>
          <span class="err-msg">Please write a short message.</span>
        </div>
        <div class="form-actions full">
          <button class="btn btn-p" type="submit">Send message</button>
          <span class="muted" style="font-size:.88rem">We reply within 1 business day.</span>
        </div>
      </form>
    </div>
  </div>

  <script>
  (function(){{
    var f = document.getElementById('contact-form');
    if (!f) return;
    var okEl = f.querySelector('.form-ok');
    f.addEventListener('submit', function(e){{
      e.preventDefault();
      var ok = true;
      f.querySelectorAll('[data-req]').forEach(function(el){{
        var bad = !el.value.trim();
        el.closest('.field').classList.toggle('invalid', bad);
        if (bad) ok = false;
      }});
      var em = f.querySelector('input[type=email]');
      if (em && em.value && !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(em.value)) {{
        em.closest('.field').classList.add('invalid');
        ok = false;
      }}
      if (ok) {{
        okEl.hidden = false;
        f.reset();
        okEl.scrollIntoView({{behavior:'smooth', block:'center'}});
      }}
    }});
    f.querySelectorAll('[data-req]').forEach(function(el){{
      el.addEventListener('input', function(){{ el.closest('.field').classList.remove('invalid'); }});
    }});
  }})();
  </script>'''

render("contact.html",
       title="Contact EdumID \u2014 Email, WhatsApp & Enquiry Form",
       desc="Contact EdumID for orders, custom jobs and the school program. Email hello@edumid.example, WhatsApp (sample), or send an enquiry \u2014 replies within one business day.",
       canon="contact.html", body=contact_body, active="")

# ---------------------------------------------------------------- sitemap
GROUPS = [
    ("Shop", [
        ("index.html", "Home"),
        ("how-it-works.html", "How it works"),
        ("products.html", "Products"),
        ("product.html", "Product page"),
        ("enquiry.html", "Custom order enquiry"),
        ("cart.html", "Cart"),
        ("checkout.html", "Checkout"),
        ("track.html", "Track order"),
    ]),
    ("Schools", [
        ("schools.html", "For schools"),
        ("schools-apply.html", "School application"),
        ("schools-status.html", "Application status"),
        ("access.html", "Parent / student access"),
        ("access-activate.html", "Activation"),
    ]),
    ("Partners", [
        ("partners.html", "For vendors"),
        ("partners-apply.html", "Vendor application"),
        ("partners-status.html", "Vendor status"),
    ]),
    ("Account", [
        ("login.html", "Sign in"),
        ("account-login.html", "Customer sign in"),
        ("account.html", "My account"),
        ("account-orders.html", "My orders"),
    ]),
    ("Support", [
        ("help.html", "Help centre"),
        ("support.html", "Support ticket"),
        ("updates.html", "Announcements"),
        ("contact.html", "Contact"),
    ]),
    ("Legal & company", [
        ("about.html", "About"),
        ("legal-privacy.html", "Privacy Policy"),
        ("legal-terms.html", "Terms & Conditions"),
        ("legal-refund.html", "Refund & Cancellation"),
        ("legal-cookies.html", "Cookies & preferences"),
    ]),
]

def group(title, items):
    lis = "\n".join(f'      <li><a href="{h}">{l}</a></li>' for h, l in items)
    return f'''  <section class="section">
    <div class="wrap legal">
      <h2 style="margin-top:0">{title}</h2>
      <ul>
{lis}
      </ul>
    </div>
  </section>'''

sm_body = f'''  <section class="page-hero">
    <div class="wrap">
      <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> \u203a Sitemap</nav>
      <h1>Sitemap</h1>
      <p>Every page of the EdumID Public Portal prototype, grouped by section.</p>
    </div>
  </section>
  {''.join(group(t, i) for t, i in GROUPS)}'''

render("sitemap.html",
       title="Sitemap \u2014 EdumID",
       desc="Site map for the EdumID public portal prototype: shop, schools, partners, account, support and legal pages.",
       canon="sitemap.html", body=sm_body, active="", robots="noindex,nofollow")

print("DONE")
