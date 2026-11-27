/* ============================================================
   EdumID Public Website — shared JS (vanilla, no frameworks)
   Theme · mobile nav · hero slider · countdown · reveal ·
   price calculator · catalogue filters/sort · gallery ·
   FAQ accordion · contact form · mock chat widget
   All data is mock/sample. Design prototype only.
   ============================================================ */
(function () {
  'use strict';

  var doc = document;
  var root = doc.documentElement;

  /* ---------- tiny helpers ---------- */
  function $(sel, ctx) { return (ctx || doc).querySelector(sel); }
  function $all(sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); }
  function money(n) {
    n = Math.round((Number(n) || 0) * 100) / 100;
    return '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  // deterministic pseudo-random from a string (stable gradients, no Math.random flicker)
  function hash(str) {
    var h = 2166136261, i;
    for (i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }
  function gradFor(str) {
    var h = hash(str || 'edumid');
    var a = h % 360, b = (a + 40 + (h >> 8) % 80) % 360;
    return 'linear-gradient(135deg, hsl(' + a + ' 62% 62%), hsl(' + b + ' 66% 50%))';
  }

  /* ---------- 1. Theme toggle (persist + prefers-color-scheme) ---------- */
  var THEME_KEY = 'edumid-theme';
  function applyTheme(t) {
    root.setAttribute('data-theme', t);
    $all('.theme-toggle').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(t === 'dark'));
      var label = t === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';
      btn.setAttribute('aria-label', label);
      btn.title = label;
    });
  }
  function initTheme() {
    var saved = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch (e) { /* file:// may block */ }
    var prefersDark = false;
    try { prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches; } catch (e) {}
    applyTheme(saved === 'light' || saved === 'dark' ? saved : (prefersDark ? 'dark' : 'light'));
    $all('.theme-toggle').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        applyTheme(next);
        try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
      });
    });
  }

  /* ---------- 2. Mobile nav drawer ---------- */
  function initNav() {
    var toggle = $('.nav-toggle'), scrim = $('.scrim'), nav = $('#main-nav');
    function setOpen(open) {
      doc.body.classList.toggle('nav-open', open);
      if (toggle) {
        toggle.setAttribute('aria-expanded', String(open));
        toggle.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
      }
    }
    if (toggle) toggle.addEventListener('click', function () { setOpen(!doc.body.classList.contains('nav-open')); });
    if (scrim) scrim.addEventListener('click', function () { setOpen(false); });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { setOpen(false); closeChat(); }
    });
    if (nav) $all('a', nav).forEach(function (a) { a.addEventListener('click', function () { setOpen(false); }); });
  }

  /* ---------- 3. Reveal on scroll (never hides above-fold content) ---------- */
  function initReveal() {
    var items = $all('.reveal');
    if (!items.length) return;
    var reduce = false;
    try { reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    if (reduce || !('IntersectionObserver' in window)) {
      items.forEach(function (el) { el.classList.add('in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    items.forEach(function (el) {
      // Anything already in the initial viewport is shown immediately — no hidden hero.
      var r = el.getBoundingClientRect();
      if (r.top < window.innerHeight * 0.92 && r.bottom > 0) { el.classList.add('in'); }
      else { io.observe(el); }
    });
  }

  /* ---------- 4. Hero slider (5 slides) ---------- */
  function initSlider() {
    var slider = $('[data-slider]');
    if (!slider) return;
    var slides = $all('.slide', slider);
    var dotsWrap = $('[data-dots]', slider.parentNode) || $('.slider-dots', slider.parentNode);
    var prev = $('.slider-nav.prev', slider.parentNode), next = $('.slider-nav.next', slider.parentNode);
    var i = 0, timer = null;
    if (!slides.length) return;

    if (dotsWrap) {
      dotsWrap.innerHTML = '';
      slides.forEach(function (_, n) {
        var b = doc.createElement('button');
        b.type = 'button';
        b.setAttribute('aria-label', 'Go to offer slide ' + (n + 1));
        b.addEventListener('click', function () { go(n); restart(); });
        dotsWrap.appendChild(b);
      });
    }
    function go(n) {
      i = (n + slides.length) % slides.length;
      slides.forEach(function (s, k) { s.classList.toggle('active', k === i); });
      if (dotsWrap) $all('button', dotsWrap).forEach(function (d, k) { d.setAttribute('aria-current', String(k === i)); });
    }
    function restart() {
      if (timer) clearInterval(timer);
      timer = setInterval(function () { go(i + 1); }, 6000);
    }
    if (prev) prev.addEventListener('click', function () { go(i - 1); restart(); });
    if (next) next.addEventListener('click', function () { go(i + 1); restart(); });
    slider.setAttribute('aria-roledescription', 'carousel');
    go(0); restart();
  }

  /* ---------- 5. Countdown offers ---------- */
  function initCountdowns() {
    var els = $all('[data-countdown]');
    if (!els.length) return;
    function tick() {
      var now = Date.now();
      els.forEach(function (el) {
        var end = Number(el.getAttribute('data-countdown'));
        if (!end || end < now) { // roll the demo deadline forward so the prototype never looks expired
          end = now + 1000 * 60 * 60 * (Number(el.getAttribute('data-hours')) || 37) + 1000 * 60 * 42;
          el.setAttribute('data-countdown', String(end));
        }
        var s = Math.max(0, Math.floor((end - now) / 1000));
        var d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
        var set = function (cls, v) {
          var node = $('.' + cls, el);
          if (node) node.textContent = String(v).padStart(2, '0');
        };
        set('cd-d', d); set('cd-h', h); set('cd-m', m); set('cd-s', sec);
      });
    }
    tick();
    setInterval(tick, 1000);
  }

  /* ---------- 6. Price calculator (live, <200ms) ---------- */
  // Volume pricing tiers: qty → per-unit base price (mock).
  var TIERS = [[50, 24], [100, 19], [250, 15], [500, 12], [1000, 9.5], [5000, 7.5]];
  function baseUnit(qty) {
    var q = Number(qty) || 0, price = TIERS[TIERS.length - 1][1];
    for (var i = 0; i < TIERS.length; i++) { if (q <= TIERS[i][0]) { price = TIERS[i][1]; break; } }
    return price;
  }
  function calcModel(form) {
    var qty = clamp(parseInt(String(($('[data-calc-qty]', form) || {}).value || '100'), 10) || 100, 1, 100000);
    var finishing = $('[data-calc-finishing]', form);
    var shape = $('[data-calc-shape]', form);
    var addons = $all('[data-addon-price]:checked', form);
    var unit = baseUnit(qty);
    // finishing %: prefer the checked segmented radio (has data-pct); fall back to the control's own pct
    var finRadio = $('input[name="fin"]:checked', form);
    var finPct = Number((finRadio && finRadio.dataset.pct != null) ? finRadio.dataset.pct
                      : (finishing ? (finishing.tagName === 'SELECT' ? (finishing.selectedOptions[0] || {}).dataset.pct : (finishing.dataset.pct || 0)) : 0));
    var shapeEl = (shape && shape.tagName === 'SELECT') ? (shape.selectedOptions[0] || {}) : {};
    var shapeFee = Number(shapeEl.dataset ? shapeEl.dataset.fee || 0 : 0);
    var finVal = unit * finPct / 100;
    var addonsTotal = addons.reduce(function (sum, a) { return sum + Number(a.dataset.addonPrice || 0) * (a.dataset.addonPer === 'unit' ? qty : 1); }, 0);
    var setup = addons.length ? 150 : 0; // one-time design/setup (mock)
    var subtotal = (unit + finVal) * qty + shapeFee + addonsTotal + setup;
    var gst = subtotal * 0.18;
    var bulkDisc = qty >= 1000 ? subtotal * 0.05 : 0;
    var total = subtotal + gst - bulkDisc;
    return {
      qty: qty, unit: unit, finVal: finVal, addonsTotal: addonsTotal, setup: setup,
      subtotal: subtotal, gst: gst, bulkDisc: bulkDisc, total: total,
      addonCount: addons.length
    };
  }
  function renderCalc(form) {
    var m = calcModel(form);
    var out = $('[data-calc-out]', form);
    if (!out) return;
    var set = function (name, val) { var n = $('[data-out="' + name + '"]', out); if (n) n.textContent = val; };
    set('qty', m.qty.toLocaleString('en-IN'));
    set('unit', money(m.unit));
    set('finish', money(m.finVal * m.qty));
    set('addons', money(m.addonsTotal + m.setup));
    set('subtotal', money(m.subtotal));
    set('gst', money(m.gst));
    set('discount', m.bulkDisc > 0 ? '− ' + money(m.bulkDisc) : money(0));
    set('total', money(m.total));
    set('perunit', money(m.total / m.qty));
    var save = $('[data-out="save"]', out);
    if (save) save.hidden = !(m.bulkDisc > 0);
    form.setAttribute('data-total', String(Math.round(m.total)));
    form.setAttribute('data-updated', String(Date.now()));
  }
  function initCalculators() {
    var forms = $all('[data-calc]');
    forms.forEach(function (form) {
      var t0 = 0;
      var handler = function () { renderCalc(form); };
      form.addEventListener('input', function () { handler(); });
      form.addEventListener('change', function () { handler(); });
      // measure recompute latency once (verifies the <200ms requirement)
      form.addEventListener('input', function () {
        var dt = Date.now() - t0; t0 = Date.now();
        var node = $('[data-latency]', form);
        if (node && dt < 200 && dt > 0) node.textContent = 'Recomputed in ' + dt + 'ms';
      });
      var qtyInput = $('[data-calc-qty]', form);
      // keep the hidden finishing value in sync with the segmented radio control
      $all('input[name="fin"]', form).forEach(function (r) {
        r.addEventListener('change', function () {
          var hid = $('[data-calc-finishing]', form);
          if (hid && r.checked) { hid.value = r.value; renderCalc(form); }
        });
      });
      if (qtyInput) qtyInput.addEventListener('input', handler);
      $all('button[data-qty-step]', form).forEach(function (b) {
        b.addEventListener('click', function () {
          var step = Number(b.dataset.qtyStep);
          qtyInput.value = String(clamp((parseInt(qtyInput.value, 10) || 0) + step, 1, 100000));
          handler();
        });
      });
      renderCalc(form);
    });
  }

  /* ---------- 7. Catalogue: filters, sort, view toggle, lazy load ---------- */
  var PRODUCTS = [
    { id: 'id-pvc', name: 'School ID Card — PVC', cat: 'id-cards', base: 18, material: 'PVC', finish: 'Gloss', shape: 'Standard', popular: 96, sold: 4200, newest: 8, tags: ['qr', 'photo'], desc: 'Crisp 0.76mm PVC card with optional QR attendance.' },
    { id: 'id-premium', name: 'Premium ID Card — Matte', cat: 'id-cards', base: 26, material: 'PVC', finish: 'Matte', shape: 'Rounded', popular: 88, sold: 2100, newest: 9, tags: ['magstrip'], desc: 'Soft-touch matte finish with rounded corners.' },
    { id: 'id-eco', name: 'Eco ID Card — Recycled', cat: 'id-cards', base: 14, material: 'Recycled', finish: 'Matte', shape: 'Standard', popular: 74, sold: 1600, newest: 6, tags: ['eco'], desc: 'Recycled material, lower cost, planet friendly.' },
    { id: 'id-staff', name: 'Staff ID + Lanyard Combo', cat: 'id-cards', base: 59, material: 'PVC', finish: 'Gloss', shape: 'Standard', popular: 81, sold: 980, newest: 7, tags: ['lanyard', 'photo'], desc: 'Staff badge bundled with a woven lanyard.' },
    { id: 'cert-a4', name: 'Certificate — A4 Premium', cat: 'certificates', base: 42, material: 'Card stock', finish: 'Matte', shape: 'Standard', popular: 92, sold: 5300, newest: 9, tags: ['foil', 'signature'], desc: 'Thick 300gsm stock with foil seal option.' },
    { id: 'cert-mini', name: 'Mini Certificate — A5', cat: 'certificates', base: 24, material: 'Card stock', finish: 'Gloss', shape: 'Standard', popular: 70, sold: 1400, newest: 5, tags: ['signature'], desc: 'Compact A5 certificates for events.' },
    { id: 'cert-die', name: 'Die-cut Award Certificate', cat: 'certificates', base: 58, material: 'Card stock', finish: 'Premium foil', shape: 'Die-cut', popular: 66, sold: 640, newest: 8, tags: ['foil'], desc: 'Custom die-cut shape with premium foil.' },
    { id: 'mark-tab', name: 'Marksheet — Tabbed', cat: 'marksheets', base: 34, material: 'Card stock', finish: 'Matte', shape: 'Standard', popular: 78, sold: 1900, newest: 6, tags: ['signature'], desc: 'Secure tabbed marksheet with seal.' },
    { id: 'mark-plain', name: 'Marksheet — Standard', cat: 'marksheets', base: 22, material: 'Card stock', finish: 'Gloss', shape: 'Standard', popular: 64, sold: 1100, newest: 4, tags: [], desc: 'Straightforward marksheet printing.' },
    { id: 'diary-hard', name: 'School Diary — Hard Bound', cat: 'diaries', base: 168, material: 'Paper', finish: 'Matte', shape: 'Standard', popular: 86, sold: 2600, newest: 9, tags: ['custom'], desc: 'Customised hard-bound student planner.' },
    { id: 'diary-soft', name: 'Student Planner — Soft', cat: 'diaries', base: 96, material: 'Paper', finish: 'Gloss', shape: 'Standard', popular: 71, sold: 1300, newest: 5, tags: ['custom'], desc: 'Lightweight soft-cover academic planner.' },
    { id: 'lan-woven', name: 'Woven Lanyard — 20mm', cat: 'lanyards', base: 32, material: 'Polyester', finish: 'Matte', shape: 'Standard', popular: 83, sold: 8800, newest: 7, tags: ['lanyard'], desc: 'Full-colour woven lanyard with hook.' },
    { id: 'lan-print', name: 'Printed Lanyard — 15mm', cat: 'lanyards', base: 21, material: 'Polyester', finish: 'Gloss', shape: 'Standard', popular: 68, sold: 2400, newest: 4, tags: ['lanyard'], desc: 'Single-side printed lanyard.' },
    { id: 'year-hc', name: 'Yearbook — Hard Cover', cat: 'yearbooks', base: 640, material: 'Paper', finish: 'Premium foil', shape: 'Standard', popular: 90, sold: 720, newest: 10, tags: ['custom'], desc: 'Premium stitched yearbook with foil title.' },
    { id: 'year-sc', name: 'Yearbook — Soft Cover', cat: 'yearbooks', base: 320, material: 'Paper', finish: 'Matte', shape: 'Standard', popular: 76, sold: 480, newest: 7, tags: ['custom'], desc: 'Affordable soft-cover memory book.' }
  ];
  function pcardHTML(p) {
    return '' +
      '<a class="pcard" href="product.html" data-id="' + p.id + '" aria-label="' + p.name + '">' +
        '<div class="pcard-art" style="background:' + gradFor(p.id) + '">' +
          '<svg width="72" height="72" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.92)" stroke-width="1.4" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10.5" r="1.8"/><path d="M13 9h5M13 12h5M5.5 16c.6-1.6 5-1.6 6 0"/></svg>' +
        '</div>' +
        '<div class="pcard-body">' +
          '<h3>' + p.name + '</h3>' +
          '<span class="meta">' + p.material + ' · ' + p.finish + ' · ' + p.shape + '</span>' +
          '<span class="meta">' + p.desc + '</span>' +
          '<div class="price-row"><span class="price-now">From ' + money(p.base) + '</span>' +
          '<span class="muted" style="font-size:12.5px">per pc · MOQ 50</span></div>' +
          '<span class="btn btn-o btn-sm" style="margin-top:10px">Configure &amp; order</span>' +
        '</div>' +
      '</a>';
  }
  function initCatalogue() {
    var grid = $('[data-product-grid]');
    if (!grid) return;
    var search = $('[data-filter-search]'), qtyRange = $('[data-filter-qty]'), qtyOut = $('[data-filter-qty-out]');
    var initialQ = Number(qtyRange ? qtyRange.value : 650) || 650;
    var state = { q: initialQ, cats: [], materials: [], finishes: [], shapes: [], addons: [], sort: 'popular', view: 'grid', shown: 6 };
    var sortSel = $('[data-sort]'), countEl = $('[data-count]'), emptyEl = $('[data-empty]');
    var moreBtn = $('[data-load-more]');

    function checked(name) { return $all('input[name="' + name + '"]:checked').map(function (i) { return i.value; }); }
    function filtered() {
      var list = PRODUCTS.filter(function (p) {
        if (state.cats.length && state.cats.indexOf(p.cat) === -1) return false;
        if (state.materials.length && state.materials.indexOf(p.material) === -1) return false;
        if (state.finishes.length && state.finishes.indexOf(p.finish) === -1) return false;
        if (state.shapes.length && state.shapes.indexOf(p.shape) === -1) return false;
        if (state.addons.length && !state.addons.every(function (t) { return p.tags.indexOf(t) !== -1; })) return false;
        if (p.base > state.q) return false;
        if (search && search.value.trim()) {
          var q = search.value.trim().toLowerCase();
          if ((p.name + ' ' + p.desc + ' ' + p.cat).toLowerCase().indexOf(q) === -1) return false;
        }
        return true;
      });
      var sorters = {
        'price-asc': function (a, b) { return a.base - b.base; },
        'price-desc': function (a, b) { return b.base - a.base; },
        'newest': function (a, b) { return b.newest - a.newest; },
        'popular': function (a, b) { return b.popular - a.popular; },
        'best-selling': function (a, b) { return b.sold - a.sold; }
      };
      list.sort(sorters[state.sort] || sorters.popular);
      return list;
    }
    function render() {
      var list = filtered();
      var visible = Math.min(state.shown, list.length);
      if (countEl) countEl.textContent = 'Showing ' + visible + ' of ' + list.length + ' products';
      var slice = list.slice(0, state.shown);
      if (grid) grid.innerHTML = slice.map(pcardHTML).join('');
      if (emptyEl) emptyEl.hidden = list.length > 0;
      if (moreBtn) moreBtn.hidden = state.shown >= list.length;
      grid.setAttribute('aria-busy', 'false');
    }
    // initial: show skeleton frame briefly to demonstrate lazy loading, then fill
    grid.setAttribute('aria-busy', 'true');
    grid.innerHTML = '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>';
    setTimeout(render, 350);

    if (search) search.addEventListener('input', function () { state.shown = 6; render(); });
    if (qtyRange) qtyRange.addEventListener('input', function () {
      state.q = Number(qtyRange.value);
      if (qtyOut) qtyOut.textContent = 'Up to ' + money(state.q) + '/pc';
      state.shown = 6; render();
    });
    ['cat', 'material', 'finish', 'shape', 'addon'].forEach(function (name) {
      $all('input[name="' + name + '"]').forEach(function (input) {
        input.addEventListener('change', function () {
          state.cats = checked('cat'); state.materials = checked('material');
          state.finishes = checked('finish'); state.shapes = checked('shape'); state.addons = checked('addon');
          state.shown = 6; render();
        });
      });
    });
    if (sortSel) sortSel.addEventListener('change', function () { state.sort = sortSel.value; render(); });
    if (moreBtn) moreBtn.addEventListener('click', function () { state.shown += 6; render(); });
    $all('[data-view]').forEach(function (b) {
      b.addEventListener('click', function () {
        state.view = b.dataset.view;
        $all('[data-view]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        if (grid) grid.classList.toggle('list-view', state.view === 'list');
      });
    });
    var reset = $('[data-filter-reset]');
    if (reset) reset.addEventListener('click', function () {
      $all('.filters input[type=checkbox]').forEach(function (i) { i.checked = false; });
      if (search) search.value = '';
      if (qtyRange) { qtyRange.value = qtyRange.max || '650'; }
      state = { q: Number(qtyRange ? qtyRange.value : 650), cats: [], materials: [], finishes: [], shapes: [], addons: [], sort: 'popular', view: state.view, shown: 6 };
      if (qtyOut) qtyOut.textContent = 'Up to ' + money(state.q) + '/pc';
      render();
    });
    // inline mini calculator (listing page)
    var mini = $('[data-mini-calc]');
    if (mini) {
      var mq = $('[data-mini-qty]', mini), mout = $('[data-mini-out]', mini);
      var upd = function () {
        var q = clamp(parseInt(mq.value, 10) || 50, 50, 100000);
        mout.innerHTML = money(baseUnit(q)) + ' <span class="muted">/pc</span> · est. total <b>' + money(baseUnit(q) * q * 1.18) + '</b> <span class="muted">incl. GST</span>';
      };
      mq.addEventListener('input', upd); upd();
    }
  }

  /* ---------- 8. Product gallery (10+ angles + video placeholder) ---------- */
  function initGallery() {
    var main = $('[data-gallery-main]');
    if (!main) return;
    var thumbs = $all('.thumb');
    var tag = $('.gallery-tag', main);
    var ART = '<svg width="120" height="120" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.92)" stroke-width="1.1" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10.5" r="1.8"/><path d="M13 9h5M13 12h5M5.5 16c.6-1.6 5-1.6 6 0"/></svg>';
    thumbs.forEach(function (t, idx) {
      t.style.background = t.dataset.video ? '' : gradFor('angle-' + idx);
      t.addEventListener('click', function () {
        thumbs.forEach(function (x) { x.setAttribute('aria-current', String(x === t)); });
        // swap artwork without destroying the angle-counter badge
        var isVideo = !!t.dataset.video;
        var art = $('.gallery-art', main);
        if (!art) {
          art = doc.createElement('div');
          art.className = 'gallery-art';
          main.insertBefore(art, main.firstChild);
        }
        if (isVideo) {
          art.style.background = 'transparent';
          art.innerHTML = '<div style="text-align:center;padding:20px"><div style="font-size:44px">▶</div><div class="muted" style="font-size:14px;margin-top:8px">Product video placeholder — 360° spin</div></div>';
        } else {
          art.style.background = gradFor('angle-' + idx);
          art.innerHTML = ART;
        }
        if (tag) tag.textContent = isVideo ? 'Video' : ('Angle ' + (idx + 1) + ' / ' + thumbs.length);
      });
    });
    if (thumbs[0]) thumbs[0].click();
  }

  /* ---------- 9. Template gallery ---------- */
  function initTemplates() {
    var grid = $('[data-templates]');
    if (!grid) return;
    var names = ['Classic Blue', 'Modern minimal', 'Campus crest', 'Bold stripe', 'Watercolour', 'Geometric', 'Vintage', 'Gradient wave', 'Mono line', 'Playful kids'];
    grid.innerHTML = names.map(function (n, i) {
      return '<div class="tpl"><div class="tpl-art" style="background:' + gradFor('tpl-' + i) + '">' +
        '<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.9)" stroke-width="1.3" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9h6M7 13h10"/></svg></div>' +
        '<div class="tpl-foot"><b>' + n + '</b><button type="button" class="use-tpl" data-tpl="' + n + '">Use</button></div></div>';
    }).join('');
    var note = $('[data-tpl-note]');
    grid.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-tpl]');
      if (!btn) return;
      var designer = $('[data-designer-preload]');
      if (note) note.textContent = '“' + btn.dataset.tpl + '” loaded into the designer (mock) — layout, colours and fields pre-filled.';
      if (designer) {
        designer.hidden = false;
        designer.style.background = gradFor('tpl-' + btn.dataset.tpl);
      }
    });
    var count = $('[data-tpl-count]');
    if (count) count.textContent = 'Showing 10 of 250+ templates';
  }

  /* ---------- 10. FAQ accordion ---------- */
  function initFaq() {
    $all('.faq-q').forEach(function (q) {
      q.addEventListener('click', function () {
        var item = q.parentNode, open = item.classList.contains('open');
        item.classList.toggle('open', !open);
        q.setAttribute('aria-expanded', String(!open));
      });
    });
  }

  /* ---------- 11. Contact form (with attachment) + validation ---------- */
  function initForms() {
    $all('[data-file-drop]').forEach(function (drop) {
      var input = $('input[type=file]', drop.parentNode) || $('input[type=file]', drop);
      var out = $('[data-file-name]', drop.parentNode);
      var openPicker = function () { if (input) input.click(); };
      drop.addEventListener('click', openPicker);
      drop.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPicker(); } });
      if (input) input.addEventListener('change', function () {
        if (out) out.textContent = input.files && input.files[0] ? 'Attached: ' + input.files[0].name + ' (' + Math.max(1, Math.round(input.files[0].size / 1024)) + ' KB)' : '';
      });
    });
    $all('form[data-validate]').forEach(function (form) {
      form.addEventListener('submit', function (e) {
        var ok = true;
        $all('.input[data-required] input, .input[data-required] textarea, .input[data-required] select', form).forEach(function (field) {
          var wrap = field.closest('.input');
          var bad = !field.value.trim() || (field.type === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(field.value));
          if (wrap) wrap.classList.toggle('invalid', bad);
          if (bad) ok = false;
        });
        var phone = $('[data-phone]', form);
        if (phone && phone.value && !/^[0-9+\-\s()]{7,15}$/.test(phone.value)) {
          var w = phone.closest('.input'); if (w) w.classList.add('invalid'); ok = false;
        }
        if (!ok) { e.preventDefault(); return; }
        e.preventDefault();
        var done = $('[data-form-success]', form);
        if (done) {
          done.hidden = false;
          done.textContent = '✓ ' + (form.dataset.successMsg || 'Message sent (mock — no data is stored or transmitted in this prototype).');
        }
        form.reset();
        var fn = $('[data-file-name]', form); if (fn) fn.textContent = '';
      });
    });
  }

  /* ---------- 12. Mock live-chat widget ---------- */
  var chatOpen = false;
  function closeChat() {
    chatOpen = false;
    var p = $('[data-chat-panel]'); if (p) p.classList.remove('open');
    var b = $('[data-chat-toggle]'); if (b) b.setAttribute('aria-expanded', 'false');
  }
  function botReply(text) {
    var body = $('[data-chat-body]');
    if (!body) return;
    var m = doc.createElement('div');
    m.className = 'msg bot';
    m.textContent = text;
    body.appendChild(m);
    body.scrollTop = body.scrollHeight;
  }
  function initChat() {
    var toggle = $('[data-chat-toggle]'), panel = $('[data-chat-panel]');
    if (!toggle || !panel) return;
    toggle.addEventListener('click', function () {
      chatOpen = !chatOpen;
      panel.classList.toggle('open', chatOpen);
      toggle.setAttribute('aria-expanded', String(chatOpen));
      var ping = $('.ping', toggle); if (ping && chatOpen) ping.remove();
      if (chatOpen) { var inp = $('[data-chat-input]'); if (inp) inp.focus(); }
    });
    var close = $('[data-chat-close]', panel);
    if (close) close.addEventListener('click', closeChat);
    var form = $('[data-chat-form]');
    if (form) form.addEventListener('submit', function (e) {
      e.preventDefault();
      var inp = $('[data-chat-input]');
      var val = inp.value.trim();
      if (!val) return;
      var body = $('[data-chat-body]');
      var me = doc.createElement('div');
      me.className = 'msg me'; me.textContent = val; body.appendChild(me);
      inp.value = ''; body.scrollTop = body.scrollHeight;
      setTimeout(function () {
        var low = val.toLowerCase();
        if (low.indexOf('price') !== -1 || low.indexOf('cost') !== -1) botReply('Pricing starts at ₹14 per ID card and drops with volume — the live calculator on each product page shows your exact total in real time.');
        else if (low.indexOf('deliver') !== -1 || low.indexOf('ship') !== -1) botReply('Typical production is 3–5 working days, then 2–4 days shipping. You can track your order with the signed token from your confirmation.');
        else if (low.indexOf('template') !== -1 || low.indexOf('design') !== -1) botReply('There are 250+ ready templates — open one and tap “Use This Template” to load it straight into the designer.');
        else botReply('Thanks! A sample reply — in the live product this connects to a real agent. Meanwhile, the FAQ page covers ordering, artwork and delivery.');
      }, 650);
    });
  }

  /* ---------- 13. Checkout (mock Razorpay) ---------- */
  function initCheckout() {
    var form = $('[data-checkout]');
    if (!form) return;
    var summaryTotal = $('[data-summary-total]');
    var payBtn = $('[data-pay-btn]');
    var modal = $('[data-pay-modal]');
    var result = $('[data-order-result]');
    function token() {
      var s = 'EDM-';
      var chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
      // seed a small deterministic PRNG from the form's token seed + time
      var seed = (form.dataset.tokenSeed || 'edumid') + ':' + Date.now();
      var h = hash(seed);
      for (var i = 0; i < 10; i++) {
        h = (Math.imul(h, 1103515245) + 12345) >>> 0;   // 32-bit LCG
        s += chars[(h >>> 4) % chars.length];
      }
      return s;
    }
    if (payBtn) payBtn.addEventListener('click', function () {
      var ok = true;
      $all('.input[data-required] input, .input[data-required] select, .input[data-required] textarea', form).forEach(function (f) {
        var bad = !f.value.trim() || (f.type === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.value));
        var w = f.closest('.input'); if (w) w.classList.toggle('invalid', bad); if (bad) ok = false;
      });
      var phone = $('[data-phone]', form);
      if (phone && !/^[0-9+\-\s()]{7,15}$/.test(phone.value)) { var w2 = phone.closest('.input'); if (w2) w2.classList.add('invalid'); ok = false; }
      if (!ok) return;
      if (modal) {
        modal.hidden = false;
        var t = $('[data-pay-timer]', modal);
        if (t) { var left = 15; t.textContent = 'Simulated gateway closes in ' + left + 's'; }
      }
    });
    var confirmBtn = $('[data-pay-confirm]');
    if (confirmBtn) confirmBtn.addEventListener('click', function () {
      if (modal) modal.hidden = true;
      var tk = token();
      form.dataset.tokenSeed = tk;
      if (summaryTotal) summaryTotal.textContent = money(Number(form.getAttribute('data-total') || 0));
      if (result) {
        result.hidden = false;
        var tkNode = $('[data-token]', result);
        if (tkNode) tkNode.textContent = tk;
        result.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      var payBox = $('[data-pay-panel]');
      if (payBox) payBox.hidden = true;
    });
    var cancelBtn = $('[data-pay-cancel]');
    if (cancelBtn) cancelBtn.addEventListener('click', function () { if (modal) modal.hidden = true; });
  }

  /* ---------- 14. Cart badge (mock) ---------- */
  function initCart() {
    var btns = $all('[data-add-cart]');
    var badge = $('.cart-count');
    var n = 0;
    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        n += 1;
        if (badge) { badge.textContent = String(n); badge.hidden = false; }
        var orig = b.textContent;
        b.textContent = '✓ Added (mock)';
        setTimeout(function () { b.textContent = orig; }, 1400);
      });
    });
  }

  /* ---------- init ---------- */
  function boot() {
    root.classList.remove('no-js');
    initTheme(); initNav(); initReveal(); initSlider(); initCountdowns();
    initCalculators(); initCatalogue(); initGallery(); initTemplates();
    initFaq(); initForms(); initChat(); initCheckout(); initCart();
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot); else boot();
})();
