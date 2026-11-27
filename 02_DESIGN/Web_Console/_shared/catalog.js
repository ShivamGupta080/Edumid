/* ============================================================================
   EDUMID — CANONICAL PRODUCT CATALOG (single source of truth)
   ----------------------------------------------------------------------------
   Every surface reads from this ONE file:
     • ecommerce_storefront.html / role consoles  -> Web_Console/_shared/catalog.js
     • public portal (website)                     -> ../_shared/catalog.js
     • mobile role prototypes                      -> Mobile_Design/_shared/…
   No surface hardcodes product names, prices or visuals any more.

   Line = product family. All prices are ₹ per unit (exclusive of GST).
   Channel rates come from the Super Admin master (SA_productCatalog):
     portal / b2c / b2b / vendor / subvendor.

   Visual = category-aware mockup style, keyed by `category` (see VISUAL below).
   `line`: 'print' (physical goods, sold via portal/storefront/consoles)
           'digital' (mobile credentials — NFC ID card, digital certificates).
   ========================================================================== */
(function (root) {
  'use strict';

  // ---- category -> mockup visual (drives every surface's product card) ----
  var VISUAL = {
    'ID Cards':     { style: 'idcard',   emoji: '🪪', tint: '#3b82f6', icon: 'creditCard' },
    'Badges':       { style: 'badge',    emoji: '📛', tint: '#64748b', icon: 'award' },
    'Lanyards':     { style: 'lanyard',  emoji: '🎗', tint: '#ec4899', icon: 'link' },
    'Photobooks':   { style: 'book',     emoji: '📖', tint: '#10b981', icon: 'bookOpen' },
    'Diaries':      { style: 'diary',    emoji: '📓', tint: '#f59e0b', icon: 'bookOpen' },
    'Mugs':         { style: 'mug',      emoji: '☕', tint: '#ef4444', icon: 'star' },
    'Reprint Packs':{ style: 'reprint',  emoji: '🔄', tint: '#14b8a6', icon: 'copy' },
    'Certificates': { style: 'cert',     emoji: '📜', tint: '#8b5cf6', icon: 'fileText' },
    'Accessories':  { style: 'accessory',emoji: '🎒', tint: '#06b6d4', icon: 'package' }
  };

  // ---- PRINT products (master catalog: P-1001…P-1010) ----
  // status: 'Active' | 'Draft' | 'Archived'  → Draft/Archived hidden on storefront/portal.
  // slug = public-portal category slug (id-cards / certificates / marksheets / diaries / lanyards / yearbooks)
  var PRINT = [
    { id: 'P-1001', sku: 'EDU-ID-DS', name: 'PVC ID Card · Dual Side', category: 'ID Cards', slug: 'id-cards',
      status: 'Active', desc: 'Standard PVC student identity card, double-sided, lamination included. Portrait 54×86mm.',
      rate: { portal: 140, b2c: 140, b2b: 110, vendor: 130, subvendor: 125 }, unit: 'per card', moq: 50,
      variants: [{ name: 'Size', opts: ['54×86mm', 'A7'] }, { name: 'Finish', opts: ['Glossy', 'Matte'] }, { name: 'Lamination', opts: ['Single side', 'Both sides'] }] },
    { id: 'P-1002', sku: 'EDU-ID-SS', name: 'PVC ID Card · Single Side', category: 'ID Cards', slug: 'id-cards',
      status: 'Active', desc: 'Single-side PVC student identity card. Lighter card for exam-hall and library use.',
      rate: { portal: 110, b2c: 110, b2b: 85, vendor: 100, subvendor: 96 }, unit: 'per card', moq: 50,
      variants: [{ name: 'Size', opts: ['54×86mm'] }, { name: 'Finish', opts: ['Glossy'] }] },
    { id: 'P-1003', sku: 'EDU-PB-A4-40', name: 'Photobook · A4 40p', category: 'Photobooks', slug: 'yearbooks',
      status: 'Active', desc: 'A4 landscape photobook, 40 pages, hardcover with photo cover. Premium school yearbook.',
      rate: { portal: 720, b2c: 720, b2b: 580, vendor: 680, subvendor: 650 }, unit: 'per book', moq: 5,
      variants: [{ name: 'Cover', opts: ['Hardcover', 'Softcover'] }, { name: 'Pages', opts: ['40p', '60p'] }] },
    { id: 'P-1004', sku: 'EDU-PB-A5-20', name: 'Photobook · A5 20p', category: 'Photobooks', slug: 'yearbooks',
      status: 'Active', desc: 'A5 softcover photobook, 20 pages. Compact keepsake / gift edition.',
      rate: { portal: 180, b2c: 180, b2b: 145, vendor: 168, subvendor: 158 }, unit: 'per book', moq: 5,
      variants: [{ name: 'Cover', opts: ['Softcover'] }, { name: 'Pages', opts: ['20p', '32p'] }] },
    { id: 'P-1005', sku: 'EDU-DR-27', name: 'School Diary 2027', category: 'Diaries', slug: 'diaries',
      status: 'Active', desc: 'Academic diary 2027, A5, 1-page-per-day, school-branded cover with student name.',
      rate: { portal: 150, b2c: 150, b2b: 120, vendor: 140, subvendor: 132 }, unit: 'per diary', moq: 10,
      variants: [{ name: 'Cover', opts: ['Hardcover', 'Leatherette'] }, { name: 'Pages', opts: ['192p', '384p'] }] },
    { id: 'P-1006', sku: 'EDU-LY-HK', name: 'Lanyard + Hook', category: 'Lanyards', slug: 'lanyards',
      status: 'Active', desc: '20mm polyester lanyard with metal hook and safety breakaway. School-branded.',
      rate: { portal: 32, b2c: 32, b2b: 24, vendor: 29, subvendor: 27 }, unit: 'per lanyard', moq: 100,
      variants: [{ name: 'Width', opts: ['15mm', '20mm'] }, { name: 'Print', opts: ['1-colour', 'Full colour'] }] },
    { id: 'P-1007', sku: 'EDU-BG-MT', name: 'Staff Badge · Metal', category: 'Badges', slug: 'id-cards',
      status: 'Draft', desc: 'Brushed-metal staff badge with magnetic clip. Draft — pricing under review.',
      rate: { portal: 95, b2c: 95, b2b: 78, vendor: 90, subvendor: 86 }, unit: 'per badge', moq: 10,
      variants: [{ name: 'Mount', opts: ['Magnetic', 'Pin'] }] },
    { id: 'P-1008', sku: 'EDU-MG-SB', name: 'Photo Mug · Sublimated', category: 'Mugs', slug: 'yearbooks',
      status: 'Active', desc: '11oz white ceramic mug, full-colour sublimated print. Teacher / staff gift.',
      rate: { portal: 220, b2c: 220, b2b: 180, vendor: 205, subvendor: 196 }, unit: 'per mug', moq: 6,
      variants: [{ name: 'Capacity', opts: ['11oz', '15oz'] }] },
    { id: 'P-1009', sku: 'EDU-RP-10', name: 'ID Reprint Pack · 10 cards', category: 'Reprint Packs', slug: 'id-cards',
      status: 'Active', desc: 'Pack of 10 reprint ID cards (same design as original order) with lamination.',
      rate: { portal: 350, b2c: 350, b2b: 290, vendor: 330, subvendor: 315 }, unit: 'per pack', moq: 1,
      variants: [{ name: 'Cards', opts: ['5', '10', '25'] }] },
    { id: 'P-1010', sku: 'EDU-HT-SS', name: 'Exam Hall Ticket · Single Side', category: 'ID Cards', slug: 'id-cards',
      status: 'Archived', desc: 'Single-side hall ticket for board exams. Archived — replaced by dual-side card.',
      rate: { portal: 110, b2c: 110, b2b: 88, vendor: 100, subvendor: 96 }, unit: 'per ticket', moq: 50,
      variants: [{ name: 'Size', opts: ['A7'] }] },
    /* ---- Print goods sold on the public portal (B2C) — same canonical line ---- */
    { id: 'P-1011', sku: 'EDU-CERT-A4', name: 'Academic Certificate — A4', category: 'Certificates', slug: 'certificates',
      status: 'Active', desc: '300gsm premium stock, optional gold foil seal and signature lines.',
      rate: { portal: 42, b2c: 42, b2b: 34, vendor: 39, subvendor: 37 }, unit: 'per certificate', moq: 50,
      variants: [{ name: 'Stock', opts: ['300gsm', '250gsm'] }, { name: 'Seal', opts: ['None', 'Gold foil'] }] },
    { id: 'P-1012', sku: 'EDU-CERT-A5', name: 'Mini Certificate — A5', category: 'Certificates', slug: 'certificates',
      status: 'Active', desc: 'Compact A5 certificates for events.',
      rate: { portal: 24, b2c: 24, b2b: 19, vendor: 22, subvendor: 20 }, unit: 'per certificate', moq: 50,
      variants: [{ name: 'Stock', opts: ['300gsm', '250gsm'] }] },
    { id: 'P-1013', sku: 'EDU-MSK-TAB', name: 'Marksheet — Tabbed', category: 'Certificates', slug: 'marksheets',
      status: 'Active', desc: 'Secure tabbed marksheet with seal.',
      rate: { portal: 34, b2c: 34, b2b: 27, vendor: 31, subvendor: 29 }, unit: 'per marksheet', moq: 50,
      variants: [{ name: 'Finish', opts: ['Matte', 'Gloss'] }] },
    { id: 'P-1014', sku: 'EDU-MSK-STD', name: 'Marksheet — Standard', category: 'Certificates', slug: 'marksheets',
      status: 'Active', desc: 'Straightforward marksheet printing.',
      rate: { portal: 22, b2c: 22, b2b: 18, vendor: 20, subvendor: 19 }, unit: 'per marksheet', moq: 50,
      variants: [{ name: 'Finish', opts: ['Gloss', 'Matte'] }] },
    { id: 'P-1015', sku: 'EDU-DR-SOFT', name: 'Student Planner — Soft', category: 'Diaries', slug: 'diaries',
      status: 'Active', desc: 'Lightweight soft-cover academic planner.',
      rate: { portal: 96, b2c: 96, b2b: 78, vendor: 90, subvendor: 86 }, unit: 'per planner', moq: 10,
      variants: [{ name: 'Cover', opts: ['Softcover'] }] },
    { id: 'P-1016', sku: 'EDU-LY-PRINT', name: 'Printed Lanyard — 15mm', category: 'Lanyards', slug: 'lanyards',
      status: 'Active', desc: 'Single-side printed lanyard.',
      rate: { portal: 21, b2c: 21, b2b: 17, vendor: 19, subvendor: 18 }, unit: 'per lanyard', moq: 100,
      variants: [{ name: 'Width', opts: ['15mm'] }] }
  ];

  // ---- DIGITAL products (mobile credentials line — distinct from print) ----
  var DIGITAL = [
    { id: 'D-201', sku: 'MOB-NFC-ID', name: 'Smart NFC ID Card', category: 'ID Cards',
      status: 'Active', line: 'digital', desc: 'Tap-enabled digital identity card on the mobile app.',
      rate: { mobile: 120 }, unit: 'per card', moq: 1,
      variants: [] },
    { id: 'D-202', sku: 'MOB-QR-CERT', name: 'QR Digital Certificate', category: 'Certificates',
      status: 'Active', line: 'digital', desc: 'Verifiable QR-code certificate, shareable and downloadable.',
      rate: { mobile: 40 }, unit: 'per certificate', moq: 1,
      variants: [] },
    { id: 'D-203', sku: 'MOB-MERIT', name: 'Photo Merit Certificates', category: 'Certificates',
      status: 'Active', line: 'digital', desc: 'Merit certificates with photo, for awards and achievements.',
      rate: { mobile: 60 }, unit: 'per certificate', moq: 1,
      variants: [] }
  ];

  function visualOf(cat) { return VISUAL[cat] || VISUAL['Accessories']; }

  // active print products visible on a public channel
  function printFor(channel) {
    return PRINT.filter(function (p) { return p.status === 'Active'; })
      .map(function (p) { return p; });
  }
  function rateFor(p, channel) {
    var r = p.rate; return (r && r[channel] != null) ? r[channel] : (p.rate.b2c != null ? p.rate.b2c : 0);
  }

  var API = {
    VISUAL: VISUAL,
    PRINT: PRINT,
    DIGITAL: DIGITAL,
    ALL: PRINT.concat(DIGITAL),
    visual: visualOf,
    rateFor: rateFor,
    printFor: printFor,
    byId: function (id) {
      return ALL_byId[id] || null;
    },
    bySku: function (sku) {
      var found = null; API.ALL.forEach(function (p) { if (p.sku === sku) found = p; }); return found;
    }
  };
  var ALL_byId = {}; API.ALL.forEach(function (p) { ALL_byId[p.id] = p; });

  root.EDUM_CATALOG = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : this);
