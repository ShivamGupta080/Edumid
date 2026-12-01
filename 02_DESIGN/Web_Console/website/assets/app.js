/* app.js — EdumID Public Portal spec v1.0 flows.
   Interactive prototype logic: cart, checkout, payment (mock), tracking,
   OTP verification, role routing, applications, support, access activation.
   All data is client-side mock; no network calls. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  // ---------- tiny store ----------
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem('edumid.' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('edumid.' + k, JSON.stringify(v)); } catch (e) { } }
  };

  function money(n) { return '₹' + Number(n).toLocaleString('en-IN'); }
  function qs(name) { return new URLSearchParams(location.search).get(name); }

  // ---------- cart (shared with site.js data-cart API) ----------
  var Cart = {
    items: store.get('cart', []),
    save: function () { store.set('cart', this.items); renderCount(); },
    add: function (item) {
      var ex = this.items.find(function (i) { return i.sku === item.sku; });
      if (ex) { ex.qty += item.qty; } else { this.items.push(item); }
      this.save(); toast(item.name + ' added to cart');
    },
    update: function (sku, qty) {
      var it = this.items.find(function (i) { return i.sku === sku; });
      if (it) { it.qty = Math.max(1, qty); this.save(); }
    },
    remove: function (sku) { this.items = this.items.filter(function (i) { return i.sku !== sku; }); this.save(); },
    subtotal: function () { return this.items.reduce(function (s, i) { return s + i.price * i.qty; }, 0); },
    count: function () { return this.items.reduce(function (s, i) { return s + i.qty; }, 0); }
  };
  function renderCount() {
    var c = Cart.count();
    $$('[data-cart-count]').forEach(function (el) {
      el.hidden = c === 0; el.textContent = c;
    });
  }
  window.ECART = Cart;

  function toast(msg) {
    var t = document.createElement('div');
    t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function () { t.classList.add('show'); }, 10);
    setTimeout(function () { t.classList.remove('show'); setTimeout(function () { t.remove(); }, 300); }, 2400);
  }

  // ---------- CART PAGE (PP-10) ----------
  function initCartPage() {
    var list = $('[data-cart-list]'); if (!list) return;
    function render() {
      if (!Cart.items.length) {
        $('.cart-layout').hidden = true;
        $('.cart-empty').hidden = false; return;
      }
      list.innerHTML = Cart.items.map(function (i) {
        return '<div class="cart-item" data-sku="' + i.sku + '">' +
          '<div class="cart-thumb"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 9h7M7 13h10"/></svg></div>' +
          '<div class="cart-info"><h3>' + i.name + '</h3><div class="attrs">' + (i.attrs || '') + '</div>' +
          '<div class="qty"><button data-q="-1" aria-label="Decrease">−</button><input type="number" min="1" value="' + i.qty + '" data-qty aria-label="Quantity"><button data-q="1" aria-label="Increase">+</button></div></div>' +
          '<div class="cart-price"><div class="line-total">' + money(i.price * i.qty) + '</div><button class="link" data-remove style="margin-top:8px">Remove</button></div></div>';
      }).join('');
      var sub = Cart.subtotal();
      var ship = sub >= 999 ? 0 : 79;
      $('[data-sub]').textContent = money(sub);
      $('[data-ship]').textContent = ship === 0 ? 'FREE' : money(ship);
      if (ship === 0) $('[data-ship]').classList.add('free');
      $('[data-total]').textContent = money(sub + ship);
      list.querySelectorAll('[data-q]').forEach(function (b) {
        b.onclick = function () {
          var sku = b.closest('.cart-item').dataset.sku;
          var it = Cart.items.find(function (x) { return x.sku === sku; });
          Cart.update(sku, it.qty + Number(b.dataset.q)); render();
        };
      });
      list.querySelectorAll('[data-qty]').forEach(function (inp) {
        inp.onchange = function () { Cart.update(inp.closest('.cart-item').dataset.sku, Number(inp.value) || 1); render(); };
      });
      list.querySelectorAll('[data-remove]').forEach(function (b) {
        b.onclick = function () { Cart.remove(b.closest('.cart-item').dataset.sku); render(); };
      });
    }
    render();
    var gb = $('[data-gift]'); if (gb) gb.onchange = function () { $('.gift-msg').hidden = !gb.checked; };
  }

  // ---------- CHECKOUT (PP-11) ----------
  function initCheckout() {
    var form = $('[data-checkout]'); if (!form) return;
    var sub = Cart.subtotal();
    if (!sub) { location.href = 'cart.html'; return; }
    var ship = sub >= 999 ? 0 : 79, tax = Math.round(sub * 0.18);
    $('[data-co-sub]').textContent = money(sub);
    $('[data-co-ship]').textContent = ship ? money(ship) : 'FREE';
    $('[data-co-tax]').textContent = money(tax);
    $('[data-co-total]').textContent = money(sub + ship + tax);
    // shipping -> payment gate
    var payBtn = $('[data-to-pay]');
    function check() { return $$('[data-addr] [required]').every(function (i) { return i.value.trim(); }); }
    // customer type (PF-5) + billing-differs toggle
    var bs = document.getElementById('co-billsame'), bw = document.getElementById('co-billing');
    if (bs && bw) bs.addEventListener('change', function () { bw.hidden = bs.checked; });
    if (payBtn) payBtn.onclick = function (e) {
      e.preventDefault();
      if (!check()) { toast('Please complete delivery details'); $('[data-addr]').scrollIntoView({ behavior: 'smooth' }); return; }
      $('[data-step-addr]').hidden = true; $('[data-step-pay]').hidden = false;
      stepTo(2);
    };
    initPayment();
  }
  // ---------- PAYMENT (PP-12) — bound on payment.html (and after checkout gate) ----------
  function initPayment() {
    $$('input[name=pay]').forEach(function (r) {
      r.addEventListener('change', function () {
        $$('.radio-card', $('[data-methods]')).forEach(function (c) { c.classList.toggle('on', c.contains(r) && !r.disabled); });
        $$('[data-sheet]').forEach(function (s) { s.hidden = true; });
        var sheet = $('[data-sheet-' + r.value + ']'); if (sheet) sheet.hidden = false;
      });
    });
    var payNow = $('[data-pay-now]');
    if (!payNow) return;
    payNow.onclick = function (e) {
      e.preventDefault();
      var m = ($('input[name=pay]:checked') || {}).value;
      if (!m) { toast('Choose a payment method'); return; }
      payNow.disabled = true; payNow.textContent = 'Processing…';
      setTimeout(function () {
        var id = 'EDU-' + Date.now().toString().slice(-8);
        var ord = { id: id, items: Cart.items, total: Cart.subtotal(), method: m, date: new Date().toISOString() };
        var orders = store.get('orders', []); orders.unshift(ord); store.set('orders', orders);
        Cart.items = []; Cart.save();
        location.href = 'confirmation.html?id=' + id;
      }, 1400);
    };
  }
  function stepTo(n) {
    $$('.stepper li').forEach(function (li, i) {
      li.classList.toggle('done', i + 1 < n); li.classList.toggle('cur', i + 1 === n);
    });
  }

  // ---------- CONFIRMATION (PP-13) — REAL order, no fabricated data ----------
  function renderNoOrder() {
    var el = $('[data-confirm]'); if (!el) return;
    el.innerHTML = '<div class="confirm-wrap"><div class="banner warn"><span class="b-ico">!</span><div><h4>No order to show</h4><p>We couldn\u2019t find a recent order here. Place one from <a href="checkout.html" style="color:var(--primary)">checkout</a>, or track an existing order from <a href="track.html" style="color:var(--primary)">Track order</a>.</p></div></div></div>';
  }
  function initConfirm() {
    var el = $('[data-confirm]'); if (!el) return;
    var ref = qs('ref') || qs('id');
    var last = null;
    try { last = JSON.parse(sessionStorage.getItem('edumid.lastOrder') || 'null'); } catch (e) {}
    // Prefer the real order just created (sessionStorage), else fetch by ref.
    if (last && last.public_ref) { if (window.EDUM_RENDER_CONFIRM) window.EDUM_RENDER_CONFIRM(last); return; }
    if (ref && window.EDUM_GET_ORDER) {
      $('[data-oid]').textContent = 'Loading…';
      window.EDUM_GET_ORDER(ref).then(function (d) { if (window.EDUM_RENDER_CONFIRM) window.EDUM_RENDER_CONFIRM(d); })
        .catch(function () { renderNoOrder(); });
      return;
    }
    renderNoOrder();
  }

  // ---------- TRACK (PP-14/15) ----------
  var TRACK_STAGES = [
    ['Order confirmed', 'done'], ['Payment received', 'done'], ['Pre-production / design proof', 'cur'],
    ['Printing', ''], ['Quality check & packing', ''], ['Shipped', ''], ['Out for delivery', ''], ['Delivered', '']
  ];
  function initTrack() {
    // Real tracking (GET /public/track/:ref) is wired by site.js — the mock
    // lookup below is only a last-resort fallback when site.js isn't present.
    if (window.EDUM_TRACK) return;
    var form = $('[data-track-form]'); if (!form) return;
    form.onsubmit = function (e) {
      e.preventDefault();
      var q = $('[data-track-q]').value.trim();
      if (!q) return;
      var ord = store.get('orders', []).find(function (o) { return o.id.toUpperCase() === q.toUpperCase(); });
      renderTrack(q, ord);
    };
    if (qs('id')) { $('[data-track-q]').value = qs('id'); form.requestSubmit(); }
  }
  function renderTrack(q, ord) {
    $('[data-track-form-wrap]').hidden = true;
    var r = $('[data-track-result]'); r.hidden = false;
    $('[data-trk-id]').textContent = q;
    r.innerHTML = '<div class="trk-head"><div><span class="lbl" style="color:var(--muted-foreground);font-size:.85rem">Order</span><div class="trk-status" data-trk-id>' + q + '</div></div>' +
      '<div class="trk-status">' + (ord ? 'In production' : 'Sample stages') + '</div></div>' +
      '<div class="trk-grid"><div><div class="lbl">Placed</div><b>' + (ord ? new Date(ord.date).toLocaleDateString('en-IN') : '—') + '</b></div>' +
      '<div><div class="lbl">Items</div><b>' + (ord ? ord.items.length : '—') + '</b></div>' +
      '<div><div class="lbl">ETA</div><b>' + new Date(Date.now() + 6 * 864e5).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) + '</b></div></div>' +
      '<ol class="tl">' + TRACK_STAGES.map(function (s) {
        return '<li class="' + s[1] + '"><span class="tl-dot"></span><h4>' + s[0] + '</h4></li>';
      }).join('') + '</ol>' +
      '<p style="margin-top:16px;font-size:.9rem;color:var(--muted-foreground)">Wrong order number? <a href="track.html" style="color:var(--primary)">Search again</a>.</p>';
  }

  // ---------- OTP (PF-4/5/6, PP-16/17/20/21) ----------
  function initOtp() {
    $$('[data-otp]').forEach(function (box) {
      var inputs = $$('input', box);
      inputs.forEach(function (inp, i) {
        inp.addEventListener('input', function () {
          inp.value = inp.value.replace(/\D/g, '').slice(0, 1);
          if (inp.value && inputs[i + 1]) inputs[i + 1].focus();
        });
        inp.addEventListener('keydown', function (e) {
          if (e.key === 'Backspace' && !inp.value && inputs[i - 1]) inputs[i - 1].focus();
        });
      });
      var resend = $('[data-resend]', box.parentElement);
      var timer = $('[data-timer]', box.parentElement);
      var left = 30;
      function tick() {
        if (!timer) return;
        if (left <= 0) { timer.textContent = ''; if (resend) resend.disabled = false; return; }
        timer.textContent = 'Resend in ' + left + 's'; left--; setTimeout(tick, 1000);
      }
      if (resend) { resend.disabled = true; tick(); resend.onclick = function () { left = 30; resend.disabled = true; tick(); toast('OTP resent (mock)'); }; }
    });
    $$('[data-otp-next]').forEach(function (btn) {
      btn.onclick = function (e) {
        e.preventDefault();
        var box = btn.closest('[data-otp-wrap]').querySelector('[data-otp]');
        var code = $$('input', box).map(function (i) { return i.value; }).join('');
        if (code.length < 6) { toast('Enter the 6-digit OTP'); return; }
        if (code !== '123456') { toast('Incorrect OTP (demo code: 123456)'); return; }
        var next = btn.dataset.otpNext;
        // Route by the sign-in page the user is on (source of truth), fall back to selected role.
        var page = (location.pathname.split('/').pop() || '');
        var dest = { 'login-school.html': 'schools-status.html', 'login-vendor.html': 'partners-status.html', 'account-login.html': 'account.html' }[page];
        if (next === 'route') {
          if (!dest) {
            var role = store.get('role', 'customer');
            dest = role === 'school' ? 'schools-status.html' : role === 'vendor' ? 'partners-status.html' : 'account.html';
          }
          location.href = dest;
        } else { location.href = next; }
      };
    });
  }

  // ---------- Role selection + routing (PP-16) ----------
  function initRoles() {
    $$('[data-role]').forEach(function (card) {
      card.onclick = function () {
        store.set('role', card.dataset.role);
        $$('[data-role]').forEach(function (c) { c.classList.remove('on'); }); card.classList.add('on');
        var r = card.dataset.role;
        $('[data-role-hint]').textContent = ({ customer: 'Shop ID cards, certificates and more as a customer.', school: 'Apply as a school and track your managed order.', vendor: 'Apply as a print / logistics partner.' })[r];
      };
    });
    var cont = $('[data-role-cont]');
    if (cont) cont.onclick = function () {
      var r = store.get('role', 'customer');
      if (r === 'school') location.href = 'login-school.html';
      else if (r === 'vendor') location.href = 'login-vendor.html';
      else location.href = 'account-login.html';
    };
  }

  // ---------- Multi-step application forms (PF-2/3, PP-04/05/23/24) ----------
  function initWizard() {
    $$('[data-wizard]').forEach(function (wiz) {
      var steps = $$('[data-step]', wiz); var i = 0;
      function show() {
        steps.forEach(function (s, k) { s.hidden = k !== i; });
        stepTo(i + 1);
        $('[data-wiz-back]', wiz).hidden = i === 0;
        $('[data-wiz-next]', wiz).textContent = i === steps.length - 1 ? 'Submit application' : 'Continue';
      }
      $('[data-wiz-next]', wiz).onclick = function (e) {
        e.preventDefault();
        var reqs = $$('input[required],select[required],textarea[required]', steps[i]);
        var bad = reqs.filter(function (r) { return !r.value.trim(); });
        if (bad.length) { bad[0].closest('.field').classList.add('invalid'); bad[0].focus(); toast('Please fill the required fields'); return; }
        if (i === steps.length - 1) {
          var vendor = /partners-apply/.test(location.pathname) || store.get('role') === 'vendor';
          var code = (vendor ? 'VND-' : 'SCH-') + Date.now().toString().slice(-6);
          store.set('lastApp', { code: code, date: new Date().toISOString() });
          location.href = (vendor ? 'partners-status' : 'schools-status') + '.html?code=' + code;
          return;
        }
        i++; show();
      };
      $('[data-wiz-back]', wiz).onclick = function (e) { e.preventDefault(); if (i > 0) { i--; show(); } };
      show();
    });
  }

  // ---------- Application status (PP-05/24) ----------
  function initAppStatus() {
    var box = $('[data-app-status]'); if (!box) return;
    var code = qs('code') || store.get('lastApp', {}).code || '';
    var inp = $('[data-app-code]'); if (inp && code) inp.value = code;
    function show(c) {
      if (!c) { $('[data-app-lookup]').hidden = false; return; }
      $('[data-app-lookup]').hidden = true;
      $('[data-app-result]').hidden = false;
      $('[data-app-code-out]').textContent = c;
      var stage = Number(qs('s') || 2);
      var vendor = /partners-status/.test(location.pathname);
      var stages = vendor
        ? [['Application received', 'done'], ['Under review', stage >= 2 ? 'done' : 'cur'], ['Verification', stage >= 3 ? 'done' : ''], ['Agreement', stage >= 4 ? 'cur' : ''], ['Live', '']]
        : [['Application received', 'done'], ['Under review', stage >= 2 ? 'done' : 'cur'], ['Verification call', stage >= 3 ? 'done' : ''], ['Proof approval', stage >= 4 ? 'cur' : ''], ['Order placed', '']];
      $('[data-app-tl]').innerHTML = stages.map(function (s) {
        return '<li class="' + s[1] + '"><span class="tl-dot"></span><h4>' + s[0] + '</h4></li>';
      }).join('');
    }
    var form = $('[data-app-form]');
    if (form) form.onsubmit = function (e) { e.preventDefault(); show(($('[data-app-code]').value || '').trim().toUpperCase()); };
    show(code);
  }

  // ---------- Account (PP-18/19) ----------
  function initAccount() {
    var list = $('[data-orders]'); if (!list) return;
    var orders = store.get('orders', []);
    if (!orders.length) { list.innerHTML = '<div class="result-empty">No orders yet. <a href="products.html" style="color:var(--primary)">Browse products</a>.</div>'; return; }
    list.innerHTML = orders.map(function (o) {
      return '<div class="order-card"><div class="oc-head"><span class="oc-id">' + o.id + '</span><span class="oc-status">In production</span></div>' +
        '<div class="oc-items">' + o.items.map(function (i) { return i.name + ' × ' + i.qty; }).join(', ') + '</div>' +
        '<div class="oc-foot"><span class="oc-total">' + money(o.total) + '</span><span style="display:flex;gap:8px"><a class="btn btn-o btn-sm" href="track.html?id=' + o.id + '">Track</a><a class="btn btn-o btn-sm" href="support.html?order=' + o.id + '">Need help</a></span></div></div>';
    }).join('');
  }

  // ---------- Access activation (PP-21) ----------
  function initActivate() {
    var form = $('[data-activate]'); if (!form) return;
    form.onsubmit = function (e) {
      e.preventDefault();
      var code = $('[data-act-code]').value.trim().toUpperCase();
      var errs = [];
      if (code.length !== 8) errs.push(['act-code', 'Enter the 8-character code']);
      var n = $('[data-act-name]').value.trim(); if (!n) errs.push(['act-name', 'Enter your name']);
      var p = $('[data-act-pass]').value; if (p.length < 8) errs.push(['act-pass', 'Minimum 8 characters']);
      if (!/[A-Z]/.test(p) || !/[0-9]/.test(p)) errs.push(['act-pass', 'Include an uppercase letter and a number']);
      if (p !== $('[data-act-pass2]').value) errs.push(['act-pass2', 'Passwords do not match']);
      $$('.field', form).forEach(function (f) { f.classList.remove('invalid'); });
      if (errs.length) { errs.forEach(function (e2) { $('[data-' + e2[0]).closest('.field').classList.add('invalid'); $('[data-' + e2[0]).closest('.field').querySelector('.err-msg').textContent = e2[1]; }); return; }
      toast('Account activated (mock). Redirecting…');
      setTimeout(function () { location.href = 'account.html'; }, 1200);
    };
  }

  // ---------- Support (PP-29) ----------
  function initSupport() {
    var form = $('[data-support]'); if (!form) return;
    var oq = qs('order'); if (oq) $('[data-sup-order]').value = oq;
    form.onsubmit = function (e) {
      e.preventDefault();
      var id = 'TKT-' + Date.now().toString().slice(-6);
      $('[data-ticket-out]').hidden = false;
      $('[data-ticket-id]').textContent = id;
      form.hidden = true;
      toast('Ticket raised (mock)');
    };
  }

  // ---------- Help search (PP-27) ----------
  function initHelp() {
    var s = $('[data-help-search]'); if (!s) return;
    var accs = $$('details.acc');
    s.addEventListener('input', function () {
      var q = s.value.toLowerCase(); var any = false;
      accs.forEach(function (a) {
        var m = a.textContent.toLowerCase().includes(q); a.hidden = q && !m; if (m) any = true;
      });
      $('[data-help-empty]').hidden = any || !q;
    });
  }

  // ---------- Cookie prefs ----------
  function initCookies() {
    $$('[data-cookie-prefs]').forEach(function (b) {
      b.onclick = function (e) { e.preventDefault(); toast('Cookie preferences (consent-gated) — prototype'); };
    });
  }

  function init() {
    renderCount();
    initCartPage(); initCheckout(); initPayment(); initConfirm(); initTrack();
    initOtp(); initRoles(); initWizard(); initAppStatus();
    initAccount(); initActivate(); initSupport(); initHelp(); initCookies();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
