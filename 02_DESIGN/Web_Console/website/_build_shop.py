# -*- coding: utf-8 -*-
"""Build PP-06/07/09/10 e-commerce pages: products-cat, enquiry, cart."""
from _shell import render, CATS

SUMMARY_JS = """<script>document.addEventListener('DOMContentLoaded',function(){var c=window.ECART;if(!c)return;var sub=c.subtotal(),ship=sub>=999?0:79;function m(n){return '₹'+Number(n).toLocaleString('en-IN');}
var set=function(s,v){var e=document.querySelector(s);if(e)e.textContent=v;};
set('[data-os-sub]',m(sub));set('[data-os-ship]',ship?m(ship):'FREE');set('[data-os-total]',m(sub+ship));});</script>"""

# ------------------------------------------------------------- PP-10 cart
body = f"""
<section class="section">
  <div class="wrap" style="max-width:1120px">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> › Cart</nav>
    <h1 style="font-size:clamp(28px,4vw,42px);font-weight:800;letter-spacing:-1px">Your cart</h1>
    <div class="cart-layout" style="margin-top:24px">
      <div>
        <div class="cart-list" data-cart-list aria-live="polite"></div>
        <div class="cart-empty" hidden>
          <h2>Your cart is empty</h2>
          <p class="muted">Browse our ID cards, certificates, marksheets, diaries, lanyards and yearbooks to get started.</p>
          <div class="form-actions" style="justify-content:center"><a class="btn btn-p" href="products.html">Browse products</a></div>
        </div>
        <div class="panel" style="margin-top:18px">
          <h2 style="font-size:1.05rem">Gift wrap</h2>
          <div class="consent"><input type="checkbox" id="gift" data-gift><label for="gift" style="font-weight:400">Add gift wrapping (+₹40)</label></div>
          <div class="gift-msg field" hidden style="margin-top:12px"><label for="gift-note">Gift message</label><textarea id="gift-note" style="min-height:80px" placeholder="A short note to include (optional)"></textarea></div>
        </div>
        <div class="form-actions"><a class="btn btn-o" href="products.html">← Continue shopping</a></div>
      </div>
      <aside class="summary">
        <h2>Order summary</h2>
        <div class="sum-row"><span>Subtotal</span><span data-sub>₹0</span></div>
        <div class="sum-row"><span>Shipping</span><span data-ship>—</span></div>
        <div class="sum-row total"><span>Total</span><span data-total>₹0</span></div>
        <p class="hint" style="margin-top:10px">Shipping is FREE on orders of ₹999 and above.</p>
        <div class="form-actions" style="margin-top:14px"><a class="btn btn-p" href="checkout.html" style="width:100%;justify-content:center">Proceed to checkout</a></div>
        <div class="secure-note"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg> Secure checkout · GST invoice included</div>
      </aside>
    </div>
  </div>
</section>
"""
render("cart.html", title="Your cart — EdumID", desc="Review your EdumID cart and proceed to secure checkout.",
       canon="cart.html", body=body, robots="noindex,nofollow", cta=("schools.html", "Apply as a school"))

# --------------------------------------- PP-07 products-cat (category listing)
def cat_page(slug, title, blurb, items):
    cards = "".join(f"""
        <article class="panel" style="margin:0;padding:0;overflow:hidden">
          <div class="cart-thumb" style="width:100%;height:150px;border-radius:0" aria-hidden="true"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 9h7M7 13h10"/></svg></div>
          <div style="padding:20px"><h3 style="margin:0 0 6px">{n}</h3><p class="muted" style="font-size:.92rem;margin:0 0 10px">{d}</p><div style="font-weight:800">{p}</div>
          <div class="form-actions" style="margin-top:14px"><a class="btn btn-p btn-sm" href="product.html">Configure &amp; order</a></div></div>
        </article>""" for n, d, p in items)
    b = f"""
<section class="section">
  <div class="wrap">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> › <a href="products.html">Products</a> › {title}</nav>
    <h1 style="font-size:clamp(28px,4vw,42px);font-weight:800;letter-spacing:-1px">{title}</h1>
    <p class="muted" style="max-width:700px;margin-top:10px;font-size:16.5px">{blurb}</p>
    <div class="shop-layout" style="margin-top:28px">
      <aside class="filters" aria-label="Filters">
        <div class="filter-group"><h4>Category</h4><div class="chips">{''.join(f'<a class="chip{" on" if s==slug else ""}" href="products-cat.html?cat={s}">{t}</a>' for s,t in CATS)}</div></div>
        <div class="filter-group"><h4>Material</h4><div class="chips"><span class="chip">Standard</span><span class="chip">Premium</span></div></div>
        <div class="filter-group"><h4>Price range</h4><input type="range" min="20" max="500" value="120" style="width:100%" aria-label="Maximum price"><div class="range-row"><span>₹20</span><span>₹500</span></div></div>
        <div class="filter-group"><h4>Finishing</h4><div class="chips"><span class="chip">Gloss</span><span class="chip">Matte</span><span class="chip">Foil</span></div></div>
        <a class="btn btn-o btn-sm" href="products.html" style="text-align:center">Clear all</a>
      </aside>
      <div>
        <div class="shop-head"><p class="muted" style="margin:0">{len(items)} products · live pricing · pan-India delivery</p>
          <label class="sort">Sort <select aria-label="Sort products"><option>Featured</option><option>Price: low to high</option><option>Price: high to low</option><option>Popularity</option></select></label></div>
        <div class="prod-grid" style="margin-top:18px">{cards}</div>
      </div>
    </div>
    <div class="cta-band" style="text-align:left;margin-top:40px"><h2>Need something custom?</h2><p class="muted">Tell us what you need and we'll quote within a business day.</p><div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:18px"><a class="btn btn-p" href="enquiry.html">Custom / bulk enquiry</a><a class="btn btn-o" href="schools.html">For schools</a></div></div>
  </div>
</section>
"""
    render("products-cat.html", title=f"{title} — EdumID", desc=blurb, canon="products-cat.html", body=b, active="products.html", cta=("schools.html", "Apply as a school"))

cat_page("id-cards", "ID Cards", "Durable PVC school ID cards with photo, class, section and optional QR — live pricing and pan-India delivery.",
  [("School ID Card — PVC", "Photo, class, section, blood group and QR. CR80, glossy or matte.", "From ₹24"),
   ("Staff ID Card", "Faculty and staff cards with designation and department.", "From ₹30"),
   ("Photo ID with lanyard", "Bundle with a printed lanyard and hook.", "From ₹56")])

cat_page("certificates", "Certificates", "Premium certificates on 300gsm stock with optional gold foil seals — for academics, sports and events.",
  [("Academic Certificate — A4", "300gsm premium stock, optional gold foil seal and signature lines.", "From ₹24"),
   ("Achievement Certificate", "For sports, cultural and competition winners.", "From ₹22"),
   ("Participation Certificate", "Bulk-friendly participation awards for every student.", "From ₹18")])

cat_page("marksheets", "Marksheets", "Secure, well-designed marksheets and report cards with subject tables and school branding.",
  [("Term Marksheet", "Subject-wise marks table with school header and seal.", "From ₹28"),
   ("Report Card — Folded", "Folded report card with remarks and attendance.", "From ₹32"),
   ("Provisional Certificate", "Board-style provisional pass certificate.", "From ₹26")])

cat_page("diaries", "Diaries & Planners", "Custom school diaries and planners with your branding on every page — from ₹96.",
  [("Hard-bound Diary", "Hard-bound academic diary with your logo and school calendar.", "From ₹140"),
   ("Soft-cover Planner", "Lightweight student planner with term layouts.", "From ₹96"),
   ("Teacher Planner", "Lesson-plan and attendance planner for staff.", "From ₹160")])

cat_page("lanyards", "Lanyards", "Printed lanyards and hooks to pair with ID cards — screen-printed or dye-sublimated.",
  [("Screen-printed Lanyard", "Single-colour school name and logo, with metal hook.", "From ₹18"),
   ("Dye-sub Lanyard", "Full-colour, edge-to-edge print for vibrant designs.", "From ₹28"),
   ("Lanyard + Card Bundle", "Printed lanyard paired with a PVC ID card.", "From ₹56")])

cat_page("yearbooks", "Yearbooks", "Hard-cover yearbooks that capture the year — pre-order early and save up to 18%.",
  [("Hard-cover Yearbook", "Premium hard cover, custom sections and student pages.", "From ₹450"),
   ("Soft-cover Yearbook", "Lighter, budget-friendly memory book.", "From ₹280"),
   ("Graduation Special", "Graduating-class special edition with portraits.", "From ₹520")])

# ------------------------------------------- PP-09 enquiry (PF-1 custom / bulk)
body = """
<section class="section">
  <div class="wrap" style="max-width:820px">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> › <a href="products.html">Products</a> › Custom enquiry</nav>
    <h1 style="font-size:clamp(28px,4vw,42px);font-weight:800;letter-spacing:-1px">Custom order enquiry</h1>
    <p class="muted" style="max-width:640px;margin-top:10px;font-size:16.5px">Need something bespoke or a large bulk order? Tell us what you need and our team will respond within one business day.</p>
    <div class="banner warn" style="margin-top:20px;margin-bottom:20px"><span class="b-ico" aria-hidden="true">!</span><div><h4>Prototype form</h4><p>Nothing is submitted — on submit you'll see a mock enquiry reference.</p></div></div>
    <form class="panel" data-enquiry novalidate>
      <div class="form-grid">
        <div class="field"><label for="en-name">Name <span class="req">*</span></label><input id="en-name" required autocomplete="name" placeholder="Full name"><span class="err-msg">Enter your name</span></div>
        <div class="field"><label for="en-org">Organization</label><input id="en-org" autocomplete="organization" placeholder="School / company (optional)"></div>
        <div class="field"><label for="en-email">Email <span class="req">*</span></label><input id="en-email" required type="email" autocomplete="email" placeholder="you@example.com"><span class="err-msg">Enter a valid email</span></div>
        <div class="field"><label for="en-phone">Phone <span class="req">*</span></label><input id="en-phone" required type="tel" autocomplete="tel" placeholder="+91 …"><span class="err-msg">Enter a phone number</span></div>
        <div class="field"><label for="en-cat">Product category <span class="req">*</span></label><select id="en-cat" required><option value="">Select a category</option><option>ID Cards</option><option>Certificates</option><option>Marksheets</option><option>Diaries &amp; Planners</option><option>Lanyards</option><option>Yearbooks</option><option>Other</option></select><span class="err-msg">Select a category</span></div>
        <div class="field"><label for="en-qty">Quantity <span class="req">*</span></label><input id="en-qty" required type="number" min="1" placeholder="e.g. 1000"><span class="err-msg">Enter a quantity</span></div>
        <div class="field"><label for="en-pin">Delivery PIN <span class="req">*</span></label><input id="en-pin" required inputmode="numeric" placeholder="6 digits"><span class="hint">We check serviceability to this PIN.</span><span class="err-msg">Enter a 6-digit PIN</span></div>
        <div class="field full"><label for="en-desc">Description <span class="req">*</span></label><textarea id="en-desc" required placeholder="Describe the product, size, material, finishing, colours and any artwork you have…"></textarea><span class="err-msg">Tell us what you need</span></div>
        <div class="field"><label for="en-date">Required by</label><input id="en-date" type="date"></div>
        <div class="field full"><span class="hint" style="font-weight:600">Attach artwork / reference (optional)</span>
          <div class="file-up" tabindex="0" role="button" aria-label="Attach artwork or reference files"><strong>Click to choose files</strong><span>PDF, PNG, JPG, AI or SVG · up to 10 MB each</span></div>
          <input type="file" class="sr-only" aria-label="Attach artwork or reference files" multiple>
          <ul class="file-list" data-file-list></ul></div>
        <div class="form-actions full"><button class="btn btn-p" type="submit">Send enquiry</button></div>
      </div>
    </form>
    <div class="banner ok" data-enq-out hidden style="margin-top:20px"><span class="b-ico" aria-hidden="true">✓</span><div><h4>Enquiry sent</h4><p>Reference <b data-enq-ref>ENQ-000000</b> — our team will respond within 1 business day.</p></div></div>
    <p class="hint" style="margin-top:14px">Prototype only — no enquiry is sent or stored.</p>
  </div>
</section>
<script>document.addEventListener('DOMContentLoaded',function(){var f=document.querySelector('[data-enquiry]');if(!f)return;
 var fu=f.querySelector('.file-up'),fi=f.querySelector('input[type=file]'),fl=f.querySelector('[data-file-list]');
 if(fu&&fi){fu.addEventListener('click',function(){fi.click();});fi.addEventListener('change',function(){fl.innerHTML='';Array.prototype.forEach.call(fi.files,function(x){var li=document.createElement('li');li.innerHTML='<span>'+x.name+'</span><span class="muted" style="font-size:.82rem">'+(x.size/1024|0)+' KB</span>';fl.appendChild(li);});});}
 f.addEventListener('submit',function(e){e.preventDefault();var ok=true;
  f.querySelectorAll('[required]').forEach(function(el){var bad=!el.value.trim();el.closest('.field').classList.toggle('invalid',bad);if(bad)ok=false;});
  if(!ok)return;
  f.hidden=true;var out=document.querySelector('[data-enq-out]');out.hidden=false;
  document.querySelector('[data-enq-ref]').textContent='ENQ-'+Date.now().toString().slice(-6);
  out.scrollIntoView({behavior:'smooth',block:'center'});});});</script>
"""
render("enquiry.html", title="Custom order enquiry — EdumID", desc="Request a quote for a custom or bulk EdumID order — ID cards, certificates, diaries, yearbooks and more.",
       canon="enquiry.html", body=body, active="products.html", cta=("schools.html", "Apply as a school"))
print("SHOP GROUP DONE")
