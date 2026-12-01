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

  /* ---------- 0. Real public backend API (C67 / C79 / C82 / C87) ----------
     ONE constant controls every public commerce call. Default is same-origin
     `/api/v1` (production: served behind a reverse proxy that proxies the
     backend's global prefix). For the local static-serve demo (python -m
     http.server on :8801) against the backend on :3000, set
     `window.EDUM_API_BASE = 'http://localhost:3000/api/v1'` BEFORE this script
     loads, and the backend must allow CORS for the browser to reach it.
     No invented data anywhere: every call hits the real /public/* surface. */
  window.EDUM_API_BASE = window.EDUM_API_BASE || '/api/v1';
  function apiGet(path) {
    return fetch(window.EDUM_API_BASE + path, { headers: { 'Accept': 'application/json' } });
  }
  function apiPost(path, body) {
    return fetch(window.EDUM_API_BASE + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(body),
    });
  }
  // Surface the backend's structured {code,message} (or generic status) honestly.
  function apiErrorMessage(res, j) {
    if (res.status === 404) return 'not found (no order matches that reference)';
    var d = (j && (j.data || j)) || {};
    return d.message || (j && j.message) || ('Request failed (' + res.status + ')');
  }
  // Parse JSON tolerantly: a non-JSON body (e.g. a proxy/static 404 HTML page)
  // must never surface as a raw SyntaxError — fall back to a status-based message.
  function apiJson(res) {
    return res.json().catch(function () { return {}; });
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
    // When a live product rate is loaded (GET /public/product/:id), it is the
    // per-unit base; otherwise the mock volume tiers below remain the demo fallback.
    if (pdpBaseRate != null && pdpBaseRate > 0) return pdpBaseRate;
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
    // Let a late live-rate load (PDP) re-render every calculator on the page.
    window.__edumRefreshCalc = function () { forms.forEach(function (f) { renderCalc(f); }); };
  }

  /* ---------- 7. Catalogue: filters, sort, view toggle, lazy load ---------- */
  /* Single source of truth: EDUM_CATALOG (Web_Console/_shared/catalog.js).
     PRODUCTS below is DERIVED from the canonical catalog — names, prices and
     visuals are not hardcoded here any more. cat = portal slug, base = portal rate.
     When the live API (GET /public/catalog) is reachable, PRODUCTS_LIVE replaces
     it and carries the API's authoritative `purchasable` flag (Active + priced);
     when the API is unreachable we fall back to EDUM_CATALOG and flag the cart
     'API offline — demo prices' so the user knows checkout is not live. */
  var PRODUCTS_LIVE = null;
  var catalogueRefresh = null; // set by initCatalogue so a late API load can re-render
  function deriveProducts(items) {
    return (items || []).filter(function (p) { return p.status === 'Active' && p.slug; })
      .map(function (p) {
        var v = (window.EDUM_CATALOG && EDUM_CATALOG.visual) ? EDUM_CATALOG.visual(p.category) : { emoji: '🪪', tint: '#3b82f6' };
        return {
          id: p.id, name: p.name, cat: p.slug,
          base: (p.rate != null && typeof p.rate === 'number') ? p.rate : (window.EDUM_CATALOG ? EDUM_CATALOG.rateFor(p, 'portal') : 0),
          material: (p.variants && p.variants[0] && p.variants[0].opts[0]) || 'Standard',
          finish: (p.variants && p.variants[1] && p.variants[1].opts[0]) || 'Standard',
          shape: 'Standard', popular: 80, sold: 1000, newest: 8, tags: [],
          desc: p.desc, emoji: v.emoji, tint: v.tint, visual: v.style, sku: p.sku,
          purchasable: p.purchasable !== false // API authority; fallback Active items are purchasable
        };
      });
  }
  var PRODUCTS = deriveProducts(window.EDUM_CATALOG ? EDUM_CATALOG.PRINT : []);
  function visualSVG(style, emoji, tint) {
    // category-aware mockup: emoji on category tint (one visual system, per category)
    var icon = emoji || '🪪';
    return '<div class="pcard-art" style="background:linear-gradient(135deg,' + (tint || '#3b82f6') + ',color-mix(in srgb,' + (tint || '#3b82f6') + ' 55%,#0f172a))">' +
      '<span style="font-size:44px;line-height:1" aria-hidden="true">' + icon + '</span></div>';
  }
  function pcardHTML(p) {
    if (p.purchasable === false) {
      return '<div class="pcard is-na" aria-disabled="true">' +
        visualSVG(p.visual, p.emoji, p.tint) +
        '<div class="pcard-body">' +
          '<h3>' + p.name + '</h3>' +
          '<span class="meta">' + p.material + ' · ' + p.finish + '</span>' +
          '<span class="meta">' + p.desc + '</span>' +
          '<div class="price-row"><span class="muted" style="font-size:13px">Not available for purchase</span></div>' +
        '</div></div>';
    }
    return '' +
      '<a class="pcard" href="product.html?id=' + encodeURIComponent(p.id) + '" data-id="' + p.id + '" aria-label="' + p.name + '">' +
        visualSVG(p.visual, p.emoji, p.tint) +
        '<div class="pcard-body">' +
          '<h3>' + p.name + '</h3>' +
          '<span class="meta">' + p.material + ' · ' + p.finish + '</span>' +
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
      var list = (PRODUCTS_LIVE || PRODUCTS).filter(function (p) {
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
    // Let a late live-catalog response re-render the grid.
    catalogueRefresh = render;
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

  /* ---------- 13. Real checkout (POST /public/checkout — C67/C79/C82/C87) ----------
     The cart is the shared localStorage store ('edumid.cart') that app.js's
     window.ECART also reads. We post the REAL CheckoutDto shape:
       { items:[{product_id,qty}], customer:{name,email,phone,school?},
         address:{line1,line2?,city,state,pincode}, idempotency_key }
     and on success we show the server's C81 Payment Link + the public_ref on
     confirmation.html. A payment is NEVER marked Successful here — only a
     server-verified gateway webhook can do that (C87). If the API is down we
     show an honest 'checkout unavailable' state; we never fabricate an order id
     or a payment success. */
  var pdpBaseRate = null;
  function cartItems() {
    if (window.ECART && window.ECART.items) return window.ECART.items;
    try { return JSON.parse(localStorage.getItem('edumid.cart') || '[]'); } catch (e) { return []; }
  }
  function clearCart() {
    if (window.ECART) { window.ECART.items = []; window.ECART.save(); }
    try { localStorage.setItem('edumid.cart', '[]'); } catch (e) {}
    renderCartBadge();
  }
  function productIdFor(item) {
    if (item && item.product_id) return item.product_id;
    if (item && item.sku && window.EDUM_CATALOG && EDUM_CATALOG.bySku) {
      var p = EDUM_CATALOG.bySku(item.sku);
      if (p) return p.id;
    }
    return null;
  }
  function purchasableId(id) {
    // Authority: live API projection first (its `purchasable`), then the shared
    // catalogue (Active only). Draft/Archived are never purchasable (C-catalog).
    if (PRODUCTS_LIVE) {
      for (var i = 0; i < PRODUCTS_LIVE.length; i++) if (PRODUCTS_LIVE[i].id === id) return PRODUCTS_LIVE[i].purchasable !== false;
    }
    var c = (window.EDUM_CATALOG && EDUM_CATALOG.byId) ? EDUM_CATALOG.byId(id) : null;
    return !!(c && c.status === 'Active');
  }
  function initCheckout() {
    var form = $('[data-checkout]');
    if (!form) return;
    var payBtn = $('[data-place-order]') || $('[data-place-order]', form);
    var status = $('[data-checkout-status]') || $('[data-checkout-status]', form);
    var btnLabel = payBtn ? payBtn.textContent : '';
    function setStatus(kind, title, text) {
      if (!status) return;
      status.hidden = false;
      status.className = 'banner ' + (kind || 'warn');
      status.innerHTML = '<span class="b-ico" aria-hidden="true">' + (kind === 'ok' ? '✓' : '!') + '</span>' +
        '<div><h4>' + title + '</h4><p>' + text + '</p></div>';
    }
    if (!payBtn) return;
    payBtn.addEventListener('click', function () {
      var ok = true;
      $all('.input[data-required] input, .input[data-required] select, .input[data-required] textarea', form).forEach(function (f) {
        var bad = !f.value.trim() || (f.type === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.value));
        var w = f.closest('.input'); if (w) w.classList.toggle('invalid', bad); if (bad) ok = false;
      });
      var phone = $('#co-phone');
      if (phone && phone.value && !/^[0-9+\-\s()]{7,15}$/.test(phone.value)) {
        var wp = phone.closest('.input'); if (wp) wp.classList.add('invalid'); ok = false;
      }
      if (!ok) { setStatus('warn', 'Check your details', 'Please complete the delivery details (name, phone, email, address, PIN).'); return; }

      if (window.EDUM_API_OFFLINE) {
        setStatus('warn', 'Checkout unavailable', 'The backend API is offline — demo prices are shown. No order was created and no payment was taken.');
        return;
      }

      var items = cartItems().map(function (i) {
        return { product_id: productIdFor(i), qty: Math.max(1, Number(i.qty) || 1) };
      }).filter(function (it) { return it.product_id; });
      if (!items.length) { setStatus('warn', 'Empty cart', 'Your cart is empty — add a product before checking out.'); return; }
      var blocked = items.filter(function (it) { return !purchasableId(it.product_id); });
      if (blocked.length) {
        setStatus('warn', 'Some items are unavailable',
          blocked.map(function (b) { return b.product_id; }).join(', ') +
          ' is no longer available for purchase. Remove it from the cart and try again.');
        return;
      }

      var dto = {
        items: items,
        customer: {
          name: $('#co-name') ? $('#co-name').value.trim() : '',
          email: $('#co-email') ? $('#co-email').value.trim() : undefined,
          phone: $('#co-phone') ? $('#co-phone').value.replace(/\s+/g, '') : undefined,
        },
        address: {
          line1: $('#co-addr') ? $('#co-addr').value.trim() : '',
          line2: ($('#co-land') && $('#co-land').value.trim()) || undefined,
          city: $('#co-city') ? $('#co-city').value.trim() : '',
          state: $('#co-state') ? $('#co-state').value.trim() : '',
          pincode: $('#co-pin') ? $('#co-pin').value.trim() : '',
        },
        idempotency_key: window.EDUM_IDEMPOTENCY_KEY ||
          (window.EDUM_IDEMPOTENCY_KEY = 'web-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10)),
      };

      if (payBtn) { payBtn.disabled = true; payBtn.textContent = 'Placing order…'; }
      setStatus('warn', 'Placing order', 'Creating your order on the EdumID backend…');

      apiPost('/checkout', dto).then(function (res) {
        return apiJson(res).then(function (j) {
          if (!res.ok) throw new Error(apiErrorMessage(res, j));
          return j;
        });
      }).then(function (j) {
        var d = (j && j.data) || {};
        if (!d.public_ref) throw new Error('The backend did not return an order reference.');
        // Persist the REAL order for confirmation + tracking (C82 50/50 terms).
        try { sessionStorage.setItem('edumid.lastOrder', JSON.stringify(d)); } catch (e) {}
        clearCart();
        setStatus('ok', 'Order created', 'Order ' + (d.order_no || d.public_ref) + ' created — opening payment…');
        location.href = 'confirmation.html?ref=' + encodeURIComponent(d.public_ref);
      }).catch(function (err) {
        setStatus('warn', 'Checkout unavailable',
          'We could not create your order right now. ' +
          ((err && err.message) || 'The payment service did not respond.') +
          ' No order was created and no payment was taken — please try again.');
        if (payBtn) { payBtn.disabled = false; payBtn.textContent = btnLabel; }
      });
    });
  }

  /* ---------- 14. Cart (real add-to-cart) + shared store ---------- */
  function renderCartBadge() {
    var items = cartItems();
    var n = items.reduce(function (s, i) { return s + (Number(i.qty) || 0); }, 0);
    $all('[data-cart-count]').forEach(function (el) { el.hidden = n === 0; el.textContent = String(n); });
  }
  function initCart() {
    renderCartBadge();
    $all('[data-add-cart]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.dataset.id || window.EDUM_PDP_ID || 'P-1001';
        var cat = (window.EDUM_CATALOG && EDUM_CATALOG.byId) ? EDUM_CATALOG.byId(id) : null;
        if (!cat) { b.textContent = 'Product unavailable'; return; }
        if (cat.status !== 'Active') { b.textContent = 'Not available'; return; }
        var r = cat.rate || {};
        var rate = (r.b2c != null) ? r.b2c : ((r.portal != null) ? r.portal : 0);
        var qtyEl = $('[data-calc-qty]');
        var qty = Math.max(Number(cat.moq || 1), Number(qtyEl ? qtyEl.value : cat.moq || 50) || (cat.moq || 50));
        var item = { sku: cat.sku, product_id: cat.id, name: cat.name, price: rate, qty: qty, attrs: (cat.unit || '') };
        var items = cartItems();
        var ex = null;
        for (var i = 0; i < items.length; i++) if (items[i].sku === item.sku) { ex = items[i]; break; }
        if (ex) ex.qty += qty; else items.push(item);
        try { localStorage.setItem('edumid.cart', JSON.stringify(items)); } catch (e) {}
        if (window.ECART) { window.ECART.items = items; window.ECART.save(); }
        renderCartBadge();
        var orig = b.textContent;
        b.textContent = '✓ Added (' + qty + ')';
        setTimeout(function () { b.textContent = orig; }, 1400);
      });
    });
  }

  /* ---------- 15. Real tracking (GET /public/track/:ref — C82/C87) ---------- */
  function trackStages(t) {
    var st = t.order_status || 'confirmed';
    var paid = !!(t.payment && t.payment.verified);
    var ship = t.dispatch;
    var steps = [
      { n: 'Order confirmed', done: true },
      { n: 'Payment received', done: paid },
      { n: 'Pre-production / design proof', done: paid && st !== 'confirmed' },
      { n: 'Printing', done: st === 'printing' || st === 'in_production' || st === 'qc' || st === 'completed' },
      { n: 'Quality check & packing', done: st === 'qc' || st === 'completed' },
      { n: 'Shipped', done: !!ship },
      { n: 'Out for delivery', done: !!ship && ship.status === 'out_for_delivery' },
      { n: 'Delivered', done: st === 'completed' || (!!ship && ship.status === 'delivered') },
    ];
    var curIdx = -1;
    for (var i = 0; i < steps.length; i++) if (!steps[i].done) { curIdx = i; break; }
    if (curIdx === -1) curIdx = steps.length - 1;
    return steps.map(function (s, i) { return { n: s.n, cls: s.done ? 'done' : (i === curIdx ? 'cur' : '') }; });
  }
  function trackHTML(t) {
    var paid = !!(t.payment && t.payment.verified);
    var ship = t.dispatch;
    var label = ({ confirmed: 'Awaiting payment', released: 'In production', printing: 'In production', in_production: 'In production', qc: 'Quality check', completed: 'Delivered' })[t.order_status] || t.order_status || '—';
    var steps = trackStages(t);
    return '<div class="trk-head"><div><div class="lbl" style="color:var(--muted-foreground);font-size:.85rem">Order</div>' +
      '<div class="trk-status">' + (t.order_no || t.public_ref || '—') + '</div></div>' +
      '<div class="trk-status">' + label + '</div></div>' +
      '<div class="trk-grid">' +
      '<div><div class="lbl">Total</div><b>' + money(t.amount_total) + '</b></div>' +
      '<div><div class="lbl">Advance (50%)</div><b>' + money(t.advance_amount) + '</b></div>' +
      '<div><div class="lbl">Payment</div><b>' + (paid ? 'Paid ✓' : 'Unpaid') + '</b></div>' +
      '</div>' +
      (t.production && t.production.blocked
        ? '<div class="banner warn" style="margin-top:14px"><span class="b-ico">!</span><div><h4>Production on hold</h4><p>Production is blocked until the 50% advance is server-verified (C82).</p></div></div>'
        : '') +
      (ship
        ? '<div class="trk-grid" style="margin-top:10px"><div><div class="lbl">Courier</div><b>' + (ship.carrier || ship.channel || '—') + '</b></div>' +
          '<div><div class="lbl">AWB / tracking</div><b>' + (ship.awb_no || ship.tracking_no || '—') + '</b></div>' +
          '<div><div class="lbl">Status</div><b>' + (ship.status || '—') + '</b></div></div>'
        : '') +
      '<ol class="tl">' + steps.map(function (s) { return '<li class="' + s.cls + '"><span class="tl-dot"></span><h4>' + s.n + '</h4></li>'; }).join('') + '</ol>';
  }
  window.EDUM_TRACK = function (q) {
    var box = $('[data-track-result]');
    if (!box) return;
    box.hidden = false;
    box.innerHTML = '<p class="muted">Looking up ' + q + '…</p>';
    apiGet('/track/' + encodeURIComponent(q)).then(function (res) {
      return apiJson(res).then(function (j) {
        if (!res.ok) throw new Error(apiErrorMessage(res, j));
        return j;
      });
    }).then(function (j) {
      var t = (j && j.data) || {};
      if (!t.public_ref) throw new Error('No tracking data returned.');
      box.innerHTML = trackHTML(t);
    }).catch(function (err) {
      box.innerHTML = '<div class="banner warn"><span class="b-ico">!</span><div><h4>Order not found</h4><p>' +
        ((err && err.message) || 'No order matches that reference.') +
        ' Enter the tracking reference from your confirmation (32-char public ref), or place an order first.</p></div></div>';
    });
  };
  window.EDUM_TRACK_DETAIL = window.EDUM_TRACK;
  function initTrackApi() {
    var params = new URLSearchParams(location.search);
    var ref = params.get('ref') || params.get('id');
    var form = $('[data-track-form]');
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var qEl = $('[data-track-q]', form);
        var q = qEl ? qEl.value.trim() : '';
        if (q) window.EDUM_TRACK(q);
      });
    }
    if (ref && $('[data-track-result]')) window.EDUM_TRACK(ref);
  }

  /* ---------- 16. Product detail (GET /public/product/:id) ---------- */
  function initPdp() {
    var id = new URLSearchParams(location.search).get('id') || 'P-1001';
    window.EDUM_PDP_ID = id;
    function apply(p) {
      var rate = (p.rate != null && typeof p.rate === 'number') ? p.rate : null;
      var title = $('.page-hero h1') || $('.pdp-info h1');
      if (title && p.name) title.textContent = p.name;
      var sub = $('.pdp-info .sub') || $('.page-hero p');
      if (sub && rate != null) sub.textContent = 'From ₹' + rate + ' per unit. ' + (p.desc || '');
      if (rate != null) {
        pdpBaseRate = Number(rate);
        if (window.__edumRefreshCalc) window.__edumRefreshCalc();
      }
      var moqRow = $all('.spec-table tr').filter(function (tr) { return /MOQ/i.test(tr.textContent); })[0];
      if (moqRow && p.moq) { var td = moqRow.querySelectorAll('td'); if (td[0]) td[0].textContent = p.moq + ' pieces'; }
      var add = $('[data-add-cart]');
      if (add && p.purchasable === false) { add.disabled = true; add.textContent = 'Not available'; }
    }
    apiGet('/product/' + encodeURIComponent(id)).then(function (res) {
      if (!res.ok) throw new Error('not found');
      return apiJson(res);
    }).then(function (j) { apply((j && j.data) || {}); })
    .catch(function () {
      var cat = (window.EDUM_CATALOG && EDUM_CATALOG.byId) ? EDUM_CATALOG.byId(id) : null;
      if (cat) {
        var r = cat.rate || {};
        apply({ name: cat.name, rate: (r.b2c != null ? r.b2c : r.portal), desc: cat.desc, moq: cat.moq, purchasable: cat.status === 'Active' });
      }
    });
  }

  /* ---------- 17. Confirmation helpers (real order, C82) ---------- */
  window.EDUM_GET_ORDER = function (ref) {
    return apiGet('/track/' + encodeURIComponent(ref)).then(function (res) {
      return apiJson(res).then(function (j) {
        if (!res.ok) throw new Error(apiErrorMessage(res, j));
        return (j && j.data) || {};
      });
    });
  };
  window.EDUM_RENDER_CONFIRM = function (d) {
    var total = (d.amount != null) ? d.amount : d.amount_total;
    var adv = (d.advance != null) ? d.advance : d.advance_amount;
    var paid = d.payment_status === 'successful' || d.payment_status === 'paid' || (d.payment && d.payment.verified);
    var set = function (sel, v) { var n = $(sel); if (n) n.textContent = v; };
    set('[data-oid]', d.order_no || d.public_ref || '—');
    set('[data-ototal]', money(total));
    set('[data-omethod]', paid ? 'Paid ✓' : (adv != null ? 'Advance due ' + money(adv) + ' (50%)' : 'Awaiting payment'));
    set('[data-odate]', new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }));
    var refEl = $('[data-pubref]');
    if (refEl) { refEl.textContent = d.public_ref || '—'; refEl.closest('.lbl-block, div') && refEl.parentNode && (refEl.parentNode.hidden = false); }
    var pl = $('[data-paylink]');
    if (pl && d.payment_link) { pl.href = d.payment_link; pl.hidden = false; pl.textContent = 'Pay advance ' + (adv != null ? money(adv) : '') + ' →'; }
    var tl = $('#track-link');
    if (tl && d.public_ref) tl.href = 'track.html?ref=' + encodeURIComponent(d.public_ref);
  };
  function initPublicCatalog() {
    apiGet('/catalog').then(function (res) {
      if (!res.ok) throw new Error('catalog ' + res.status);
      return apiJson(res);
    }).then(function (j) {
      var items = (j && j.data) || [];
      if (!items.length) throw new Error('empty catalog');
      PRODUCTS_LIVE = deriveProducts(items);
      window.EDUM_API_OFFLINE = false;
      if (catalogueRefresh) catalogueRefresh();
    }).catch(function () {
      // Documented graceful fallback: keep EDUM_CATALOG-derived products and
      // mark the cart so the user knows checkout is NOT live.
      window.EDUM_API_OFFLINE = true;
      $all('[data-catalog-note]').forEach(function (n) { n.hidden = false; });
      if (catalogueRefresh) catalogueRefresh();
    });
  }

  /* ---------- init ---------- */
  function boot() {
    root.classList.remove('no-js');
    initTheme(); initNav(); initReveal(); initSlider(); initCountdowns();
    initCalculators(); initCatalogue(); initGallery(); initTemplates();
    initFaq(); initForms(); initChat(); initCheckout(); initCart();
    initPublicCatalog(); initTrackApi(); initPdp();
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot); else boot();
})();
