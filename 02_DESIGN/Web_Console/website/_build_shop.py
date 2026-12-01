# -*- coding: utf-8 -*-
"""Build PP-06/07/09/10 e-commerce pages: products-cat, enquiry, cart."""
from _shell import render, CATS
import json

SUMMARY_JS = """<script>document.addEventListener('DOMContentLoaded',function(){var c=window.ECART;if(!c)return;var sub=c.subtotal(),ship=sub>=999?0:79;function m(n){return '₹'+Number(n).toLocaleString('en-IN');}
var set=function(s,v){var e=document.querySelector(s);if(e)e.textContent=v;};
set('[data-os-sub]',m(sub));set('[data-os-ship]',ship?m(ship):'FREE');set('[data-os-total]',m(sub+ship));});</script>"""

# ------------------------------------------------------------- PP-10 cart
body = f"""
<section class="section">
  <div class="wrap" style="max-width:1120px">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> › Cart</nav>
    <h1 style="font-size:clamp(28px,4vw,42px);font-weight:800;letter-spacing:-1px">Your cart</h1>
    <div class="banner warn" data-catalog-note hidden style="margin-top:16px"><span class="b-ico" aria-hidden="true">!</span><div><h4>API offline — demo prices</h4><p>The backend catalogue could not be reached. Prices shown are demo data and checkout is NOT live.</p></div></div>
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
# Single dynamic page reads ?cat= and renders from EDUM_CATALOG (shared catalog).
# Fixes the old bug where 6 cat_page() calls overwrote one products-cat.html.
CATS_META = {
    "id-cards":     ("ID Cards", "Durable PVC school ID cards with photo, class, section and optional QR — live pricing and pan-India delivery."),
    "certificates": ("Certificates", "Premium certificates on 300gsm stock with optional gold foil seals — for academics, sports and events."),
    "marksheets":   ("Marksheets", "Secure, well-designed marksheets and report cards with subject tables and school branding."),
    "diaries":      ("Diaries & Planners", "Custom school diaries and planners with your branding on every page."),
    "lanyards":     ("Lanyards", "Printed lanyards and hooks to pair with ID cards — screen-printed or dye-sublimated."),
    "yearbooks":    ("Yearbooks", "Hard-cover yearbooks that capture the year — pre-order early and save up to 18%.")
}
CAT_JS = """<script>window.CATS_META=__META__;</script>
<script>document.addEventListener('DOMContentLoaded',function(){
  var C=window.EDUM_CATALOG;if(!C)return;
  var cat=new URLSearchParams(location.search).get('cat')||'id-cards';
  var meta=window.CATS_META&&window.CATS_META[cat]||window.CATS_META['id-cards'];
  var grid=document.querySelector('[data-cat-grid]');if(!grid)return;
  var title=document.getElementById('cat-title'),sub=document.getElementById('cat-sub'),cnt=document.getElementById('cat-count');
  if(title)title.textContent=meta[0];if(sub)sub.textContent=meta[1];
  var list=C.PRINT.filter(function(p){return p.slug===cat&&p.status==='Active';});
  if(cnt)cnt.textContent=list.length+' products · live pricing · pan-India delivery';
  grid.innerHTML=list.map(function(p){var v=C.visual(p.category);
    return '<article class="panel" style="margin:0;padding:0;overflow:hidden">'+
      '<div style="height:150px;display:grid;place-items:center;background:linear-gradient(135deg,'+v.tint+',color-mix(in srgb,'+v.tint+' 55%,#0f172a));font-size:48px">'+v.emoji+'</div>'+
      '<div style="padding:20px"><h3 style="margin:0 0 6px">'+p.name+'</h3><p class="muted" style="font-size:.92rem;margin:0 0 10px">'+p.desc+'</p>'+
      '<div style="font-weight:800">From '+String.fromCharCode(8377)+C.rateFor(p,'portal')+'</div>'+
      '<div class="form-actions" style="margin-top:14px"><a class="btn btn-p btn-sm" href="product.html">Configure &amp; order</a></div></div></article>';
  }).join('');
});</script>"""
CAT_JS = CAT_JS.replace("__META__", json.dumps(CATS_META))

body = f"""
<section class="section">
  <div class="wrap">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> › <a href="products.html">Products</a> › <span id="cat-title">ID Cards</span></nav>
    <h1 id="cat-title" style="font-size:clamp(28px,4vw,42px);font-weight:800;letter-spacing:-1px">ID Cards</h1>
    <p id="cat-sub" class="muted" style="max-width:700px;margin-top:10px;font-size:16.5px">Durable PVC school ID cards.</p>
    <div class="shop-layout" style="margin-top:28px">
      <aside class="filters" aria-label="Filters">
        <div class="filter-group"><h4>Category</h4><div class="chips">{''.join(f'<a class="chip" href="products-cat.html?cat={s}">{t}</a>' for s, t in CATS)}</div></div>
        <div class="filter-group"><h4>Material</h4><div class="chips"><span class="chip">Standard</span><span class="chip">Premium</span></div></div>
        <div class="filter-group"><h4>Price range</h4><input type="range" min="20" max="750" value="350" style="width:100%" aria-label="Maximum price"><div class="range-row"><span>₹20</span><span>₹750</span></div></div>
        <div class="filter-group"><h4>Finishing</h4><div class="chips"><span class="chip">Gloss</span><span class="chip">Matte</span><span class="chip">Foil</span></div></div>
        <a class="btn btn-o btn-sm" href="products.html" style="text-align:center">Clear all</a>
      </aside>
      <div>
        <div class="shop-head"><p id="cat-count" class="muted" style="margin:0">Loading products…</p>
          <label class="sort">Sort <select aria-label="Sort products"><option>Featured</option><option>Price: low to high</option><option>Price: high to low</option><option>Popularity</option></select></label></div>
        <div class="prod-grid" data-cat-grid style="margin-top:18px"></div>
      </div>
    </div>
    <div class="cta-band" style="text-align:left;margin-top:40px"><h2>Need something custom?</h2><p class="muted">Tell us what you need and we'll quote within a business day.</p><div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:18px"><a class="btn btn-p" href="enquiry.html">Custom / bulk enquiry</a><a class="btn btn-o" href="schools.html">For schools</a></div></div>
  </div>
</section>
""" + CAT_JS
render("products-cat.html", title="Products — EdumID", desc="Browse EdumID products by category.", canon="products-cat.html", body=body, active="products.html", cta=("schools.html", "Apply as a school"))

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
