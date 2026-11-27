# -*- coding: utf-8 -*-
"""Build PP-16..PP-19 sign-in / application / account pages via _shell.render."""
from _shell import render

OTP_HINT = '<p class="hint">Demo one-time code is always <b>123456</b>.</p>'

# ------------------------------------------------- PP-16 sign-in hub (role routing)
body = """
<section class="section">
  <div class="wrap" style="max-width:860px">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> › Sign in</nav>
    <h1 style="font-size:clamp(28px,4vw,42px);font-weight:800;letter-spacing:-1px">Sign in</h1>
    <p class="muted" style="max-width:640px;margin-top:10px;font-size:16.5px">Choose how you use EdumID. We'll send a one-time code to verify it's you — no password to remember.</p>
    <div class="banner warn" style="margin-top:20px"><span class="b-ico" aria-hidden="true">!</span><div><h4>Prototype</h4><p>Role routing and OTP are simulated. Pick a role, continue, then use code <b>123456</b>.</p></div></div>

    <div class="role-grid" style="margin-top:26px">
      <div class="role-card" data-role="customer" tabindex="0" role="button" aria-pressed="false">
        <div class="aud-ico" aria-hidden="true"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="8" r="4"/><path d="M5 20a7 7 0 0 1 14 0"/></svg></div>
        <h3>Customer</h3>
        <p>I'm a parent, student or individual buying ID cards, certificates and more.</p>
      </div>
      <div class="role-card" data-role="school" tabindex="0" role="button" aria-pressed="false">
        <div class="aud-ico" style="background:color-mix(in srgb,var(--tertiary) 16%,transparent);color:var(--tertiary)" aria-hidden="true"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 9l9-5 9 5-9 5-9-5z"/><path d="M7 11v5c0 1 10 1 10 0v-5"/></svg></div>
        <h3>School</h3>
        <p>I represent a school, trust or coaching centre placing a managed order.</p>
      </div>
      <div class="role-card" data-role="vendor" tabindex="0" role="button" aria-pressed="false">
        <div class="aud-ico" style="background:color-mix(in srgb,var(--warn) 18%,transparent);color:var(--warn)" aria-hidden="true"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7z"/><circle cx="7" cy="18" r="1.6"/><circle cx="17" cy="18" r="1.6"/></svg></div>
        <h3>Vendor</h3>
        <p>I'm a print or logistics partner fulfilling EdumID orders.</p>
      </div>
    </div>
    <p class="hint" data-role-hint style="margin-top:16px;min-height:1.4em">Select a role to continue.</p>
    <div class="form-actions"><button class="btn btn-p" type="button" data-role-cont>Continue</button></div>
    <p class="hint" style="margin-top:18px">New here? <a href="schools-apply.html" style="color:var(--primary)">Apply as a school</a> or <a href="partners-apply.html" style="color:var(--primary)">apply as a vendor</a>.</p>
  </div>
</section>
"""
render("login.html", title="Sign in — EdumID", desc="Sign in to EdumID as a customer, school or vendor partner with a one-time code.",
       canon="login.html", body=body, robots="noindex,nofollow", cta=("schools.html", "Apply as a school"))

# --------------------------------------------- PP-17 authentication (3 variants)
def auth_page(fname, role_label, ident_label, ident_ph, ident_type, canon_title, desc, back_hint):
    b = f"""
<section class="section">
  <div class="wrap" style="max-width:620px">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> › <a href="login.html">Sign in</a> › {role_label}</nav>
    <h1 style="font-size:clamp(28px,4vw,42px);font-weight:800;letter-spacing:-1px">{role_label} sign in</h1>
    <p class="muted" style="max-width:560px;margin-top:10px;font-size:16.5px">Enter your registered {ident_label.lower()} and we'll send a one-time code.</p>
    <div class="panel" style="margin-top:24px">
      <div class="form-grid">
        <div class="field full">
          <label for="ident">{ident_label} <span class="req">*</span></label>
          <input id="ident" type="{ident_type}" placeholder="{ident_ph}" autocomplete="{ident_type}">
          <span class="err-msg">Enter your {ident_label.lower()}</span>
        </div>
        <div class="form-actions full"><button class="btn btn-p" type="button" id="send-otp">Send code</button></div>
      </div>
      <div data-otp-wrap hidden style="margin-top:24px">
        <h3 style="margin:0 0 6px">Verify it's you</h3>
        {OTP_HINT}
        <div class="otp-row" data-otp role="group" aria-label="One-time verification code">
          <input inputmode="numeric" autocomplete="one-time-code" aria-label="Digit 1"><input inputmode="numeric" aria-label="Digit 2"><input inputmode="numeric" aria-label="Digit 3"><input inputmode="numeric" aria-label="Digit 4"><input inputmode="numeric" aria-label="Digit 5"><input inputmode="numeric" aria-label="Digit 6">
        </div>
        <div class="otp-meta"><button type="button" class="link" data-resend>Resend code</button><span class="otp-timer" data-timer>Resend in 30s</span></div>
        <div class="form-actions"><button type="button" class="btn btn-p" data-otp-next="route">Verify &amp; continue</button></div>
      </div>
    </div>
    <p class="hint" style="margin-top:18px">Not you? <a href="login.html" style="color:var(--primary)">Switch role</a>. {back_hint}</p>
  </div>
</section>
<script>document.addEventListener('DOMContentLoaded',function(){{var s=document.getElementById('send-otp'),w=document.querySelector('[data-otp-wrap]');if(s&&w)s.addEventListener('click',function(){{if(!document.getElementById('ident').value.trim()){{document.getElementById('ident').closest('.field').classList.add('invalid');return;}}w.hidden=false;w.scrollIntoView({{behavior:'smooth',block:'center'}});}});}});</script>
"""
    render(fname, title=f"{fname.replace('.html','').replace('-',' ').title()} — EdumID", desc=desc, canon=fname, body=b,
           robots="noindex,nofollow", cta=("schools.html", "Apply as a school"))

auth_page("account-login.html", "Customer", "Email or mobile", "you@example.com or +91 …", "text",
          "account-login.html", "Customer sign in to EdumID with an email or mobile one-time code.",
          "")
auth_page("login-school.html", "School", "Registered email", "school@example.edu.in", "email",
          "login-school.html", "School sign in to EdumID with a registered email one-time code.",
          "Need to apply? <a href='schools-apply.html' style='color:var(--primary)'>School application</a>.")
auth_page("login-vendor.html", "Vendor", "Registered email", "you@company.com", "email",
          "login-vendor.html", "Vendor partner sign in to EdumID with a registered email one-time code.",
          "Need to apply? <a href='partners-apply.html' style='color:var(--primary)'>Vendor application</a>.")

# --------------------------------------------- PP-04 schools-apply (wizard PF-2)
body = """
<section class="section">
  <div class="wrap" style="max-width:820px">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> › <a href="schools.html">For schools</a> › Apply</nav>
    <h1 style="font-size:clamp(28px,4vw,42px);font-weight:800;letter-spacing:-1px">School application</h1>
    <p class="muted" style="max-width:640px;margin-top:10px;font-size:16.5px">Tell us about your school and what you need. Takes about 10 minutes — you can check your status any time afterwards.</p>
    <ol class="stepper" aria-label="Application steps"><li class="cur"><b>1</b> School</li><li><b>2</b> Contact</li><li><b>3</b> Verify</li><li><b>4</b> Requirements</li><li><b>5</b> Review</li></ol>
    <div class="banner warn" style="margin-bottom:20px"><span class="b-ico" aria-hidden="true">!</span><div><h4>Prototype form</h4><p>Nothing is submitted — on submit you'll get a mock application reference.</p></div></div>
    <form data-wizard novalidate>
      <div class="panel" data-step>
        <h2>School details</h2><p class="sub">Your institution and where it is.</p>
        <div class="form-grid">
          <div class="field full"><label for="sc-name">School / organization name <span class="req">*</span></label><input id="sc-name" placeholder="e.g. Sunrise Public School"><span class="err-msg">Enter the school name</span></div>
          <div class="field"><label for="sc-type">Type <span class="req">*</span></label><select id="sc-type"><option value="">Select type</option><option>School</option><option>Trust</option><option>Coaching centre</option><option>Other</option></select><span class="err-msg">Select a type</span></div>
          <div class="field"><label for="sc-board">Board</label><select id="sc-board"><option value="">Select board</option><option>CBSE</option><option>ICSE / CISCE</option><option>State board</option><option>Other</option></select></div>
          <div class="field"><label for="sc-udise">UDISE+ code</label><input id="sc-udise" inputmode="numeric" placeholder="11 digits (optional)"><span class="hint">Optional — 11 digits when provided.</span></div>
          <div class="field full"><label for="sc-addr">Address <span class="req">*</span></label><input id="sc-addr" placeholder="Street, area"><span class="err-msg">Enter the address</span></div>
          <div class="field"><label for="sc-city">City <span class="req">*</span></label><input id="sc-city" placeholder="e.g. Pune"><span class="err-msg">Enter the city</span></div>
          <div class="field"><label for="sc-state">State <span class="req">*</span></label><input id="sc-state" placeholder="e.g. Maharashtra"><span class="err-msg">Enter the state</span></div>
          <div class="field"><label for="sc-pin">PIN code</label><input id="sc-pin" inputmode="numeric" placeholder="6 digits"></div>
        </div>
      </div>
      <div class="panel" data-step hidden>
        <h2>Contact person</h2><p class="sub">Who we'll coordinate with.</p>
        <div class="form-grid">
          <div class="field"><label for="sc-cname">Contact name <span class="req">*</span></label><input id="sc-cname" autocomplete="name" placeholder="Full name"><span class="err-msg">Enter a contact name</span></div>
          <div class="field"><label for="sc-desig">Designation</label><input id="sc-desig" placeholder="e.g. Academic Coordinator"></div>
          <div class="field"><label for="sc-email">Email <span class="req">*</span></label><input id="sc-email" type="email" autocomplete="email" placeholder="school@example.edu.in"><span class="err-msg">Enter a valid email</span></div>
          <div class="field"><label for="sc-phone">Phone <span class="req">*</span></label><input id="sc-phone" type="tel" autocomplete="tel" placeholder="+91 …"><span class="err-msg">Enter a phone number</span></div>
        </div>
      </div>
      <div class="panel" data-step hidden>
        <h2>Verify your mobile</h2><p class="sub">We verify the contact number with a one-time code before continuing.</p>
        <div class="form-grid">
          <div class="field full"><label for="sc-otp-phone">Mobile <span class="req">*</span></label><input id="sc-otp-phone" type="tel" value="" placeholder="+91 …"><span class="hint">10 digits starting 6–9. Demo OTP: <b>123456</b></span><span class="err-msg">Enter a valid mobile</span></div>
        </div>
        <div data-otp-wrap hidden style="margin-top:16px">
          <div class="otp-row" data-otp role="group" aria-label="One-time verification code"><input inputmode="numeric" aria-label="Digit 1"><input inputmode="numeric" aria-label="Digit 2"><input inputmode="numeric" aria-label="Digit 3"><input inputmode="numeric" aria-label="Digit 4"><input inputmode="numeric" aria-label="Digit 5"><input inputmode="numeric" aria-label="Digit 6"></div>
          <div class="otp-meta"><button type="button" class="link" data-resend>Resend code</button><span class="otp-timer" data-timer>Resend in 30s</span></div>
        </div>
        <div class="form-actions" style="margin-top:14px"><button type="button" class="btn btn-o" id="sc-send-otp">Send code</button></div>
      </div>
      <div class="panel" data-step hidden>
        <h2>Requirements</h2><p class="sub">What you'd like to order and roughly how many.</p>
        <div class="field full" style="margin-bottom:16px"><span style="font-weight:600;font-size:.92rem">Cards needed for <span class="req">*</span></span>
          <div class="consent"><input type="checkbox" id="cf-stu" checked><label for="cf-stu" style="font-weight:400">Students</label></div>
          <div class="consent"><input type="checkbox" id="cf-tea"><label for="cf-tea" style="font-weight:400">Teachers</label></div>
          <div class="consent"><input type="checkbox" id="cf-sta"><label for="cf-sta" style="font-weight:400">Staff</label></div>
          <div class="consent"><input type="checkbox" id="cf-dri"><label for="cf-dri" style="font-weight:400">Drivers</label></div>
          <div class="consent"><input type="checkbox" id="cf-oth"><label for="cf-oth" style="font-weight:400">Other</label></div>
        </div>
        <div class="form-grid">
          <div class="field"><label for="sc-vcode">Vendor code</label><input id="sc-vcode" placeholder="If you have a partner code"><span class="hint">Optional — invalid codes don't block submission.</span></div>
          <div class="field"><label for="sc-heard">How did you hear about us</label><select id="sc-heard"><option value="">Select</option><option>Referral</option><option>Search</option><option>Social</option><option>Event</option><option>Other</option></select></div>
          <div class="field"><label for="sc-students">Approx. students</label><input id="sc-students" type="number" min="1" max="20000" placeholder="e.g. 1200"></div>
          <div class="field"><label for="sc-need">Needed by</label><input id="sc-need" type="date"></div>
        </div>
        <div class="field full" style="margin-top:8px"><span class="hint" style="font-weight:600">Upload logo / data template</span>
          <div class="file-up" tabindex="0" role="button" aria-label="Upload logo or data template"><strong>Click to choose files</strong><span>Logo (PNG/SVG) or student data template (XLSX/CSV) · up to 10 MB</span></div>
          <input type="file" class="sr-only" aria-label="Upload logo or data template"></div>
        <div class="field full" style="margin-top:12px"><label for="sc-notes">Notes</label><textarea id="sc-notes" maxlength="500" placeholder="Anything else we should know? (max 500 characters)"></textarea></div>
      </div>
      <div class="panel" data-step hidden>
        <h2>Review &amp; submit</h2><p class="sub">Check your details and accept the terms.</p>
        <div class="form-grid">
          <div class="field"><span class="hint" style="font-weight:600">School</span><span>Name, type, board and address as entered.</span></div>
          <div class="field"><span class="hint" style="font-weight:600">Contact</span><span>Name, email and phone as entered.</span></div>
          <div class="field"><span class="hint" style="font-weight:600">Requirements</span><span>Products, quantity and uploads as entered.</span></div>
        </div>
        <div class="consent" style="margin-top:20px"><input type="checkbox" id="sc-consent" required><label for="sc-consent">I agree to the <a href="legal-terms.html">Terms &amp; Conditions</a> and <a href="legal-privacy.html">Privacy Policy</a> <span class="req">*</span></label></div>
      </div>
      <div class="form-actions"><button class="btn btn-o" type="button" data-wiz-back hidden>Back</button><button class="btn btn-p" type="button" data-wiz-next>Continue</button></div>
    </form>
    <p class="hint" style="margin-top:14px">Already applied? <a href="schools-status.html" style="color:var(--primary)">Check application status</a>.</p>
  </div>
</section>
<script>document.addEventListener('DOMContentLoaded',function(){var s=document.getElementById('sc-send-otp'),w=document.querySelector('[data-otp-wrap]');if(s&&w)s.addEventListener('click',function(){var p=document.getElementById('sc-otp-phone');if(!p.value.trim()){p.closest('.field').classList.add('invalid');return;}p.closest('.field').classList.remove('invalid');w.hidden=false;w.scrollIntoView({behavior:'smooth',block:'center'});});});</script>
"""
render("schools-apply.html", title="School application — EdumID", desc="Apply for managed school printing — ID cards, certificates and more. Four-step application.",
       canon="schools-apply.html", body=body, robots="noindex,nofollow", active="schools.html", cta=("schools.html", "For schools"))

# --------------------------------------------- PP-05 schools-status
body = """
<section class="section">
  <div class="wrap" style="max-width:760px">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> › <a href="schools.html">For schools</a> › Application status</nav>
    <h1 style="font-size:clamp(28px,4vw,42px);font-weight:800;letter-spacing:-1px">Check application status</h1>
    <p class="muted" style="max-width:620px;margin-top:10px;font-size:16.5px">Enter the reference we gave you when you applied, or we'll use your most recent application on this device.</p>
    <div data-app-status>
      <div class="panel" data-app-lookup>
        <h2>Find your application</h2><p class="sub">References look like <b>SCH-000000</b>.</p>
        <form class="form-grid" data-app-form novalidate>
          <div class="field"><label for="app-code">Application reference <span class="req">*</span></label><input id="app-code" data-app-code class="code-in" placeholder="SCH-000000"><span class="err-msg">Enter your reference</span></div>
          <div class="form-actions" style="align-items:flex-end"><button class="btn btn-p" type="submit">Check status</button></div>
        </form>
      </div>
      <div data-app-result hidden>
        <div class="banner ok"><span class="b-ico" aria-hidden="true">✓</span><div><h4>Application found</h4><p>Reference <b data-app-code-out>SCH-000000</b> — here's where things stand.</p></div></div>
        <ol class="tl" data-app-tl aria-label="Application progress" style="margin-top:22px"></ol>
        <p class="hint">Prototype only — stages are mock sample data.</p>
      </div>
    </div>
    <div class="panel" style="margin-top:24px">
      <h2>What each stage means</h2>
      <ul class="legal" style="max-width:none">
        <li><b>Received</b> — we have your application and it's queued.</li>
        <li><b>Under review</b> — our schools team is checking requirements.</li>
        <li><b>Verification call</b> — a short call to confirm details and timelines.</li>
        <li><b>Proof approval</b> — you review and approve the design proof.</li>
        <li><b>Order placed</b> — approved and moved into production.</li>
      </ul>
      <div class="form-actions"><a class="btn btn-o" href="schools-apply.html">Submit a new application</a></div>
    </div>
  </div>
</section>
"""
render("schools-status.html", title="School application status — EdumID", desc="Check the status of your EdumID school application with your application reference.",
       canon="schools-status.html", body=body, robots="noindex,nofollow", active="schools.html", cta=("schools.html", "For schools"))

# --------------------------------------------- PP-18 account
body = """
<section class="section">
  <div class="wrap">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> › My account</nav>
    <h1 style="font-size:clamp(28px,4vw,42px);font-weight:800;letter-spacing:-1px">My account</h1>
    <div class="account-layout" style="margin-top:24px">
      <aside class="acct-nav" aria-label="Account menu">
        <div class="acct-user"><span class="acct-avatar" aria-hidden="true">A</span><span><b>Aarav Sharma</b><br><span class="muted" style="font-size:.85rem">aarav@example.com</span></span></div>
        <a href="account.html" class="on">My account</a>
        <a href="account-orders.html">My orders</a>
        <a href="access.html">Parent / student access</a>
        <a href="support.html">Support</a>
        <a href="login.html">Sign out</a>
      </aside>
      <div>
        <div class="panel">
          <h2>Profile</h2><p class="sub">Your details. Prototype — editing is simulated.</p>
          <div class="form-grid">
            <div class="field"><span class="hint" style="font-weight:600">Name</span><span>Aarav Sharma</span></div>
            <div class="field"><span class="hint" style="font-weight:600">Email</span><span>aarav@example.com</span></div>
            <div class="field"><span class="hint" style="font-weight:600">Mobile</span><span>+91 98••• •••••</span></div>
            <div class="field"><span class="hint" style="font-weight:600">Role</span><span>Customer</span></div>
          </div>
          <div class="form-actions"><button class="btn btn-o" type="button">Edit profile</button></div>
        </div>
        <div class="panel">
          <h2>Quick links</h2>
          <ul class="legal" style="max-width:none">
            <li><a href="account-orders.html">My orders</a> — re-order, track and download invoices.</li>
            <li><a href="track.html">Track an order</a> — live production and delivery stages.</li>
            <li><a href="access.html">Parent / student access</a> — use a school access code.</li>
            <li><a href="support.html">Support</a> — raise a ticket, we reply within 24 hours.</li>
          </ul>
        </div>
        <div class="panel">
          <h2>Recent order</h2><p class="sub">A sample order for demonstration.</p>
          <div class="order-card" style="margin:0">
            <div class="oc-head"><span class="oc-id">EDU-00000000</span><span class="oc-status">In production</span></div>
            <div class="oc-items">School ID Card — PVC × 250</div>
            <div class="oc-foot"><span class="oc-total">₹6,250</span><span style="display:flex;gap:8px"><a class="btn btn-o btn-sm" href="track.html?id=EDU-00000000">Track</a><a class="btn btn-o btn-sm" href="account-orders.html">All orders</a></span></div>
          </div>
        </div>
      </div>
    </div>
  </div>
</section>
"""
render("account.html", title="My account — EdumID", desc="Manage your EdumID profile, orders, access codes and support tickets.",
       canon="account.html", body=body, robots="noindex,nofollow", cta=("schools.html", "Apply as a school"))

# --------------------------------------------- PP-19 account-orders
body = """
<section class="section">
  <div class="wrap">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> › <a href="account.html">My account</a> › My orders</nav>
    <h1 style="font-size:clamp(28px,4vw,42px);font-weight:800;letter-spacing:-1px">My orders</h1>
    <p class="muted" style="max-width:640px;margin-top:10px;font-size:16.5px">All your EdumID orders in one place — track progress, download invoices or re-order. Orders you place in this demo appear here.</p>
    <div id="orders" data-orders style="margin-top:24px"></div>
    <div class="panel" style="margin-top:20px"><p class="sub" style="margin:0">No orders yet? <a href="products.html" style="color:var(--primary)">Browse products</a> and place a sample order to see it here.</p></div>
  </div>
</section>
"""
render("account-orders.html", title="My orders — EdumID", desc="View your EdumID orders, track progress and re-order.",
       canon="account-orders.html", body=body, robots="noindex,nofollow", cta=("schools.html", "Apply as a school"))
print("AUTH/ACCOUNT PAGES DONE")
