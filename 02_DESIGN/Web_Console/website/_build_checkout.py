# -*- coding: utf-8 -*-
"""Build PP-11..PP-15 checkout / payment / confirmation / tracking pages."""
from _shell import render

SUMMARY_JS = """<script>document.addEventListener('DOMContentLoaded',function(){var c=window.ECART;if(!c)return;var sub=c.subtotal(),ship=sub>=999?0:79,tax=Math.round(sub*0.18);
function m(n){return '₹'+Number(n).toLocaleString('en-IN');}
var set=function(s,v){var e=document.querySelector(s);if(e)e.textContent=v;};
set('[data-os-items]',c.count());set('[data-os-sub]',m(sub));set('[data-os-ship]',ship?m(ship):'FREE');set('[data-os-tax]',m(tax));set('[data-os-total]',m(sub+ship+tax));
var box=document.querySelector('[data-os-lines]');if(box)box.innerHTML=c.items.map(function(i){return '<div class="sum-row"><span>'+i.name+' × '+i.qty+'</span><span>'+m(i.price*i.qty)+'</span></div>';}).join('');});</script>"""

# ------------------------------------------------------------- PP-11 checkout
body = f"""
<section class="section">
  <div class="wrap" style="max-width:1120px">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> › <a href="cart.html">Cart</a> › Checkout</nav>
    <h1 style="font-size:clamp(28px,4vw,42px);font-weight:800;letter-spacing:-1px">Checkout</h1>
    <ol class="stepper" aria-label="Checkout steps"><li class="cur"><b>1</b> Delivery</li><li><b>2</b> Payment</li><li><b>3</b> Confirmation</li></ol>
    <div class="banner warn" style="margin-bottom:20px"><span class="b-ico" aria-hidden="true">!</span><div><h4>Demo checkout</h4><p>Use any details — nothing is submitted and no payment is taken. Prototype only.</p></div></div>
    <form data-checkout class="checkout-layout" novalidate>
      <div>
        <div class="panel" data-step-addr>
          <div data-addr>
            <h2>Delivery details</h2><p class="sub">Where should we deliver your order? Fields marked <span class="req">*</span> are required.</p>
            <div class="form-grid">
              <div class="field full"><label for="co-ctype">Customer type <span class="req">*</span></label><select id="co-ctype" required><option value="">Select</option><option>Individual</option><option>School</option><option>Organisation</option></select><span class="err-msg">Select a customer type</span></div>
              <div class="field"><label for="co-name">Full name <span class="req">*</span></label><input id="co-name" required autocomplete="name" placeholder="Full name"><span class="err-msg">Enter your name</span></div>
              <div class="field"><label for="co-phone">Phone <span class="req">*</span></label><input id="co-phone" required type="tel" autocomplete="tel" placeholder="+91 …"><span class="err-msg">Enter a phone number</span></div>
              <div class="field full"><label for="co-email">Email <span class="req">*</span></label><input id="co-email" required type="email" autocomplete="email" placeholder="you@example.com"><span class="hint">Used for confirmation and invoice.</span><span class="err-msg">Enter a valid email</span></div>
              <div class="field full"><label for="co-addr">Address line <span class="req">*</span></label><input id="co-addr" required autocomplete="street-address" placeholder="House / street / area"><span class="err-msg">Enter the address</span></div>
              <div class="field"><label for="co-city">City <span class="req">*</span></label><input id="co-city" required placeholder="e.g. Bengaluru"><span class="err-msg">Enter the city</span></div>
              <div class="field"><label for="co-state">State <span class="req">*</span></label><input id="co-state" required placeholder="e.g. Karnataka"><span class="err-msg">Enter the state</span></div>
              <div class="field"><label for="co-pin">PIN code <span class="req">*</span></label><input id="co-pin" required inputmode="numeric" placeholder="6 digits"><span class="err-msg">Enter the PIN</span></div>
              <div class="field"><label for="co-land">Landmark</label><input id="co-land" placeholder="Optional"></div>
            </div>
            <div class="consent" style="margin-top:16px"><input type="checkbox" id="co-billsame" checked><label for="co-billsame" style="font-weight:400">Billing address is the same as delivery</label></div>
            <div id="co-billing" class="form-grid" hidden style="margin-top:14px">
              <div class="field full"><label for="co-bname">Billing name / company <span class="req">*</span></label><input id="co-bname" placeholder="Name or company"><span class="err-msg">Enter the billing name</span></div>
              <div class="field full"><label for="co-baddr">Billing address <span class="req">*</span></label><input id="co-baddr" placeholder="Billing address"><span class="err-msg">Enter the billing address</span></div>
              <div class="field"><label for="co-bgstin">GSTIN</label><input id="co-bgstin" placeholder="Optional, for GST invoice"></div>
            </div>
          </div>
          <div class="form-actions" style="margin-top:22px">
            <button class="btn btn-p" type="button" data-to-pay>Continue to payment</button>
            <a class="btn btn-o" href="cart.html">Back to cart</a>
          </div>
        </div>
        <div class="panel" data-step-pay hidden>
          <h2>You're almost done</h2>
          <p class="sub">Delivery details captured. Continue to choose a payment method.</p>
          <div class="form-actions"><a class="btn btn-p" href="payment.html">Continue to payment</a></div>
        </div>
      </div>
      <aside class="summary">
        <h2>Order summary</h2>
        <div data-os-lines></div>
        <div class="sum-row"><span>Subtotal</span><span data-co-sub data-os-sub>—</span></div>
        <div class="sum-row"><span>Shipping</span><span data-co-ship data-os-ship>—</span></div>
        <div class="sum-row"><span>GST (18%)</span><span data-co-tax data-os-tax>—</span></div>
        <div class="sum-row total"><span>Total</span><span data-co-total data-os-total>—</span></div>
        <div class="secure-note"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg> Secure checkout · GST invoice included</div>
        <p class="hint" style="margin-top:10px">Shipping is FREE on orders of ₹999 and above.</p>
      </aside>
    </form>
  </div>
</section>
{SUMMARY_JS}
"""
render("checkout.html", title="Checkout — EdumID", desc="Enter your delivery details and continue to secure payment. Prototype checkout.",
       canon="checkout.html", body=body, robots="noindex,nofollow", cta=("schools.html", "Apply as a school"))

# ------------------------------------------------------------- PP-12 payment
body = f"""
<section class="section">
  <div class="wrap" style="max-width:1120px">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> › <a href="cart.html">Cart</a> › <a href="checkout.html">Checkout</a> › Payment</nav>
    <h1 style="font-size:clamp(28px,4vw,42px);font-weight:800;letter-spacing:-1px">Payment</h1>
    <ol class="stepper" aria-label="Checkout steps"><li class="done"><b>1</b> Delivery</li><li class="cur"><b>2</b> Payment</li><li><b>3</b> Confirmation</li></ol>
    <div class="banner warn" style="margin-bottom:20px"><span class="b-ico" aria-hidden="true">!</span><div><h4>Demo mode — no real charge</h4><p>This is a mock Razorpay checkout. Any details are accepted; no card or UPI details are collected or stored.</p></div></div>
    <div class="checkout-layout">
      <div>
        <div class="panel">
          <h2>Choose a payment method</h2><p class="sub">All payments are processed securely through our gateway.</p>
          <div class="radio-cards" data-methods>
            <label class="radio-card"><input type="radio" name="pay" value="upi" checked>
              <span><h4>UPI</h4><p>Pay with any UPI app — GPay, PhonePe, Paytm.</p></span><span class="rc-right"><span class="pay-logo">UPI</span></span></label>
            <label class="radio-card"><input type="radio" name="pay" value="card">
              <span><h4>Credit / Debit card</h4><p>Visa, Mastercard, RuPay accepted.</p><div class="pay-icons"><span>Visa</span><span>Mastercard</span><span>RuPay</span></div></span><span class="rc-right"><span class="pay-logo">Card</span></span></label>
            <label class="radio-card"><input type="radio" name="pay" value="nb">
              <span><h4>Net banking</h4><p>Pay from your bank account.</p></span><span class="rc-right"><span class="pay-logo">Bank</span></span></label>
            <label class="radio-card"><input type="radio" name="pay" value="cod">
              <span><h4>Cash on delivery</h4><p>Pay when your order arrives (small orders).</p></span><span class="rc-right">₹0 now</span></label>
          </div>
        </div>
        <div class="razorpay-sheet" data-sheet data-sheet-upi>
          <div class="rzp-head"><span>Razorpay <span class="rzp-badge">Demo</span></span><span>UPI</span></div>
          <div class="rzp-body">
            <div class="rzp-amount" data-os-total>—</div>
            <div class="rzp-row"><span>Order total (incl. GST &amp; shipping)</span></div>
            <div class="rzp-upi"><div class="field"><label for="upi-id">UPI ID</label><input id="upi-id" placeholder="yourname@upi"></div></div>
            <div class="form-actions"><button class="btn btn-p" type="button" data-pay-now>Pay now</button></div>
            <p class="rzp-note">Mock payment sheet — clicking Pay confirms the order without any real transaction.</p>
          </div>
        </div>
        <div class="razorpay-sheet" data-sheet data-sheet-card hidden>
          <div class="rzp-head"><span>Razorpay <span class="rzp-badge">Demo</span></span><span>Card</span></div>
          <div class="rzp-body">
            <div class="rzp-amount" data-os-total>—</div>
            <div class="form-grid" style="margin-top:8px">
              <div class="field full"><label for="cc-num">Card number</label><input id="cc-num" inputmode="numeric" placeholder="4111 1111 1111 1111"></div>
              <div class="field"><label for="cc-exp">Expiry</label><input id="cc-exp" placeholder="MM / YY"></div>
              <div class="field"><label for="cc-cvv">CVV</label><input id="cc-cvv" inputmode="numeric" placeholder="•••"></div>
            </div>
            <div class="form-actions"><button class="btn btn-p" type="button" data-pay-now>Pay now</button></div>
            <p class="rzp-note">Mock — no card data is validated, collected or stored.</p>
          </div>
        </div>
        <div class="razorpay-sheet" data-sheet data-sheet-nb hidden>
          <div class="rzp-head"><span>Razorpay <span class="rzp-badge">Demo</span></span><span>Net banking</span></div>
          <div class="rzp-body">
            <div class="rzp-amount" data-os-total>—</div>
            <div class="rzp-upi"><div class="field"><label for="bank">Select bank</label><select id="bank"><option value="">Choose a bank</option><option>State Bank of India</option><option>HDFC Bank</option><option>ICICI Bank</option><option>Axis Bank</option><option>Kotak Mahindra</option></select></div></div>
            <div class="form-actions"><button class="btn btn-p" type="button" data-pay-now>Pay now</button></div>
          </div>
        </div>
        <div class="razorpay-sheet" data-sheet data-sheet-cod hidden>
          <div class="rzp-head"><span>Razorpay <span class="rzp-badge">Demo</span></span><span>Cash on delivery</span></div>
          <div class="rzp-body">
            <p class="sub">Pay in cash when your order is delivered. Available for orders up to ₹10,000.</p>
            <div class="rzp-amount" data-os-total>—</div>
            <div class="form-actions"><button class="btn btn-p" type="button" data-pay-now>Place order</button></div>
          </div>
        </div>
      </div>
      <aside class="summary">
        <h2>Order summary</h2>
        <div data-os-lines></div>
        <div class="sum-row"><span>Subtotal</span><span data-os-sub>—</span></div>
        <div class="sum-row"><span>Shipping</span><span data-os-ship>—</span></div>
        <div class="sum-row"><span>GST (18%)</span><span data-os-tax>—</span></div>
        <div class="sum-row total"><span>Total</span><span data-os-total>—</span></div>
        <div class="secure-note"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg> 256-bit secure payment</div>
      </aside>
    </div>
  </div>
</section>
{SUMMARY_JS}
"""
render("payment.html", title="Payment — EdumID", desc="Choose a payment method and complete your EdumID order securely. Demo payment sheet.",
       canon="payment.html", body=body, robots="noindex,nofollow", cta=("schools.html", "Apply as a school"))

# ---------------------------------------------------------- PP-13 confirmation
body = """
<section class="section">
  <div class="wrap" data-confirm>
    <div class="confirm-wrap">
      <div class="confirm-check" aria-hidden="true"><svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M5 12l5 5L20 7"/></svg></div>
      <h1 style="font-size:clamp(28px,4vw,42px);font-weight:800;letter-spacing:-1px">Order confirmed</h1>
      <p class="muted" style="font-size:16.5px">Thank you — your order is in. A confirmation email is on its way (sample).</p>
      <div class="order-meta">
        <div><div class="lbl">Order number</div><div class="val" data-oid>EDU-00000000</div></div>
        <div><div class="lbl">Amount</div><div class="val" data-ototal>—</div></div>
        <div><div class="lbl">Payment</div><div class="val" data-omethod>—</div></div>
      </div>
      <p class="hint" style="text-align:center">Placed on <span data-odate>—</span></p>
      <div class="next-steps">
        <h3>What happens next</h3>
        <ol>
          <li>We prepare a design proof and share it for your approval.</li>
          <li>You review names, photos and layout, then approve (or request changes).</li>
          <li>Printing begins after approval — typically 3–5 working days.</li>
          <li>Track progress any time from <a href="track.html" style="color:var(--primary)">Track order</a>.</li>
        </ol>
      </div>
      <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap">
        <a class="btn btn-p" href="track.html" id="track-link">Track order</a>
        <a class="btn btn-o" href="account-orders.html">Go to My orders</a>
        <a class="btn btn-o" href="products.html">Continue shopping</a>
      </div>
      <p class="hint" style="margin-top:18px">Prototype — no real order was placed and no payment was taken.</p>
    </div>
  </div>
</section>
<script>document.addEventListener('DOMContentLoaded',function(){var id=document.querySelector('[data-oid]');var l=document.getElementById('track-link');if(id&&l&&id.textContent)l.href='track.html?id='+encodeURIComponent(id.textContent);});</script>
"""
render("confirmation.html", title="Order confirmed — EdumID", desc="Your EdumID order is confirmed. See what happens next and track your order.",
       canon="confirmation.html", body=body, ogtype="website", robots="noindex,nofollow", cta=("schools.html", "Apply as a school"))

# ---------------------------------------------------------- PP-14 track (lookup)
body = """
<section class="section">
  <div class="wrap" style="max-width:820px">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> › Track order</nav>
    <div class="track-hero">
      <h1 style="font-size:clamp(28px,4vw,42px);font-weight:800;letter-spacing:-1px">Track your order</h1>
      <p class="muted" style="max-width:560px;margin:12px auto 0;font-size:16.5px">Enter your order number or the mobile number you ordered with to see live production and delivery stages.</p>
    </div>
    <div data-track-form-wrap style="margin-top:26px">
      <form class="panel" data-track-form novalidate>
        <div class="form-grid">
          <div class="field"><label for="trk-q">Order number or mobile</label><input id="trk-q" data-track-q placeholder="EDU-00000000 or +91 …"><span class="hint">Tip: place a demo order to see a live example.</span></div>
          <div class="form-actions" style="align-items:flex-end"><button class="btn btn-p" type="submit">Track</button></div>
        </div>
      </form>
      <p class="hint" style="text-align:center;margin-top:16px"><a href="account-orders.html" style="color:var(--primary)">Sign in</a> to see all your orders in one place.</p>
    </div>
    <div class="track-result" data-track-result hidden></div>
  </div>
</section>
"""
render("track.html", title="Track your order — EdumID", desc="Track your EdumID order with your order number or mobile — live production and delivery stages.",
       canon="track.html", body=body, active="", cta=("schools.html", "Apply as a school"))

# ------------------------------------------------ PP-15 track detail (deep-link)
body = """
<section class="section">
  <div class="wrap" style="max-width:820px">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> › <a href="track.html">Track</a> › Order detail</nav>
    <h1 style="font-size:clamp(28px,4vw,42px);font-weight:800;letter-spacing:-1px">Order detail</h1>
    <p class="muted" style="margin-top:10px;font-size:16.5px">Full production and delivery timeline for your order.</p>
    <div class="track-result" data-track-result style="margin-top:24px"></div>
    <div class="panel" style="margin-top:24px">
      <h2>Need help with this order?</h2><p class="sub">We reply within 24 hours.</p>
      <div class="form-actions"><a class="btn btn-p" href="support.html">Raise a ticket</a><a class="btn btn-o" href="account-orders.html">All orders</a></div>
    </div>
    <p class="hint" style="margin-top:16px">Prototype — this page mirrors the tracking timeline with sample stage data.</p>
  </div>
</section>
<script>document.addEventListener('DOMContentLoaded',function(){var q=new URLSearchParams(location.search).get('id');var r=document.querySelector('[data-track-result]');if(!r)return;
 if(!q){r.innerHTML='<div class="banner warn"><span class="b-ico">!</span><div><h4>No order number</h4><p>Open this page from <a href="track.html" style="color:var(--primary)">Track order</a> or <a href="account-orders.html" style="color:var(--primary)">My orders</a>.</p></div></div>';return;}
 var st=[['Order confirmed','done'],['Payment received','done'],['Pre-production / design proof','cur'],['Printing',''],['Quality check & packing',''],['Shipped',''],['Out for delivery',''],['Delivered','']];
 r.innerHTML='<div class="trk-head"><div><div class="lbl" style="color:var(--muted-foreground);font-size:.85rem">Order</div><div class="trk-status">'+q+'</div></div><div class="trk-status">In production</div></div>'+
 '<div class="trk-grid"><div><div class="lbl">ETA</div><b>'+new Date(Date.now()+6*864e5).toLocaleDateString('en-IN',{day:'numeric',month:'short'})+'</b></div>'+
 '<div><div class="lbl">Payment</div><b>Paid</b></div><div><div class="lbl">Courier</div><b>Sample Logistics</b></div></div>'+
 '<ol class="tl">'+st.map(function(s){return '<li class="'+s[1]+'"><span class="tl-dot"></span><h4>'+s[0]+'</h4></li>';}).join('')+'</ol>';});</script>
"""
render("track-detail.html", title="Order detail — EdumID", desc="Full production and delivery timeline for your EdumID order.",
       canon="track-detail.html", body=body, robots="noindex,nofollow", cta=("schools.html", "Apply as a school"))
print("CHECKOUT GROUP DONE")
