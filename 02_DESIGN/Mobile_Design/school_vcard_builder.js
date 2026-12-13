/* =====================================================================
   School Profile + Digital V-Card Builder
   Shared across: Principal / Vice Principal / Super Principal / School Coordinator
   apps + Vendor + Sub-Vendor consoles. Self-contained overlay — no dependency
   on any host app's screen system, icons, or CSS variables.

   Reads/writes edumid_vdp_school_v2 (the store the public student V-card
   renders from). Flow: Profile -> Header -> About -> V-Card -> Theme ->
   Preview -> Save & Lock. When locked, opens read-only + Unlock (owner).

   Inject: <script src="school_vcard_builder.js"></script> (same origin as
   the V-card page, e.g. 127.0.0.1:8812). A floating "V-Card" tile appears
   bottom-right (above the host app's FAB) and a tile is injected into the
   host app's More sheet (.sheet) when it opens.
   ===================================================================== */
(function () {
  var LS = 'edumid_vdp_school_v2';
  var BRAND = '#00696e';
  var STEPS = ['Profile', 'Header', 'About', 'V-Card', 'Theme', 'Design', 'Preview'];

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  // 10 pattern overlays (exact CSS from edumid_vdp_templates.html .pat-*); currentColor-driven
  var PATPAT = {
    dots: 'background-image:radial-gradient(currentColor 1.5px,transparent 1.6px);background-size:16px 16px',
    grid: 'background-image:linear-gradient(currentColor 1px,transparent 1px),linear-gradient(90deg,currentColor 1px,transparent 1px);background-size:22px 22px',
    stripe: 'background-image:repeating-linear-gradient(45deg,currentColor 0 2px,transparent 2px 14px)',
    ring: 'background-image:repeating-radial-gradient(circle at 80% 10%,currentColor 0 1px,transparent 1px 18px)',
    confetti: 'background-image:radial-gradient(currentColor 2px,transparent 2.1px),radial-gradient(currentColor 2px,transparent 2.1px);background-size:26px 26px,34px 34px;background-position:0 0,13px 13px',
    diag: 'background-image:linear-gradient(135deg,currentColor 25%,transparent 25%,transparent 50%,currentColor 50%,currentColor 75%,transparent 75%);background-size:20px 20px;opacity:.25',
    cross: 'background-image:linear-gradient(currentColor 2px,transparent 2px),linear-gradient(90deg,currentColor 2px,transparent 2px);background-size:28px 28px;background-position:center;opacity:.4',
    wave: 'background-image:radial-gradient(circle at 50% 120%,transparent 60%,currentColor 61%,transparent 62%),radial-gradient(circle at 0 120%,currentColor 1px,transparent 1.5px);background-size:40px 30px',
    tri: 'background-image:linear-gradient(135deg,currentColor 1px,transparent 1px),linear-gradient(45deg,currentColor 1px,transparent 1px);background-size:18px 18px;opacity:.35',
    glitter: 'background-image:radial-gradient(circle,currentColor 1px,transparent 1.4px),radial-gradient(circle,currentColor 1px,transparent 1.4px),radial-gradient(circle,currentColor 1px,transparent 1.4px);background-size:19px 19px,31px 31px,43px 43px;background-position:0 0,7px 9px,15px 3px'
  };
  function patBg(kind) { return PATPAT[kind] || PATPAT.dots; }
  function load() { try { var s = JSON.parse(localStorage.getItem(LS) || '{}'); return (s && typeof s === 'object') ? s : {}; } catch (e) { return {}; } }
  function save(s) { try { localStorage.setItem(LS, JSON.stringify(s)); } catch (e) {} }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function val(o, k) { return o && o[k] != null ? o[k] : ''; }
  function toast(m) { try { if (window.snackbar) { snackbar(m); return; } } catch (e) {} try { var t = document.createElement('div'); t.textContent = m; t.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:var(--md-inverse-surface,#333);color:var(--md-inverse-on-surface,#fff);padding:10px 18px;border-radius:24px;font:13px system-ui;z-index:999999;box-shadow:0 4px 16px rgba(0,0,0,.3)'; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2400); } catch (e) {} }

  var draft = null, step = 0, locked = false, root = null;

  /* ---------- DOM helpers ---------- */
  function el(html) { var d = document.createElement('div'); d.innerHTML = html; return d.firstElementChild; }
  function field(label, key, ph, type) {
    type = type || 'text';
    return '<label style="display:block;margin-bottom:9px;font:500 12px/1.3 system-ui;color:var(--md-on-surface-variant,#47464f)">' + label +
      '<input data-svb-key="' + key + '" type="' + type + '" value="' + esc(val(draft, key)) + '" placeholder="' + esc(ph || '') + '" style="display:block;width:100%;margin-top:4px;padding:10px 12px;border-radius:10px;border:1px solid var(--md-outline-variant,#d9d9e0);background:var(--md-surface,#fff);color:var(--md-on-surface,#1c1b1f);font:14px system-ui;box-sizing:border-box"></label>';
  }
  function area(label, key, ph, rows) {
    return '<label style="display:block;margin-bottom:9px;font:500 12px/1.3 system-ui;color:var(--md-on-surface-variant,#47464f)">' + label +
      '<textarea data-svb-key="' + key + '" rows="' + (rows || 3) + '" placeholder="' + esc(ph || '') + '" style="display:block;width:100%;margin-top:4px;padding:10px 12px;border-radius:10px;border:1px solid var(--md-outline-variant,#d9d9e0);background:var(--md-surface,#fff);color:var(--md-on-surface,#1c1b1f);font:14px/1.5 system-ui;box-sizing:border-box;resize:vertical">' + esc(val(draft, key)) + '</textarea></label>';
  }
  // File-upload field (logo / signature) — reads the image into a data-URI so
  // the profile stays self-contained (works offline, no external host needed).
  // A URL/paste input is kept so both paths work.
  function uploadField(label, key, hint) {
    var v = val(draft, key);
    var thumb = v
      ? '<img src="' + esc(v) + '" onerror="this.style.display=&apos;none&apos;" style="width:44px;height:44px;object-fit:contain;border-radius:8px;border:1px solid var(--md-outline-variant,#d9d9e0);background:#fff;padding:3px">'
      : '<span style="font-size:11px;color:#999">No image</span>';
    return '<div style="margin-bottom:10px">' +
      '<div style="font:500 12px/1.3 system-ui;color:var(--md-on-surface-variant,#47464f);margin-bottom:4px">' + esc(label) + '</div>' +
      '<div style="display:flex;gap:8px;align-items:center;margin-bottom:6px">' + thumb +
        '<button data-svb-pick="' + key + '" style="padding:8px 12px;border:none;border-radius:9px;background:var(--md-primary,' + (draft.brandColor || BRAND) + ');color:#fff;font:600 12.5px system-ui;cursor:pointer">📤 Upload image</button>' +
        (draft[key] ? '<button data-svb-clear="' + key + '" style="padding:8px 10px;border:1px solid var(--md-outline,#787680);border-radius:9px;background:var(--md-surface,#fff);color:var(--md-on-surface-variant,#47464f);font:600 12.5px system-ui;cursor:pointer">✕ Clear</button>' : '') +
      '</div>' +
      '<input type="file" accept="image/*" data-svb-file="' + key + '" style="display:none">' +
      '<input data-svb-key="' + key + '" value="' + esc(v) + '" placeholder="ya image URL paste karo" style="display:block;width:100%;padding:9px 11px;border-radius:9px;border:1px solid var(--md-outline-variant,#d9d9e0);background:var(--md-surface,#fff);color:var(--md-on-surface,#1c1b1f);font:12.5px system-ui;box-sizing:border-box">' +
    '</div>';
  }
  // Boolean toggle (defaults to ON when unset).
  function toggle(label, key) {
    var on = draft[key] !== false;
    return '<label style="display:flex;align-items:center;gap:8px;margin:2px 0 9px;font:500 12.5px/1.3 system-ui;color:var(--md-on-surface,#1c1b1f)">' +
      '<input data-svb-key="' + key + '" type="checkbox" ' + (on ? 'checked' : '') + ' style="width:18px;height:18px;accent-color:' + (draft.brandColor || BRAND) + '">' + esc(label) + '</label>';
  }
  function listEditor(name, cols, rows) {
    // cols: [ {k:'icon',label:'Icon'}, {k:'title',label:'Title'} ... ] ; rows = array of arrays
    var r = '<div style="margin-bottom:4px"><div style="font:600 12.5px/1.3 system-ui;color:var(--md-on-surface,#1c1b1f);margin:2px 0 6px">' + esc(cols[0].listLabel || name) + '</div>';
    rows.forEach(function (row, i) {
      r += '<div style="display:flex;gap:6px;align-items:center;margin-bottom:6px">' +
        cols.map(function (c, ci) { return '<input data-svb-list="' + name + '" data-svb-row="' + i + '" data-svb-col="' + ci + '" value="' + esc(row[ci] || '') + '" placeholder="' + esc(c.label) + '" style="flex:1;min-width:0;padding:8px 9px;border-radius:8px;border:1px solid var(--md-outline-variant,#d9d9e0);background:var(--md-surface,#fff);color:var(--md-on-surface,#1c1b1f);font:13px system-ui">'; }).join('') +
        '<button data-svb-rm="' + name + '" data-svb-row="' + i + '" style="flex:0 0 24px;height:24px;border:none;border-radius:6px;background:var(--md-error-container,#ffdad6);color:var(--md-error,#ba1a1a);font:600 14px system-ui;cursor:pointer" aria-label="Remove">×</button></div>';
    });
    r += '<button data-svb-add="' + name + '" style="width:100%;padding:8px;border:1px dashed var(--md-outline,#787680);border-radius:9px;background:var(--md-surface-container-low,#f6f2f7);color:var(--md-on-surface-variant,#47464f);font:600 12.5px system-ui;cursor:pointer">+ Add ' + esc(cols[0].listLabel || name) + '</button></div>';
    return r;
  }

  /* ---------- collect form -> draft ---------- */
  function collect() {
    if (!root) return;
    var keys = root.querySelectorAll('[data-svb-key]');
    for (var i = 0; i < keys.length; i++) { var inp = keys[i]; var k = inp.getAttribute('data-svb-key'); draft[k] = inp.type === 'checkbox' ? !!inp.checked : inp.value; }
    ['facilities', 'social', 'hours', 'gallery', 'testimonials'].forEach(function (name) {
      var rowsEls = root.querySelectorAll('[data-svb-list="' + name + '"]');
      if (!rowsEls.length) return;
      var map = {};
      rowsEls.forEach(function (inp) { var r = inp.getAttribute('data-svb-row'), c = inp.getAttribute('data-svb-col'); if (!map[r]) map[r] = []; map[r][c] = inp.value; });
      var arr = Object.keys(map).map(function (r) { return map[r]; });
      draft[name] = arr;
    });
  }

  /* ---------- preview ---------- */
  // inject VCARD_CSS + design CSS vars once
  function ensureVCSS() {
    if (document.getElementById('svb-vcss')) return;
    var st = document.createElement('style');
    st.id = 'svb-vcss';
    st.textContent = (window.VCARD_CSS || '') + '\n' +
      ':root{--brand:#00696e;--brand-dark:#004d51;--brand-light:#e0f2f3;--brand-on:#fff;--gold:#e0a82e;--accent:#00696e;--surface:#f3f6f7;--card:#fff;--on:#14191a;--on2:#4a565a;--line:#dfe6e8;--sc:#eef3f4;--done:#1b7a3e;--font:"Segoe UI",Roboto,system-ui,sans-serif;--serif:Georgia,"Times New Roman",serif;--mono:ui-monospace,Menlo,monospace;--radius:20px;--r-md:14px;--e1:0 1px 2px rgba(10,30,30,.06),0 2px 8px rgba(10,30,30,.06);--e2:0 8px 22px rgba(10,30,30,.12),0 2px 5px rgba(10,30,30,.07);--e3:0 18px 44px rgba(10,30,30,.2),0 4px 10px rgba(10,30,30,.08);}' +
      '.svb-tpl-wrap{font-family:var(--font);border-radius:16px;overflow:hidden;background:var(--card);max-width:375px;margin:0 auto;width:100%}' +
      '.svb-tpl-wrap .hero{position:relative;color:#fff}' +
      '.svb-tpl-wrap .hero .pname{color:#fff}.svb-tpl-wrap .hero .psub{color:rgba(255,255,255,.92)}' +
      '.svb-tpl-wrap .hero .chip{color:#fff}' +
      '.svb-tpl-wrap .hero .hs-sn,.svb-tpl-wrap .hero .hs-sb{color:#fff}' +
      '.svb-tpl-wrap .hero .hs-top{color:#fff}' +
      '.svb-tpl-wrap .hero .hero-tag{color:rgba(255,255,255,.9)}' +
      '.svb-tpl-wrap .hero .hbadge{color:#fff}' +
      '.svb-tpl-wrap .hero .hero-soc .hsbtn{color:#fff}' +
      '.svb-tpl-wrap .hero a{color:inherit}' +
      '.svb-tpl-wrap .pat{opacity:.5}' +
      '.svb-tpl-wrap .pshape{color:var(--brand);background:var(--brand-light)}' +
      '.svb-tpl-wrap .vb{border-color:#fff}';
    document.head.appendChild(st);
  }
  // render the selected design's hero (tpl-aware) — school data drives it
  function tplPreview(s) {
    if (!window.VCARD_RENDER || !s.tpl) return '';
    var d = null;
    (window.VCARD_DESIGNS || []).forEach(function (x) { if (x.id === s.tpl) d = x; });
    if (!d) return '';
    ensureVCSS();
    // map school builder data -> student-like shape the L renderers expect
    var st = {
      name: s.principal || 'Aarav Sharma',
      cls: '10',
      sec: 'A',
      roll: '01',
      sid: 'EDU-' + (s.estd || '1024'),
      dob: '2010-05-12',
      blood: 'O+',
      validTill: '2027-03-31',
      gender: 'Male',
      guardian: 'Mr. Rajesh Sharma',
      gphone: '+91 98765 43210',
      address: 'MG Road, Pune, MH 411001',
      photo: s.logoData || ''
    };
    window.VCARD_SET_SCHOOL({
      name: s.name || 'Green Valley Public School',
      tagline: s.tagline || 'A Joyful Start To A Lifelong Journey',
      board: s.board || 'CBSE Affiliated',
      estd: s.estd || '1986',
      academicYear: s.academicYear || '2025-26',
      principal: s.principal || 'Mrs. Anjali Deshmukh',
      logoData: s.logoData || '',
      address: s.address || 'Green Valley Campus, MG Road, Pune, MH 411001',
      phone: s.phone || '+91 98765 43210',
      email: s.email || 'info@greenvalley.edu.in',
      website: s.website || 'greenvalley.edu.in',
      admissionEmail: s.admissionEmail || 'admission@greenvalley.edu.in',
      mapUrl: s.mapUrl || '#',
      about: s.about || 'A nurturing campus committed to joyful, lifelong learning with modern facilities and caring mentors.',
      awards: s.awards || '',
      stStudents: '1200', stTeachers: '60', stYears: '38', stPass: '98',
      facilities: (s.facilities && s.facilities.length) ? s.facilities : [['\u2699\ufe0f','Smart Class','Interactive digital classrooms'],['\u26b1\ufe0f','Computer Lab','Modern computing lab with internet'],['\ud83d\uddd3\ufe0f','Library','Rich collection of books & journals'],['\u26bd','Sports Ground','Large playground for all sports'],['\ud83d\ude90','Transport','Safe bus transport across the city']],
      gallery: (s.gallery && s.gallery.length) ? s.gallery : [['','Campus',''],['','Library',''],['','Sports','']],
      hours: (s.hours && s.hours.length) ? s.hours : [['Mon-Fri','8:00 AM - 3:00 PM'],['Sat','8:00 AM - 12:00 PM'],['Sun','']],
      coverVideo: s.coverVideo || '', youtube: s.youtube || '',
      upiId: s.upiId || '', feeAmount: s.feeAmount || '', feeQr: s.feeQr || '', paymentLink: s.paymentLink || '',
      social: (s.social && s.social.length) ? s.social : [['yt','YouTube',''],['ig','Instagram',''],['fb','Facebook',''],['wa','WhatsApp',''],['web','Website','']]
    });
    var full = window.VCARD_RENDER.fullCard(d.layout, st, d);
    // bodycard/headerCard heroes return the header only; append the shared school body for a full card
    return '<div class="svb-tpl-wrap" style="border:1px solid #e4e4ea;box-shadow:0 4px 20px rgba(0,0,0,.08)">' + full + '</div>';
  }
  function previewHTML(s) {
    var tpl = tplPreview(s);
    if (tpl) return tpl;
    var c = s.brandColor || BRAND;
    var qr = s.upiId ? '<img src="https://api.qrserver.com/v1/create-qr-code/?size=160x160&color=' + encodeURIComponent(c.replace('#', '')) + '&bgcolor=ffffff&margin=0&data=' + encodeURIComponent('upi://pay?pa=' + encodeURIComponent(s.upiId || '') + '&pn=' + encodeURIComponent(s.name || '') + '&cu=INR' + (s.feeAmount ? '&am=' + String(s.feeAmount).replace(/[^0-9.]/g, '') : '')) + '" style="width:96px;height:96px;border-radius:8px;display:block">' : (s.feeQr ? '<img src="' + esc(s.feeQr) + '" style="width:96px;height:96px;object-fit:contain;border-radius:8px;display:block">' : '');
    var social = (s.social || []).filter(function (x) { return x[2]; }).map(function (x) { return '<a href="' + esc(x[2]) + '" target="_blank" rel="noopener" style="display:inline-block;margin:3px 4px 3px 0;padding:5px 10px;border-radius:16px;background:rgba(0,0,0,.06);font:600 11px system-ui;color:' + c + ';text-decoration:none">' + esc(x[1] || x[0]) + '</a>'; }).join('');
    var fac = (s.facilities || []).filter(function (x) { return x[1]; }).slice(0, 4).map(function (x) { return '<div style="flex:1;min-width:44%;background:var(--md-surface,#fff);border:1px solid var(--md-outline-variant,#e8e8ee);border-radius:10px;padding:8px;margin:4px"><div style="font-size:18px">' + esc(x[0]) + '</div><div style="font:600 11.5px system-ui;color:var(--md-on-surface,#1c1b1f);margin-top:2px">' + esc(x[1]) + '</div><div style="font:10.5px/1.35 system-ui;color:#777">' + esc(x[2] || '') + '</div></div>'; }).join('');
    return '<div style="background:linear-gradient(160deg,' + c + ',#' + (c === '#00696e' ? '004a4e' : c.replace('#', '') + '55') + ');color:#fff;padding:20px 18px 16px;border-radius:16px 16px 0 0">' +
      (s.heroVideo ? '<video src="' + esc(s.heroVideo) + '" autoplay muted loop playsinline style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:16px 16px 0 0;opacity:.28"></video>' : '') +
      '<div style="position:relative">' + (s.logoData ? '<img src="' + esc(s.logoData) + '" style="height:40px;border-radius:8px;background:#fff;padding:3px;margin-bottom:8px">' : '') +
      '<div style="font:800 20px/1.2 system-ui">' + esc(s.name || '') + '</div>' +
      (s.tagline ? '<div style="font:500 12px/1.4 system-ui;opacity:.85;margin-top:4px">' + esc(s.tagline) + '</div>' : '') +
      '<div style="font:600 11px system-ui;opacity:.75;margin-top:8px">' + esc(s.board || '') + (s.estd ? ' · Estd ' + esc(s.estd) : '') + '</div></div></div>' +
      '<div style="padding:14px 16px;background:#fff">' +
      (s.about ? '<div style="font:12.5px/1.55 system-ui;color:var(--md-on-surface-variant,#47464f)">' + esc(s.about) + '</div>' : '') +
      (s.awards ? '<div style="font:600 11px system-ui;color:' + c + ';margin-top:8px">🏆 ' + esc(s.awards) + '</div>' : '') +
      '<div style="display:flex;flex-wrap:wrap;margin-top:10px">' + fac + '</div>' +
      '<div style="font:700 13px system-ui;color:var(--md-on-surface,#1c1b1f);margin-top:12px">Pay Fees Online</div>' +
      (s.feeAmount ? '<div style="font:700 14px system-ui;color:' + c + ';margin-top:4px">💰 Amount: ' + esc(s.feeAmount) + '</div>' : '') +
      (qr ? '<div style="margin-top:8px;background:var(--md-surface,#fff);border:1px solid var(--md-outline-variant,#e8e8ee);border-radius:10px;padding:8px;display:inline-block">' + qr + '</div>' : '') +
      (s.paymentLink ? '<a href="' + esc(s.paymentLink) + '" target="_blank" rel="noopener" style="display:block;margin-top:10px;text-align:center;padding:10px;border-radius:10px;background:' + c + ';color:#fff;font:600 13px system-ui;text-decoration:none">💳 Pay Online</a>' : '') +
      (social ? '<div style="margin-top:10px">' + social + '</div>' : '') +
      '</div>';
  }

  /* ---------- step render ---------- */
  function render() {
    if (!root) return;
    collect();
    var body = '';
    if (locked) {
      var lkChosen = null;
      (window.VCARD_DESIGNS || []).forEach(function (d) { if (d.id === draft.tpl) lkChosen = d; });
      body = '<div style="padding:20px 18px;text-align:center"><div style="font-size:34px">🔒</div><div style="font:700 16px system-ui;color:var(--md-on-surface,#1c1b1f);margin-top:8px">School V-Card Locked</div><div style="font:12.5px/1.5 system-ui;color:#666;margin-top:6px">Profile, Header, About, V-Card, Theme aur preview finalize ho chuke hain. Editing lock hai. Unlock karne ke liye owner confirmation do.</div>' +
        (lkChosen ? '<div style="margin-top:10px;padding:8px 10px;background:' + (draft.brandColor || BRAND) + '14;border:1px solid ' + (draft.brandColor || BRAND) + '33;border-radius:10px;font:600 12px system-ui;color:var(--md-on-surface,#1c1b1f)">🎨 Design: ' + esc(lkChosen.name) + ' <span style="color:' + (draft.brandColor || BRAND) + '">· ' + esc(lkChosen.layout) + '</span></div>' : '') +
        '<div style="margin-top:14px;border:1px solid var(--md-outline-variant,#e8e8ee);border-radius:14px;overflow:hidden">' + previewHTML(draft) + '</div>' +
        '<button data-svb-unlock style="margin-top:14px;width:100%;padding:12px;border:none;border-radius:12px;background:var(--md-error-container,#ffdad6);color:var(--md-error,#ba1a1a);font:600 14px system-ui;cursor:pointer">🔓 Unlock (owner confirm)</button>' +
        '<button data-svb-close style="margin-top:8px;width:100%;padding:12px;border:none;border-radius:12px;background:var(--md-surface-container-high,#ebe7ec);color:var(--md-on-surface-variant,#47464f);font:600 14px system-ui;cursor:pointer">Close</button></div>';
    } else {
      if (step === 0) {
        body = field('School name', 'name', 'Green Valley Public School') + field('Tagline', 'tagline', 'A joyful start…') +
          field('Address', 'address', 'Street, City, State PIN') + field('Map link (Google Maps)', 'mapUrl', 'https://maps.google.com/?q=…') +
          '<div style="display:flex;gap:8px">' + field('Phone', 'phone', '+91 …', 'tel') + field('Alt phone', 'altPhone', '+91 …', 'tel') + '</div>' +
          '<div style="display:flex;gap:8px">' + field('Email', 'email', 'office@school.edu.in', 'email') + field('Admission email', 'admissionEmail', 'admissions@…', 'email') + '</div>' +
          '<div style="display:flex;gap:8px">' + field('Website', 'website', 'school.edu.in') + field('Academic year', 'academicYear', '2026-27') + '</div>' +
          '<div style="display:flex;gap:8px">' + field('Board', 'board', 'CBSE Affiliated') + field('Established', 'estd', '1986') + '</div>' +
          field('Principal', 'principal', 'Mrs. …') + field('Awards (one line)', 'awards', 'Best School 2024 · 98% Result') +
          '<div style="font:600 12.5px/1.3 system-ui;color:var(--md-on-surface,#1c1b1f);margin:10px 0 6px">Quick stats</div>' +
          '<div style="display:flex;gap:8px">' + field('Students', 'stStudents', '1200', 'number') + field('Students suffix', 'stStudentsSuf', '+') + field('Teachers', 'stTeachers', '68', 'number') + '</div>' +
          '<div style="display:flex;gap:8px">' + field('Years', 'stYears', '38', 'number') + field('Pass %', 'stPass', '98', 'number') + field('Pass suffix', 'stPassSuf', '%') + '</div>';
      } else if (step === 1) {
        body = '<div style="font:600 12.5px/1.3 system-ui;color:var(--md-on-surface,#1c1b1f);margin:2px 0 8px">Header / Hero</div>' +
          uploadField('School logo', 'logoData', 'https://…/logo.png') + uploadField('Principal signature', 'principalSign', 'signature ka image') + field('Hero video (mp4)', 'heroVideo', 'https://cdn/hero.mp4') + field('Tagline', 'tagline', 'A joyful start to a lifelong journey') +
          '<div style="font:12px/1.5 system-ui;color:var(--md-on-surface-variant,#47464f);background:var(--md-surface-container-low,#f6f2f7);border-radius:10px;padding:10px">Ye header school ke public V-card ke sabse upar dikhta hai — logo, tagline aur hero video (agar diya ho).</div>';
      } else if (step === 2) {
        body = area('About the school', 'about', 'School ka description…', 5) + field('Awards (one line)', 'awards', 'Best School 2024 · 98% Result') +
          listEditor('facilities', [{ k: 'icon', label: 'Icon (emoji)', listLabel: 'Facilities' }, { k: 'title', label: 'Title' }, { k: 'desc', label: 'Description' }], draft.facilities || []) +
          listEditor('testimonials', [{ k: 'name', label: 'Name', listLabel: 'Testimonials' }, { k: 'role', label: 'Role' }, { k: 'text', label: 'Quote' }], draft.testimonials || []);
      } else if (step === 3) {
        body = '<div style="font:600 12.5px/1.3 system-ui;color:var(--md-on-surface,#1c1b1f);margin:2px 0 8px">Digital V-Card — Fee & Payment</div>' +
          '<div style="display:flex;gap:8px">' + field('UPI ID', 'upiId', 'school@upi') + field('Fee amount (₹)', 'feeAmount', '1500', 'number') + '</div>' +
          field('Fee QR image link (agar UPI ID nahi)', 'feeQr', 'https://…/qr.png') + field('Payment link (Pay Online)', 'paymentLink', 'https://razorpay.me/school') +
          field('YouTube channel URL', 'youtube', 'https://youtube.com/@school') +
          toggle('Public card par scan-to-verify QR dikhao', 'qr') +
          '<div style="font:600 12.5px/1.3 system-ui;color:var(--md-on-surface,#1c1b1f);margin:12px 0 6px">Social links</div>' +
          listEditor('social', [{ k: 'key', label: 'Key' }, { k: 'label', label: 'Label' }, { k: 'url', label: 'URL' }], draft.social || []) +
          '<div style="font:600 12.5px/1.3 system-ui;color:var(--md-on-surface,#1c1b1f);margin:12px 0 6px">School hours</div>' +
          listEditor('hours', [{ k: 'day', label: 'Day' }, { k: 'time', label: 'Time' }], draft.hours || []) +
          '<div style="font:600 12.5px/1.3 system-ui;color:var(--md-on-surface,#1c1b1f);margin:12px 0 6px">Gallery</div>' +
          listEditor('gallery', [{ k: 'icon', label: 'Icon (emoji)' }, { k: 'title', label: 'Title' }, { k: 'desc', label: 'Description' }], draft.gallery || []);
      } else if (step === 4) {
        var presets = ['#00696e', '#4F46E5', '#1D4ED8', '#0D9488', '#16A34A', '#F59E0B', '#E11D48', '#7C3AED', '#6750A4', '#B91C1C'];
        body = '<div style="font:600 12.5px/1.3 system-ui;color:var(--md-on-surface,#1c1b1f);margin:2px 0 8px">Theme — brand color</div><div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px">' +
          presets.map(function (c) { return '<button data-svb-color="' + c + '" style="width:40px;height:40px;border-radius:50%;border:3px solid ' + (draft.brandColor === c ? 'var(--md-on-surface,#1c1b1f)' : 'var(--md-surface,#fff)') + ';background:' + c + ';cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,.2)"></button>'; }).join('') +
          '</div>' + field('Custom color', 'brandColor', '#00696e');
      } else if (step === 5) {
        var designs = (window.VCARD_DESIGNS || []).slice();
        var selTpl = draft.tpl || '';
        body = '<div style="font:600 12.5px/1.3 system-ui;color:var(--md-on-surface,#1c1b1f);margin:2px 0 8px">V-Card design — koi ek template select karo</div>' +
          '<div style="font:12px/1.5 system-ui;color:var(--md-on-surface-variant,#47464f);background:var(--md-surface-container-low,#f6f2f7);border-radius:10px;padding:10px;margin-bottom:10px">School V-card ke liye design chuno. Ye selection V-card ke layout, shape aur theme ko final karta hai. Saved V-card isi design ko use karega.</div>' +
          '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">' +
          designs.map(function (d) {
            var p = d.pal || { brand: '#00696e', dark: '#004d51', gold: '#e0a82e' };
            var on = selTpl === d.id;
            return '<div data-svb-tpl="' + d.id + '" style="border:2px solid ' + (on ? draft.brandColor || BRAND : 'var(--md-outline-variant,#e4e4ea)') + ';border-radius:14px;overflow:hidden;cursor:pointer;background:var(--md-surface,#fff);box-shadow:' + (on ? '0 2px 10px rgba(0,0,0,.15)' : '0 1px 4px rgba(0,0,0,.06)') + '">' +
              '<div style="background:linear-gradient(135deg,' + p.brand + ',' + p.dark + ');height:78px;display:grid;place-items:center;font-size:26px;position:relative">' +
              '<div style="position:absolute;inset:0;color:' + p.brand + ';' + patBg(d.pat1) + '"></div>' +
              '<span style="position:relative;filter:drop-shadow(0 1px 2px rgba(0,0,0,.25))">' + (d.emoji || '🪪') + '</span>' +
              (on ? '<span style="position:absolute;top:6px;right:6px;width:20px;height:20px;border-radius:50%;background:' + (draft.brandColor || BRAND) + ';color:#fff;font:700 12px/20px system-ui;text-align:center">✓</span>' : '') +
              '</div>' +
              '<div style="padding:8px 9px"><div style="font:600 11.5px/1.25 system-ui;color:var(--md-on-surface,#1c1b1f);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(d.name) + '</div>' +
              '<div style="font:10px/1.4 system-ui;color:var(--md-on-surface-variant,#47464f);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(d.layout) + ' · ' + esc(d.shape) + '</div>' +
              '<div style="display:flex;gap:4px;margin-top:5px"><i style="width:10px;height:10px;border-radius:3px;background:' + p.brand + '"></i><i style="width:10px;height:10px;border-radius:3px;background:' + p.dark + '"></i><i style="width:10px;height:10px;border-radius:3px;background:' + p.gold + '"></i></div></div></div>';
          }).join('') + '</div>';
      } else if (step === 6) {
        var chosen = null;
        (window.VCARD_DESIGNS || []).forEach(function (d) { if (d.id === draft.tpl) chosen = d; });
        body = '<div style="font:600 13px/1.3 system-ui;color:var(--md-on-surface,#1c1b1f);margin:2px 0 10px">Live preview — school ke public V-card par aisa dikhega</div>' +
          (chosen ? '<div style="display:flex;align-items:center;gap:8px;margin-bottom:10px;padding:8px 10px;background:' + (draft.brandColor || BRAND) + '14;border:1px solid ' + (draft.brandColor || BRAND) + '33;border-radius:10px"><span style="font-size:16px">🎨</span><div style="flex:1;font:600 12px system-ui;color:var(--md-on-surface,#1c1b1f)">Design: <b>' + esc(chosen.name) + '</b></div><span style="font:600 11px system-ui;color:' + (draft.brandColor || BRAND) + '">' + esc(chosen.layout) + '</span></div>' : '') +
          '<div style="border:1px solid var(--md-outline-variant,#e4e4ea);border-radius:16px;background:var(--md-surface,#fff);box-shadow:0 4px 20px rgba(0,0,0,.08)">' + previewHTML(draft) + '</div>' +
          '<div style="font:12px/1.5 system-ui;color:var(--md-on-surface-variant,#47464f);margin-top:10px">Review karke <b>Save &amp; Lock</b> dabao — phir V-card final ho jayega aur editing lock.</div>';
      }
    }

    root.innerHTML =
      '<div style="position:fixed;inset:0;z-index:2147483000;background:rgba(15,15,20,.55);display:flex;align-items:flex-end;justify-content:center">' +
      '<div style="width:100%;max-width:520px;max-height:94vh;background:var(--md-surface,#fff);border-radius:20px 20px 0 0;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 12px 40px rgba(0,0,0,.35)">' +
      '<div style="display:flex;align-items:center;gap:8px;padding:14px 16px;border-bottom:1px solid var(--md-outline-variant,#e4e4ea);background:var(--md-surface,#fff)">' +
      (locked || step === 0 ? '<span style="width:36px"></span>' : '<button data-svb-back style="width:36px;height:36px;border:none;border-radius:10px;background:var(--md-surface-container-high,#ebe7ec);color:var(--md-on-surface-variant,#47464f);font:600 18px system-ui;cursor:pointer">‹</button>') +
      '<div style="flex:1;min-width:0"><div style="font:700 15px system-ui;color:var(--md-on-surface,#1c1b1f)">School Profile &amp; V-Card</div>' +
      '<div style="font:11.5px system-ui;color:var(--md-on-surface-variant,#47464f)">' + (locked ? 'Locked — read only' : STEPS[step] + ' · step ' + (step + 1) + '/' + STEPS.length) + '</div></div>' +
      '<button data-svb-close style="width:36px;height:36px;border:none;border-radius:10px;background:var(--md-surface-container-high,#ebe7ec);color:var(--md-on-surface-variant,#47464f);font:600 16px system-ui;cursor:pointer">✕</button></div>' +
      '<div style="flex:1;overflow-y:auto;padding:16px 16px 8px;background:var(--md-surface-container-low,#f6f2f7)">' + body + '</div>' +
      (locked ? '' :
        '<div style="display:flex;gap:10px;padding:12px 16px 16px;border-top:1px solid var(--md-outline-variant,#e4e4ea);background:var(--md-surface,#fff)">' +
        (step > 0 ? '<button data-svb-back2 style="flex:1;padding:12px;border:1px solid var(--md-outline,#787680);border-radius:12px;background:var(--md-surface,#fff);color:var(--md-on-surface-variant,#47464f);font:600 14px system-ui;cursor:pointer">Back</button>' : '') +
        (step < STEPS.length - 1
          ? '<button data-svb-next style="flex:2;padding:12px;border:none;border-radius:12px;background:var(--md-primary,' + (draft.brandColor || BRAND) + ');color:var(--md-on-primary,#fff);font:600 14px system-ui;cursor:pointer">Next →</button>'
          : '<button data-svb-save style="flex:2;padding:12px;border:none;border-radius:12px;background:var(--md-success,#16A34A);color:var(--md-on-success,#fff);font:700 14px system-ui;cursor:pointer">🔒 Save &amp; Lock</button>') +
        '</div>');
  }

  function open() {
    var s = load();
    if (!s.name) s.name = 'Green Valley Public School';
    if (!s.brandColor) s.brandColor = BRAND;
    if (!Array.isArray(s.social)) s.social = [['yt', 'YouTube', s.youtube || ''], ['ig', 'Instagram', ''], ['fb', 'Facebook', ''], ['wa', 'WhatsApp', ''], ['web', 'Website', s.website || '']];
    if (!Array.isArray(s.hours)) s.hours = [['Monday', ''], ['Tuesday', ''], ['Wednesday', ''], ['Thursday', ''], ['Friday', ''], ['Saturday', ''], ['Sunday', '']];
    if (!Array.isArray(s.testimonials)) s.testimonials = [];
    if (s.qr === undefined) s.qr = true;
    if (!s.tpl && window.VCARD_DESIGNS && window.VCARD_DESIGNS.length) s.tpl = window.VCARD_DESIGNS[0].id;
    draft = clone(s); locked = !!draft.vcardLocked; step = 0;
    if (!root) { root = document.createElement('div'); root.setAttribute('data-svb-root', '1'); document.body.appendChild(root); }
    render();
  }
  function close() { if (root) root.innerHTML = ''; }

  /* ---------- tile injection ---------- */
  function injectSheetTile(sheet) {
    if (sheet.querySelector('[data-svb-sheet-tile]')) return;
    var t = document.createElement('button');
    t.setAttribute('data-svb-sheet-tile', '1');
    t.style.cssText = 'display:flex;align-items:center;gap:12px;width:calc(100% - 40px);margin:10px 20px 0;padding:13px 14px;border:1px solid var(--md-outline-variant,#e3e3ea);border-radius:14px;background:var(--md-surface,#fff);color:var(--md-on-surface,#1c1b1f);font:600 13.5px system-ui;text-align:left;cursor:pointer';
    t.innerHTML = '<span style="font-size:19px">📇</span><span style="flex:1;min-width:0">School Profile &amp; V-Card<span style="display:block;font:400 11.5px system-ui;color:#888">Profile · Header · About · Theme · Save &amp; Lock</span></span><span style="color:#aaa;font-size:18px">›</span>';
    t.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); var sc = sheet.closest('.sheet-scrim') || sheet; if (sc) sc.remove(); open(); });
    sheet.insertBefore(t, sheet.firstChild);
  }
  function boot() {
    var mo = new MutationObserver(function (muts) {
      muts.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n && n.nodeType === 1 && n.classList && n.classList.contains('sheet')) injectSheetTile(n); }); });
    });
    mo.observe(document.body, { childList: true, subtree: true });
  }

  /* ---------- events ---------- */
  document.addEventListener('click', function (e) {
    var t = e.target;
    var pick = t.closest ? t.closest('[data-svb-pick]') : null;
    if (pick) { e.preventDefault(); var pk = pick.getAttribute('data-svb-pick'); var fi = root.querySelector('[data-svb-file="' + pk + '"]'); if (fi) fi.click(); return; }
    var clr = t.closest ? t.closest('[data-svb-clear]') : null;
    if (clr) { e.preventDefault(); var ck = clr.getAttribute('data-svb-clear'); collect(); var uin = root.querySelector('[data-svb-key="' + ck + '"]'); if (uin) uin.value = ''; draft[ck] = ''; save(draft); render(); return; }
    var rm = t.closest ? t.closest('[data-svb-rm]') : null;
    if (rm) { e.preventDefault(); collect(); var name = rm.getAttribute('data-svb-rm'), row = +rm.getAttribute('data-svb-row'); (draft[name] || []).splice(row, 1); render(); return; }
    var add = t.closest ? t.closest('[data-svb-add]') : null;
    if (add) { e.preventDefault(); collect(); var nm = add.getAttribute('data-svb-add');        var ncol = { facilities: 3, social: 3, hours: 2, gallery: 3, testimonials: 3 }[nm] || 2; var arr = []; for (var i = 0; i < ncol; i++) arr.push(''); if (!draft[nm]) draft[nm] = []; draft[nm].push(arr); render(); return; }
    var col = t.closest ? t.closest('[data-svb-color]') : null;
    if (col) { e.preventDefault(); collect(); draft.brandColor = col.getAttribute('data-svb-color'); render(); return; }
    var tpl = t.closest ? t.closest('[data-svb-tpl]') : null;
    if (tpl) { e.preventDefault(); collect(); draft.tpl = tpl.getAttribute('data-svb-tpl'); render(); return; }
    if (t.closest('[data-svb-next]')) { e.preventDefault(); collect(); if (step < STEPS.length - 1) { step++; } render(); return; }
    if (t.closest('[data-svb-back]') || t.closest('[data-svb-back2]')) { e.preventDefault(); collect(); if (step > 0) { step--; } render(); return; }
    if (t.closest('[data-svb-save]')) {
      e.preventDefault(); collect();
      if (!draft.name) { toast('School name required'); return; }
      draft.vcardLocked = true; save(draft);
      toast('V-Card saved & locked — school profile + theme final ✅');
      close();
      return;
    }
    if (t.closest('[data-svb-unlock]')) {
      e.preventDefault();
      if (window.confirm('Unlock school V-Card? Editing phir se enabled ho jayegi.')) { draft.vcardLocked = false; locked = false; save(draft); render(); toast('Unlocked — editing enabled'); }
      return;
    }
    if (t.closest('[data-svb-close]')) { e.preventDefault(); collect(); close(); return; }
  });

  // File-upload (logo / signature): read the chosen image into a data-URI.
  document.addEventListener('change', function (e) {
    var inp = e.target;
    var k = inp.getAttribute && inp.getAttribute('data-svb-file');
    if (!k || !inp.files || !inp.files[0]) return;
    var f = inp.files[0];
    if (!/^image\//.test(f.type)) { toast('Sirf image file upload karo (PNG/JPG)'); inp.value = ''; return; }
    if (f.size > 1500 * 1024) { toast('File 1.5MB se choti rakho'); inp.value = ''; return; }
    var rd = new FileReader();
    rd.onload = function () { collect(); var urlInp = root.querySelector('[data-svb-key="' + k + '"]'); if (urlInp) urlInp.value = String(rd.result); draft[k] = String(rd.result); save(draft); render(); toast('Upload ho gaya ✅'); };
    rd.onerror = function () { toast('Upload failed — dobara try karo'); };
    rd.readAsDataURL(f);
  });

  window.SVB = { open: open, close: close };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
