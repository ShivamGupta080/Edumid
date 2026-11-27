# -*- coding: utf-8 -*-
"""Build EdumID Public Portal pages (PP-20..PP-30 + 404/error) via _shell.render."""
from _shell import render

H = "assets/site.css"

# ---------------------------------------------------------------- PP-20 access
body = """
<section class="section">
  <div class="wrap" style="max-width:980px">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> › Parent / student access</nav>
    <h1 style="font-size:clamp(28px,4vw,42px);font-weight:800;letter-spacing:-1px">Access your order</h1>
    <p class="muted" style="max-width:680px;margin-top:10px;font-size:16.5px">If your school used managed ordering, you don't log in to place the order — the school does that for you. Instead you receive an <b>access code</b> that lets you view proofs, download final files and follow the order.</p>

    <div class="banner warn" style="margin-top:20px">
      <span class="b-ico" aria-hidden="true">!</span>
      <div><h4>Prototype notice</h4><p>Sample flow — access codes are mock and nothing is verified against a real order.</p></div>
    </div>

    <div class="access-grid" style="margin-top:26px">
      <div class="panel" style="margin:0">
        <div class="aud-ico" aria-hidden="true"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg></div>
        <h2>I have an access code</h2>
        <p class="sub">Already received a code from your school? Enter it below to see this order's proofs and downloads.</p>
        <div class="field">
          <label for="q-code">Access code <span class="req">*</span></label>
          <input id="q-code" class="code-in" maxlength="8" placeholder="e.g. EDU4K9QZ" aria-describedby="q-hint">
          <span class="hint" id="q-hint">8 characters, shown in your school's message.</span>
        </div>
        <div class="form-actions">
          <a class="btn btn-p" href="access-activate.html">Activate account</a>
          <a class="btn btn-o" href="track.html">Track without a code</a>
        </div>
        <p class="hint" style="margin-top:14px">First time here? <a href="access-activate.html" style="color:var(--primary)">Activate your account</a> to set a password.</p>
      </div>

      <div class="panel" style="margin:0">
        <div class="aud-ico" aria-hidden="true"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 12l5 5L20 7"/></svg></div>
        <h2>Activate your account</h2>
        <p class="sub">Three quick steps and you can come back any time without the code.</p>
        <ol class="tl" style="margin-top:6px">
          <li class="cur"><span class="tl-dot"></span><h4>Enter your access code</h4><p class="tl-note">The 8-character code from your school.</p></li>
          <li><span class="tl-dot"></span><h4>Set your name &amp; password</h4><p class="tl-note">Verify with a one-time code sent to your phone.</p></li>
          <li><span class="tl-dot"></span><h4>Access proofs &amp; downloads</h4><p class="tl-note">View design proofs and download final print files.</p></li>
        </ol>
        <div class="form-actions"><a class="btn btn-o" href="access-activate.html">Start activation</a></div>
      </div>
    </div>

    <div class="panel" style="margin-top:20px;max-width:640px">
      <h2>Request an access code</h2>
      <p class="sub">Lost the code? Enter your order number or the email registered with the school and we'll resend it.</p>
      <form id="req-code" class="form-grid" novalidate>
        <div class="field full">
          <label for="req-id">Order number or registered email <span class="req">*</span></label>
          <input id="req-id" placeholder="EDU-00000000 or parent@example.com">
          <span class="err-msg">Enter an order number or email</span>
        </div>
        <div class="form-actions full">
          <button class="btn btn-p" type="submit">Send code</button>
        </div>
      </form>
      <div class="banner ok" id="req-ok" hidden style="margin-top:16px">
        <span class="b-ico" aria-hidden="true">✓</span>
        <div><h4>Code sent (mock)</h4><p>If this order or email exists, an access code has been sent. Check your messages.</p></div>
      </div>
      <p class="hint" style="margin-top:12px">Prototype only — no message is actually sent.</p>
    </div>
  </div>
</section>
"""

render("access.html",
       title="Parent / student access — EdumID",
       desc="Use your school's access code to view proofs, downloads and the status of your managed order.",
       canon="access.html", body=body, robots="noindex,nofollow",
       cta=("partners.html", "Partner with us"))

# ---------------------------------------------------------- PP-21 access-activate
body = """
<section class="section">
  <div class="wrap" style="max-width:760px">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> › <a href="access.html">Access</a> › Activate</nav>
    <h1 style="font-size:clamp(28px,4vw,42px);font-weight:800;letter-spacing:-1px">Activate your account</h1>
    <p class="muted" style="max-width:640px;margin-top:10px;font-size:16.5px">Turn your school's access code into a personal account — then sign in any time to see proofs and downloads.</p>

    <ol class="stepper" aria-label="Activation steps">
      <li class="cur"><b>1</b> Access code</li>
      <li><b>2</b> Verify</li>
      <li><b>3</b> Set password</li>
    </ol>

    <form class="panel" data-activate novalidate>
      <h2>Enter your details</h2>
      <p class="sub">All fields marked <span class="req">*</span> are required.</p>
      <div class="form-grid">
        <div class="field full">
          <label for="act-code">Access code <span class="req">*</span></label>
          <input id="act-code" data-act-code class="code-in" maxlength="8" placeholder="e.g. EDU4K9QZ">
          <span class="err-msg">Enter the 8-character code</span>
        </div>
        <div class="field full">
          <label for="act-name">Your name <span class="req">*</span></label>
          <input id="act-name" data-act-name autocomplete="name" placeholder="Full name">
          <span class="err-msg">Enter your name</span>
        </div>
      </div>

      <h3 style="margin:24px 0 6px">Verify it's you</h3>
      <p class="hint">We sent a 6-digit code to the mobile number on the order. Demo code: <b>123456</b></p>
      <div data-otp-wrap>
        <div class="otp-row" data-otp role="group" aria-label="One-time verification code">
          <input inputmode="numeric" autocomplete="one-time-code" aria-label="Digit 1">
          <input inputmode="numeric" aria-label="Digit 2">
          <input inputmode="numeric" aria-label="Digit 3">
          <input inputmode="numeric" aria-label="Digit 4">
          <input inputmode="numeric" aria-label="Digit 5">
          <input inputmode="numeric" aria-label="Digit 6">
        </div>
        <div class="otp-meta">
          <button type="button" class="link" data-resend>Resend code</button>
          <span class="otp-timer" data-timer>Resend in 30s</span>
        </div>
        <div class="form-actions"><button type="button" class="btn btn-o" data-otp-next="account.html">Verify</button></div>
      </div>

      <h3 style="margin:24px 0 6px">Create your password</h3>
      <div class="form-grid">
        <div class="field">
          <label for="act-pass">Create password <span class="req">*</span></label>
          <input id="act-pass" data-act-pass type="password" autocomplete="new-password">
          <span class="hint">Minimum 8 characters, with an uppercase letter and a number.</span>
          <span class="err-msg">Minimum 8 characters, with an uppercase letter and a number</span>
        </div>
        <div class="field">
          <label for="act-pass2">Confirm password <span class="req">*</span></label>
          <input id="act-pass2" data-act-pass2 type="password" autocomplete="new-password">
          <span class="err-msg">Passwords do not match</span>
        </div>
        <div class="form-actions full">
          <button class="btn btn-p" type="submit">Activate</button>
        </div>
      </div>
    </form>

    <div class="banner ok" hidden>
      <span class="b-ico" aria-hidden="true">✓</span>
      <div><h4>Account activated</h4><p>You're all set — redirecting you to your account.</p></div>
    </div>
    <p class="hint" style="margin-top:14px">Prototype only — no account is created and the OTP demo code is always 123456.</p>
  </div>
</section>
"""

render("access-activate.html",
       title="Activate your account — EdumID",
       desc="Activate your EdumID access with your school's code, verify with an OTP and set a password.",
       canon="access-activate.html", body=body, robots="noindex,nofollow",
       cta=("partners.html", "Partner with us"))

# ------------------------------------------------------------------ PP-22 partners
body = """
<section class="section">
  <div class="wrap">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> › Partners</nav>
    <h1 style="font-size:clamp(28px,4vw,42px);font-weight:800;letter-spacing:-1px">Partner with EdumID</h1>
    <p class="muted" style="max-width:720px;margin-top:10px;font-size:16.5px">We build the front door that schools order through — our partners are the print and delivery muscle behind it. Apply once, and get matched with steady, well-specified school orders.</p>

    <div class="sec-head" style="margin:52px auto 28px;text-align:left;max-width:none">
      <span class="eyebrow">Who we partner with</span>
      <h2>Two kinds of partner</h2>
    </div>
    <div class="benefit-grid">
      <div class="benefit">
        <div class="aud-ico" aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 9V4h12v5"/><rect x="3" y="9" width="18" height="8" rx="1.5"/><path d="M6 17v3M18 17v3"/></svg></div>
        <h3>Print partners</h3>
        <p>Digital and offset presses producing ID cards, certificates, marksheets, diaries, lanyards and yearbooks to our templates.</p>
      </div>
      <div class="benefit">
        <div class="aud-ico" style="background:color-mix(in srgb,var(--tertiary) 16%,transparent);color:var(--tertiary)" aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7z"/><circle cx="7" cy="18" r="1.6"/><circle cx="17" cy="18" r="1.6"/></svg></div>
        <h3>Logistics partners</h3>
        <p>Courier and last-mile networks moving finished orders from press to school gate, with scan-based tracking.</p>
      </div>
    </div>

    <div class="sec-head" style="margin:52px auto 28px;text-align:left;max-width:none">
      <span class="eyebrow">Why partner with us</span>
      <h2>What you get</h2>
    </div>
    <div class="benefit-grid">
      <div class="benefit">
        <div class="aud-ico" aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h4"/></svg></div>
        <h3>Steady school orders</h3>
        <p>Repeat academic-season volume from hundreds of schools, specced to our templates and SLAs.</p>
      </div>
      <div class="benefit">
        <div class="aud-ico" aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="9" cy="8" r="3.2"/><path d="M3 20a6 6 0 0 1 12 0"/><path d="M16 5a3 3 0 0 1 0 6M18 20a6 6 0 0 0-3-5"/></svg></div>
        <h3>Managed coordination</h3>
        <p>We handle artwork, proofs, approvals and school questions — you get a clean production-ready brief.</p>
      </div>
      <div class="benefit">
        <div class="aud-ico" aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/></svg></div>
        <h3>Timely payments</h3>
        <p>Agreed payment terms against each milestone, with a single consolidated invoice each cycle.</p>
      </div>
    </div>

    <div class="sec-head" style="margin:52px auto 28px;text-align:left;max-width:none">
      <span class="eyebrow">How onboarding works</span>
      <h2>From application to go-live</h2>
    </div>
    <ol class="stepper">
      <li class="done"><b>1</b> Apply</li>
      <li class="done"><b>2</b> Review</li>
      <li class="cur"><b>3</b> Verification</li>
      <li><b>4</b> Agreement</li>
      <li><b>5</b> Go live</li>
    </ol>
    <div class="panel">
      <ol class="tl">
        <li class="done"><span class="tl-dot"></span><h4>Apply online</h4><p class="tl-note">Tell us about your business, capacity and contact — takes about 10 minutes.</p></li>
        <li class="done"><span class="tl-dot"></span><h4>Application review</h4><p class="tl-note">Our partnerships team screens capability, capacity and coverage.</p></li>
        <li class="cur"><span class="tl-dot"></span><h4>Verification</h4><p class="tl-note">A short call, sample checks and document / GSTIN verification.</p></li>
        <li><span class="tl-dot"></span><h4>Agreement</h4><p class="tl-note">Sign the partner agreement and confirm pricing and SLAs.</p></li>
        <li><span class="tl-dot"></span><h4>Go live</h4><p class="tl-note">You're added to the partner pool and start receiving matched orders.</p></li>
      </ol>
    </div>

    <div class="cta-band" style="text-align:left">
      <h2>Ready to print for schools?</h2>
      <div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:22px">
        <a class="btn btn-p" href="partners-apply.html">Apply as a vendor</a>
        <a class="btn btn-o" href="partners-status.html">Check application status</a>
      </div>
    </div>
  </div>
</section>
"""

render("partners.html",
       title="Partner with EdumID — Print &amp; logistics partners",
       desc="EdumID partners with print and logistics companies to deliver school orders. See benefits and how onboarding works.",
       canon="partners.html", body=body,
       cta=("partners-apply.html", "Apply as a vendor"))
# ----------------------------------------------------------- PP-23 partners-apply
body = """
<section class="section">
  <div class="wrap" style="max-width:820px">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> › <a href="partners.html">Partners</a> › Apply</nav>
    <h1 style="font-size:clamp(28px,4vw,42px);font-weight:800;letter-spacing:-1px">Vendor application</h1>
    <p class="muted" style="max-width:640px;margin-top:10px;font-size:16.5px">Tell us about your business and capability. It takes about 10 minutes and you can check your status any time afterwards.</p>

    <ol class="stepper" aria-label="Application steps">
      <li class="cur"><b>1</b> Business</li>
      <li><b>2</b> Capabilities</li>
      <li><b>3</b> Contact</li>
      <li><b>4</b> Review</li>
    </ol>

    <div class="banner warn" style="margin-bottom:20px">
      <span class="b-ico" aria-hidden="true">!</span>
      <div><h4>Prototype form</h4><p>Nothing is submitted or stored — on continue you'll see a mock application reference.</p></div>
    </div>

    <form data-wizard novalidate>
      <div class="panel" data-step>
        <h2>Business details</h2>
        <p class="sub">Your registered business and where you operate.</p>
        <div class="form-grid">
          <div class="field full">
            <label for="biz-name">Business name <span class="req">*</span></label>
            <input id="biz-name" placeholder="Registered trading name">
            <span class="err-msg">Enter your business name</span>
          </div>
          <div class="field full" style="margin-bottom:4px"><span style="font-weight:600;font-size:.92rem">Vendor type <span class="req">*</span></span>
            <div class="radio-cards" style="margin-top:8px">
              <label class="radio-card"><input type="radio" name="vendortype" value="main" checked><span><h4>Main Vendor</h4><p>Primary supplier fulfilling orders directly.</p></span></label>
              <label class="radio-card"><input type="radio" name="vendortype" value="sub"><span><h4>Sub Vendor</h4><p>Works under a main vendor / referral code.</p></span></label>
            </div>
          </div>
          <div class="field">
            <label for="biz-type">Category <span class="req">*</span></label>
            <select id="biz-type">
              <option value="">Select type</option>
              <option>Print partner</option>
              <option>Logistics partner</option>
              <option>Both</option>
            </select>
            <span class="err-msg">Select a partner type</span>
          </div>
          <div class="field">
            <label for="biz-gst">GSTIN</label>
            <input id="biz-gst" placeholder="e.g. 29ABCDE1234F1Z5">
            <span class="hint">Optional at application; needed before go-live.</span>
          </div>
          <div class="field">
            <label for="biz-years">Years in operation</label>
            <input id="biz-years" type="number" min="0" placeholder="e.g. 7">
          </div>
          <div class="field">
            <label for="biz-city">City <span class="req">*</span></label>
            <input id="biz-city" placeholder="e.g. Coimbatore">
            <span class="err-msg">Enter your city</span>
          </div>
          <div class="field">
            <label for="biz-state">State <span class="req">*</span></label>
            <input id="biz-state" placeholder="e.g. Tamil Nadu">
            <span class="err-msg">Enter your state</span>
          </div>
        </div>
      </div>

      <div class="panel" data-step hidden>
        <h2>Capabilities</h2>
        <p class="sub">What you can produce or deliver, and how much.</p>
        <div class="field full" style="margin-bottom:16px">
          <span style="font-weight:600;font-size:.92rem">Products / services offered</span>
          <div class="consent"><input type="checkbox" id="cap-id"><label for="cap-id" style="font-weight:400">ID cards &amp; lanyards</label></div>
          <div class="consent"><input type="checkbox" id="cap-cert"><label for="cap-cert" style="font-weight:400">Certificates &amp; marksheets</label></div>
          <div class="consent"><input type="checkbox" id="cap-dairy"><label for="cap-dairy" style="font-weight:400">Diaries &amp; planners</label></div>
          <div class="consent"><input type="checkbox" id="cap-year"><label for="cap-year" style="font-weight:400">Yearbooks</label></div>
          <div class="consent"><input type="checkbox" id="cap-ship"><label for="cap-ship" style="font-weight:400">Delivery / logistics</label></div>
        </div>
        <div class="form-grid">
          <div class="field">
            <label for="cap-cap">Capacity per month</label>
            <input id="cap-cap" type="number" min="0" placeholder="e.g. 50000 (units)">
            <span class="hint">Approximate peak monthly output.</span>
          </div>
          <div class="field">
            <label for="cap-mach">Machinery notes</label>
            <input id="cap-mach" placeholder="Presses, binding, finishing…">
          </div>
        </div>
        <div class="field full" style="margin-top:8px">
          <span class="hint" style="font-weight:600">Upload company profile / samples</span>
          <div class="file-up" tabindex="0" role="button" aria-label="Upload company profile or samples">
            <strong>Click to choose files</strong>
            <span>PDF profile or JPG / PNG samples · up to 10 MB each</span>
          </div>
          <input type="file" class="sr-only" aria-label="Upload company profile or samples">
        </div>
      </div>

      <div class="panel" data-step hidden>
        <h2>Contact</h2>
        <p class="sub">Who we'll speak with about orders and payments.</p>
        <div class="form-grid">
          <div class="field">
            <label for="ct-name">Name <span class="req">*</span></label>
            <input id="ct-name" autocomplete="name" placeholder="Full name">
            <span class="err-msg">Enter a contact name</span>
          </div>
          <div class="field">
            <label for="ct-desig">Designation</label>
            <input id="ct-desig" placeholder="e.g. Operations Manager">
          </div>
          <div class="field">
            <label for="ct-email">Email <span class="req">*</span></label>
            <input id="ct-email" type="email" autocomplete="email" placeholder="you@company.com">
            <span class="err-msg">Enter a valid email</span>
          </div>
          <div class="field">
            <label for="ct-phone">Phone</label>
            <input id="ct-phone" type="tel" autocomplete="tel" placeholder="+91 …">
          </div>
        </div>
      </div>

      <div class="panel" data-step hidden>
        <h2>Review &amp; submit</h2>
        <p class="sub">Check your details, accept the terms, and submit your application.</p>
        <div class="form-grid">
          <div class="field"><span class="hint" style="font-weight:600">Business</span><span>Business name, type, city &amp; state as entered.</span></div>
          <div class="field"><span class="hint" style="font-weight:600">Capabilities</span><span>Products, capacity and uploads as entered.</span></div>
          <div class="field"><span class="hint" style="font-weight:600">Contact</span><span>Name, email and phone as entered.</span></div>
        </div>
        <div class="consent" style="margin-top:20px">
          <input type="checkbox" id="wiz-consent" required>
          <label for="wiz-consent">I agree to the <a href="legal-terms.html">Terms &amp; Conditions</a> and <a href="legal-privacy.html">Privacy Policy</a> <span class="req">*</span></label>
        </div>
      </div>

      <div class="form-actions">
        <button class="btn btn-o" type="button" data-wiz-back hidden>Back</button>
        <button class="btn btn-p" type="button" data-wiz-next>Continue</button>
      </div>
    </form>
    <p class="hint" style="margin-top:14px">Already applied? <a href="partners-status.html" style="color:var(--primary)">Check application status</a>.</p>
  </div>
</section>
"""

render("partners-apply.html",
       title="Vendor application — EdumID",
       desc="Apply to become an EdumID print or logistics partner. Four-step application with business, capability and contact details.",
       canon="partners-apply.html", body=body, robots="noindex,nofollow",
       cta=("partners.html", "Partner with us"))

# ---------------------------------------------------------- PP-24 partners-status
body = """
<section class="section">
  <div class="wrap" style="max-width:760px">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> › <a href="partners.html">Partners</a> › Application status</nav>
    <h1 style="font-size:clamp(28px,4vw,42px);font-weight:800;letter-spacing:-1px">Check application status</h1>
    <p class="muted" style="max-width:620px;margin-top:10px;font-size:16.5px">Enter the application reference we gave you when you applied, or we'll use your most recent application on this device.</p>

    <div data-app-status>
      <div class="panel" id="lookup" data-app-lookup>
        <h2>Find your application</h2>
        <p class="sub">References look like <b>VND-000000</b>.</p>
        <form class="form-grid" data-app-form novalidate>
          <div class="field">
            <label for="app-code">Application reference <span class="req">*</span></label>
            <input id="app-code" data-app-code class="code-in" placeholder="VND-000000">
            <span class="err-msg">Enter your reference</span>
          </div>
          <div class="form-actions" style="align-items:flex-end">
            <button class="btn btn-p" type="submit">Check status</button>
          </div>
        </form>
      </div>

      <div data-app-result hidden>
        <div class="banner ok">
          <span class="b-ico" aria-hidden="true">✓</span>
          <div><h4>Application found</h4><p>Reference <b data-app-code-out>VND-000000</b> — here's where things stand.</p></div>
        </div>
        <ol class="tl" data-app-tl aria-label="Application progress" style="margin-top:22px"></ol>
        <p class="hint">Prototype only — stages are mock sample data and don't reflect a real application.</p>
      </div>
    </div>

    <div class="panel" style="margin-top:24px">
      <h2>What each stage means</h2>
      <ul class="legal" style="max-width:none">
        <li><b>Received</b> — we have your application and it's queued for screening.</li>
        <li><b>Under review</b> — our partnerships team is checking capability and coverage.</li>
        <li><b>Verification</b> — a short call plus document and GSTIN checks.</li>
        <li><b>Agreement</b> — pricing and SLAs confirmed, agreement out for signature.</li>
        <li><b>Live</b> — you're in the partner pool and receiving matched orders.</li>
      </ul>
      <div class="form-actions"><a class="btn btn-o" href="partners-apply.html">Submit a new application</a></div>
    </div>
  </div>
</section>
"""

render("partners-status.html",
       title="Vendor application status — EdumID",
       desc="Check the status of your EdumID partner application with your application reference.",
       canon="partners-status.html", body=body, robots="noindex,nofollow",
       cta=("partners.html", "Partner with us"))
# ----------------------------------------------------------------- PP-27 help
body = """
<section class="section">
  <div class="wrap">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> › Help centre</nav>
    <h1 style="font-size:clamp(28px,4vw,42px);font-weight:800;letter-spacing:-1px">Help centre</h1>
    <p class="muted" style="max-width:700px;margin-top:10px;font-size:16.5px">Answers to the questions schools, parents and partners ask most. Search below or browse by category.</p>

    <div class="field" style="max-width:520px;margin-top:22px">
      <label class="sr-only" for="help-q">Search help articles</label>
      <input id="help-q" data-help-search type="search" placeholder="Search help — e.g. proof, tracking, OTP…" autocomplete="off">
    </div>

    <div class="help-layout" style="margin-top:30px">
      <nav class="help-nav" aria-label="Help categories">
        <h3>Categories</h3>
        <a href="#getting-started">Getting started</a>
        <a href="#ordering">Ordering &amp; payment</a>
        <a href="#school-program">School program</a>
        <a href="#vendor-program">Vendor program</a>
        <a href="#tracking">Tracking &amp; delivery</a>
        <a href="#account">Account &amp; access</a>
        <a href="#support">Support &amp; contact</a>
      </nav>

      <div>
        <h2 id="getting-started" class="eyebrow" style="text-transform:none;letter-spacing:0;font-size:1.15rem;margin-bottom:14px">Getting started</h2>
        <details class="acc">
          <summary>How do I place an order?</summary>
          <div class="acc-body">Pick a product, configure quantity, material and finishing to see live pricing, then design it in the browser designer and check out. You can order as a guest — no account needed. <a href="products.html">Browse products</a>.</div>
        </details>
        <details class="acc">
          <summary>Do I need an account to order?</summary>
          <div class="acc-body">No. Guest checkout is supported for one-off orders. An account lets you re-order, keep artwork and track everything in one place.</div>
        </details>

        <h2 id="ordering" class="eyebrow" style="text-transform:none;letter-spacing:0;font-size:1.15rem;margin:30px 0 14px">Ordering &amp; payment</h2>
        <details class="acc">
          <summary>How does live pricing work?</summary>
          <div class="acc-body">The price calculator updates your total as you change quantity, material, finishing and add-ons — no waiting for a quote. The final total, including tax and shipping, is confirmed at checkout.</div>
        </details>
        <details class="acc">
          <summary>What payment methods are accepted?</summary>
          <div class="acc-body">UPI, cards, net banking and cash on delivery are supported through a secure payment gateway. Prototype note: payments are simulated and no card details are collected.</div>
        </details>

        <h2 id="school-program" class="eyebrow" style="text-transform:none;letter-spacing:0;font-size:1.15rem;margin:30px 0 14px">School program</h2>
        <details class="acc">
          <summary>How does managed ordering work for schools?</summary>
          <div class="acc-body">The school collects student data, we verify it, and you approve a design proof before anything is printed. Parents and students then use an access code to view proofs and downloads. <a href="schools.html">Learn about the school program</a>.</div>
        </details>
        <details class="acc">
          <summary>How do I approve a design proof?</summary>
          <div class="acc-body">You'll get a link to your proof when it's ready. Review it, then approve or request changes. Printing starts only after approval — approved proofs are treated as final artwork.</div>
        </details>

        <h2 id="vendor-program" class="eyebrow" style="text-transform:none;letter-spacing:0;font-size:1.15rem;margin:30px 0 14px">Vendor program</h2>
        <details class="acc">
          <summary>How do I become a vendor or partner?</summary>
          <div class="acc-body">We partner with print and logistics companies. Apply online with your business and capability details, then go through review, verification and agreement. <a href="partners-apply.html">Apply as a vendor</a>.</div>
        </details>

        <h2 id="tracking" class="eyebrow" style="text-transform:none;letter-spacing:0;font-size:1.15rem;margin:30px 0 14px">Tracking &amp; delivery</h2>
        <details class="acc">
          <summary>How do I track my order?</summary>
          <div class="acc-body">Enter your order number on the tracking page to see production and shipping stages, from confirmation through printing, quality check and delivery. <a href="track.html">Track an order</a>.</div>
        </details>
        <details class="acc">
          <summary>How long does delivery take?</summary>
          <div class="acc-body">Production typically takes 3–5 working days after proof approval, plus shipping time to your location. Pan-India delivery is available.</div>
        </details>

        <h2 id="account" class="eyebrow" style="text-transform:none;letter-spacing:0;font-size:1.15rem;margin:30px 0 14px">Account &amp; access</h2>
        <details class="acc">
          <summary>What is an access code and where do I get one?</summary>
          <div class="acc-body">If your school used managed ordering, you receive an 8-character access code instead of placing the order yourself. It's sent by the school, and lets you view proofs and downloads. <a href="access.html">Use an access code</a>.</div>
        </details>
        <details class="acc">
          <summary>How does OTP sign-in work?</summary>
          <div class="acc-body">We send a 6-digit one-time code to your registered mobile. Enter it to verify it's you. In this prototype the demo code is always <b>123456</b>.</div>
        </details>

        <h2 id="support" class="eyebrow" style="text-transform:none;letter-spacing:0;font-size:1.15rem;margin:30px 0 14px">Support &amp; contact</h2>
        <details class="acc">
          <summary>What is your refund policy?</summary>
          <div class="acc-body">Orders with an approved proof are custom-made and non-refundable. Production defects are replaced at no cost, and orders can be cancelled any time before the proof is approved. <a href="legal-refund.html">Read the full refund policy</a>.</div>
        </details>
        <details class="acc">
          <summary>Still stuck — how do I reach a human?</summary>
          <div class="acc-body">Raise a support ticket and we'll get back to you within 24 hours, or use the contact page for email, phone and WhatsApp. <a href="support.html">Raise a ticket</a> · <a href="contact.html">Contact us</a>.</div>
        </details>

        <div class="result-empty" data-help-empty hidden>No articles match your search. Try a different word, or <a href="support.html" style="color:var(--primary)">raise a ticket</a>.</div>
      </div>
    </div>

    <div class="panel" style="margin-top:30px;max-width:none">
      <h2>Still need help?</h2>
      <p class="sub">Can't find your answer? Raise a ticket and we'll respond within 24 hours.</p>
      <div class="form-actions">
        <a class="btn btn-p" href="support.html">Raise a ticket</a>
        <a class="btn btn-o" href="contact.html">Contact us</a>
        <a class="btn btn-o" href="updates.html">See announcements</a>
      </div>
    </div>
  </div>
</section>
"""

render("help.html",
       title="Help centre — EdumID",
       desc="Search help articles on ordering, live pricing, proof approval, tracking, access codes, OTP sign-in and refunds.",
       canon="help.html", body=body, active="help.html",
       cta=("partners.html", "Partner with us"))

# -------------------------------------------------------------- PP-28 updates
body = """
<section class="section">
  <div class="wrap" style="max-width:860px">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> › Updates</nav>
    <h1 style="font-size:clamp(28px,4vw,42px);font-weight:800;letter-spacing:-1px">Updates</h1>
    <p class="muted" style="max-width:680px;margin-top:10px;font-size:16.5px">New products, offers and maintenance windows — all in one place. Sample announcements for this prototype.</p>

    <div class="chips" role="tablist" aria-label="Filter updates" style="margin-top:22px">
      <button class="chip on" type="button" data-filter="all">All</button>
      <button class="chip" type="button" data-filter="product">Product</button>
      <button class="chip" type="button" data-filter="offers">Offers</button>
      <button class="chip" type="button" data-filter="maint">Maintenance</button>
    </div>

    <article class="update-card" data-cat="product" style="margin-top:26px">
      <div class="update-meta"><time datetime="2026-11-18">18 Nov 2026</time><span class="tag">Product</span></div>
      <h2 style="font-size:1.3rem;margin:0 0 8px">New diaries &amp; planners line</h2>
      <p class="muted">Hard-bound and soft-cover planners from ₹96 with your school branding on every page. Two new cover materials and a matching planner insert are live in the designer.</p>
    </article>

    <article class="update-card" data-cat="offers">
      <div class="update-meta"><time datetime="2026-11-10">10 Nov 2026</time><span class="tag">Offers</span></div>
      <h2 style="font-size:1.3rem;margin:0 0 8px">Yearbook pre-order — save up to 18%</h2>
      <p class="muted">Lock in next year's memory book early and save up to 18% on pre-orders placed this term. Discount applies automatically in the price calculator.</p>
    </article>

    <article class="update-card" data-cat="maint">
      <div class="update-meta"><time datetime="2026-11-05">5 Nov 2026</time><span class="tag tag.maint">Maintenance</span></div>
      <h2 style="font-size:1.3rem;margin:0 0 8px">Scheduled maintenance window</h2>
      <p class="muted">On Sunday 23 Nov, 2:00–4:00 am IST, ordering and tracking will be briefly unavailable for scheduled maintenance. Design proofs already approved are unaffected.</p>
    </article>

    <article class="update-card" data-cat="product">
      <div class="update-meta"><time datetime="2026-10-28">28 Oct 2026</time><span class="tag">Product</span></div>
      <h2 style="font-size:1.3rem;margin:0 0 8px">Help centre refresh</h2>
      <p class="muted">We reorganised the help centre into seven categories with search, covering ordering, the school program, the vendor program, tracking and account access. <a href="help.html" style="color:var(--primary)">Take a look</a>.</p>
    </article>

    <p class="hint" style="margin-top:24px">Prototype note — these announcements are mock sample content for demonstration only.</p>
  </div>
</section>
"""

render("updates.html",
       title="Updates &amp; announcements — EdumID",
       desc="New products, offers and maintenance windows from EdumID. Sample announcements for this prototype.",
       canon="updates.html", body=body,
       cta=("partners.html", "Partner with us"))

# -------------------------------------------------------------- PP-29 support
body = """
<section class="section">
  <div class="wrap" style="max-width:820px">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> › Support</nav>
    <h1 style="font-size:clamp(28px,4vw,42px);font-weight:800;letter-spacing:-1px">Support</h1>
    <p class="muted" style="max-width:680px;margin-top:10px;font-size:16.5px">Raise a ticket and our team will get back to you within 24 hours. Include your order number if it's about a specific order.</p>

    <form class="panel" data-support novalidate>
      <h2>Raise a ticket</h2>
      <p class="sub">Fields marked <span class="req">*</span> are required.</p>
      <div class="form-grid">
        <div class="field">
          <label for="sup-order">Order number</label>
          <input id="sup-order" data-sup-order placeholder="EDU-00000000">
          <span class="hint">Optional, but helps us find your order fast.</span>
        </div>
        <div class="field">
          <label for="sup-topic">Topic <span class="req">*</span></label>
          <select id="sup-topic">
            <option value="">Select a topic</option>
            <option>Order</option>
            <option>Delivery</option>
            <option>Proof</option>
            <option>Access</option>
            <option>Refund</option>
            <option>Other</option>
          </select>
          <span class="err-msg">Select a topic</span>
        </div>
        <div class="field">
          <label for="sup-email">Email <span class="req">*</span></label>
          <input id="sup-email" type="email" autocomplete="email" placeholder="you@example.com">
          <span class="err-msg">Enter a valid email</span>
        </div>
        <div class="field">
          <label for="sup-phone">Phone</label>
          <input id="sup-phone" type="tel" autocomplete="tel" placeholder="+91 …">
        </div>
        <div class="field full">
          <label for="sup-desc">Describe the issue <span class="req">*</span></label>
          <textarea id="sup-desc" placeholder="What happened, and what would help?"></textarea>
          <span class="err-msg">Tell us about the issue</span>
        </div>
        <div class="field full">
          <span class="hint" style="font-weight:600">Attach a file</span>
          <div class="file-up" tabindex="0" role="button" aria-label="Attach a file">
            <strong>Click to choose a file</strong>
            <span>Photo, PDF or artwork · up to 10 MB</span>
          </div>
          <input type="file" class="sr-only" aria-label="Attach a file">
        </div>
        <div class="form-actions full">
          <button class="btn btn-p" type="submit">Raise ticket</button>
        </div>
      </div>
    </form>

    <div class="banner ok" data-ticket-out hidden>
      <span class="b-ico" aria-hidden="true">✓</span>
      <div>
        <h4>Ticket created</h4>
        <p>Your ticket number is <b data-ticket-id>TKT-000000</b>. We respond within 24 hours — check your email for updates.</p>
      </div>
    </div>

    <div class="panel" style="margin-top:20px">
      <h2>Prefer self-help?</h2>
      <p class="sub">These might solve it faster than a ticket.</p>
      <ul class="legal" style="max-width:none">
        <li><a href="help.html">Help centre</a> — ordering, proofs, OTP, access codes and refunds.</li>
        <li><a href="track.html">Track your order</a> — see production and delivery stages.</li>
        <li><a href="contact.html">Contact us</a> — email, phone, WhatsApp and office hours.</li>
      </ul>
    </div>
    <p class="hint">Prototype only — no ticket is stored or emailed.</p>
  </div>
</section>
"""

render("support.html",
       title="Support — raise a ticket — EdumID",
       desc="Raise a support ticket with EdumID. We respond within 24 hours. Includes self-help links.",
       canon="support.html", body=body, robots="noindex,nofollow",
       cta=("partners.html", "Partner with us"))
# ---------------------------------------------------------- PP-30 legal-privacy
body = """
<section class="section">
  <div class="wrap">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> › Privacy Policy</nav>
    <h1 style="font-size:clamp(28px,4vw,42px);font-weight:800;letter-spacing:-1px">Privacy Policy</h1>
    <div class="banner warn" style="margin-top:18px">
      <span class="b-ico" aria-hidden="true">!</span>
      <div><h4>Prototype</h4><p>Sample legal text for a design prototype — not legal advice. Have it reviewed by qualified counsel before use.</p></div>
    </div>
    <div class="legal">
      <p class="updated">Last updated: Nov 2026</p>
      <p>This policy explains how <b>[ Legal entity name ]</b> ("EdumID", "we", "us") collects, uses and protects personal information when you use shop.edumid.example.</p>

      <div class="toc">
        <h3 style="margin:0 0 6px">Contents</h3>
        <a href="#p-collect">1. Information we collect</a>
        <a href="#p-use">2. How we use information</a>
        <a href="#p-school">3. School &amp; student data handling</a>
        <a href="#p-share">4. Sharing with partners</a>
        <a href="#p-retention">5. Retention</a>
        <a href="#p-rights">6. Your rights</a>
        <a href="#p-contact">7. Contact</a>
      </div>

      <h2 id="p-collect">1. Information we collect</h2>
      <p>We collect information you provide directly and information collected automatically:</p>
      <ul>
        <li><b>Order details</b> — name, email, phone, billing and delivery address.</li>
        <li><b>School &amp; student details</b> — names, class, section and photos or data supplied for ID cards, marksheets and yearbooks.</li>
        <li><b>Artwork</b> — files, logos and photos you upload to the designer.</li>
        <li><b>Technical data</b> — device type, browser, pages viewed and cookie identifiers.</li>
      </ul>

      <h2 id="p-use">2. How we use information</h2>
      <p>We use your information to produce and deliver your order, provide proofs and tracking, respond to support requests, process payments, improve the service, and meet legal obligations. We do not sell personal information.</p>

      <h2 id="p-school">3. School &amp; student data handling</h2>
      <p>Where a school places a managed order, the school is the data controller and we act as a processor. Student data is used only to produce the ordered items, is accessible only to the school and to the staff and partners who need it to fulfil the order, and is never used for marketing. Schools are responsible for obtaining any consent required from parents or guardians.</p>

      <h2 id="p-share">4. Sharing with partners</h2>
      <p>To produce and deliver your order we share the minimum necessary data with our print and logistics partners and our payment processor. Each partner is bound by confidentiality and data-protection terms and may use the data only to perform the service.</p>

      <h2 id="p-retention">5. Retention</h2>
      <p>We keep order and account information for as long as needed to provide the service and meet legal and tax requirements. Artwork and student data used for printing are retained for a limited period after dispatch and then deleted, unless the school asks us to keep them for re-orders.</p>

      <h2 id="p-rights">6. Your rights</h2>
      <p>You may request access to, correction of, or deletion of your personal information, and may withdraw consent for optional processing. Schools may request deletion of student data after fulfilment. We may need to verify your identity before acting on a request.</p>

      <h2 id="p-contact">7. Contact</h2>
      <p>Privacy questions and requests: <b>[ privacy contact email ]</b> · <b>[ Legal entity name ]</b>, <b>[ registered address ]</b>, GSTIN <b>[ ]</b>.</p>

      <p class="updated">Last updated: Nov 2026 · <a href="legal-cookies.html" style="color:var(--primary)">Cookies &amp; preferences</a></p>
    </div>
  </div>
</section>
"""

render("legal-privacy.html",
       title="Privacy Policy — EdumID",
       desc="How EdumID collects, uses and protects personal and school data, including student data handling and retention.",
       canon="legal-privacy.html", body=body, active="",
       cta=("partners.html", "Partner with us"))

# ----------------------------------------------------------- PP-30 legal-terms
body = """
<section class="section">
  <div class="wrap">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> › Terms &amp; Conditions</nav>
    <h1 style="font-size:clamp(28px,4vw,42px);font-weight:800;letter-spacing:-1px">Terms &amp; Conditions</h1>
    <div class="banner warn" style="margin-top:18px">
      <span class="b-ico" aria-hidden="true">!</span>
      <div><h4>Prototype</h4><p>Sample legal text for a design prototype — not legal advice. Have it reviewed by qualified counsel before use.</p></div>
    </div>
    <div class="legal">
      <p class="updated">Last updated: Nov 2026</p>
      <p>These terms govern orders placed with <b>[ Legal entity name ]</b> ("EdumID") through shop.edumid.example. By placing an order you accept them.</p>

      <div class="toc">
        <h3 style="margin:0 0 6px">Contents</h3>
        <a href="#t-orders">1. Orders</a>
        <a href="#t-pricing">2. Pricing &amp; payment</a>
        <a href="#t-proof">3. Design proofs &amp; approval</a>
        <a href="#t-ip">4. Artwork &amp; intellectual property</a>
        <a href="#t-delivery">5. Delivery</a>
        <a href="#t-liability">6. Liability</a>
        <a href="#t-law">7. Governing law</a>
      </div>

      <h2 id="t-orders">1. Orders</h2>
      <p>An order is an offer to buy. We accept it when we confirm it, usually by email with an order number. We may decline or cancel an order (with a full refund) if artwork is unlawful or infringes rights, or if an item is unavailable.</p>

      <h2 id="t-pricing">2. Pricing &amp; payment</h2>
      <p>Prices shown in the calculator are live estimates based on your configuration and are confirmed at checkout, including tax and shipping. Prices may change; the price shown at the time you pay is the price that applies. Payment is taken through our payment processor.</p>

      <h2 id="t-proof">3. Design proofs &amp; approval</h2>
      <p>For managed and custom orders we provide a design proof before printing. You must review the proof for names, spelling, photos and layout. Once you approve a proof it is treated as final artwork and we are not liable for errors contained in the approved proof.</p>

      <h2 id="t-ip">4. Artwork &amp; intellectual property</h2>
      <p>You confirm you own, or are licensed to use, all artwork, logos, photos and data you upload. You grant us a limited licence to use them to produce your order. Templates and design elements we provide remain our property or that of our licensors and may not be resold.</p>

      <h2 id="t-delivery">5. Delivery</h2>
      <p>Estimated production and delivery times are indicative and not guaranteed. Risk passes to you on delivery to the address provided. If an order arrives damaged or short, contact us within 7 days so we can arrange a replacement.</p>

      <h2 id="t-liability">6. Liability</h2>
      <p>To the extent permitted by law our liability for any order is limited to the amount paid for that order. We are not liable for indirect or consequential losses.</p>

      <h2 id="t-law">7. Governing law</h2>
      <p>These terms are governed by the laws of India, with exclusive jurisdiction in the courts at <b>[ city ]</b>.</p>

      <p class="updated">Last updated: Nov 2026 · <a href="legal-refund.html" style="color:var(--primary)">Refund &amp; Cancellation</a></p>
    </div>
  </div>
</section>
"""

render("legal-terms.html",
       title="Terms &amp; Conditions — EdumID",
       desc="EdumID terms covering orders, pricing, proof approval, artwork IP, delivery and liability. Sample prototype text.",
       canon="legal-terms.html", body=body,
       cta=("partners.html", "Partner with us"))
# ---------------------------------------------------------- PP-30 legal-refund
body = """
<section class="section">
  <div class="wrap">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> › Refund &amp; Cancellation</nav>
    <h1 style="font-size:clamp(28px,4vw,42px);font-weight:800;letter-spacing:-1px">Refund &amp; Cancellation</h1>
    <div class="banner warn" style="margin-top:18px">
      <span class="b-ico" aria-hidden="true">!</span>
      <div><h4>Prototype</h4><p>Sample legal text for a design prototype — not legal advice. Have it reviewed by qualified counsel before use.</p></div>
    </div>
    <div class="legal">
      <p class="updated">Last updated: Nov 2026</p>
      <p>Because our products are custom-made to your approved design, our refund and cancellation terms differ from off-the-shelf goods. These terms apply to orders placed with <b>[ Legal entity name ]</b> ("EdumID").</p>

      <div class="toc">
        <h3 style="margin:0 0 6px">Contents</h3>
        <a href="#r-cancel">1. Cancellation before proof approval</a>
        <a href="#r-approved">2. Orders with an approved proof</a>
        <a href="#r-defects">3. Production defects</a>
        <a href="#r-damage">4. Damage or shortfall in transit</a>
        <a href="#r-process">5. How refunds are processed</a>
        <a href="#r-contact">6. Contact</a>
      </div>

      <h2 id="r-cancel">1. Cancellation before proof approval</h2>
      <p>You may cancel an order at any time before you approve the design proof. We will refund the amount paid, less any cost already incurred for bespoke artwork or materials you specifically requested.</p>

      <h2 id="r-approved">2. Orders with an approved proof</h2>
      <p>Once you approve a proof, production begins and the order is custom-made to your specification. Approved orders are <b>non-refundable</b> and cannot be cancelled, unless we agree otherwise in writing. Please review names, spelling, photos and quantities carefully before approving.</p>

      <h2 id="r-defects">3. Production defects</h2>
      <p>If an order is printed incorrectly against the approved proof — for example wrong colour, material or a print defect caused by our production — we will reprint and replace the affected items at no cost, or refund the order at your request. Claims must be raised within 7 days of delivery with photographs of the issue.</p>

      <h2 id="r-damage">4. Damage or shortfall in transit</h2>
      <p>If items arrive damaged or the quantity is short, contact us within 7 days. We will arrange a reprint or replacement for the missing or damaged items.</p>

      <h2 id="r-process">5. How refunds are processed</h2>
      <p>Approved refunds are returned to the original payment method, typically within 7–10 working days depending on your bank. Shipping charges are refunded only where the order is our error.</p>

      <h2 id="r-contact">6. Contact</h2>
      <p>To cancel an order or raise a refund request, <a href="support.html" style="color:var(--primary)">raise a support ticket</a> with your order number, or contact <b>[ Legal entity name ]</b>, <b>[ registered address ]</b>, GSTIN <b>[ ]</b>.</p>

      <p class="updated">Last updated: Nov 2026 · <a href="legal-terms.html" style="color:var(--primary)">Terms &amp; Conditions</a></p>
    </div>
  </div>
</section>
"""

render("legal-refund.html",
       title="Refund &amp; Cancellation — EdumID",
       desc="EdumID refund and cancellation policy: cancellation before proof approval, proof-approved orders, production defects and refunds.",
       canon="legal-refund.html", body=body,
       cta=("partners.html", "Partner with us"))

# ---------------------------------------------------------- PP-30 legal-cookies
body = """
<section class="section">
  <div class="wrap">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> › Cookies &amp; preferences</nav>
    <h1 style="font-size:clamp(28px,4vw,42px);font-weight:800;letter-spacing:-1px">Cookies &amp; preferences</h1>
    <div class="banner warn" style="margin-top:18px">
      <span class="b-ico" aria-hidden="true">!</span>
      <div><h4>Prototype</h4><p>Sample legal text for a design prototype — not legal advice. Have it reviewed by qualified counsel before use.</p></div>
    </div>
    <div class="legal">
      <p class="updated">Last updated: Nov 2026</p>
      <p>We use cookies and similar technologies on shop.edumid.example. You can manage non-essential cookies at any time.</p>

      <div class="toc">
        <h3 style="margin:0 0 6px">Contents</h3>
        <a href="#c-what">1. What cookies are</a>
        <a href="#c-strictly">2. Strictly necessary</a>
        <a href="#c-prefs">3. Preferences</a>
        <a href="#c-analytics">4. Analytics &amp; marketing</a>
        <a href="#c-consent">5. Consent &amp; managing cookies</a>
      </div>

      <h2 id="c-what">1. What cookies are</h2>
      <p>Cookies are small text files stored on your device by your browser. They let a site remember your actions and preferences between visits.</p>

      <h2 id="c-strictly">2. Strictly necessary cookies</h2>
      <p>These are required for the site to function — keeping your cart and session, applying security controls and processing checkout. They cannot be switched off in our systems.</p>

      <h2 id="c-prefs">3. Preference cookies</h2>
      <p>These remember choices you make, such as theme (light or dark), language and dismissed announcements, so we can show the site the way you prefer.</p>

      <h2 id="c-analytics">4. Analytics &amp; marketing cookies</h2>
      <p>These help us understand how the site is used (for example Google Analytics 4) and measure campaigns (for example a Facebook Pixel). They are set only with your consent and are disabled until you opt in.</p>

      <h2 id="c-consent">5. Consent &amp; managing cookies</h2>
      <p>On your first visit we ask for consent for analytics and marketing cookies. You can change your choice later from the link below or in your browser settings. Blocking strictly necessary cookies may prevent ordering.</p>
      <div class="form-actions"><button class="btn btn-o" type="button" data-cookie-prefs>Manage cookie preferences</button></div>

      <p class="updated">Last updated: Nov 2026 · <a href="legal-privacy.html" style="color:var(--primary)">Privacy Policy</a></p>
    </div>
  </div>
</section>
"""

render("legal-cookies.html",
       title="Cookies &amp; preferences — EdumID",
       desc="How EdumID uses cookies — strictly necessary, preferences, and consent-gated analytics and marketing — and how to manage them.",
       canon="legal-cookies.html", body=body,
       cta=("partners.html", "Partner with us"))

# ------------------------------------------------------------------- 404.html
body = """
<section class="section">
  <div class="wrap">
    <div class="err-wrap">
      <div class="err-code">404</div>
      <h1 style="font-size:clamp(26px,3.4vw,38px);font-weight:800;letter-spacing:-1px;margin:8px 0 12px">Page not found</h1>
      <p>The page you're looking for doesn't exist, or the link is out of date. Let's get you back on track.</p>
      <div class="err-actions">
        <a class="btn btn-p" href="index.html">Go home</a>
        <a class="btn btn-o" href="products.html">Browse products</a>
        <a class="btn btn-o" href="contact.html">Contact support</a>
      </div>
      <h3 style="margin:34px 0 4px;font-size:1rem">Popular links</h3>
      <div class="search-suggest">
        <a href="products.html">All products</a>
        <a href="track.html">Track an order</a>
        <a href="schools.html">For schools</a>
        <a href="partners.html">For vendors</a>
        <a href="access.html">Parent / student access</a>
        <a href="help.html">Help centre</a>
        <a href="support.html">Support ticket</a>
        <a href="account.html">My account</a>
      </div>
    </div>
  </div>
</section>
"""

render("404.html",
       title="Page not found (404) — EdumID",
       desc="This page could not be found. Head back home or browse the EdumID catalogue.",
       canon="404.html", body=body, robots="noindex,nofollow",
       cta=("partners.html", "Partner with us"))

# ---------------------------------------------------------------- error.html
body = """
<section class="section">
  <div class="wrap">
    <div class="err-wrap">
      <div class="err-code">Oops</div>
      <h1 style="font-size:clamp(26px,3.4vw,38px);font-weight:800;letter-spacing:-1px;margin:8px 0 12px">Something went wrong</h1>
      <p>We hit an unexpected error (500) on our side. It's not you — please try again in a moment. If it keeps happening, contact support and we'll take a look.</p>
      <div class="err-actions">
        <a class="btn btn-p" href="index.html">Go home</a>
        <a class="btn btn-o" href="products.html">Browse products</a>
        <a class="btn btn-o" href="contact.html">Contact support</a>
      </div>
      <h3 style="margin:34px 0 4px;font-size:1rem">Popular links</h3>
      <div class="search-suggest">
        <a href="track.html">Track an order</a>
        <a href="account.html">My account</a>
        <a href="cart.html">Your cart</a>
        <a href="schools.html">For schools</a>
        <a href="partners.html">For vendors</a>
        <a href="help.html">Help centre</a>
        <a href="support.html">Support ticket</a>
        <a href="updates.html">Service updates</a>
      </div>
      <p class="hint" style="margin-top:26px">Prototype error page — shown for demonstration only.</p>
    </div>
  </div>
</section>
"""

render("error.html",
       title="Something went wrong — EdumID",
       desc="An unexpected server error occurred. Please try again or contact EdumID support.",
       canon="error.html", body=body, robots="noindex,nofollow",
       cta=("partners.html", "Partner with us"))
print("ALL DONE")
