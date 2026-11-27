# -*- coding: utf-8 -*-
"""Build PP-31 system pages (maintenance, offline) + PF-9 order change + PF-11 payment proof."""
from _shell import render

# ------------------------------------------------------ PP-31 maintenance.html
body = """
<section class="section" style="min-height:70vh;display:grid;place-items:center">
  <div class="wrap" style="max-width:640px;text-align:center">
    <div class="aud-ico" style="margin:0 auto 18px;background:color-mix(in srgb,var(--warn) 18%,transparent);color:var(--warn)" aria-hidden="true">
      <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18v3h3l6.3-6.3a4 4 0 0 0 5.4-5.4l-2.3 2.3-2.4-2.4 2.3-2.3z"/></svg>
    </div>
    <h1 style="font-size:clamp(28px,4vw,42px);font-weight:800;letter-spacing:-1px">We're briefly offline for maintenance</h1>
    <p class="muted" style="margin-top:12px;font-size:16.5px">EdumID is undergoing scheduled maintenance and ordering is temporarily unavailable. Approved design proofs are unaffected. We expect to be back shortly.</p>
    <div class="banner warn" style="margin-top:22px;text-align:left"><span class="b-ico" aria-hidden="true">!</span><div><h4>Window</h4><p>Sunday 23 Nov, 2:00–4:00 am IST (sample). Follow <a href="updates.html" style="color:var(--primary)">Updates</a> for status.</p></div></div>
    <div class="form-actions" style="justify-content:center;margin-top:24px">
      <a class="btn btn-p" href="index.html">Try again</a>
      <a class="btn btn-o" href="updates.html">Service updates</a>
      <a class="btn btn-o" href="contact.html">Contact us</a>
    </div>
  </div>
</section>
"""
render("maintenance.html", title="Scheduled maintenance — EdumID", desc="EdumID is briefly offline for scheduled maintenance. Ordering is temporarily unavailable.",
       canon="maintenance.html", body=body, robots="noindex,nofollow", cta=("updates.html", "Service updates"))

# --------------------------------------------------------- PP-31 offline.html
body = """
<section class="section" style="min-height:70vh;display:grid;place-items:center">
  <div class="wrap" style="max-width:600px;text-align:center">
    <div class="aud-ico" style="margin:0 auto 18px" aria-hidden="true">
      <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 8.5a15 15 0 0 1 20 0M5 12a10 10 0 0 1 14 0M8.5 15.5a5 5 0 0 1 7 0"/><circle cx="12" cy="19" r="1"/></svg>
    </div>
    <h1 style="font-size:clamp(28px,4vw,42px);font-weight:800;letter-spacing:-1px">You're offline</h1>
    <p class="muted" style="margin-top:12px;font-size:16.5px">No internet connection. Check your network and try again — any cart you built is saved on this device and will be here when you're back.</p>
    <div class="form-actions" style="justify-content:center;margin-top:24px">
      <button class="btn btn-p" type="button" onclick="location.reload()">Retry</button>
      <a class="btn btn-o" href="cart.html">View saved cart</a>
      <a class="btn btn-o" href="help.html">Help centre</a>
    </div>
    <p class="hint" style="margin-top:22px">Prototype — this page demonstrates the offline state.</p>
  </div>
</section>
"""
render("offline.html", title="You're offline — EdumID", desc="No internet connection. Your cart is saved on this device.",
       canon="offline.html", body=body, robots="noindex,nofollow", cta=("help.html", "Help centre"))

# ------------------------------- PF-11 Offline payment proof (part of checkout)
body = """
<section class="section">
  <div class="wrap" style="max-width:820px">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> › <a href="cart.html">Cart</a> › <a href="payment.html">Payment</a> › Offline payment proof</nav>
    <h1 style="font-size:clamp(28px,4vw,42px);font-weight:800;letter-spacing:-1px">Upload payment proof</h1>
    <p class="muted" style="max-width:640px;margin-top:10px;font-size:16.5px">Paying by bank transfer or UPI outside the gateway? Enter the reference and upload your proof. We'll verify it against the amount due and confirm your order.</p>
    <div class="banner info" style="margin:20px 0;display:flex;gap:14px;align-items:flex-start;border-radius:16px;padding:18px;border:1px solid color-mix(in srgb,var(--primary) 35%,var(--border));background:color-mix(in srgb,var(--primary) 8%,var(--card))">
      <span class="b-ico" style="flex:none;width:28px;height:28px;border-radius:50%;display:grid;place-items:center;background:color-mix(in srgb,var(--primary) 20%,transparent);color:var(--primary);font-weight:800" aria-hidden="true">i</span>
      <div><h4>Bank transfer details</h4><p>Quote your order reference <b>EDU-00000000</b> as the payment note. Bank: [ bank name ], A/C [ ], IFSC [ ]. Prototype placeholders.</p></div>
    </div>
    <form class="panel" data-proof novalidate>
      <div class="form-grid">
        <div class="field full"><label for="pf-order">Order reference <span class="req">*</span></label><input id="pf-order" value="EDU-00000000" readonly><span class="hint">Pre-filled from your order.</span></div>
        <div class="field"><label for="pf-amt">Amount paid <span class="req">*</span></label><input id="pf-amt" required type="number" min="1" placeholder="e.g. 2596"><span class="hint">Compared with the amount due.</span><span class="err-msg">Enter the amount paid</span></div>
        <div class="field"><label for="pf-mode">Payment mode <span class="req">*</span></label><select id="pf-mode" required><option value="">Select mode</option><option>Bank transfer (NEFT/RTGS)</option><option>UPI transfer</option><option>Cheque deposit</option><option>Cash deposit</option></select><span class="err-msg">Select a payment mode</span></div>
        <div class="field"><label for="pf-ref">Reference / UTR <span class="req">*</span></label><input id="pf-ref" required placeholder="UTR or transaction ref"><span class="err-msg">Enter the reference</span></div>
        <div class="field"><label for="pf-date">Payment date <span class="req">*</span></label><input id="pf-date" required type="date"><span class="err-msg">Enter the payment date</span></div>
        <div class="field full"><span class="hint" style="font-weight:600">Upload proof <span class="req">*</span></span>
          <div class="file-up" tabindex="0" role="button" aria-label="Upload payment proof"><strong>Click to choose a file</strong><span>Screenshot or PDF of the transfer · image or PDF</span></div>
          <input type="file" class="sr-only" aria-label="Upload payment proof">
          <span class="err-msg">Upload a proof file</span></div>
        <div class="form-actions full"><button class="btn btn-p" type="submit">Submit proof</button></div>
      </div>
    </form>
    <div class="banner ok" data-proof-out hidden style="margin-top:20px"><span class="b-ico" aria-hidden="true">✓</span><div><h4>Proof received</h4><p>We'll verify the transfer against the amount due and email you once your order is confirmed (mock).</p></div></div>
    <p class="hint" style="margin-top:14px">Prototype only — nothing is uploaded or verified.</p>
  </div>
</section>
<script>document.addEventListener('DOMContentLoaded',function(){var f=document.querySelector('[data-proof]');if(!f)return;
 var fu=f.querySelector('.file-up'),fi=f.querySelector('input[type=file]');
 if(fu&&fi)fu.addEventListener('click',function(){fi.click();});
 f.addEventListener('submit',function(e){e.preventDefault();var ok=true;
  f.querySelectorAll('[required]').forEach(function(el){var bad=!el.value.trim();el.closest('.field').classList.toggle('invalid',bad);if(bad)ok=false;});
  if(!ok)return;f.hidden=true;document.querySelector('[data-proof-out]').hidden=false;});});</script>
"""
render("payment-proof.html", title="Upload payment proof — EdumID", desc="Pay by bank transfer or UPI and upload your payment proof for verification.",
       canon="payment-proof.html", body=body, robots="noindex,nofollow", cta=("schools.html", "Apply as a school"))

# --------------------------- PF-9 Order change / cancellation (from My orders)
body = """
<section class="section">
  <div class="wrap" style="max-width:760px">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> › <a href="account.html">My account</a> › <a href="account-orders.html">My orders</a> › Change or cancel</nav>
    <h1 style="font-size:clamp(28px,4vw,42px);font-weight:800;letter-spacing:-1px">Request a change or cancellation</h1>
    <p class="muted" style="max-width:640px;margin-top:10px;font-size:16.5px">Orders can be changed or cancelled any time before the design proof is approved. Once a proof is approved, the order is custom-made and non-refundable.</p>
    <form class="panel" data-change novalidate>
      <div class="form-grid">
        <div class="field full"><label for="oc-order">Order <span class="req">*</span></label><input id="oc-order" value="EDU-00000000" readonly><span class="hint">Pre-filled from the order you opened.</span></div>
        <div class="field full"><label for="oc-type">Request type <span class="req">*</span></label><select id="oc-type" required><option value="">Select a request</option><option>Change quantity</option><option>Change delivery address</option><option>Change artwork / proof</option><option>Cancel order</option><option>Other change</option></select><span class="err-msg">Select a request type</span></div>
        <div class="field full"><label for="oc-reason">Details <span class="req">*</span></label><textarea id="oc-reason" required minlength="10" placeholder="Tell us what you'd like to change (min 10 characters)"></textarea><span class="err-msg">Give us a few details (min 10 characters)</span></div>
        <div class="form-actions full"><button class="btn btn-p" type="submit">Submit request</button><a class="btn btn-o" href="account-orders.html">Back to orders</a></div>
      </div>
    </form>
    <div class="banner ok" data-change-out hidden style="margin-top:20px"><span class="b-ico" aria-hidden="true">✓</span><div><h4>Request received</h4><p>Reference <b data-change-ref>CHG-000000</b>. We'll review it and reply within 24 hours (mock).</p></div></div>
    <div class="panel" style="margin-top:20px"><h2>Before you request</h2><ul class="legal" style="max-width:none">
      <li><b>Before proof approval</b> — changes and cancellation are free.</li>
      <li><b>After proof approval</b> — the order is custom-made; see the <a href="legal-refund.html" style="color:var(--primary)">refund policy</a>.</li>
      <li><b>Production defects</b> — replaced at no cost within 7 days of delivery.</li></ul></div>
    <p class="hint" style="margin-top:14px">Prototype only — no request is stored.</p>
  </div>
</section>
<script>document.addEventListener('DOMContentLoaded',function(){var f=document.querySelector('[data-change]');if(!f)return;var o=new URLSearchParams(location.search).get('order');if(o)document.getElementById('oc-order').value=o;
 f.addEventListener('submit',function(e){e.preventDefault();var ok=true;f.querySelectorAll('[required]').forEach(function(el){var bad=!el.value.trim();el.closest('.field').classList.toggle('invalid',bad);if(bad)ok=false;});if(!ok)return;f.hidden=true;var out=document.querySelector('[data-change-out]');out.hidden=false;document.querySelector('[data-change-ref]').textContent='CHG-'+Date.now().toString().slice(-6);});});</script>
"""
render("order-change.html", title="Change or cancel an order — EdumID", desc="Request a change or cancellation to your EdumID order before proof approval.",
       canon="order-change.html", body=body, robots="noindex,nofollow", cta=("schools.html", "Apply as a school"))
print("SYSTEM + PF-9 + PF-11 DONE")
