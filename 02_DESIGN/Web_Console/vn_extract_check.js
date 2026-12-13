
/* ============================================================================
   EdumID Web Console — Shared icon library + shell behaviour
   ----------------------------------------------------------------------------
   ICONS is a CLOSED map: ic('name') returns the SVG for a key, or a blank
   <svg> if the key is missing (silent, no error). Before adding ic('x'),
   confirm x exists below. Every icon is a 24x24 stroke icon (Lucide-style,
   stroke=currentColor, fill=none, stroke-width=2, round caps/joins).

   SHELL helpers (IIFE-scoped per app — do NOT declare a global named W_ twice;
   each role app should namespace its own state, e.g. SA_, AD_, VN_, SV_, PM_, ST_).
   - theme init from localStorage('edumid-theme') else prefers-color-scheme
   - theme toggle -> sets data-theme on <html> + persists
   - sidebar collapse (desktop rail) + mobile off-canvas toggle
   - toast(msg) snackbar
   - modal open/close by id (openModal/closeModal) with close-first guard
   ========================================================================== */

const ICONS = {
  dashboard: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
  qr: '<rect x="3" y="3" width="5" height="5" rx="1"/><rect x="16" y="3" width="5" height="5" rx="1"/><rect x="3" y="16" width="5" height="5" rx="1"/><path d="M21 16h-3a2 2 0 0 0-2 2v3"/><path d="M21 21v.01"/><path d="M12 7v3a2 2 0 0 1-2 2H7"/><path d="M3 12h.01"/><path d="M12 3h.01"/><path d="M12 16v.01"/><path d="M16 12h1"/><path d="M21 12v.01"/><path d="M12 21v-1"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  userPlus: '<path d="M15 19v-1a4 4 0 0 0-4-4h-4a4 4 0 0 0-4 4v1"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6"/><path d="M22 11h-6"/>',
  userMinus: '<path d="M15 19v-1a4 4 0 0 0-4-4h-4a4 4 0 0 0-4 4v1"/><circle cx="9" cy="7" r="4"/><path d="M22 11h-6"/>',
  userCheck: '<path d="M15 19v-1a4 4 0 0 0-4-4h-4a4 4 0 0 0-4 4v1"/><circle cx="9" cy="7" r="4"/><path d="M16 11l2 2 4-4"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67 0C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
  shieldCheck: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67 0C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  building: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01"/><path d="M16 6h.01"/><path d="M12 6h.01"/><path d="M8 10h.01"/><path d="M16 10h.01"/><path d="M12 10h.01"/><path d="M8 14h.01"/><path d="M16 14h.01"/><path d="M12 14h.01"/>',
  school: '<path d="M14 22v-4a2 2 0 1 0-4 0v4"/><path d="m18 5-3-3-6 6 3 3"/><path d="m8 9 8 8"/><path d="M3 22h18"/><path d="M6 12 4 14v6"/>',
  factory: '<path d="M2 20a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8l-7 5V8l-7 5V4a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M17 18h1"/><path d="M12 18h1"/><path d="M7 18h1"/>',
  truck: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
  package: '<path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
  layers: '<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
  clipboard: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/><path d="M8 11h.01"/><path d="M8 16h.01"/>',
  fileText: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
  receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 17.5v-11"/>',
  wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
  creditCard: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
  barChart: '<path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
  lineChart: '<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>',
  pieChart: '<path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10z"/>',
  trendingUp: '<path d="M16 7h6v6"/><path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>',
  trendingDown: '<path d="M16 17h6v-6"/><path d="m22 17-8.5-8.5-5 5L2 7"/><path d="M16 17h6v-6"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  bellOff: '<path d="M8.7 3A6 6 0 0 1 18 8c0 4.5 1.2 6.6 2.2 7.7"/><path d="M6.2 6.2A6 6 0 0 0 6 8c0 7-3 9-3 9h14"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/><path d="m2 2 20 20"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  filter: '<path d="M3 6h18"/><path d="M7 12h10"/><path d="M10 18h4"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  minus: '<path d="M5 12h14"/>',
  edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4Z"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 11s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  unlock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>',
  key: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/>',
  settings: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  checkCircle: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="m22 4-10 10-3-3"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  xCircle: '<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  alertCircle: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  calendar: '<rect x="3" y="4" width="16" height="18" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',
  chevronRight: '<path d="m9 18 6-6-6-6"/>',
  chevronLeft: '<path d="m15 18-6-6 6-6"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  arrowRight: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  arrowLeft: '<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M3 21v-5h5"/>',
  more: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
  qrCode: '<rect x="3" y="3" width="18" height="18" rx="2"/><rect x="7" y="7" width="3" height="3"/><rect x="14" y="7" width="3" height="3"/><rect x="7" y="14" width="3" height="3"/><path d="M14 14h1v1"/><path d="M17 17h1v1"/>',
  printer: '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
  mapPin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
  star: '<path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>',
  award: '<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>',
  activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  server: '<rect x="2" y="2" width="20" height="8" rx="2"/><rect x="2" y="14" width="20" height="8" rx="2"/><path d="M6 6h.01"/><path d="M6 18h.01"/>',
  database: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/>',
  cloud: '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  externalLink: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  slash: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
  pause: '<rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/>',
  play: '<path d="m6 3 14 9-14 9V3z"/>',
  stop: '<rect x="5" y="5" width="14" height="14" rx="2"/>',
  undo: '<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6.69 3L3 13"/>',
  history: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
  shoppingCart: '<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>',
  tag: '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.414 2.414 0 0 0 3.414 0l6.586-6.586a2.414 2.414 0 0 0 0-3.414Z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  percent: '<line x1="19" y1="5" x2="5" y2="19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
  messageSquare: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  list: '<path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M3 6h.01"/><path d="M3 12h.01"/><path d="M3 18h.01"/>',
  grid: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>',
  menu: '<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/>',
  home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
  zap: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
  target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/>',
  bookOpen: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  graduationCap: '<path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>',
  briefcase: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
  inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
  sliders: '<path d="M4 21v-7"/><path d="M4 10V3"/><path d="M12 21v-9"/><path d="M12 8V3"/><path d="M20 21v-5"/><path d="M20 12V3"/><path d="M1 14h6"/><path d="M9 8h6"/><path d="M17 16h6"/>',
  map: '<path d="M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z"/><path d="M15 5.764v15"/><path d="M9 3.236v15"/>',
  route: '<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>',
  packageCheck: '<path d="m16 16 2 2 4-4"/><path d="M21 10V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l2-1.14"/><path d="M12 22V12"/><path d="m3.3 7 8.7 5 8.7-5"/>',
  paperclip: '<path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/>',
  note: '<path d="M4 4a2 2 0 0 1 2-2h9l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path d="M14 2v5h5"/><path d="M8 12h8"/><path d="M8 16h5"/>',
  arrowLeftRight: '<path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/>',
  fileCheck: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="m9 15 2 2 4-4"/>',
  truckRefresh: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/><path d="M20 3v3h-3"/>',
  messageSquareWarning: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M12 7v4"/><path d="M12 13h.01"/>',
  gitBranch: '<line x1="6" y1="3" x2="6" y2="15"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M18 9a9 9 0 0 1-9 9"/>',
  archive: '<rect x="2" y="3" width="20" height="5" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>',
  userCog: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><circle cx="17" cy="17" r="3"/><path d="M17 14v.01"/><path d="M17 20v.01"/><path d="M14 17h.01"/><path d="M20 17h.01"/><path d="M15.5 15.5 14 14"/><path d="m18.5 19.5-1.5-1.5"/>',
  wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  clipboardCheck: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>'
};

/** Render a closed-map icon. Missing key -> blank svg (no error). */
function ic(name, cls) {
  const body = Object.prototype.hasOwnProperty.call(ICONS, name) ? ICONS[name] : '';
  return '<svg class="ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + '</svg>';
}

/* ------------------------------ Shell behaviour ------------------------------ */
(function () {
  // Theme init: persisted choice wins, else system.
  var saved = null;
  try { saved = localStorage.getItem('edumid-theme'); } catch (e) { /* file:// may block */ }
  var sysDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.setAttribute('data-theme', saved || (sysDark ? 'dark' : 'light'));

  window.W_toggleTheme = function () {
    var cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', cur);
    try { localStorage.setItem('edumid-theme', cur); } catch (e) { }
    var btns = document.querySelectorAll('[data-act="toggle-theme"]');
    for (var i = 0; i < btns.length; i++) btns[i].innerHTML = ic(cur === 'dark' ? 'sun' : 'moon');
    window.W_toast(cur === 'dark' ? 'Dark theme on' : 'Light theme on');
  };

  window.W_toggleRail = function () {
    document.querySelector('.app').classList.toggle('rail');
  };
  window.W_toggleNav = function () {
    document.querySelector('.app').classList.toggle('nav-open');
  };
  window.W_closeNav = function () {
    document.querySelector('.app').classList.remove('nav-open');
  };

  var _toastTimer = null;
  window.W_toast = function (msg) {
    var t = document.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); }
    t.textContent = msg;
    t.classList.add('show');
    if (_toastTimer) clearTimeout(_toastTimer);
    _toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2600);
  };

  // Modals: ALWAYS close-first to avoid stacked overlays.
  window.W_openModal = function (id) {
    var all = document.querySelectorAll('.modal-scrim');
    for (var i = 0; i < all.length; i++) all[i].classList.remove('open');
    var m = document.getElementById(id);
    if (m) m.classList.add('open');
  };
  window.W_closeModal = function (id) {
    if (id) {
      var m = document.getElementById(id);
      if (m) m.classList.remove('open');
    } else {
      var all = document.querySelectorAll('.modal-scrim.open');
      for (var j = 0; j < all.length; j++) all[j].classList.remove('open');
    }
  };
})();


;

/* ==========================================================================
   EdumID Web Console — Main Vendor role app (namespaced VN_)
   The vendor's BUSINESS console · web + mobile · own data · view-only Sub
   Vendor data · own staff · MFA mandatory (PRS §5.1 / C73). Mock data only.
   ========================================================================== */
(function () {
  'use strict';

  /* ------------------------------ helpers ------------------------------ */
  function VN_es(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function VN_inr(n) {
    n = Number(n) || 0;
    return '₹' + n.toLocaleString('en-IN');
  }
  function VN_inrShort(n) {
    n = Number(n) || 0;
    if (n >= 10000000) return '₹' + (n / 10000000).toFixed(2) + ' Cr';
    if (n >= 100000) return '₹' + (n / 100000).toFixed(2) + ' L';
    if (n >= 1000) return '₹' + (n / 1000).toFixed(1) + 'K';
    return VN_inr(n);
  }
  function VN_num(n) { return (Number(n) || 0).toLocaleString('en-IN'); }
  function VN_chip(text, tone) {
    return '<span class="chip ' + (tone || '') + '"><span class="dot"></span>' + VN_es(text) + '</span>';
  }
  function VN_spark(vals, tone) {
    var w = 120, h = 34, mx = Math.max.apply(null, vals), mn = Math.min.apply(null, vals);
    var pts = vals.map(function (v, i) {
      var x = (i / (vals.length - 1)) * w;
      var y = h - ((v - mn) / ((mx - mn) || 1)) * (h - 6) - 3;
      return x.toFixed(1) + ',' + y.toFixed(1);
    });
    var col = tone === 'down' ? 'var(--danger)' : tone === 'warn' ? 'var(--warn)' : 'var(--primary)';
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" aria-hidden="true">' +
      '<polyline points="' + pts.join(' ') + '" fill="none" stroke="' + col + '" stroke-width="2" ' +
      'stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }
  /* KPI tile. When `go` is provided the tile becomes a clickable drill-through
     (Blueprint v2 §6.1 / §9.1): role=button, aria-label, pointer cursor, hover
     elevation. go: { route, filter?, drill? } — filter is a named list filter. */
  function VN_kpi(label, icon, value, compare, upDown, spark, sparkTone, go) {
    var clickable = !!go;
    var attrs = '';
    if (clickable) {
      attrs = ' class="kpi clickable" role="button" tabindex="0" data-kpi="1"' +
        ' data-kpi-route="' + VN_es(go.route) + '"' +
        (go.filter ? ' data-kpi-filter="' + VN_es(go.filter) + '"' : '') +
        ' aria-label="' + VN_es(label + ' — open ' + (go.aria || go.route) + ' list') + '"';
    } else {
      attrs = ' class="kpi"';
    }
    return '<div' + attrs + '>' +
      '<div class="kpi-top"><span class="kpi-icon">' + ic(icon) + '</span>' + VN_es(label) +
      (clickable ? '<span class="kpi-go">' + ic('chevronRight') + '</span>' : '') + '</div>' +
      '<div class="kpi-value num">' + value + '</div>' +
      '<div class="kpi-compare"><span class="' + (upDown > 0 ? 'up' : upDown < 0 ? 'down' : '') + '">' +
      (upDown > 0 ? '▲' : upDown < 0 ? '▼' : '•') + '</span>' + VN_es(compare) + '</div>' +
      '<div class="kpi-spark">' + VN_spark(spark, sparkTone) + '</div>' +
      '</div>';
  }
  /* My Organization strip tile (ownership surface). Clickable: role=button,
     aria-label, hover elevation. go.route navigates; go.act fires a toast/action. */
  function VN_myorgTile(icon, label, count, sub, go) {
    var nav = go.route ? ' data-nav="' + VN_es(go.route) + '"' : (go.act ? ' data-act="' + VN_es(go.act) + '"' : '');
    return '<button type="button" class="vn-myorg-tile" role="button" tabindex="0"' + nav +
      ' aria-label="' + VN_es(label + ' — ' + count + ' · open') + '">' +
      '<div class="vn-myorg-top">' + ic(icon) + VN_es(label) + '<span class="go">' + ic('chevronRight') + '</span></div>' +
      '<div class="vn-myorg-val num">' + VN_num(count) + '</div>' +
      '<div class="cell-sub">' + VN_es(sub) + '</div></button>';
  }
  function VN_pageHead(title, sub, actions) {
    return '<div class="page-head vn-pagehead"><div><h1>' + VN_es(title) + '</h1><p>' + VN_es(sub) + '</p></div>' +
      '<div class="head-actions">' + (actions || '') + '</div></div>';
  }
  function VN_empty(icon, title, sub, cta) {
    return '<div class="empty">' + ic(icon) + '<div class="empty-title">' + VN_es(title) + '</div>' +
      '<div>' + VN_es(sub) + '</div>' + (cta || '') + '</div>';
  }
  function VN_banner(tone, strong, body) {
    return '<div class="banner ' + tone + '">' + ic(tone === 'danger' ? 'alert' : tone === 'warn' ? 'alertCircle' : 'info') +
      '<div><strong>' + VN_es(strong) + '</strong>' + VN_es(body) + '</div></div>';
  }
  function VN_th() {
    var a = [];
    for (var i = 0; i < arguments.length; i++) a.push('<th>' + VN_es(arguments[i]) + '</th>');
    return '<thead><tr>' + a.join('') + '</tr></thead>';
  }
  /* GSTIN format: 15 chars — 2 state digits + 10-char PAN + entity + Z + check digit */
  var VN_GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}[Z]{1}[0-9A-Z]{1}$/;
  function VN_validGstin(v) { return VN_GSTIN_RE.test(String(v || '').trim().toUpperCase()); }

  /* ------------------------------ my vendor ------------------------------ */
  var VN_ME = { code: 'mID1008', name: 'Shree Balaji Print Solutions', city: 'Pune, MH' };

  /* ------------------------------ mock data ------------------------------ */
  var VN_clients = [
    { id: 'C-2201', sc: 'SCH-PUN-0421', name: 'Kendriya Vidyalaya', type: 'School', contact: 'Anita Deshmukh', mobile: '+91 98220 41207', email: 'principal@kv Pune.edu.in', city: 'Pune', st: 'Maharashtra', dist: 'Pune', pin: '411001', gstin: '27AABCU9603R1ZM', mode: 'Deliver to school', students: 1840, status: 'Active', since: 'Apr 2024', direct: true, contacts: [{ n: 'Anita Deshmukh', r: 'Principal', m: '+91 98220 41207' }, { n: 'S. Kulkarni', r: 'Accounts officer', m: '+91 98220 41208' }] },
    { id: 'C-2202', sc: 'SCH-HYD-0188', name: 'St. Anne’s High School', type: 'School', contact: 'Fr. Joseph Mathew', mobile: '+91 98480 33412', email: 'office@stannehyd.in', city: 'Hyderabad', st: 'Telangana', dist: 'Hyderabad', pin: '500004', gstin: '36AABCS1429P1ZK', mode: 'Pickup by vendor', students: 1240, status: 'Active', since: 'Jul 2024', direct: true },
    { id: 'C-2203', sc: 'SCH-BLR-0733', name: 'Delhi Public School', type: 'School', contact: 'Meera Iyer', mobile: '+91 99860 77123', email: 'admin@ dpsblr.edu.in', city: 'Bengaluru', st: 'Karnataka', dist: 'Bengaluru Urban', pin: '560061', gstin: '29AABCD5021K1ZR', mode: 'Deliver to school', students: 2360, status: 'Active', since: 'Jan 2025', direct: true },
    { id: 'C-2205', sc: 'SCH-CHE-0256', name: 'Chinmaya Vidyalaya', type: 'School', contact: 'R. Subramanian', mobile: '+91 94440 55210', email: ' principal@chinmayache.in', city: 'Chennai', st: 'Tamil Nadu', dist: 'Chennai', pin: '600041', gstin: '33AABCC8804L1ZP', mode: 'Courier', students: 1120, status: 'Active', since: 'May 2025', direct: true },
    { id: 'C-2209', sc: 'SCH-NAG-0190', name: 'New Era English Medium School', type: 'School', contact: 'Sunita Kale', mobile: '+91 97660 21098', email: 'neweranagpur@gmail.com', city: 'Nagpur', st: 'Maharashtra', dist: 'Nagpur', pin: '440015', gstin: '', mode: 'Deliver to school', students: 760, status: 'Onboarding', since: 'Nov 2026', direct: true },
    { id: 'C-2211', sc: 'COR-PUN-0044', name: 'Sujal Foods Pvt Ltd', type: 'Company', contact: 'Harshad Patil', mobile: '+91 98900 45567', email: 'hr@sujalfoods.in', city: 'Pimpri-Chinchwad', st: 'Maharashtra', dist: 'Pune', pin: '411018', gstin: '27AAECS7712M1Z8', mode: 'Deliver to site', students: 320, status: 'Active', since: 'Sep 2025', direct: true },
    { id: 'C-2206', sc: 'SCH-MUM-0612', name: 'Atomic Energy Central School', type: 'School', contact: 'Vandana Rao', mobile: '+91 98200 90011', email: 'aecs@atomic.edu.in', city: 'Mumbai', st: 'Maharashtra', dist: 'Mumbai Suburban', pin: '400094', gstin: '27AABCA1109H1Z5', mode: 'Courier', students: 1520, status: 'Active', since: 'Feb 2025', direct: false, via: 'mID1009 Balaji Laminators', contacts: [{ n: 'Vandana Rao', r: 'Principal', m: '+91 98200 90011' }] }
  ];
  /* Drill-down data · realistic Indian school/print chains (mID1008 · INR). No student PII. */
  VN_clients.push(
    { id: 'C-2214', sc: 'SCH-PUN-0777', name: 'Delhi Public School Pune', type: 'School', contact: 'Dr. Neelam Sabharwal', mobile: '+91 98500 12345', email: 'principal@dpspune.edu.in', city: 'Pune', st: 'Maharashtra', dist: 'Pune', pin: '411045', gstin: '27AABCD9931K1Z4', mode: 'Deliver to school', students: 3120, status: 'Active', since: 'Mar 2025', direct: true, contacts: [{ n: 'Dr. Neelam Sabharwal', r: 'Principal', m: '+91 98500 12345' }, { n: 'Amit Bhandari', r: 'Admin manager', m: '+91 98500 12346' }, { n: 'Kavita Rane', r: 'Accounts', m: '+91 98500 12347' }] },
    { id: 'C-2215', sc: 'SCH-NAS-0231', name: 'Jawahar Navodaya Vidyalaya', type: 'School', contact: 'R. P. Sharma', mobile: '+91 97300 45678', email: 'office@jnvna ashik.in', city: 'Nashik', st: 'Maharashtra', dist: 'Nashik', pin: '422008', gstin: '27AABCJ2210L1Z9', mode: 'Pickup by vendor', students: 980, status: 'Active', since: 'Aug 2025', direct: true, contacts: [{ n: 'R. P. Sharma', r: 'Principal', m: '+91 97300 45678' }] }
  );

  /* Academic-year scope tag (context switcher). Derived, no PII. */
  var VN_AY = { 'C-2209': '2025-26', 'C-2206': '2025-26' };
  VN_clients.forEach(function (c) { c.ay = VN_AY[c.id] || '2026-27'; });

  var VN_PROJ_STEPS = ['Draft', 'Data Collection', 'Design', 'Proof Sent', 'Proof Rework', 'Proof Approved', 'Ready for Print Order'];
  var VN_projects = [
    { id: 'P-5001', client: 'C-2201', name: 'Annual ID Cards 2026-27', class: 'All classes', qty: 1840, step: 0, updated: '24 Nov 2026', owner: 'Designer · Rahul M.' },
    { id: 'P-5002', client: 'C-2201', name: 'Class 6-8 ID Cards', class: 'Classes 6, 7, 8', qty: 820, step: 4, updated: '22 Nov 2026', owner: 'Designer · Rahul M.' },
    { id: 'P-5003', client: 'C-2203', name: 'Staff + Student Cards', class: 'All + staff', qty: 2400, step: 5, updated: '20 Nov 2026', owner: 'Designer · Farida K.' },
    { id: 'P-5004', client: 'C-2205', name: 'Student ID + Lanyard Set', class: 'All classes', qty: 1120, step: 6, updated: '18 Nov 2026', owner: 'Designer · Rahul M.' },
    { id: 'P-5005', client: 'C-2202', name: 'Student ID Cards 2026-27', class: 'All classes', qty: 1240, step: 3, updated: '24 Nov 2026', owner: 'Designer · Farida K.' },
    { id: 'P-5006', client: 'C-2211', name: 'Employee ID Cards', class: 'All staff', qty: 320, step: 1, updated: '25 Nov 2026', owner: 'Data Clerk · Sunil P.' }
  ];
  /* ---- drill-down: project chains (Client → Project → Print Order) ---- */
  VN_projects.push(
    { id: 'PRJ-2201', client: 'C-2214', name: 'Annual Student ID Cards 2026-27', class: 'All classes', qty: 3120, step: 5, updated: '21 Nov 2026', owner: 'Designer · Farida K.', since: '12 Oct 2026', due: '04 Dec 2026' },
    { id: 'PRJ-2202', client: 'C-2214', name: 'Staff + Transport Staff Cards', class: 'Staff + drivers', qty: 640, step: 3, updated: '23 Nov 2026', owner: 'Designer · Rahul M.', since: '02 Nov 2026', due: '12 Dec 2026' },
    { id: 'PRJ-2208', client: 'C-2215', name: 'Student ID + Lanyard Set', class: 'All classes', qty: 980, step: 6, updated: '18 Nov 2026', owner: 'Designer · Farida K.', since: '20 Sep 2026', due: '30 Nov 2026' }
  );
  VN_projects.forEach(function (p) { if (p.due == null) p.due = p.updated; if (p.since == null) p.since = 'Sep 2026'; });

  var VN_batches = [
    { id: 'B-3301', project: 'P-5001', client: 'C-2201', file: 'KV_Pune_Master_2026.xlsx', rows: 1842, ok: 1796, bad: 46, when: '24 Nov 2026 11:20', status: 'Validated' },
    { id: 'B-3300', project: 'P-5006', client: 'C-2211', file: 'Sujal_EmpList_Nov.csv', rows: 320, ok: 320, bad: 0, when: '25 Nov 2026 09:05', status: 'Imported' },
    { id: 'B-3298', project: 'P-5005', client: 'C-2202', file: 'StAnne_Master.xlsx', rows: 1240, ok: 1231, bad: 9, when: '22 Nov 2026 16:40', status: 'Imported' }
  ];
  VN_batches.push(
    { id: 'B-3306', project: 'PRJ-2201', client: 'C-2214', file: 'DPS_Pune_Master_2026.xlsx', rows: 3148, ok: 3120, bad: 28, when: '12 Nov 2026 10:05', status: 'Validated' },
    { id: 'B-3307', project: 'PRJ-2202', client: 'C-2214', file: 'DPS_Pune_Staff_Drivers.xlsx', rows: 655, ok: 640, bad: 15, when: '20 Nov 2026 15:32', status: 'Imported' },
    { id: 'B-3304', project: 'PRJ-2208', client: 'C-2215', file: 'JNV_Nashik_Master.xlsx', rows: 992, ok: 980, bad: 12, when: '24 Sep 2026 09:18', status: 'Validated' }
  );
  var VN_photomatch2 = [
    { project: 'PRJ-2201', adm: '26-1011', roll: '08', file: 'DPS_P_261011.jpg', state: 'Matched', conf: 'High', dup: '' },
    { project: 'PRJ-2201', adm: '26-1042', roll: '31', file: 'DPS_P_261042.jpg', state: 'Matched', conf: 'High', dup: '' },
    { project: 'PRJ-2201', adm: '26-1078', roll: '—', file: 'DPS_P_261078.jpg', state: 'Unmatched', conf: '—', dup: '' },
    { project: 'PRJ-2208', adm: '26-3301', roll: '12', file: 'JNV_N_263301.jpg', state: 'Matched', conf: 'Medium', dup: '' }
  ];
  var VN_proofs = [
    { id: 'PF-7701', project: 'PRJ-2201', ver: 'v1', when: '18 Nov 2026', state: 'Changes requested', tone: 'warn', note: 'Section labels missing on 3 class groups' },
    { id: 'PF-7702', project: 'PRJ-2201', ver: 'v2', when: '21 Nov 2026', state: 'With Principal', tone: 'info', note: 'Re-sent after rework · awaiting approval' },
    { id: 'PF-7698', project: 'PRJ-2202', ver: 'v1', when: '23 Nov 2026', state: 'Sent', tone: 'info', note: 'Classic Blue v3 template' },
    { id: 'PF-7690', project: 'PRJ-2208', ver: 'v2', when: '18 Nov 2026', state: 'Approved', tone: 'success', note: 'Approved by Principal · cleared for print order' }
  ];
  var VN_proofSteps = ['Draft', 'Proof Sent', 'Proof Rework', 'Proof Approved'];
  var VN_complaints = [
    { id: 'CMP-441', client: 'C-2214', title: '12 cards printed with wrong section label', sev: 'High', status: 'Resolved', tone: 'success', when: 'Raised 05 Nov 2026 · closed 09 Nov', by: 'Principal' },
    { id: 'CMP-448', client: 'C-2214', title: 'Lanyard colour mismatch vs approved sample', sev: 'Medium', status: 'Under review', tone: 'warn', when: 'Raised 22 Nov 2026', by: 'Admin manager' },
    { id: 'CMP-437', client: 'C-2201', title: 'Late delivery of staff card batch', sev: 'Medium', status: 'Resolved', tone: 'success', when: 'Raised 28 Oct 2026 · closed 02 Nov', by: 'Principal' }
  ];
  var VN_preview = [
    { adm: '26-0421', name: 'Aarav Bhosale', cls: '6', sec: 'A', roll: '12', ok: true, why: '' },
    { adm: '26-0422', name: 'Isha Kulkarni', cls: '6', sec: 'A', roll: '13', ok: true, why: '' },
    { adm: '', name: 'Rohan Jadhav', cls: '6', sec: 'B', roll: '04', ok: false, why: 'Missing Admission No' },
    { adm: '26-0424', name: 'Sneha Pawar', cls: '6', sec: 'A', roll: '15', ok: true, why: '' },
    { adm: '26-0425', name: 'Vivaan Sharma', cls: '7', sec: 'C', roll: '22', ok: false, why: 'Invalid PIN in address column' }
  ];
  var VN_photomatch = [
    { adm: '26-0421', roll: '12', file: 'IMG_20261124_0142.jpg', state: 'Matched', conf: 'High', dup: '' },
    { adm: '26-0422', roll: '13', file: 'IMG_20261124_0143.jpg', state: 'Matched', conf: 'High', dup: '' },
    { adm: '26-0440', roll: '—', file: 'IMG_20261124_0161.jpg', state: 'Unmatched', conf: '—', dup: '' },
    { adm: '26-0424', roll: '15', file: 'IMG_20261124_0145.jpg', state: 'Duplicate', conf: '—', dup: 'Same face key as 26-0419' },
    { adm: '26-0425', roll: '22', file: 'IMG_20261124_0148.jpg', state: 'Matched', conf: 'Medium', dup: '' }
  ];
  var VN_aiq = [
    { n: 1796, l: 'Queued', tone: 'info' }, { n: 220, l: 'Processing', tone: 'primary' },
    { n: 1486, l: 'Success', tone: 'success' }, { n: 62, l: 'Failed', tone: 'danger' }
  ];
  var VN_aiList = [
    { adm: '26-0455', st: 'Failed', tone: 'danger', why: 'Blur detected — face not usable' },
    { adm: '26-0425', st: 'Needs Review', tone: 'warn', why: 'Confidence 61% · low light' },
    { adm: '26-0424', st: 'Duplicate', tone: 'warn', why: 'Same face key as 26-0419' },
    { adm: '26-0421', st: 'Success', tone: 'success', why: 'Background cleaned · cropped 300 DPI' }
  ];

  var VN_templates = [
    { id: 'T-11', name: 'Classic Blue — Horizontal', v: 'v3', bound: true, status: 'Approved', group: 'All classes' },
    { id: 'T-14', name: 'Premium Vertical + QR', v: 'v1', bound: false, status: 'Draft', group: '—' },
    { id: 'T-09', name: 'School Crest Dual-side', v: 'v2', bound: true, status: 'Approved', group: 'Staff only' },
    { id: 'T-16', name: 'Minimal Mono', v: 'v1', bound: false, status: 'Draft', group: '—' }
  ];
  var VN_bindings = [
    { f: 'Student Name', src: 'Column B · "Student Name"' },
    { f: 'Class', src: 'Column D · "Class"' },
    { f: 'Division', src: 'Column E · "Section"' },
    { f: 'Roll No', src: 'Column F · "Roll No"' },
    { f: 'Admission No', src: 'Column A · "Admission No"' },
    { f: 'Photo', src: 'Photo match by Admission No → Roll No' },
    { f: 'QR code', src: 'Auto · mID + Admission No' },
    { f: 'School logo', src: 'Client asset · KV Pune crest' },
    { f: 'Academic year', src: 'Fixed · 2026-27' }
  ];

  var VN_quotes = [
    { id: 'Q-8801', client: 'C-2201', name: 'Kendriya Vidyalaya', title: 'Annual ID card contract 2026-27', qty: 1840, amount: 230400, state: 'Viewed', tone: 'info', when: 'Sent 21 Nov · viewed 22 Nov' },
    { id: 'Q-8802', client: 'C-2205', name: 'Chinmaya Vidyalaya', title: 'Staff cards + lanyards', qty: 1120, amount: 156800, state: 'Accepted', tone: 'success', when: 'Accepted 19 Nov · pricing locked' },
    { id: 'Q-8803', client: 'C-2202', name: 'St. Anne’s High School', title: 'Premium PVC cards + QR', qty: 1240, amount: 198400, state: 'Rejected', tone: 'danger', when: 'Rejected 18 Nov · budget' },
    { id: 'Q-8804', client: 'C-2206', name: 'Atomic Energy Central School', title: 'Renewal — 1520 cards', qty: 1520, amount: 182400, state: 'Expired', tone: 'warn', when: 'Expired 15 Nov · 14-day validity' },
    { id: 'Q-8805', client: 'C-2209', name: 'New Era English Medium', title: 'New student ID cards', qty: 760, amount: 91200, state: 'Draft', tone: '', when: 'Not sent yet' }
  ];
  /* ---- drill-down: quote chains ---- */
  VN_quotes.push(
    { id: 'Q-8810', client: 'C-2214', name: 'Delhi Public School Pune', title: 'Annual ID card contract 2026-27', qty: 3120, amount: 374400, state: 'Accepted', tone: 'success', when: 'Accepted 14 Nov · pricing locked', valid: '14 days', rev: 2 },
    { id: 'Q-8811', client: 'C-2214', name: 'Delhi Public School Pune', title: 'Staff + transport staff cards', qty: 640, amount: 64000, state: 'Viewed', tone: 'info', when: 'Sent 22 Nov · viewed 23 Nov', valid: '14 days', rev: 1 },
    { id: 'Q-8815', client: 'C-2215', name: 'Jawahar Navodaya Vidyalaya', title: 'Student ID + lanyard set', qty: 980, amount: 88200, state: 'Accepted', tone: 'success', when: 'Accepted 30 Sep 2026 · pricing locked', valid: '14 days', rev: 2 }
  );
  var VN_QUOTE_LINES = {
    'Q-8810': [
      { d: 'Student ID card — dual side + lamination', u: 'card', p: 100, qty: 3120 },
      { d: 'Printed lanyard + clip', u: 'piece', p: 30, qty: 3120 }
    ],
    'Q-8811': [
      { d: 'Premium PVC card with QR', u: 'card', p: 145, qty: 320 },
      { d: 'Staff PVC ID card — dual side', u: 'card', p: 20, qty: 320 }
    ],
    'Q-8815': [
      { d: 'Student ID card — dual side + lamination', u: 'card', p: 90, qty: 980 }
    ]
  };
  var VN_QUOTE_REVISIONS = {
    'Q-8810': [
      { v: 'v1', when: '28 Oct 2026', state: 'Sent', tone: 'info', note: 'Initial quote · 3,120 cards @ ₹100 · validity 14 days' },
      { v: 'v1', when: '02 Nov 2026', state: 'Viewed', tone: '', note: 'Opened by Dr. Neelam Sabharwal' },
      { v: 'v2', when: '05 Nov 2026', state: 'Revised', tone: 'warn', note: 'Lanyard added as line 2 · card price unchanged' },
      { v: 'v2', when: '14 Nov 2026', state: 'Accepted', tone: 'success', note: 'Accepted · pricing locked, does NOT create a Print Order' }
    ],
    'Q-8811': [
      { v: 'v1', when: '22 Nov 2026', state: 'Sent', tone: 'info', note: 'Staff + drivers · 640 cards' },
      { v: 'v1', when: '23 Nov 2026', state: 'Viewed', tone: '', note: 'Opened by Amit Bhandari (admin)' }
    ],
    'Q-8815': [
      { v: 'v1', when: '18 Sep 2026', state: 'Sent', tone: 'info', note: 'Initial quote · 980 cards @ ₹90' },
      { v: 'v2', when: '25 Sep 2026', state: 'Revised', tone: 'warn', note: 'Volume discount applied after re-count' },
      { v: 'v2', when: '30 Sep 2026', state: 'Accepted', tone: 'success', note: 'Accepted · pricing locked' }
    ]
  };
  var VN_QITEMS = [
    { d: 'Student ID card — single side', u: 'card', p: 100 },
    { d: 'Student ID card — dual side + lamination', u: 'card', p: 125 },
    { d: 'Premium PVC card with QR', u: 'card', p: 145 },
    { d: 'Printed lanyard', u: 'piece', p: 30 }
  ];

  var VN_orders = [
    { id: 'PO-3310', client: 'C-2205', name: 'Chinmaya Vidyalaya', quote: 'Q-8802', qty: 1120, amount: 156800, ver: 'v1', step: 2, status: 'Released', tone: 'success', when: 'Released 22 Nov' },
    { id: 'PO-3311', client: 'C-2201', name: 'Kendriya Vidyalaya', quote: 'Q-8801', qty: 1840, amount: 230400, ver: 'v1', step: 1, status: 'Verified', tone: 'info', when: 'Verified 23 Nov · awaiting release' },
    { id: 'PO-3308', client: 'C-2203', name: 'Delhi Public School', quote: 'Q-8790', qty: 2400, amount: 288000, ver: 'v2', step: 3, status: 'In Production', tone: 'primary', when: 'v2 from 24 Nov change request' }
  ];
  var VN_ORDER_STEPS = ['Generated', 'Verified', 'Confirmed', 'Released'];
  /* ---- drill-down: print-order chains (PRJ → PO → production/dispatch) ---- */
  VN_orders.push(
    { id: 'PO-3317', client: 'C-2214', name: 'Delhi Public School Pune', quote: 'Q-8810', qty: 3120, amount: 374400, ver: 'v1', step: 3, status: 'In Production', tone: 'primary', when: 'Released 16 Nov', proj: 'PRJ-2201' },
    { id: 'PO-3318', client: 'C-2214', name: 'Delhi Public School Pune', quote: 'Q-8811', qty: 640, amount: 64000, ver: 'v1', step: 1, status: 'Verified', tone: 'info', when: 'Verified 23 Nov', proj: 'PRJ-2202' },
    { id: 'PO-3321', client: 'C-2215', name: 'Jawahar Navodaya Vidyalaya', quote: 'Q-8815', qty: 980, amount: 88200, ver: 'v1', step: 3, status: 'Dispatched', tone: 'success', when: 'Dispatched 20 Nov', proj: 'PRJ-2208' }
  );
  var VN_PO_PRODUCTION = ['Generated', 'Verified', 'Confirmed', 'Released', 'Printing', 'QC', 'Dispatched', 'Delivered'];
  var VN_PO_STAGES = {
    'PO-3317': 4,
    'PO-3318': 1,
    'PO-3321': 6,
    'PO-3310': 5,
    'PO-3311': 1,
    'PO-3308': 4
  };
  var VN_PO_LINES = {
    'PO-3317': [
      { d: 'Student PVC ID card — dual side + QR', qty: 3120, rate: 100, amt: 312000, sv: 'mID1009', svName: 'Balaji Laminators' },
      { d: 'Printed lanyard + clip', qty: 3120, rate: 20, amt: 62400, sv: 'mID1010', svName: 'Balaji Card Finishing' }
    ],
    'PO-3318': [
      { d: 'Staff PVC ID card — dual side', qty: 320, rate: 145, amt: 46400, sv: 'mID1009', svName: 'Balaji Laminators' },
      { d: 'Printed lanyard + clip', qty: 880, rate: 20, amt: 17600, sv: 'mID1010', svName: 'Balaji Card Finishing' }
    ],
    'PO-3321': [
      { d: 'Student PVC ID card — dual side + QR', qty: 980, rate: 90, amt: 88200, sv: 'mID1009', svName: 'Balaji Laminators' }
    ],
    'PO-3310': [
      { d: 'Student ID card — dual side + lamination', qty: 1120, rate: 125, amt: 140000, sv: 'mID1009', svName: 'Balaji Laminators' },
      { d: 'Printed lanyard', qty: 1120, rate: 30, amt: 33600, sv: 'mID1010', svName: 'Balaji Card Finishing' }
    ],
    'PO-3311': [
      { d: 'Student ID card — dual side + lamination', qty: 1840, rate: 125, amt: 230000, sv: 'mID1009', svName: 'Balaji Laminators' }
    ],
    'PO-3308': [
      { d: 'Premium PVC card with QR', qty: 2400, rate: 120, amt: 288000, sv: 'mID1009', svName: 'Balaji Laminators' }
    ]
  };
  var VN_PO_DISPATCH = {
    'PO-3321': { by: 'Balaji Courier Hub', lr: 'BCH-2026-88431', dispatched: '20 Nov 2026', eta: '25 Nov 2026', status: 'In transit', tone: 'info' },
    'PO-3317': { by: 'Balaji Courier Hub', lr: '—', dispatched: '—', eta: '04 Dec 2026 (planned)', status: 'Awaiting QC', tone: 'warn' }
  };

  var VN_subs = [
    { id: 'mID1009', name: 'Balaji Laminators', city: 'Pune, MH', clients: 3, projects: 4, margin: 18, status: 'Active', spec: 'PVC card printing + lamination', gstin: '27AABCB5521M1Z7', since: 'Mar 2023', rating: 4.6, ontime: 94, ytd: 612400, outstanding: 0 },
    { id: 'mID1010', name: 'Balaji Card Finishing', city: 'Pimpri, MH', clients: 2, projects: 2, margin: 12, status: 'Active', spec: 'Lanyards, clipping + finishing', gstin: '27AABCF7745L1Z2', since: 'Jul 2024', rating: 4.3, ontime: 88, ytd: 214800, outstanding: 42000 }
  ];
  /* ---- drill-down: sub-vendor commercial data (view-only, BR-005 / BR-094) ---- */
  var VN_SV_COMMERCIAL = {
    'mID1009': [
      { client: 'Atomic Energy Central School', project: 'Student ID + staff cards', qty: 1520, value: 182400, margin: 18, status: 'In design' },
      { client: 'Sujal Foods Pvt Ltd', project: 'Employee ID cards', qty: 320, value: 41600, margin: 15, status: 'Proof sent' },
      { client: 'Delhi Public School Pune', project: 'Annual ID Cards (PO-3317)', qty: 3120, value: 312000, margin: 18, status: 'Printing' },
      { client: 'Jawahar Navodaya Vidyalaya', project: 'Student ID (PO-3321)', qty: 980, value: 88200, margin: 18, status: 'Dispatched' }
    ],
    'mID1010': [
      { client: 'Kendriya Vidyalaya', project: 'Lanyard + card finishing', qty: 1840, value: 55200, margin: 12, status: 'Ready' },
      { client: 'Chinmaya Vidyalaya', project: 'Lanyard supply', qty: 1120, value: 33600, margin: 12, status: 'In production' },
      { client: 'Delhi Public School Pune', project: 'Lanyard + clip (PO-3317)', qty: 3120, value: 62400, margin: 12, status: 'Ready' }
    ]
  };
  var VN_svNotes = {
    mID1009: 'Primary PVC card printer for mID1008. Card stock is supplied by us; their own overhead and staff costs are never exposed (BR-094).',
    mID1010: 'Finishing + lanyard partner. Payouts are released from the wallet only after dispatch is confirmed.'
  };
  var VN_subDetail = [
    { sv: 'mID1009', client: 'Atomic Energy Central School', project: 'Student ID + staff cards', qty: 1520, value: 182400, margin: 18, status: 'In design' },
    { sv: 'mID1009', client: 'Sujal Foods Pvt Ltd', project: 'Employee ID cards', qty: 320, value: 41600, margin: 15, status: 'Proof sent' },
    { sv: 'mID1010', client: 'Kendriya Vidyalaya', project: 'Lanyard + card finishing', qty: 1840, value: 55200, margin: 12, status: 'Ready' },
    { sv: 'mID1010', client: 'Chinmaya Vidyalaya', project: 'Lanyard supply', qty: 1120, value: 33600, margin: 12, status: 'In production' }
  ];

  /* ---- Online portal order intake (3 streams: Retail / Vendor / Own-Client) ----
     Main Vendor (mID1008) runs its own online portal (website/) that takes these
     three order streams. Distinct from ID-card Print Orders (PO-*). Mock, no PII. */
  function VN_oo(id, stream, customer, custType, items, qty, amount, pay, payTone, fulfil, fulfilTone, date, method, txn, city) {
    return { id: id, ref: id.slice(3), stream: stream, customer: customer, custType: custType, items: items, qty: qty, amount: amount,
      pay: pay, payTone: payTone, fulfil: fulfil, fulfilTone: fulfilTone, date: date, method: method || '—', txn: txn || '—', city: city || '' };
  }
  var VN_onlineOrders = [
    /* ---- Retail (public web portal, any retail customer) ---- */
    VN_oo('ON-R-2401', 'Retail', 'Ananya Rao', 'Retail customer', 'Student ID cards — set of 5', 5, 625, 'Paid', 'success', 'Dispatched', 'info', '25 Nov 2026', 'UPI', 'UPI-99120', 'Pune'),
    VN_oo('ON-R-2402', 'Retail', 'Vikram Shetty', 'Retail customer', 'Premium PVC card with QR', 3, 435, 'Paid', 'success', 'Delivered', 'success', '24 Nov 2026', 'Card', 'CARD-5521', 'Mumbai'),
    VN_oo('ON-R-2403', 'Retail', 'Meera Nair', 'Retail customer', 'Staff ID card + lanyard', 2, 310, 'Part paid', 'warn', 'Packed', 'info', '23 Nov 2026', 'UPI', 'UPI-99104', 'Pune'),
    VN_oo('ON-R-2404', 'Retail', 'Arjun Mehta', 'Retail customer', 'Student ID cards — set of 10', 10, 1250, 'Paid', 'success', 'Dispatched', 'info', '22 Nov 2026', 'Netbanking', 'NB-77812', 'Nashik'),
    VN_oo('ON-R-2405', 'Retail', 'Sana Qureshi', 'Retail customer', 'Lanyard + clip (single)', 1, 30, 'Unpaid', 'danger', 'Awaiting payment', 'warn', '21 Nov 2026', 'COD', '—', 'Pune'),
    VN_oo('ON-R-2406', 'Retail', 'Deepak Verma', 'Retail customer', 'Student ID card — dual side', 4, 500, 'Paid', 'success', 'Delivered', 'success', '20 Nov 2026', 'UPI', 'UPI-99087', 'Chennai'),
    VN_oo('ON-R-2407', 'Retail', 'Kavita Joshi', 'Retail customer', 'Premium PVC card with QR', 2, 290, 'Refunded', 'warn', 'Cancelled', 'danger', '19 Nov 2026', 'Card', 'CARD-5490', 'Pune'),
    VN_oo('ON-R-2408', 'Retail', 'Rohit Deshmukh', 'Retail customer', 'Student ID cards — set of 3', 3, 375, 'Paid', 'success', 'Dispatched', 'info', '18 Nov 2026', 'UPI', 'UPI-99056', 'Hyderabad'),
    /* ---- Vendor (wholesale / B2B from other Main/Sub vendors) ---- */
    VN_oo('ON-V-2401', 'Vendor', 'Balaji Laminators', 'Sub Vendor', 'Blank PVC card stock — 5,000', 5000, 425000, 'Paid', 'success', 'Dispatched', 'info', '25 Nov 2026', 'NEFT', 'NEFT-20411', 'Pune'),
    VN_oo('ON-V-2402', 'Vendor', 'Balaji Card Finishing', 'Sub Vendor', 'Lanyard roll — 2,000 pieces', 2000, 60000, 'Part paid', 'warn', 'Processing', 'info', '24 Nov 2026', 'RTGS', 'RTGS-7781', 'Pimpri'),
    VN_oo('ON-V-2403', 'Vendor', 'Sunrise Print Hub', 'Main Vendor', 'Premium PVC cards — 1,500', 1500, 195000, 'Paid', 'success', 'Dispatched', 'info', '22 Nov 2026', 'NEFT', 'NEFT-20398', 'Nagpur'),
    VN_oo('ON-V-2404', 'Vendor', 'Crest Laminators', 'Sub Vendor', 'Student ID cards — 800', 800, 96000, 'Unpaid', 'danger', 'Awaiting payment', 'warn', '21 Nov 2026', 'Credit', '—', 'Pune'),
    VN_oo('ON-V-2405', 'Vendor', 'Deccan Card Co.', 'Main Vendor', 'Lamination film — 3,000 sheets', 3000, 45000, 'Paid', 'success', 'Delivered', 'success', '19 Nov 2026', 'RTGS', 'RTGS-7764', 'Hyderabad'),
    VN_oo('ON-V-2406', 'Vendor', 'Shivam Printing', 'Sub Vendor', 'ID card stock — 1,200', 1200, 120000, 'Paid', 'success', 'Processing', 'info', '17 Nov 2026', 'NEFT', 'NEFT-20355', 'Mumbai'),
    VN_oo('ON-V-2407', 'Vendor', 'Sahyadri Cards', 'Main Vendor', 'QR-enabled cards — 600', 600, 87000, 'Part paid', 'warn', 'Packed', 'info', '15 Nov 2026', 'UPI', 'UPI-98920', 'Pune'),
    /* ---- Own-Client (from its own school-clients) ---- */
    VN_oo('ON-C-2401', 'Own-Client', 'Kendriya Vidyalaya', 'School', 'Annual ID cards 2026-27', 1840, 230000, 'Part paid', 'warn', 'In production', 'info', '25 Nov 2026', 'NEFT', 'NEFT-20415', 'Pune'),
    VN_oo('ON-C-2402', 'Own-Client', 'Chinmaya Vidyalaya', 'School', 'Student ID + lanyard set', 1120, 156800, 'Paid', 'success', 'Dispatched', 'info', '24 Nov 2026', 'NEFT', 'NEFT-20402', 'Chennai'),
    VN_oo('ON-C-2403', 'Own-Client', 'St. Anne’s High School', 'School', 'Premium PVC cards + QR', 1240, 198400, 'Unpaid', 'danger', 'Awaiting payment', 'warn', '23 Nov 2026', 'RTGS', '—', 'Hyderabad'),
    VN_oo('ON-C-2404', 'Own-Client', 'Delhi Public School Pune', 'School', 'Staff + transport staff cards', 640, 64000, 'Paid', 'success', 'In production', 'info', '22 Nov 2026', 'NEFT', 'NEFT-20390', 'Pune'),
    VN_oo('ON-C-2405', 'Own-Client', 'Sujal Foods Pvt Ltd', 'Company', 'Employee ID cards', 320, 41600, 'Paid', 'success', 'Delivered', 'success', '20 Nov 2026', 'UPI', 'UPI-99061', 'Pimpri'),
    VN_oo('ON-C-2406', 'Own-Client', 'Jawahar Navodaya Vidyalaya', 'School', 'Student ID + lanyard set', 980, 88200, 'Paid', 'success', 'Dispatched', 'info', '18 Nov 2026', 'NEFT', 'NEFT-20360', 'Nashik'),
    VN_oo('ON-C-2407', 'Own-Client', 'New Era English Medium', 'School', 'New student ID cards', 760, 91200, 'Pending', 'warn', 'Processing', 'info', '16 Nov 2026', 'RTGS', '—', 'Nagpur'),
    VN_oo('ON-C-2408', 'Own-Client', 'Atomic Energy Central School', 'School', 'Renewal ID cards', 1520, 182400, 'Part paid', 'warn', 'Packed', 'info', '14 Nov 2026', 'NEFT', 'NEFT-20331', 'Mumbai')
  ];
  /* Optional richer line items for a few online orders (Items tab). */
  var VN_onlineLines = {
    'ON-R-2401': [{ d: 'Student ID card — dual side + lamination', qty: 5, rate: 125, amt: 625 }],
    'ON-V-2401': [{ d: 'Blank PVC card stock', qty: 5000, rate: 70, amt: 350000 }, { d: 'Lamination film rolls', qty: 20, rate: 3750, amt: 75000 }],
    'ON-V-2403': [{ d: 'Premium PVC card with QR', qty: 1500, rate: 130, amt: 195000 }],
    'ON-C-2401': [{ d: 'Student ID card — dual side + lamination', qty: 1840, rate: 125, amt: 230000 }],
    'ON-C-2402': [{ d: 'Student ID card — dual side + lamination', qty: 1120, rate: 125, amt: 140000 }, { d: 'Printed lanyard + clip', qty: 1120, rate: 15, amt: 16800 }]
  };
  /* Default-assigned queues: online clients + sub-vendors routed to this Main
     Vendor by default (per _OWNERSHIP_HIERARCHY.md implementation pass #5). */
  var VN_defaultClients = [
    { id: 'C-2201', name: 'Kendriya Vidyalaya', type: 'School', status: 'Active', since: 'Apr 2024' },
    { id: 'C-2205', name: 'Chinmaya Vidyalaya', type: 'School', status: 'Active', since: 'May 2025' },
    { id: 'C-2211', name: 'Sujal Foods Pvt Ltd', type: 'Company', status: 'Active', since: 'Sep 2025' }
  ];
  var VN_defaultSubs = [
    { id: 'mID1009', name: 'Balaji Laminators', spec: 'PVC card printing + lamination', status: 'Active', since: 'Mar 2023' },
    { id: 'mID1010', name: 'Balaji Card Finishing', spec: 'Lanyards, clipping + finishing', status: 'Active', since: 'Jul 2024' }
  ];
  /* Production Managers owned by this Main Vendor (My Org strip). */
  var VN_pms = [
    { id: 'PM-501', name: 'Nikhil Kulkarni', role: 'Production Manager', status: 'Active' }
  ];

  var VN_staff = [
    { id: 'U-611', name: 'Sunil Patil', email: 'sunil.p@balajiprints.in', role: 'Accountant', screens: 'Quotes, Print Orders, Wallet, Rates', status: 'Active' },
    { id: 'U-612', name: 'Rahul Menon', email: 'rahul.m@balajiprints.in', role: 'Designer', screens: 'Design & Proof', status: 'Active' },
    { id: 'U-613', name: 'Farida Khan', email: 'farida.k@balajiprints.in', role: 'Designer', screens: 'Design & Proof', status: 'Active' },
    { id: 'U-614', name: 'Meena Joshi', email: 'meena.j@balajiprints.in', role: 'Data Clerk', screens: 'Data & Photos', status: 'Active' },
    { id: 'U-615', name: 'Ganesh Bhosale', email: 'ganesh.b@balajiprints.in', role: 'Field Operator', screens: 'Clients (view), Data & Photos', status: 'Invited' },
    { id: 'U-609', name: 'Pravin Shinde', email: 'pravin.s@balajiprints.in', role: 'Data Clerk', screens: 'Data & Photos', status: 'Disabled' }
  ];
  /* ---- drill-down: staff detail (profile · role screens · activity) ---- */
  VN_staff.forEach(function (u) {
    u.joined = { 'U-611': '12 Feb 2024', 'U-612': '03 Jun 2024', 'U-613': '18 Jul 2024', 'U-614': '09 Jan 2025', 'U-615': '20 Nov 2026', 'U-609': '15 Mar 2024' }[u.id] || '—';
    u.phone = { 'U-611': '+91 98220 77011', 'U-612': '+91 98220 77012', 'U-613': '+91 98220 77013', 'U-614': '+91 98220 77014', 'U-615': '+91 98220 77015', 'U-609': '+91 98220 77009' }[u.id] || '—';
    u.location = { 'U-611': 'Pune office', 'U-612': 'Pune office', 'U-613': 'Pune office', 'U-614': 'Pune office', 'U-615': 'Field · Pune', 'U-609': 'Pune office' }[u.id] || '—';
    u.lastSeen = { 'U-611': '25 Nov 2026 09:40', 'U-612': '24 Nov 2026 18:12', 'U-613': '25 Nov 2026 08:55', 'U-614': '25 Nov 2026 10:02', 'U-615': 'Invite pending', 'U-609': 'Disabled 02 Nov 2026' }[u.id] || '—';
    u.mfa = u.status === 'Active' ? 'Enabled' : u.status === 'Invited' ? 'Pending first sign-in' : 'Revoked';
  });
  var VN_staffActivity = {
    'U-611': [
      { t: 'Released print order PO-3311 to production', m: '25 Nov 2026 09:38', state: 'success' },
      { t: 'Approved refund R-776 · Sujal Foods', m: '20 Nov 2026 16:20', state: '' },
      { t: 'Saved reprint rate · Expedited 24 hr = ₹40', m: '14 Nov 2026 11:05', state: '' }
    ],
    'U-613': [
      { t: 'Sent proof v2 · PRJ-2201 (DPS Pune)', m: '21 Nov 2026 17:44', state: 'success' },
      { t: 'Bound template Classic Blue v3 to 9 fields', m: '12 Nov 2026 10:22', state: '' }
    ],
    'U-614': [
      { t: 'Committed import B-3306 · 3,120 of 3,148 rows', m: '12 Nov 2026 10:40', state: 'success' },
      { t: 'Reprocessed 18 AI photo jobs', m: '11 Nov 2026 15:10', state: '' }
    ],
    'U-609': [
      { t: 'Access disabled by Main Vendor', m: '02 Nov 2026', state: 'danger' }
    ]
  };
  var VN_ROLES = ['Designer', 'Data Clerk', 'Field Operator', 'Accountant'];

  /* Custom roles for vendor staff, scoped to the vendor's own hierarchy (C39/C83:
     staff never see another vendor's data). BR-012: a custom role can never grant
     more than the vendor holds. Keys are canonical backend permission keys. */
  var VN_customRoles = [
    { id: 'VCR-01', name: 'Production Scheduler', desc: 'Orders & dispatch coordination', core: false,
      perms: { orders: true, dispatch: true } },
    { id: 'VCR-02', name: 'Billing Clerk', desc: 'Own-scope finance & refund requests', core: false,
      perms: { wallet: true, clients: true } }
  ];
  var VN_RB_MODULES = [
    { id: 'design', label: 'Design & Proof', sub: 'Create proofs, prepare design', key: null },
    { id: 'data', label: 'Data & Photos', sub: 'Run collection, resolve data', key: 'student.edit' },
    { id: 'quotes', label: 'Quotes', sub: 'Send & manage quotes', key: 'quote.send' },
    { id: 'orders', label: 'Print Orders', sub: 'Confirm & release orders', key: 'order.confirm' },
    { id: 'dispatch', label: 'Dispatch', sub: 'Mark ready & dispatch', key: null },
    { id: 'wallet', label: 'Wallet & Finance', sub: 'View own-scope finance', key: 'billing.view' },
    { id: 'clients', label: 'Clients', sub: 'View own clients', key: 'student.view' },
    { id: 'staff', label: 'Staff', sub: 'View own staff', key: 'vendor_staff.create' }
  ];
  /* The vendor's own ceiling — a custom role can never exceed it (BR-012). */
  var VN_RB_VENDOR_CEILING = { design: true, data: true, quotes: true, orders: true, dispatch: true, wallet: true, clients: true, staff: true };
  /* ABAC attribute conditions scoped to the vendor's own clients/projects (C39/C83).
     Every condition NARROWS the RBAC grant — effective = RBAC AND ABAC. Audit is
     mandatory/locked. Server-side authorization (AbacService) is authoritative. */
  var VN_abac = { client: true, role: false, device: true, time: false, session: false, stepup: true, audit: true };

  /* Reprint rates derived from canonical catalog P-1009 (vendor channel ₹330/10 = ₹33/card). */
  var VN_rates = [
    { n: 'Standard ID card reprint', s: 'Per card, single side', def: '₹33', range: '₹25 – ₹40', mine: 33 },
    { n: 'Premium ID card reprint', s: 'Per card, dual side + lamination', def: '₹40', range: '₹33 – ₹50', mine: 40 },
    { n: 'Bulk reprint (≥ 100 cards)', s: 'Per card, volume discount', def: '₹29', range: '₹22 – ₹33', mine: 29 },
    { n: 'Expedited reprint (24 hr)', s: 'Per card, priority queue', def: '₹55', range: '₹40 – ₹70', mine: 55 }
  ];

  var VN_ledger = [
    { id: 'WL-7741', when: '25 Nov 2026', desc: 'Card stock purchase — 5,000 blank PVC', type: 'Debit', amount: 42500, bal: 290000 },
    { id: 'WL-7739', when: '24 Nov 2026', desc: 'Client receipt — Kendriya Vidyalaya advance', type: 'Credit', amount: 60000, bal: 332500 },
    { id: 'WL-7736', when: '22 Nov 2026', desc: 'Sub Vendor payout — mID1009', type: 'Debit', amount: 38000, bal: 272500 },
    { id: 'WL-7730', when: '20 Nov 2026', desc: 'Top-up from operating account', type: 'Credit', amount: 150000, bal: 310500 },
    { id: 'WL-7721', when: '18 Nov 2026', desc: 'Courier + finishing charges', type: 'Debit', amount: 9800, bal: 160500 }
  ];
  /* ---- drill-down mock data (view navigation only) ---- */
  VN_ledger.push(
    { id: 'WL-7718', when: '15 Nov 2026', desc: 'Client receipt — Delhi Public School Pune (INV-8842)', type: 'Credit', amount: 144000, bal: 170300, link: 'INV-8842' },
    { id: 'WL-7712', when: '12 Nov 2026', desc: 'Sub Vendor payout — mID1010 finishing (PO-3317)', type: 'Debit', amount: 42000, bal: 26300, link: 'PO-3317' }
  );
  var VN_invoices = [
    { id: 'INV-8842', client: 'C-2214', name: 'Delhi Public School Pune', when: '14 Nov 2026', amount: 144000, gst: 25920, total: 169920, status: 'Part paid', tone: 'warn', po: 'PO-3317', paid: 144000 },
    { id: 'INV-8840', client: 'C-2215', name: 'Jawahar Navodaya Vidyalaya', when: '08 Nov 2026', amount: 88200, gst: 15876, total: 104076, status: 'Paid', tone: 'success', po: 'PO-3321', paid: 104076 },
    { id: 'INV-8836', client: 'C-2201', name: 'Kendriya Vidyalaya', when: '01 Nov 2026', amount: 230400, gst: 41472, total: 271872, status: 'Unpaid', tone: 'danger', po: 'PO-3311', paid: 0 }
  ];
  var VN_txns = [
    { id: 'TXN-5521', ledger: 'WL-7739', client: 'C-2201', mode: 'NEFT · HDFC', ref: 'HDFC N0092', when: '24 Nov 2026 10:12', amount: 60000, status: 'Cleared', tone: 'success', note: 'Advance against PO-3311 · 25%' },
    { id: 'TXN-5518', ledger: 'WL-7718', client: 'C-2214', mode: 'RTGS · SBI', ref: 'SBI R4417', when: '15 Nov 2026 14:40', amount: 144000, status: 'Cleared', tone: 'success', note: 'Part payment against INV-8842' },
    { id: 'TXN-5509', ledger: 'WL-7730', client: '', mode: 'Internal transfer', ref: 'OP-2026-1180', when: '20 Nov 2026 09:05', amount: 150000, status: 'Cleared', tone: 'success', note: 'Top-up from operating account' }
  ];
  var VN_refunds = [
    { id: 'R-781', client: 'C-2201', name: 'Kendriya Vidyalaya', amount: 4300, reason: '12 cards printed with wrong section', status: 'Pending', tone: 'warn', requested: 'Principal, 24 Nov' },
    { id: 'R-776', client: 'C-2211', name: 'Sujal Foods Pvt Ltd', amount: 1800, reason: 'Duplicate card set delivered', status: 'Approved', tone: 'success', requested: 'Accountant U-611, 20 Nov' }
  ];

  /* ---- C77 vendor settlement + withdrawal (mock; Super Admin sets the
         minimum payout threshold, ledger deducts platform fees + commissions
         + refunds + adjustments before settlement; only verified eligible
         funds are payable). Matches backend modules/finance/settlement.service.ts. ---- */
  var VN_SETTLE = {
    period: '2026-11',
    periodLabel: 'November 2026',
    gross: 845000,
    platformFee: 25350,
    commission: 42250,
    refunds: 4300,
    adjustments: 1200,
    disputed: 0,
    threshold: 25000,
    status: 'Open'
  };
  function VN_settleNet() {
    return VN_SETTLE.gross - VN_SETTLE.platformFee - VN_SETTLE.commission - VN_SETTLE.refunds - VN_SETTLE.adjustments;
  }
  var VN_wdSeq = 1013;
  var VN_withdrawals = [
    { id: 'WD-1012', when: '20 Nov 2026', amount: 50000, to: 'HDFC Bank · ··3456 · Shree Balaji Print Solutions', status: 'Approved', tone: 'success', kind: 'Vendor settlement', period: '2026-10' },
    { id: 'WD-1004', when: '28 Oct 2026', amount: 38000, to: 'SBI · ··2210 · Balaji Laminators (mID1009)', status: 'Paid', tone: 'success', kind: 'Sub Vendor payout', period: '2026-10' },
    { id: 'WD-0990', when: '02 Oct 2026', amount: 26000, to: 'HDFC Bank · ··3456 · Shree Balaji Print Solutions', status: 'Held', tone: 'danger', kind: 'Vendor settlement', period: '2026-09' }
  ];

  /* ---- Shiprocket shipment + AWB tracking (mock; manual fallback until
         SHIPROCKET_ENABLED=true — matches backend modules/delivery/shiprocket.gateway.ts). ---- */
  /* ====================================================================
     Vendor finance — C83 expenses & profit, C71/C72 commission & Sales
     Person eligibility. MOCK data only — no real backend calls. Matches
     backend modules/finance/expense.service.ts + commission.service.ts.
     Expenses are visible only to this Vendor (mID1008) and authorised
     Super Admins (C83) — never a Sub Vendor's internal expenses. Entries
     and edits are audited. Commission excludes GST, cancelled items and
     refunded amounts; payable after delivery + verified customer payment.
     ==================================================================== */
  var VN_EXPENSE_CATS = ['Materials', 'Labour', 'Electricity', 'Machinery Maintenance', 'Courier', 'Packaging', 'Other'];
  var VN_expenses = [
    { id: 'EXP-1016', when: '24 Nov 2026', cat: 'Materials', desc: 'Blank PVC card stock — 2,000 sheets', amount: 42500, doc: 'invoice_PVC_stock_2026-11.pdf', by: 'Accountant U-611', at: '24 Nov 2026 11:20', edited: false },
    { id: 'EXP-1012', when: '20 Nov 2026', cat: 'Courier', desc: 'BlueDart dispatch — Pune → Delhi Public School Pune', amount: 9800, doc: 'courier_lr_88431.pdf', by: 'You', at: '20 Nov 2026 17:05', edited: false },
    { id: 'EXP-1008', when: '18 Nov 2026', cat: 'Packaging', desc: 'Lanyard + clip packaging cartons (500)', amount: 3400, doc: 'packaging_cartons_2026-11.pdf', by: 'Accountant U-611', at: '18 Nov 2026 10:12', edited: false },
    { id: 'EXP-1004', when: '15 Nov 2026', cat: 'Electricity', desc: 'Production floor electricity — November bill', amount: 7200, doc: 'msedcl_bill_nov.pdf', by: 'You', at: '15 Nov 2026 09:40', edited: false },
    { id: 'EXP-0997', when: '11 Nov 2026', cat: 'Machinery Maintenance', desc: 'Lamination roller service — Balaji Laminators', amount: 6400, doc: 'machine_servicing_laminator.pdf', by: 'Accountant U-611', at: '11 Nov 2026 14:55', edited: false },
    { id: 'EXP-0991', when: '08 Nov 2026', cat: 'Labour', desc: 'Finishing labour — clip + lanyard assembly (Nov)', amount: 18500, doc: 'labour_register_nov.pdf', by: 'You', at: '08 Nov 2026 16:02', edited: false }
  ];
  var VN_expSeq = 1017;

  /* C71/C72 — commission rules: Super Admin defines platform rules + max rates;
     Main Vendor configures sales-person commission within limits (% or fixed). */
  var VN_COMMISSION = {
    platformRate: 5.0,
    ruleType: 'percent',   /* 'percent' | 'fixed' */
    rate: 6.0,
    fixedPer: 100,
    maxRate: 10.0,
    maxFixed: 250,
    excludeGst: true,
    cancelRefundExcluded: true,
    payableAfter: 'Delivery + verified customer payment',
    refundsReverse: true
  };
  /* Sales Persons are linked to THIS Main Vendor (mID1008) — C72. */
  var VN_SALESPERSONS = [
    { id: 'SP-01', name: 'Rakesh Kulkarni', mobile: '98220 · ··4412', since: 'Jan 2026', linked: 'mID1008 · Main Vendor', status: 'Active', tone: 'success' },
    { id: 'SP-02', name: 'Priya Nair', mobile: '98220 · ··8830', since: 'Mar 2026', linked: 'mID1008 · Main Vendor', status: 'Active', tone: 'success' },
    { id: 'SP-03', name: 'Sandeep Jadhav', mobile: '98220 · ··1194', since: 'Jun 2026', linked: 'mID1008 · Main Vendor', status: 'On hold', tone: 'warn' }
  ];
  /* Order attribution (C72): recorded at creation/assignment; unattributed
     earns none; reassignment keeps original unless authorised + reason. */
  var VN_COMMISSION_ORDERS = [
    { order: 'PO-3310', client: 'Chinmaya Vidyalaya', qty: 1120, amount: 156800, sp: 'SP-01', delivered: true, paid: true },
    { order: 'PO-3321', client: 'Jawahar Navodaya Vidyalaya', qty: 980, amount: 88200, sp: 'SP-01', delivered: true, paid: true },
    { order: 'PO-3311', client: 'Kendriya Vidyalaya', qty: 1840, amount: 230400, sp: 'SP-02', delivered: false, paid: false },
    { order: 'PO-3317', client: 'Delhi Public School Pune', qty: 3120, amount: 374400, sp: 'SP-02', delivered: false, paid: false },
    { order: 'PO-3308', client: 'Delhi Public School', qty: 2400, amount: 288000, sp: 'SP-03', delivered: false, paid: false },
    { order: 'PO-3318', client: 'Delhi Public School Pune', qty: 640, amount: 64000, sp: '', delivered: false, paid: false }
  ];
  /* Sales-person payout requests — Main Vendor approves OWN within limits (C71). */
  var VN_SP_PAYOUTS = [
    { id: 'SPP-2105', sp: 'SP-01', name: 'Rakesh Kulkarni', period: 'Nov 2026', amount: 14700, status: 'Pending', tone: 'warn', note: '6% ≤ 10% max · Main Vendor approval' },
    { id: 'SPP-2104', sp: 'SP-02', name: 'Priya Nair', period: 'Oct 2026', amount: 11800, status: 'Settled', tone: 'success', note: 'Settled 05 Nov · audited' },
    { id: 'SPP-2103', sp: 'SP-01', name: 'Rakesh Kulkarni', period: 'Sep 2026', amount: 8900, status: 'Settled', tone: 'success', note: 'Settled 08 Oct · audited' }
  ];

  var VN_SHIPMENTS = {
    'BCH-2026-88431': {
      courier: 'Balaji Courier Hub', awb: 'AWB-77812345678', trackingNo: 'SH-552199', status: 'In Transit', tone: 'info',
      scans: [
        { label: 'Order Placed', when: '25 Nov 09:10', tone: 'success', detail: 'Shiprocket adhoc order created' },
        { label: 'Picked Up', when: '25 Nov 15:40', tone: 'success', detail: 'Pune hub · 12 parcels' },
        { label: 'In Transit', when: '26 Nov 07:22', tone: 'info', detail: 'Departed Mumbai hub' },
        { label: 'Out for Delivery', when: '—', tone: '', detail: 'Awaiting' },
        { label: 'Delivered', when: '—', tone: '', detail: 'Awaiting' }
      ]
    },
    'BCH-2026-88430': {
      courier: '—', awb: '—', trackingNo: '—', status: 'Partial dispatch', tone: 'warn',
      scans: [
        { label: 'Order Placed', when: '24 Nov 11:05', tone: 'success', detail: 'Awaiting AWB — partial dispatch in progress' },
        { label: 'Picked Up', when: '—', tone: '', detail: 'Awaiting' },
        { label: 'In Transit', when: '—', tone: '', detail: 'Awaiting' },
        { label: 'Out for Delivery', when: '—', tone: '', detail: 'Awaiting' },
        { label: 'Delivered', when: '—', tone: '', detail: 'Awaiting' }
      ]
    },
    'BCH-2026-88412': {
      courier: 'BlueDart', awb: 'AWB-77120004567', trackingNo: 'SH-551033', status: 'Delivered', tone: 'success',
      scans: [
        { label: 'Order Placed', when: '22 Nov 10:02', tone: 'success', detail: 'Shiprocket adhoc order created' },
        { label: 'Picked Up', when: '22 Nov 17:26', tone: 'success', detail: 'Mumbai hub · 20 parcels' },
        { label: 'In Transit', when: '23 Nov 06:14', tone: 'success', detail: 'Departed Mumbai hub' },
        { label: 'Out for Delivery', when: '24 Nov 08:51', tone: 'success', detail: 'With delivery agent' },
        { label: 'Delivered', when: '24 Nov 14:03', tone: 'success', detail: 'Received by school office' }
      ]
    }
  };

  /* ------------------------------ routes ------------------------------ */
  var VN_routes = [
    { id: 'dashboard', label: 'Dashboard', icon: 'dashboard', group: 'Overview' },
    { id: 'today', label: 'Today Board', icon: 'calendar', group: 'Overview' },
    { id: 'clients', label: 'Clients', icon: 'school', group: 'Business' },
    { id: 'projects', label: 'Projects', icon: 'layers', group: 'Business' },
    { id: 'quotes', label: 'Quotes', icon: 'receipt', group: 'Business', badge: 2, badgeTone: 'warn' },
    { id: 'orders', label: 'Print Orders', icon: 'printer', group: 'Business', badge: 1, badgeTone: 'info' },
    { id: 'online-orders', label: 'Online Orders', icon: 'globe', group: 'Business', badge: 3, badgeTone: 'info' },
    { id: 'vcard-fee', label: 'V-card Fee / Payment', icon: 'qr', group: 'Business' },
    { id: 'delivery', label: 'Delivery & Dispatch', icon: 'truck', group: 'Business' },
    { id: 'data', label: 'Data & Photos', icon: 'database', group: 'Production', badge: 3, badgeTone: 'danger' },
    { id: 'design', label: 'Design & Proof', icon: 'image', group: 'Production' },
    { id: 'subs', label: 'Sub Vendors', icon: 'factory', group: 'Production' },
    { id: 'priority', label: 'Production Priority', icon: 'target', group: 'Production' },
    { id: 'field', label: 'Field Operations', icon: 'map', group: 'Production' },
    { id: 'students', label: 'Students & Photos', icon: 'camera', group: 'Production' },
    { id: 'support', label: 'Support Tickets', icon: 'messageSquare', group: 'Support', badge: 2, badgeTone: 'danger' },
    { id: 'reports', label: 'Reports', icon: 'barChart', group: 'Support' },
    { id: 'expenses', label: 'Expenses & Profit', icon: 'wallet', group: 'Finance' },
    { id: 'commission', label: 'Commission & Payouts', icon: 'percent', group: 'Finance' },
    { id: 'fdocs', label: 'Financial Documents', icon: 'fileText', group: 'Finance' },
    { id: 'payterms', label: 'Payment Terms', icon: 'percent', group: 'Finance' },
    { id: 'profile', label: 'My Vendor Profile', icon: 'building', group: 'Team & Settings' },
    { id: 'staff', label: 'My Staff', icon: 'users', group: 'Team & Settings' },
    { id: 'settings', label: 'Settings', icon: 'settings', group: 'Team & Settings' },
    { id: 'audit', label: 'Vendor Audit Logs', icon: 'history', group: 'Team & Settings' },
    { id: 'rates', label: 'Reprint Rates', icon: 'percent', group: 'Team & Settings' },
    { id: 'wallet', label: 'Wallet & Payments', icon: 'wallet', group: 'Team & Settings' },
    { id: 'designstudio', label: 'Design Studio', icon: 'layers', group: 'Tools' }
];

  var VN_state = { route: 'dashboard', projId: 'P-5002', tmplId: 'T-11', quoteRows: [0, 2], quoteClient: 'C-2201', poId: 'PO-3311', scope: null, listFilter: null, taskTab: 'mine', onlineTab: 'Retail', onlineFilters: { pay: '', fulfil: '', q: '' }, todayFilter: 'all', proofGrant: false, profReqHistory: [], rb: null, vcfClient: 'C-2201', vcardFee: (function(){ try { return JSON.parse(localStorage.getItem('vn_vcard_fee') || '{}'); } catch (e) { return {}; } })() };

  /* ------------------------------ sidebar ------------------------------ */
  function VN_renderNav() {
    var html = '', lastGroup = null;
    VN_routes.forEach(function (r) {
      if (r.group !== lastGroup) {
        if (lastGroup !== null) html += '</div>';
        html += '<div class="nav-group-title">' + VN_es(r.group) + '</div>';
        lastGroup = r.group;
      }
      var badge = r.badge ? '<span class="nav-badge ' + (r.badgeTone || '') + '">' + VN_num(r.badge) + '</span>' : '';
      html += '<button class="nav-item' + (VN_state.route === r.id ? ' active' : '') + '" data-nav="' + r.id + '">' +
        ic(r.icon) + '<span class="nav-label">' + VN_es(r.label) + '</span>' + badge + '</button>';
    });
    html += '</div>';
    document.getElementById('vn-nav').innerHTML = html;
  }

  /* ------------------------------ screens ------------------------------ */
  function VN_screenDashboard() {
    var sc = VN_scopeClients(), sp = VN_scopeProjects(), so = VN_scopeOrders();
    var inProd = so.filter(function (o) { return VN_orderMatchesFilter(o, 'production'); }).length;
    var dispPend = so.filter(function (o) { return VN_orderMatchesFilter(o, 'dispatch'); }).length;
    /* Collection progress from the batches inside the current scope. */
    var pids = {}; sp.forEach(function (p) { pids[p.id] = 1; });
    var rows = 0, ok = 0;
    VN_batches.forEach(function (b) { if (pids[b.project]) { rows += b.rows; ok += b.ok; } });
    var coll = rows ? Math.round(ok / rows * 100) : 0;
    var nClients = sc.length;
    var nProjects = sp.length;
    var nOrders = so.length;
    var kpis =
      VN_kpi('My clients', 'school', VN_num(nClients), 'Direct · 1 via Sub Vendor', 1, [4, 5, 5, 6, 6, 6], '', { route: 'clients', aria: 'Clients' }) +
      VN_kpi('Active projects', 'layers', VN_num(nProjects), 'Across ' + Math.min(nClients, 5) + ' clients', 1, [3, 4, 4, 5, 5, 6], '', { route: 'projects', aria: 'Projects' }) +
      VN_kpi('Quotes sent / accepted', 'receipt', '4 / 1', '1 awaiting acceptance', 0, [2, 3, 3, 4, 4, 4], '', { route: 'quotes', aria: 'Quotes' }) +
      VN_kpi('Open print orders', 'printer', VN_num(nOrders), '1 verified · 1 in production', 0, [1, 1, 2, 2, 2, 2], '', { route: 'orders', aria: 'Print Orders' }) +
      VN_kpi('Revenue this month', 'trendingUp', VN_inrShort(845000), 'vs ₹7.9 L last month', 1, [62, 68, 71, 74, 79, 84], '', { route: 'wallet', aria: 'Wallet' }) +
      VN_kpi('Wallet credit used', 'wallet', '42%', '₹2.1 L of ₹5 L limit (BR-093)', 0, [30, 33, 36, 38, 40, 42], 'warn', { route: 'wallet', aria: 'Wallet' }) +
      VN_kpi('Sub Vendors', 'factory', VN_num(VN_subs.length), 'Authorized · view-only (BR-005)', 0, [1, 2, 2, 2, 2, 2], '', { route: 'subs', aria: 'Sub Vendors' }) +
      VN_kpi('Collection progress', 'database', coll + '%', VN_num(ok) + ' of ' + VN_num(rows) + ' rows accepted', 1, [40, 55, 62, 70, 74, coll], '', { route: 'data', aria: 'Data & Photos' }) +
      VN_kpi('Orders in production', 'activity', VN_num(inProd), 'Printing / QC stages', 0, [0, 1, 1, 2, 2, inProd], '', { route: 'orders', filter: 'production', aria: 'orders in production' }) +
      VN_kpi('Dispatch pending', 'truck', VN_num(dispPend), 'Dispatched · awaiting delivery', 0, [0, 0, 1, 1, 1, dispPend], 'warn', { route: 'orders', filter: 'dispatch', aria: 'dispatch pending' }) +
      VN_kpi('SLA delayed', 'alert', VN_num(VN_overdueCount()), 'Tasks breaching SLA', 0, [0, 1, 1, 2, 2, VN_overdueCount()], 'danger', { route: 'tasks', aria: 'overdue tasks' }) +
      /* Ch9 §9.3 tiles not previously surfaced */
      VN_kpi('Pending proof / school approvals', 'eye', '2', 'Proof in Review or awaiting Principal', 0, [1, 2, 2, 3, 2, 2], 'warn', { route: 'projects', aria: 'projects awaiting proof approval' }) +
      VN_kpi('Pending school onboarding', 'userPlus', '1', 'Schools in New / Setup', 0, [0, 0, 1, 1, 1, 1], '', { route: 'clients', aria: 'schools in onboarding' }) +
      VN_kpi('Support tickets', 'messageSquare', '3', 'Open in scope · 1 escalated', 0, [1, 2, 2, 3, 3, 3], 'warn', { route: 'support', aria: 'support tickets' }) +
      VN_kpi('Finance snapshot', 'wallet', VN_inrShort(169080), '₹1,44,000 collected · ₹25,080 outstanding', 1, [40, 52, 61, 70, 78, 84], '', { route: 'wallet', aria: 'finance invoices' });
    var attention = [
      { t: '2 quotes awaiting acceptance', m: 'Q-8801 viewed, not accepted · Q-8804 expired, needs revision', tone: 'warn', act: 'Open Quotes', route: 'quotes' },
      { t: '2 proofs awaiting Principal approval', m: 'P-5005 sent 24 Nov · P-5002 in rework', tone: 'warn', act: 'Open Projects', route: 'projects' },
      { t: '1 print order ready to release', m: 'PO-3311 verified · payment eligibility to confirm', tone: 'info', act: 'Open Orders', route: 'orders' },
      { t: '62 AI photo jobs failed', m: 'Blur / low light — reprocess or recapture (C20, C29)', tone: 'danger', act: 'Open Data & Photos', route: 'data' }
    ];
    var queue = attention.map(function (r) {
      return '<div class="tl-item"><span class="tl-dot ' + (r.tone === 'success' ? 'success' : r.tone === 'danger' ? 'danger' : r.tone === 'warn' ? 'warn' : '') + '"></span>' +
        '<div class="tl-title">' + VN_es(r.t) + '</div><div class="tl-meta">' + VN_es(r.m) + '</div>' +
        '<button class="btn btn-sm btn-text" data-nav="' + r.route + '" style="margin-top:4px;padding-left:0">' + VN_es(r.act) + ' ' + ic('arrowRight') + '</button></div>';
    }).join('');
    return VN_pageHead('Business overview', 'Own data only · Main Vendor is web + mobile with mandatory MFA (C73). Wallet credit blocks new orders at the limit (BR-093). KPI tiles are clickable — they open the matching filtered list.') +
      VN_filterBanner() +
      '<div class="card" style="margin-bottom:20px"><div class="card-head"><div class="card-title">My Organization</div>' +
      '<span class="card-action chip primary">' + VN_es(VN_ME.name) + ' · ' + VN_es(VN_ME.code) + '</span></div>' +
      '<div class="vn-myorg">' +
      VN_myorgTile('users', 'My Staff', VN_staff.length, 'Team & Settings', { route: 'staff' }) +
      VN_myorgTile('shieldCheck', 'My Production Managers', VN_pms.length, 'Production oversight', { act: 'pm-open' }) +
      VN_myorgTile('school', 'My Clients', nClients, 'Business · own book', { route: 'clients' }) +
      VN_myorgTile('factory', 'My Sub Vendors', VN_subs.length, 'View-only (BR-005)', { route: 'subs' }) +
      VN_myorgTile('globe', 'My Online Orders', VN_onlineOrders.length, '3-stream portal intake', { route: 'online-orders' }) +
      '</div></div>' +
      '<div class="vn-kpis">' + kpis + '</div>' +
      '<div class="grid-12">' +
      '<div class="card span-7"><div class="card-head"><div class="card-title">Needs attention</div>' +
      '<span class="card-action chip warn">4 items</span></div><div class="timeline">' + queue + '</div></div>' +
      '<div class="card span-5"><div class="card-head"><div class="card-title">Projects by stage</div></div>' +
      '<div class="stat-list">' +
      '<div class="stat-row"><span class="stat-label">Draft</span><span class="stat-val num">1</span></div>' +
      '<div class="stat-row"><span class="stat-label">Data Collection</span><span class="stat-val num">1</span></div>' +
      '<div class="stat-row"><span class="stat-label">Design</span><span class="stat-val num">0</span></div>' +
      '<div class="stat-row"><span class="stat-label">Proof Sent</span><span class="stat-val num">1</span></div>' +
      '<div class="stat-row"><span class="stat-label">Proof Rework</span><span class="stat-val num">1</span></div>' +
      '<div class="stat-row"><span class="stat-label">Proof Approved</span><span class="stat-val num">1</span></div>' +
      '<div class="stat-row"><span class="stat-label">Ready for Print Order</span><span class="stat-val num">1</span></div>' +
      '</div>' + VN_banner('info', 'State machine per PRS §5.2', 'Proof Sent → Proof Rework → Proof Approved are separate states. Rework loops back to Design before a fresh proof.') +
      '</div></div>';
  }

  function VN_screenClients() {
    var list = VN_scopeClients();
    var rows = list.map(function (c, i) {
      return '<tr data-drill="client:' + VN_es(c.id) + '" tabindex="0">' +
        '<td><div class="cell-main">' + VN_es(c.name) + '</div><div class="cell-sub">' + VN_es(c.type) + ' · ' + VN_es(c.city) + ' · ' + VN_es(c.sc) + '</div></td>' +
        '<td><div class="cell-sub">' + VN_es(c.contact) + '<br>' + VN_es(c.mobile) + '</div></td>' +
        '<td class="cell-sub">' + (c.gstin ? VN_es(c.gstin) : '<em>No GSTIN</em>') + '</td>' +
        '<td class="cell-sub">' + VN_es(c.mode) + '</td>' +
        '<td class="num">' + VN_num(c.students) + '</td>' +
        '<td>' + (c.direct ? VN_chip('Direct', 'primary') : VN_chip('Via ' + VN_es(c.via.split(' ')[0]), 'info')) + '</td>' +
        '<td>' + VN_chip(c.status, c.status === 'Active' ? 'success' : 'warn') + '</td>' +
        '<td><div class="row-actions"><button class="icon-btn" data-act="view-client" data-id="' + VN_es(c.id) + '" aria-label="View">' + ic('eye') + '</button>' +
        '<button class="icon-btn" data-act="more" aria-label="More">' + ic('more') + '</button>' +
        '<span class="row-chev">' + ic('chevronRight') + '</span></div></td></tr>';
    }).join('');
    var detail = '<div class="card"><div class="card-head"><div class="card-title">Client detail</div>' +
      '<span class="card-action"><span class="chip primary">Owning vendor · ' + VN_es(VN_ME.code) + ' ' + VN_es(VN_ME.name) + '</span></span></div>' +
      '<div class="grid-12"><div class="span-6"><dl class="kv"><dt>School</dt><dd>Kendriya Vidyalaya, Pune</dd>' +
      '<dt>Client ID</dt><dd class="num">C-2201</dd><dt>School code</dt><dd class="num">SCH-PUN-0421</dd>' +
      '<dt>Principal login</dt><dd>' + VN_chip('Created & active', 'success') + '</dd>' +
      '<dt>Credentials sent</dt><dd>Email + SMS · 24 Apr 2024</dd></dl>' +
      VN_banner('success', 'Vendor never sees the password (BR-031)', 'On approval the system creates the Principal login and emails + SMSes the credentials directly. No password is ever shown in this console.') + '</div>' +
      '<div class="span-6"><dl class="kv"><dt>GSTIN</dt><dd class="num">27AABCU9603R1ZM</dd><dt>Delivery mode</dt><dd>Deliver to school</dd>' +
      '<dt>Address</dt><dd>Range Hills Road, Khadki</dd><dt>State / District</dt><dd>Maharashtra / Pune</dd>' +
      '<dt>PIN</dt><dd class="num">411001</dd><dt>Students</dt><dd class="num">1,840</dd></dl>' +
      '<div class="filter-row" style="margin-top:12px"><span class="chip clickable">2 projects</span><span class="chip clickable">1 accepted quote</span>' +
      '<span class="chip clickable">1 open print order</span></div></div></div></div>';
    var showDetail = !VN_state.scope || list.some(function (c) { return c.id === 'C-2201'; });
    return VN_pageHead('Clients', 'Workflow 19.3 · you add a client, self-approve it and the system creates the Principal login. Sub Vendor-owned clients appear read-only.',
      '<button class="btn btn-primary" data-act="open-add-client">' + ic('userPlus') + 'Add client</button>' +
      '<button class="btn btn-outline" data-act="school-bulkfe">' + ic('users') + 'Bulk assign FE</button>') +
      VN_filterBanner() +
      '<div class="vn-stack">' +
      '<div class="card"><div class="card-head"><div class="card-title">Onboarding actions</div>' +
      '<span class="card-action chip info">Workflow 19.3 · per-school lifecycle</span></div>' +
      '<div class="filter-row">' +
      '<button class="btn btn-sm btn-outline" data-act="school-onboard">' + ic('checkCircle') + 'Onboarding checklist</button>' +
      '<button class="btn btn-sm btn-outline" data-act="school-campus">' + ic('building') + 'Add campus / location</button>' +
      '<button class="btn btn-sm btn-outline" data-act="school-projhist">' + ic('history') + 'Project history</button>' +
      '<button class="btn btn-sm btn-outline" data-act="school-resend">' + ic('send') + 'Resend principal invite</button>' +
      '<button class="btn btn-sm btn-outline" data-act="school-step">' + ic('checkCircle') + 'Mark step complete</button>' +
      '<button class="btn btn-sm btn-outline" data-act="school-note">' + ic('note') + 'Add internal note</button>' +
      '<button class="btn btn-sm btn-outline" data-act="school-msg" data-id="C-2214">' + ic('messageSquare') + 'Message client</button>' +
      '<button class="btn btn-sm btn-outline" data-act="school-reassign" data-id="C-2214">' + ic('arrowLeftRight') + 'Request reassignment</button>' +
      '</div></div>' +
      (list.length
        ? '<div class="table-wrap"><table class="data">' + VN_th('Client', 'Contact', 'GSTIN', 'Delivery', 'Students', 'Ownership', 'Status', '') +
          '<tbody>' + rows + '</tbody></table></div>'
        : '<div class="empty">' + ic('inbox') + '<div class="empty-title">No clients in this scope</div><div>Widen the context switcher to see more of your own clients.</div></div>') +
      (showDetail ? VN_banner('info', 'Self-approval', 'As the owning Main Vendor you approve your own clients — no Super Admin step. Adding a client also creates the Principal login and sends credentials by email + SMS.') + detail : '') +
      '</div>';
  }

  function VN_screenProjects() {
    var list = VN_scopeProjects();
    var cur = null;
    list.forEach(function (p) { if (p.id === VN_state.projId) cur = p; });
    if (!cur) cur = list[0] || VN_projects[0];
    var cl = VN_clients.filter(function (c) { return c.id === cur.client; })[0] || {};
    var rows = list.map(function (p) {
      var c = VN_clients.filter(function (x) { return x.id === p.client; })[0] || {};
      var tone = p.step === 4 ? 'warn' : p.step === 6 ? 'success' : p.step === 3 ? 'info' : '';
      return '<tr data-drill="project:' + VN_es(p.id) + '" tabindex="0"><td><div class="cell-main">' + VN_es(p.name) + '</div><div class="cell-sub">' + VN_es(p.id) + ' · ' + VN_es(c.name) + '</div></td>' +
        '<td class="cell-sub">' + VN_es(p.class) + '</td><td class="num">' + VN_num(p.qty) + '</td>' +
        '<td>' + VN_chip(VN_PROJ_STEPS[p.step], tone) + '</td><td class="cell-sub">' + VN_es(p.owner) + '</td>' +
        '<td class="cell-sub num">' + VN_es(p.updated) + '</td>' +
        '<td><div class="row-actions"><button class="btn btn-sm btn-tonal" data-act="proj-open" data-id="' + p.id + '">Open</button>' +
        '<span class="row-chev">' + ic('chevronRight') + '</span></div></td></tr>';
    }).join('');
    function stepCls(i) {
      if (i < cur.step) return 'done';
      if (i === cur.step) return cur.step === 4 ? 'current rework' : 'current';
      return '';
    }
    var stepper = '<div class="vn-stepper">' + VN_PROJ_STEPS.map(function (s, i) {
      var mark = i < cur.step ? ic('check') : (i + 1);
      var sub = i < cur.step ? 'Done' : i === cur.step ? (cur.step === 4 ? 'Changes requested' : 'In progress') : 'Pending';
      return '<div class="vn-step ' + stepCls(i) + '"><div class="vn-step-dot">' + mark + '</div>' +
        '<div class="vn-step-label">' + VN_es(s) + '</div><div class="vn-step-sub">' + VN_es(sub) + '</div></div>';
    }).join('') + '</div>';
    var timeline = [
      { t: 'Proof v2 requested changes', m: 'Principal flagged name spelling on 12 cards · 22 Nov', state: 'warn' },
      { t: 'Proof v1 sent to Principal', m: 'Classic Blue v3 template · 20 Nov', state: '' },
      { t: 'Design bound to columns', m: '9 variable fields mapped · 18 Nov', state: 'success' },
      { t: 'Data import validated', m: 'B-3298 · 1,231 of 1,240 rows accepted · 16 Nov', state: 'success' },
      { t: 'Project created', m: 'From accepted quote Q-8788 · 12 Nov', state: '' }
    ].map(function (t) {
      return '<div class="tl-item"><span class="tl-dot ' + t.state + '"></span><div class="tl-title">' + VN_es(t.t) + '</div>' +
        '<div class="tl-meta">' + VN_es(t.m) + '</div></div>';
    }).join('');
    var nextAction = cur.step === 6
      ? '<button class="btn btn-primary" data-act="proj-to-order">' + ic('printer') + 'Generate print order</button>'
      : cur.step === 3
        ? '<button class="btn btn-primary" data-act="open-send-proof">' + ic('send') + 'Send proof to Principal</button>'
        : cur.step === 4
          ? '<button class="btn btn-primary" data-act="open-send-proof">' + ic('refresh') + 'Send proof v2</button>'
          : '<button class="btn btn-primary" data-act="open-design">' + ic('image') + 'Open Design & Proof</button>';
    return VN_pageHead('Projects', 'Workflow 19.4 · one project per client engagement. Draft → Data Collection → Design → Proof Sent → Proof Rework → Proof Approved → Ready for Print Order (§5.2).',
      '<button class="btn btn-primary" data-act="proj-create">' + ic('plus') + 'Create project</button>' +
      '<button class="btn btn-outline" data-act="import-data">' + ic('upload') + 'Import project data</button>' +
      '<button class="btn btn-outline" data-act="pm-worklist">' + ic('list') + 'PM worklist</button>') +
      VN_filterBanner() +
      '<div class="vn-stack">' +
      '<div class="card"><div class="card-head"><div class="card-title">Project actions</div>' +
      '<span class="card-action chip info">authorised · edits audited</span></div>' +
      '<div class="filter-row">' +
      '<button class="btn btn-sm btn-outline" data-act="proj-edit">' + ic('edit') + 'Edit project</button>' +
      '<button class="btn btn-sm btn-outline" data-act="proj-year">' + ic('calendar') + 'Set academic year</button>' +
      '<button class="btn btn-sm btn-outline" data-act="proj-products">' + ic('package') + 'Set products / scope</button>' +
      '<button class="btn btn-sm btn-outline" data-act="pm-assign">' + ic('userPlus') + 'Assign Production Manager</button>' +
      '<button class="btn btn-sm btn-outline" data-act="pm-remove">' + ic('userMinus') + 'Remove PM</button>' +
      '<button class="btn btn-sm btn-outline" data-act="pm-worklist">' + ic('list') + 'PM worklist</button>' +
      '<button class="btn btn-sm btn-text" data-act="proj-close">' + ic('x') + 'Close project</button>' +
      '</div></div>' +
      (list.length
        ? '<div class="table-wrap"><table class="data">' + VN_th('Project', 'Group', 'Qty', 'State', 'Owner', 'Updated', '') +
          '<tbody>' + rows + '</tbody></table></div>'
        : '<div class="empty">' + ic('inbox') + '<div class="empty-title">No projects in this scope</div><div>Widen the context switcher to see more of your own projects.</div></div>') +
      (list.length ? '<div class="vn-proj"><div class="vn-proj-head">' +
      '<div class="avatar lg">' + VN_es((cl.name || 'CL').slice(0, 2).toUpperCase()) + '</div>' +
      '<div><div style="font-weight:700;font-size:16px">' + VN_es(cur.name) + '</div>' +
      '<div class="cell-sub">' + VN_es(cur.id) + ' · ' + VN_es(cl.name) + ' · ' + VN_es(cur.class) + ' · ' + VN_num(cur.qty) + ' cards</div></div>' +
      VN_chip(VN_PROJ_STEPS[cur.step], cur.step === 4 ? 'warn' : cur.step === 6 ? 'success' : cur.step === 3 ? 'info' : '') +
      '<span class="spacer" style="margin-left:auto"></span>' + nextAction + '</div>' +
      '<div class="vn-proj-body">' + stepper +
      '<div class="grid-12" style="margin-top:18px"><div class="span-7">' + VN_banner('info', 'State machine (§5.2)', 'Proof Sent, Proof Rework and Proof Approved are three separate states. A change request moves the project to Proof Rework; the corrected proof must be re-sent before it can reach Proof Approved.') + '</div>' +
      '<div class="span-5"><div class="card-title" style="margin-bottom:12px">Approval trail</div><div class="timeline">' + timeline + '</div></div></div>' +
      '</div></div></div>' : '') +
      '</div>';
  }

  function VN_screenData() {
    var batchRows = VN_batches.map(function (b) {
      return '<tr><td><div class="cell-main">' + VN_es(b.file) + '</div><div class="cell-sub">' + VN_es(b.id) + ' · ' + VN_es(b.when) + '</div></td>' +
        '<td class="cell-sub">' + VN_es(b.client) + '</td><td class="num">' + VN_num(b.rows) + '</td>' +
        '<td class="num">' + VN_num(b.ok) + '</td><td class="num">' + VN_num(b.bad) + '</td>' +
        '<td>' + VN_chip(b.status, b.status === 'Validated' ? 'info' : 'success') + '</td>' +
        '<td><div class="row-actions"><button class="btn btn-sm btn-outline" data-act="dl-errors" data-i="0">Error file</button></div></td></tr>';
    }).join('');
    var prevRows = VN_preview.map(function (r) {
      return '<tr><td class="cell-sub num">' + (r.adm ? VN_es(r.adm) : '<span style="color:var(--danger)">—</span>') + '</td>' +
        '<td><div class="cell-main">' + VN_es(r.name) + '</div></td>' +
        '<td class="cell-sub">' + VN_es(r.cls) + ' / ' + VN_es(r.sec) + '</td><td class="num">' + VN_es(r.roll) + '</td>' +
        '<td>' + (r.ok ? VN_chip('Accepted', 'success') : VN_chip('Rejected', 'danger')) + '</td>' +
        '<td class="cell-sub">' + (r.why ? VN_es(r.why) : '—') + '</td></tr>';
    }).join('');
    var mapRows = [
      { src: 'Excel column A', dst: 'Admission No', col: 'A · "Adm No"' },
      { src: 'Excel column B', dst: 'Student Name', col: 'B · "Name"' },
      { src: 'Excel column C', dst: 'Class', col: 'C · "Class"' },
      { src: 'Excel column D', dst: 'Roll No', col: 'F · "Roll"' },
      { src: 'Photo folder name', dst: 'Admission No → Roll No', col: 'match key' }
    ].map(function (m) {
      return '<div class="vn-map"><div class="m-src">' + VN_es(m.src) + '</div><div class="m-dst">' + VN_es(m.col) + '</div>' +
        '<div class="m-dst">→ ' + VN_es(m.dst) + '</div><span class="chip success">Mapped</span></div>';
    }).join('');
    var pmRows = VN_photomatch.map(function (p) {
      var tone = p.state === 'Matched' ? 'success' : p.state === 'Duplicate' ? 'warn' : 'danger';
      return '<tr><td><div class="vn-thumb">' + ic('image') + '</div></td>' +
        '<td class="cell-sub num">' + VN_es(p.adm) + '</td><td class="num">' + VN_es(p.roll) + '</td>' +
        '<td class="cell-sub">' + VN_es(p.file) + '</td>' +
        '<td>' + VN_chip(p.state, tone) + '</td><td class="cell-sub">' + VN_es(p.conf) + '</td>' +
        '<td class="cell-sub">' + (p.dup ? VN_es(p.dup) : '—') + '</td>' +
        '<td><div class="row-actions">' +
        (p.state === 'Matched' ? '<button class="btn btn-sm btn-tonal" data-act="approve-photo" data-i="0">Approve</button>' : '') +
        '<button class="btn btn-sm btn-outline" data-act="reject-photo" data-i="0">Reject</button>' +
        '<button class="btn btn-sm btn-outline" data-act="reprocess-photo" data-i="0">Reprocess</button></div></td></tr>';
    }).join('');
    var aiRows = VN_aiList.map(function (a) {
      return '<tr><td class="cell-sub num">' + VN_es(a.adm) + '</td><td>' + VN_chip(a.st, a.tone) + '</td>' +
        '<td class="cell-sub">' + VN_es(a.why) + '</td><td><div class="row-actions">' +
        '<button class="btn btn-sm btn-primary" data-act="reprocess-photo" data-i="0">Reprocess</button>' +
        '<button class="btn btn-sm btn-outline" data-act="reject-photo" data-i="0">Reject</button></div></td></tr>';
    }).join('');
    var aiCards = VN_aiq.map(function (q) {
      return '<div class="vn-aiq-card"><div class="q-n num">' + VN_num(q.n) + '</div><div class="q-l">' +
        '<span class="chip ' + q.tone + '"><span class="dot"></span>' + VN_es(q.l) + '</span></div></div>';
    }).join('');
    return VN_pageHead('Data & Photos', 'Workflow 19.5 · bulk data import with column mapping and validation, then photo matching by Admission No → Roll No with the AI crop/clean queue (C20, C29).',
      '<button class="btn btn-primary" data-act="import-data">' + ic('upload') + 'Bulk import</button>') +
      '<div class="vn-stack">' +
      '<div class="grid-12"><div class="card span-6"><div class="card-head"><div class="card-title">1 · Import summary — B-3301</div>' +
      '<span class="card-action chip info">KV_Pune_Master_2026.xlsx</span></div>' +
      '<div class="stat-list"><div class="stat-row"><span class="stat-label">Rows read</span><span class="stat-val num">1,842</span></div>' +
      '<div class="stat-row"><span class="stat-label">Accepted</span><span class="stat-val num" style="color:var(--success)">1,796</span></div>' +
      '<div class="stat-row"><span class="stat-label">Rejected</span><span class="stat-val num" style="color:var(--danger)">46</span></div>' +
      '<div class="stat-bar"><div class="progress success"><span style="width:97.5%"></span></div></div></div>' +
      '<div style="margin-top:14px;display:flex;gap:10px;flex-wrap:wrap">' +
      '<button class="btn btn-sm btn-outline" data-act="dl-errors">' + ic('download') + 'Download error file (46 rows)</button>' +
      '<button class="btn btn-sm btn-primary" data-act="commit-import">' + ic('check') + 'Commit 1,796 accepted</button></div></div>' +
      '<div class="card span-6"><div class="card-head"><div class="card-title">2 · Column mapping</div>' +
      '<span class="card-action chip success">5 of 9 required mapped</span></div>' + mapRows +
      '<div style="margin-top:12px">' + VN_banner('warn', '3 required fields unmapped', 'Mother’s name, Blood group and Address are required by the template. Map them or the validation will reject those rows.') + '</div></div></div>' +
      '<div class="card"><div class="card-head"><div class="card-title">3 · Preview & validate</div>' +
      '<span class="card-action chip danger">2 rejected in preview</span></div>' +
      '<div class="table-wrap"><table class="data">' + VN_th('Admission No', 'Student', 'Class / Sec', 'Roll', 'Result', 'Reason') +
      '<tbody>' + prevRows + '</tbody></table></div></div>' +
      '<div class="card"><div class="card-head"><div class="card-title">4 · Photo matching (Admission No → Roll No)</div>' +
      '<span class="card-action"><button class="btn btn-sm btn-primary" data-act="run-match">' + ic('refresh') + 'Run match</button></span></div>' +
      '<div class="table-wrap"><table class="data">' + VN_th('', 'Admission No', 'Roll No', 'Photo file', 'State', 'Confidence', 'Note', '') +
      '<tbody>' + pmRows + '</tbody></table></div></div>' +
      '<div class="card"><div class="card-head"><div class="card-title">5 · AI queue status</div>' +
      '<span class="card-action chip danger">62 failed · 28 need review</span></div>' +
      '<div class="vn-aiq" style="margin-bottom:16px">' + aiCards + '</div>' +
      '<div class="table-wrap"><table class="data">' + VN_th('Admission No', 'Status', 'Detail', '') +
      '<tbody>' + aiRows + '</tbody></table></div>' +
      '<div style="margin-top:14px">' + VN_banner('info', 'Human review is the gate (C20, C29)', 'AI crop and background clean are assistive. Failed and Needs Review jobs must be approved, rejected or reprocessed by your operator before any card goes to print. Duplicate face keys are flagged, never auto-merged.') + '</div></div>' +
      '</div>';
  }

  function VN_screenDesign() {
    var cur = null;
    VN_templates.forEach(function (t) { if (t.id === VN_state.tmplId) cur = t; });
    if (!cur) cur = VN_templates[0];
    var tRows = VN_templates.map(function (t) {
      return '<tr><td><div class="cell-main">' + VN_es(t.name) + '</div><div class="cell-sub">' + VN_es(t.id) + '</div></td>' +
        '<td>' + VN_chip('Version ' + t.v, 'primary') + '</td>' +
        '<td>' + (t.bound ? VN_chip('Bound', 'success') : VN_chip('Unbound', 'warn')) + '</td>' +
        '<td class="cell-sub">' + VN_es(t.group) + '</td>' +
        '<td>' + VN_chip(t.status, t.status === 'Approved' ? 'success' : '') + '</td>' +
        '<td><div class="row-actions"><button class="btn btn-sm ' + (t.id === VN_state.tmplId ? 'btn-tonal' : 'btn-outline') + '" data-act="tmpl-select" data-id="' + t.id + '">' +
        (t.id === VN_state.tmplId ? 'Selected' : 'Select') + '</button></div></td></tr>';
    }).join('');
    var bindRows = VN_bindings.map(function (b) {
      return '<div class="vn-map"><div><div class="m-src">' + VN_es(b.f) + '</div><div class="m-dst">variable field</div></div>' +
        '<div class="m-dst">bound to</div><div class="m-src">' + VN_es(b.src) + '</div><span class="chip success">Bound</span></div>';
    }).join('');
    var groups = ['Class 6-A', 'Class 6-B', 'Class 7-A', 'Class 7-B', 'Staff'].map(function (g) {
      return '<label class="field" style="flex-direction:row;align-items:center;gap:8px;margin-bottom:6px">' +
        '<input type="checkbox" style="width:18px;height:18px" checked> <span style="font-weight:500">' + VN_es(g) + '</span></label>';
    }).join('');
    return VN_pageHead('Design & Proof', 'Workflow 19.7 · pick a template, bind its variable fields to your imported columns, set bleed + DPI, assign to groups, then generate a sample proof and send it to the Principal.') +
      '<div class="vn-stack">' +
      '<div class="card"><div class="card-head"><div class="card-title">1 · Template</div>' +
      '<span class="card-action chip primary">Selected · ' + VN_es(cur.name) + '</span></div>' +
      '<div class="table-wrap"><table class="data">' + VN_th('Template', 'Version', 'Binding', 'Assigned group', 'Status', '') +
      '<tbody>' + tRows + '</tbody></table></div>' +
      '<div style="margin-top:14px">' + VN_banner('warn', 'Template versions are immutable (BR-073)', 'Editing a published template creates a NEW version. Earlier versions stay frozen so reprint re-runs match the card the school already approved.') + '</div></div>' +
      '<div class="grid-12"><div class="card span-7"><div class="card-head"><div class="card-title">2 · Bind variable fields to columns</div>' +
      '<span class="card-action chip success">' + VN_num(VN_bindings.length) + ' bound</span></div>' + bindRows + '</div>' +
      '<div class="card span-5"><div class="card-head"><div class="card-title">3 · Output spec</div></div>' +
      '<div class="form-row"><div class="field"><label>Bleed</label><select><option>3 mm</option><option>2 mm</option><option>5 mm</option></select></div>' +
      '<div class="field"><label>DPI</label><select><option>300 DPI</option><option>600 DPI</option></select></div></div>' +
      '<div class="card-sub" style="margin:4px 0 12px">4 · Assign to groups</div>' + groups +
      '<div style="margin-top:12px"><button class="btn btn-primary" data-act="gen-proof">' + ic('zap') + 'Generate sample proof v1</button></div></div></div>' +
      '<div class="card"><div class="card-head"><div class="card-title">5 · Proof approval</div>' +
      '<span class="card-action chip info">Awaiting Principal</span></div>' +
      '<div class="grid-12"><div class="span-6">' +
      '<div class="timeline"><div class="tl-item"><span class="tl-dot"></span><div class="tl-title">Sample proof v1 generated</div><div class="tl-meta">Classic Blue v3 · 300 DPI · 3 mm bleed · 24 Nov 14:10</div></div>' +
      '<div class="tl-item"><span class="tl-dot"></span><div class="tl-title">Sent to Principal</div><div class="tl-meta">Anita Deshmukh · KV Pune · email + in-app · 24 Nov 14:12</div></div>' +
      '<div class="tl-item"><span class="tl-dot warn"></span><div class="tl-title">Awaiting decision</div><div class="tl-meta">Approve, or request changes with a note</div></div></div>' +
      '</div><div class="span-6">' +
      '<div class="filter-row">' + VN_chip(VN_state.proofGrant ? 'Proof action granted' : 'Proof — view-only', VN_state.proofGrant ? 'success' : 'warn') +
      '<button class="btn btn-outline" data-act="open-send-proof">' + ic('send') + 'Send / re-send proof</button>' +
      (VN_state.proofGrant
        ? '<button class="btn btn-success" data-act="proof-approved">' + ic('checkCircle') + 'Mark approved</button>' +
          '<button class="btn btn-outline" data-act="proof-changes">' + ic('edit') + 'Request changes</button>'
        : '<button class="btn btn-success disabled" disabled title="View-only unless granted">' + ic('lock') + 'Mark approved</button>' +
          '<button class="btn btn-outline disabled" disabled title="View-only unless granted">' + ic('lock') + 'Request changes</button>') +
      '<button class="btn btn-sm btn-text" data-act="proof-grant">' + (VN_state.proofGrant ? ic('lock') + 'Remove grant' : ic('key') + 'Grant proof action') + '</button></div>' +
      '<div style="margin-top:14px">' + VN_banner(VN_state.proofGrant ? 'success' : 'warn',
        VN_state.proofGrant ? 'Proof action granted' : 'Proof is VIEW-only unless granted',
        'By default the Main Vendor views proof read-only (§9.7). Approve / request-changes are enabled only when an explicit action grant is in force; the Principal remains the default approver.') + '</div>' +
      '</div></div></div></div>';
  }

  function VN_screenQuotes() {
    var rows = VN_quotes.map(function (q, i) {
      var acts = '';
      if (q.state === 'Draft') acts = '<button class="btn btn-sm btn-primary" data-act="open-quote" data-i="' + i + '">Build & send</button>';
      else if (q.state === 'Viewed') acts = '<button class="btn btn-sm btn-tonal" data-act="quote-revise" data-i="' + i + '">Revise</button>';
      else if (q.state === 'Accepted') acts = '<button class="btn btn-sm btn-primary" data-act="quote-to-order" data-i="' + i + '">Create print order</button>';
      else if (q.state === 'Expired') acts = '<button class="btn btn-sm btn-outline" data-act="quote-revise" data-i="' + i + '">Revise & resend</button>';
      else acts = '<button class="btn btn-sm btn-outline" data-act="view-quote" data-id="' + VN_es(q.id) + '">View</button>';
      return '<tr data-drill="quote:' + VN_es(q.id) + '" tabindex="0"><td><div class="cell-main">' + VN_es(q.id) + '</div><div class="cell-sub">' + VN_es(q.title) + '</div></td>' +
        '<td><div class="cell-main">' + VN_es(q.name) + '</div><div class="cell-sub">' + VN_es(q.client) + '</div></td>' +
        '<td class="num">' + VN_num(q.qty) + '</td><td class="num">' + VN_inr(q.amount) + '</td>' +
        '<td>' + VN_chip(q.state, q.tone) + '</td><td class="cell-sub">' + VN_es(q.when) + '</td>' +
        '<td><div class="row-actions">' + acts + '<button class="icon-btn" data-act="more" aria-label="More">' + ic('more') + '</button>' +
        '<span class="row-chev">' + ic('chevronRight') + '</span></div></td></tr>';
    }).join('');
    var flow = ['Draft', 'Sent', 'Viewed', 'Accepted / Rejected / Expired', 'Revised', 'Converted'].map(function (s) {
      return '<span class="chip">' + VN_es(s) + '</span>';
    }).join(ic('arrowRight') ? '<span style="color:var(--on-surface-variant)">→</span>' : '');
    return VN_pageHead('Quotes', 'Workflow 19.8 · build and send a quote, track it to acceptance. Acceptance locks the pricing but does NOT create a print order — that is a separate step.',
      '<button class="btn btn-primary" data-act="open-quote">' + ic('plus') + 'New quote</button>') +
      '<div class="vn-stack">' +
      '<div class="card"><div class="card-title" style="margin-bottom:10px">Quote state machine</div>' +
      '<div class="filter-row">' + flow + '</div>' +
      '<div style="margin-top:14px">' + VN_banner('success', 'Accepted ≠ Print Order', 'When a Principal accepts, the quoted price is locked and cannot be re-edited. You still have to generate and confirm a Print Order from it before anything goes to production.') + '</div></div>' +
      '<div class="table-wrap"><table class="data">' + VN_th('Quote', 'Client', 'Qty', 'Amount', 'State', 'Timeline', '') +
      '<tbody>' + rows + '</tbody></table></div></div>';
  }

  function VN_screenOrders() {
    var list = VN_filteredOrders();
    var rows = list.map(function (o) {
      var acts = '';
      if (o.step === 1) acts = '<button class="btn btn-sm btn-primary" data-act="open-po" data-id="' + o.id + '">Confirm & release</button>';
      else acts = '<button class="btn btn-sm btn-outline" data-act="view-order" data-id="' + o.id + '">View</button>';
      var stepper = '<div class="vn-stepper" style="margin-top:10px">' + VN_ORDER_STEPS.map(function (s, i) {
        var cls = i < o.step ? 'done' : i === o.step ? 'current' : '';
        return '<div class="vn-step ' + cls + '"><div class="vn-step-dot">' + (i < o.step ? ic('check') : (i + 1)) + '</div>' +
          '<div class="vn-step-label">' + VN_es(s) + '</div></div>';
      }).join('') + '</div>';
      return '<div class="vn-proj" data-drill="order:' + VN_es(o.id) + '" tabindex="0">' +
        '<div class="vn-proj-head">' +
        '<div class="avatar">' + VN_es(o.name.slice(0, 2).toUpperCase()) + '</div>' +
        '<div><div style="font-weight:650;font-size:15px">' + VN_es(o.id) + ' · ' + VN_es(o.name) + '</div>' +
        '<div class="cell-sub">from ' + VN_es(o.quote) + ' · ' + VN_num(o.qty) + ' cards · ' + VN_inr(o.amount) + '</div></div>' +
        VN_chip('Order ' + o.ver, 'primary') + VN_chip(o.status, o.tone) +
        '<span class="spacer" style="margin-left:auto"></span>' + acts +
        '<span class="row-chev">' + ic('chevronRight') + '</span></div>' +
        '<div class="vn-proj-body">' + stepper +
        (o.id === 'PO-3308' ? '<div style="margin-top:12px">' + VN_banner('warn', 'Never silently edited (BR-075)', 'The school requested 80 extra staff cards on 24 Nov. A confirmed order cannot be edited in place — a new version (v2) was issued with its own approval trail. v1 stays readable for audit.') + '</div>' : '') +
        '</div></div>';
    }).join('');
    return VN_pageHead('Print Orders', 'Workflow 19.8 · generate from an accepted quote, verify and confirm, check payment eligibility, then release to production. Release is irreversible.',
      '<button class="btn btn-outline" data-act="reprint-approve">' + ic('refresh') + 'Approve reprint</button>' +
      '<button class="btn btn-outline" data-act="order-hold">' + ic('pause') + 'Hold order</button>') +
      VN_filterBanner() +
      '<div class="vn-stack">' +
      '<div class="card"><div class="card-head"><div class="card-title">Order actions</div>' +
      '<span class="card-action chip info">permission-controlled · reason required · audited</span></div>' +
      '<div class="filter-row">' +
      '<button class="btn btn-sm btn-outline" data-act="reprint-approve">' + ic('refresh') + 'Approve reprint request</button>' +
      '<button class="btn btn-sm btn-outline" data-act="reprint-reject">' + ic('x') + 'Reject reprint</button>' +
      '<button class="btn btn-sm btn-outline" data-act="order-hold">' + ic('pause') + 'Hold order</button>' +
      '<button class="btn btn-sm btn-outline" data-act="order-cancel">' + ic('trash') + 'Cancel order</button>' +
      '<button class="btn btn-sm btn-text" data-act="reprint-rates">' + ic('percent') + 'Reprint within platform limits</button>' +
      '</div>' +
      '<div class="cell-sub" style="margin-top:10px">Hold and cancel are permission-controlled; cancellation flags linked wallet entries. Reprint approval creates a linked reprint job (C57).</div></div>' +
      (list.length
        ? rows
        : '<div class="empty">' + ic('inbox') + '<div class="empty-title">No print orders match this filter</div><div>Clear the filter or widen the scope to see more of your own orders.</div></div>') +
      VN_banner('info', 'From accepted quote only', 'A print order can only be generated from an Accepted quote (locked pricing). Draft, Viewed, Rejected and Expired quotes cannot create one.') +
      '</div>';
  }

  /* ---- Online portal order intake (3 streams) ---- */
  function VN_srcBadge(stream) {
    var cls = stream === 'Retail' ? 'retail' : stream === 'Vendor' ? 'vendor' : 'own';
    var icon = stream === 'Retail' ? 'globe' : stream === 'Vendor' ? 'factory' : 'school';
    return '<span class="vn-src ' + cls + '">' + ic(icon) + VN_es(stream) + '</span>';
  }
  function VN_onlineByStream() {
    var m = { 'Retail': [], 'Vendor': [], 'Own-Client': [] };
    VN_onlineOrders.forEach(function (o) { (m[o.stream] = m[o.stream] || []).push(o); });
    return m;
  }
  function VN_onlineFiltered() {
    var tab = VN_state.onlineTab || 'Retail';
    var f = VN_state.onlineFilters || {};
    var list = (VN_onlineByStream()[tab] || []).filter(function (o) {
      if (f.pay && o.pay !== f.pay) return false;
      if (f.fulfil && o.fulfil !== f.fulfil) return false;
      if (f.q) {
        var q = String(f.q).toLowerCase();
        var hay = (o.id + ' ' + o.ref + ' ' + o.customer + ' ' + o.custType + ' ' + o.items).toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
    return list;
  }
  function VN_onlineRows(list) {
    if (!list.length) {
      return '<div class="empty">' + ic('inbox') + '<div class="empty-title">No ' + VN_es(VN_state.onlineTab || '') + ' orders match</div>' +
        '<div>Adjust the filters or switch stream to see more of your portal intake.</div></div>';
    }
    var rows = list.map(function (o) {
      var rate = Math.round(o.amount / Math.max(o.qty, 1));
      return '<tr data-drill="online:' + VN_es(o.id) + '" tabindex="0">' +
        '<td><div class="cell-main num">' + VN_es(o.ref) + '</div><div class="cell-sub">' + VN_srcBadge(o.stream) + '</div></td>' +
        '<td><div class="cell-main">' + VN_es(o.customer) + '</div><div class="cell-sub">' + VN_es(o.custType) + (o.city ? ' · ' + VN_es(o.city) : '') + '</div></td>' +
        '<td><div class="cell-sub">' + VN_es(o.items) + '</div><div class="cell-sub num">' + VN_inr(rate) + ' / unit</div></td>' +
        '<td class="num">' + VN_num(o.qty) + '</td>' +
        '<td class="num">' + VN_inr(o.amount) + '</td>' +
        '<td>' + VN_chip(o.pay, o.payTone) + '</td>' +
        '<td>' + VN_chip(o.fulfil, o.fulfilTone) + '</td>' +
        '<td class="cell-sub num">' + VN_es(o.date) + '</td>' +
        '<td><div class="row-actions"><span class="row-chev">' + ic('chevronRight') + '</span></div></td></tr>';
    }).join('');
    return '<div class="table-wrap"><table class="data">' + VN_th('Order', 'Customer', 'Items / product', 'Qty', 'Amount', 'Payment', 'Fulfilment & dispatch', 'Date', '') +
      '<tbody>' + rows + '</tbody></table></div>';
  }
  function VN_screenOnlineOrders() {
    var tab = VN_state.onlineTab || 'Retail';
    var f = VN_state.onlineFilters || {};
    var by = VN_onlineByStream();
    var streams = ['Retail', 'Vendor', 'Own-Client'];
    var summary = streams.map(function (s) {
      var arr = by[s] || [];
      var val = arr.reduce(function (a, b) { return a + (b.amount || 0); }, 0);
      var icon = s === 'Retail' ? 'globe' : s === 'Vendor' ? 'factory' : 'school';
      return '<button type="button" class="vn-osum-tile" data-otab="' + VN_es(s) + '" role="tab" aria-selected="' + (tab === s) + '">' +
        '<span class="vn-osum-ic">' + ic(icon) + '</span>' +
        '<span style="min-width:0"><span class="vn-osum-val num">' + VN_inrShort(val) + '</span>' +
        '<span class="vn-osum-sub">' + VN_num(arr.length) + ' orders · ' + VN_es(s) + '</span></span></button>';
    }).join('');
    var tabs = streams.map(function (s) {
      return '<button type="button" class="vn-otab' + (tab === s ? ' active' : '') + '" data-otab="' + VN_es(s) + '" role="tab">' +
        VN_es(s) + '<span class="n">' + VN_num((by[s] || []).length) + '</span></button>';
    }).join('');
    function selOpts(active, opts) {
      return opts.map(function (o) {
        return '<option value="' + VN_es(o) + '"' + (active === o ? ' selected' : '') + '>' + (o ? VN_es(o) : 'All') + '</option>';
      }).join('');
    }
    var payOpts = ['', 'Paid', 'Part paid', 'Unpaid', 'Pending', 'Refunded'];
    var fulfilOpts = ['', 'Processing', 'Packed', 'Dispatched', 'Delivered', 'Awaiting payment', 'In production', 'Cancelled'];
    var filters = '<div class="vn-ofilters">' +
      '<input type="search" data-of="q" placeholder="Search ref, customer, product…" value="' + VN_es(f.q || '') + '" aria-label="Search online orders">' +
      '<select data-of="pay" aria-label="Filter by payment status"><option value="">All payment</option>' + selOpts(f.pay, payOpts.slice(1)) + '</select>' +
      '<select data-of="fulfil" aria-label="Filter by fulfilment status"><option value="">All fulfilment</option>' + selOpts(f.fulfil, fulfilOpts.slice(1)) + '</select>' +
      '<button class="btn btn-sm btn-text" data-act="online-filter-clear">' + ic('x') + 'Clear</button></div>';
    /* Default-assigned queues (online clients + sub-vendors routed by default). */
    var defClients = VN_defaultClients.map(function (c) {
      return '<div class="vn-queue-row">' +
        '<span class="vn-src own">' + ic('school') + 'Client</span>' +
        '<div class="qmain"><div class="cell-main">' + VN_es(c.name) + '</div><div class="cell-sub">' + VN_es(c.id) + ' · ' + VN_es(c.type) + ' · since ' + VN_es(c.since) + '</div></div>' +
        VN_chip('Default routing', 'primary') + VN_chip(c.status, c.status === 'Active' ? 'success' : 'warn') +
        '<button class="btn btn-sm btn-tonal" data-act="drill-open" data-entity="client" data-id="' + VN_es(c.id) + '">' + ic('eye') + 'View</button></div>';
    }).join('');
    var defSubs = VN_defaultSubs.map(function (s) {
      return '<div class="vn-queue-row">' +
        '<span class="vn-src vendor">' + ic('factory') + 'Sub Vendor</span>' +
        '<div class="qmain"><div class="cell-main">' + VN_es(s.name) + '</div><div class="cell-sub">' + VN_es(s.id) + ' · ' + VN_es(s.spec) + ' · since ' + VN_es(s.since) + '</div></div>' +
        VN_chip('Default routing', 'primary') + VN_chip(s.status, 'success') +
        '<button class="btn btn-sm btn-tonal" data-act="drill-open" data-entity="sub" data-id="' + VN_es(s.id) + '">' + ic('eye') + 'Review</button></div>';
    }).join('');
    return VN_pageHead('Online Orders', 'Orders received through your online portal (website/). Three streams: Retail (public web), Vendor (wholesale / B2B from other vendors) and Own-Client (your school-clients). Distinct from ID-card Print Orders.',
      '<span class="chip success"><span class="dot"></span>Portal live</span>') +
      '<div class="vn-portal-note">' + ic('globe') +
      '<span class="grow"><strong>Orders received via your online portal</strong> — storefront <span class="link" data-act="storefront">' + VN_es(VN_ME.name) + '</span> · all three streams land here automatically.</span>' +
      '<span class="chip success"><span class="dot"></span>portal status: live</span></div>' +
      '<div class="vn-stack">' +
      '<div class="vn-osum" role="tablist">' + summary + '</div>' +
      '<div class="vn-otabs" role="tablist">' + tabs + '</div>' +
      filters +
      '<div id="vn-otable">' + VN_onlineRows(VN_onlineFiltered()) + '</div>' +
      '<div class="card"><div class="card-head"><div class="card-title">Default-assigned queues</div>' +
      '<span class="card-action chip info">default routing</span></div>' +
      '<div class="cell-sub" style="margin-bottom:6px">Default-assigned online clients (routed to you automatically)</div>' +
      defClients +
      '<div class="cell-sub" style="margin:14px 0 6px">Default-assigned sub-vendors (routed to you automatically)</div>' +
      defSubs +
      '<div style="margin-top:14px">' + VN_banner('info', 'Assigned by default, still owned by the assigning parent', 'These entities appear in your default queue (per ownership hierarchy) but remain owned/managed by the Admin that assigned them. You get visibility and intake — not ownership transfer.') + '</div></div>' +
      '</div>';
  }

  function VN_screenSubs() {
    var rows = VN_subs.map(function (s) {
      return '<tr data-drill="sub:' + VN_es(s.id) + '" tabindex="0"><td><div class="cell-main">' + VN_es(s.name) + '</div><div class="cell-sub">' + VN_es(s.id) + ' · ' + VN_es(s.city) + '</div></td>' +
        '<td class="num">' + VN_num(s.clients) + '</td><td class="num">' + VN_num(s.projects) + '</td>' +
        '<td class="num">' + s.margin + '%</td>' +
        '<td>' + VN_chip(s.status, 'success') + '</td>' +
        '<td><div class="row-actions"><button class="btn btn-sm btn-outline" data-act="sv-request" data-id="' + s.id + '">Request change</button>' +
        '<button class="btn btn-sm btn-outline" data-act="sv-scope" data-id="' + s.id + '">Scope</button>' +
        '<button class="btn btn-sm btn-text" data-act="more" aria-label="More">' + ic('more') + '</button>' +
        '<span class="row-chev">' + ic('chevronRight') + '</span></div></td></tr>';
    }).join('');
    var dRows = VN_subDetail.map(function (d) {
      var _cl = VN_clients.filter(function (c) { return c.name === d.client; })[0];
      var tgt = _cl ? 'client:' + _cl.id : 'sub:' + d.sv;
      return '<tr data-drill="' + tgt + '" tabindex="0"><td><div class="cell-main">' + VN_es(d.project) + '</div><div class="cell-sub">' + VN_es(d.client) + '</div></td>' +
        '<td class="cell-sub num">' + VN_es(d.sv) + '</td><td class="num">' + VN_num(d.qty) + '</td>' +
        '<td class="num">' + VN_inr(d.value) + '</td><td class="num">' + d.margin + '%</td>' +
        '<td>' + VN_chip(d.status, 'info') + '</td>' +
        '<td><span class="row-chev">' + ic('chevronRight') + '</span></td></tr>';
    }).join('');
    return VN_pageHead('Sub Vendors', 'View-only · my Sub Vendors and their clients/projects (BR-005). You see commercial figures and margins, never their internal overhead costs (BR-094).',
      '<button class="btn btn-primary" data-act="sv-invite">' + ic('userPlus') + 'Invite Sub Vendor</button>' +
      '<button class="btn btn-outline" data-act="sv-audit">' + ic('history') + 'Sub Vendor audit</button>' +
      '<button class="btn btn-outline" data-act="sv-perms">' + ic('sliders') + 'Per-school permissions</button>') +
      '<div class="vn-stack">' +
      '<div class="card"><div class="card-head"><div class="card-title">Lifecycle actions</div>' +
      '<span class="card-action chip info">Workflow 19.6 · invite → review → accept → assign scope</span></div>' +
      '<div class="filter-row">' +
      '<button class="btn btn-sm btn-outline" data-act="sv-invite">' + ic('userPlus') + 'Invite Sub Vendor</button>' +
      '<button class="btn btn-sm btn-outline" data-act="sv-scope" data-id="mID1009">' + ic('route') + 'Assign scope</button>' +
      '<button class="btn btn-sm btn-outline" data-act="sv-scope-remove" data-id="mID1009">' + ic('trash') + 'Remove scope</button>' +
      '<button class="btn btn-sm btn-outline" data-act="sv-perms">' + ic('sliders') + 'Permissions</button>' +
      '<button class="btn btn-sm btn-outline" data-act="sv-audit">' + ic('history') + 'Audit trail</button>' +
      '<button class="btn btn-sm btn-outline" data-act="sv-deactivate">' + ic('pause') + 'Deactivate</button>' +
      '<button class="btn btn-sm btn-outline" data-act="sv-export">' + ic('download') + 'Export</button>' +
      '</div></div>' +
      '<div class="table-wrap"><table class="data">' + VN_th('Sub Vendor', 'Clients', 'Projects', 'Margin', 'Status', '') +
      '<tbody>' + rows + '</tbody></table></div>' +
      '<div class="vn-lock"><div class="vn-lock-ic">' + ic('lock') + '</div>' +
      '<div><div style="font-weight:650">Their internal overhead costs are hidden (BR-094)</div>' +
      '<div class="cell-sub">You see the commercial value and your margin. Their own cost structure, salaries and supplier bills are never exposed to you.</div></div></div>' +
      '<div class="card"><div class="card-head"><div class="card-title">Sub Vendor clients & projects</div>' +
      '<span class="card-action chip info">read-only</span></div>' +
      '<div class="table-wrap"><table class="data">' + VN_th('Project', 'Sub Vendor', 'Qty', 'Value', 'Margin', 'Status', '') +
      '<tbody>' + dRows + '</tbody></table></div>' +
      '<div style="margin-top:14px">' + VN_banner('warn', 'No edit or delete without approval', 'You cannot edit or delete a Sub Vendor’s records. Any change you need must be approved by Super Admin — use “Request change” to raise an audited request.') + '</div></div></div>';
  }

  function VN_screenStaff() {
    var rows = VN_staff.map(function (u) {
      return '<tr data-drill="staff:' + VN_es(u.id) + '" tabindex="0"><td><div class="cell-main">' + VN_es(u.name) + '</div><div class="cell-sub">' + VN_es(u.email) + '</div></td>' +
        '<td>' + VN_chip(u.role, 'primary') + '</td><td class="cell-sub">' + VN_es(u.screens) + '</td>' +
        '<td>' + VN_chip(u.status, u.status === 'Active' ? 'success' : u.status === 'Invited' ? 'info' : 'danger') + '</td>' +
        '<td><div class="row-actions">' +
        (u.status === 'Disabled' ? '<button class="btn btn-sm btn-outline" data-act="staff-enable" data-id="' + u.id + '">Enable</button>' : '') +
        '<button class="btn btn-sm btn-outline" data-act="staff-edit" data-id="' + u.id + '">Edit</button>' +
        (u.status !== 'Disabled' ? '<button class="btn btn-sm btn-danger" data-act="staff-disable" data-id="' + u.id + '">Disable</button>' : '') +
        '<span class="row-chev">' + ic('chevronRight') + '</span></div></td></tr>';
    }).join('');
    var roleOpts = VN_ROLES.map(function (r) { return '<option>' + VN_es(r) + '</option>'; }).join('');
    return VN_pageHead('My staff', 'C54 / 14.13 · create functional staff under your vendor. Each staff member sees only their own role’s screens — never the whole console.',
      '<button class="btn btn-primary" data-act="staff-new">' + ic('userPlus') + 'Add staff</button>') +
      '<div class="vn-stack">' +
      '<div class="card"><div class="card-head"><div class="card-title">Create functional staff</div></div>' +
      '<div class="form-row">' +
      '<div class="field"><label>Full name</label><input id="vnStName" placeholder="e.g. Kavita Rane"></div>' +
      '<div class="field"><label>Work email</label><input id="vnStEmail" placeholder="name@balajiprints.in"></div>' +
      '<div class="field"><label>Functional role</label><select id="vnStRole">' + roleOpts + '</select>' +
      '<div class="hint">Designer · Data Clerk · Field Operator · Accountant</div></div>' +
      '<div class="field" style="justify-content:flex-end"><button class="btn btn-primary" data-act="staff-create">' + ic('plus') + 'Create & invite</button></div>' +
      '</div></div>' +
      '<div class="table-wrap"><table class="data">' + VN_th('Staff', 'Role', 'Screens visible', 'Status', '') +
      '<tbody>' + rows + '</tbody></table></div>' +
      '<div class="card"><div class="card-title" style="margin-bottom:10px">Role → screen access</div>' +
      '<div class="grid-12"><div class="span-3"><span class="chip primary" style="margin-bottom:8px">Designer</span><div class="cell-sub">Design & Proof only</div></div>' +
      '<div class="span-3"><span class="chip primary" style="margin-bottom:8px">Data Clerk</span><div class="cell-sub">Data & Photos only</div></div>' +
      '<div class="span-3"><span class="chip primary" style="margin-bottom:8px">Field Operator</span><div class="cell-sub">Clients (view) · Data & Photos</div></div>' +
      '<div class="span-3"><span class="chip primary" style="margin-bottom:8px">Accountant</span><div class="cell-sub">Quotes · Print Orders · Wallet · Rates</div></div></div>' +
      '<div style="margin-top:14px">' + VN_banner('info', 'Credentials never shown to you', 'Staff set their own password from the invite. You can enable, disable or edit their role, but never see their password (BR-031).') + '</div></div></div>';
  }

  function VN_screenRates() {
    var body = VN_rates.map(function (r, i) {
      return '<div class="vn-rate"><div><div class="r-name">' + VN_es(r.n) + '</div><div class="r-sub">' + VN_es(r.s) + '</div></div>' +
        '<div class="r-sub">Platform range<br><strong class="num" style="font-size:14px;color:var(--on-surface)">' + VN_es(r.range) + '</strong></div>' +
        '<div class="r-sub">My rate<br><input class="num" data-act="rate-input" data-i="' + i + '" value="' + r.mine + '" aria-label="' + VN_es(r.n) + ' rate"></div>' +
        '<button class="btn btn-sm btn-primary" data-act="save-rate" data-i="' + i + '">Save</button></div>';
    }).join('');
    return VN_pageHead('Reprint rates', 'C57 · you set your own reprint rates, but only inside the platform limits the Super Admin has published. The school must be told the charge and reason before a billable reprint.') +
      '<div class="vn-stack">' +
      '<div class="card"><div class="card-head"><div class="card-title">My reprint rates</div>' +
      '<span class="card-action chip info">Within limits</span></div>' + body +
      '<div style="margin-top:16px">' + VN_banner('warn', 'Cost liability stays with you', 'Verified production defects and operational mistakes are never charged to the school. The school must be told the charge and reason before a billable reprint is confirmed (C57).') + '</div></div></div>';
  }

  function VN_screenWallet() {
    var pct = 42;
    var near = pct >= 90;
    var lRows = VN_ledger.map(function (l) {
      return '<tr data-drill="txn:' + VN_es(l.id) + '" tabindex="0"><td class="cell-sub num">' + VN_es(l.id) + '</td><td class="cell-sub num">' + VN_es(l.when) + '</td>' +
        '<td class="cell-main">' + VN_es(l.desc) + '</td>' +
        '<td>' + VN_chip(l.type, l.type === 'Credit' ? 'success' : 'danger') + '</td>' +
        '<td class="num">' + (l.type === 'Credit' ? '+' : '−') + VN_inr(l.amount) + '</td>' +
        '<td class="num">' + VN_inr(l.bal) + '</td>' +
        '<td><div class="row-actions"><button class="icon-btn" data-act="view-txn" data-id="' + VN_es(l.id) + '" aria-label="View entry">' + ic('eye') + '</button>' +
        '<span class="row-chev">' + ic('chevronRight') + '</span></div></td></tr>';
    }).join('');
    var rRows = VN_refunds.map(function (r) {
      return '<tr data-drill="client:' + VN_es(r.client) + '" tabindex="0"><td class="cell-sub num">' + VN_es(r.id) + '</td><td><div class="cell-main">' + VN_es(r.name) + '</div><div class="cell-sub">' + VN_es(r.client) + '</div></td>' +
        '<td class="num">' + VN_inr(r.amount) + '</td><td class="cell-sub">' + VN_es(r.reason) + '</td>' +
        '<td class="cell-sub">' + VN_es(r.requested) + '</td><td>' + VN_chip(r.status, r.tone) + '</td>' +
        '<td><div class="row-actions">' + (r.status === 'Pending' ? '<button class="btn btn-sm btn-primary" data-act="refund-approve" data-id="' + r.id + '">Approve</button>' : '<button class="btn btn-sm btn-outline disabled" disabled>Settled</button>') + '<span class="row-chev">' + ic('chevronRight') + '</span></div></td></tr>';
    }).join('');
    var wdRows = VN_withdrawals.map(function (w) {
      return '<tr><td><div class="cell-main num">' + VN_es(w.id) + '</div><div class="cell-sub num">' + VN_es(w.period) + '</div></td>' +
        '<td class="cell-sub num">' + VN_es(w.when) + '</td>' +
        '<td class="num">' + VN_inr(w.amount) + '</td>' +
        '<td class="cell-sub">' + VN_es(w.to) + '</td>' +
        '<td>' + VN_chip(w.kind, w.kind === 'Sub Vendor payout' ? 'info' : 'primary') + '</td>' +
        '<td>' + VN_chip(w.status, w.tone) + '</td></tr>';
    }).join('');
    return VN_pageHead('Wallet & payments', 'Wallet ledger, credit limit and refund requests for your own direct clients. The credit limit blocks new orders once reached (BR-093).') +
      '<div class="vn-stack">' +
      '<div class="grid-12"><div class="card span-6"><div class="card-head"><div class="card-title">Credit limit (BR-093)</div>' +
      '<span class="card-action chip ' + (near ? 'danger' : 'success') + '">' + pct + '% used</span></div>' +
      '<div class="kpi-value num" style="margin-bottom:8px">' + VN_inr(210000) + ' <span class="cell-sub" style="font-size:14px">of ' + VN_inr(500000) + '</span></div>' +
      '<div class="progress' + (near ? ' warn' : ' success') + '"><span style="width:' + pct + '%"></span></div>' +
      '<div class="cell-sub num" style="margin-top:8px">Available credit · ' + VN_inr(290000) + '</div>' +
      '<div style="margin-top:14px">' + VN_banner(near ? 'danger' : 'info', near ? 'Orders blocked at the limit' : 'Headroom remaining',
        near ? 'You have reached your credit limit — new print orders are blocked until you settle the balance (BR-093).'
          : 'Reaching the limit blocks new print orders automatically. PO-3311 (' + VN_inr(230400) + ') fits inside the available credit.') + '</div></div>' +
      '<div class="card span-6"><div class="card-head"><div class="card-title">This month</div></div>' +
      '<div class="stat-list">' +
      '<div class="stat-row"><span class="stat-label">Revenue booked</span><span class="stat-val num">' + VN_inr(845000) + '</span></div>' +
      '<div class="stat-row"><span class="stat-label">Wallet credits used</span><span class="stat-val num">' + VN_inr(210000) + '</span></div>' +
      '<div class="stat-row"><span class="stat-label">Refunds approved</span><span class="stat-val num">' + VN_inr(1800) + '</span></div>' +
      '<div class="stat-row"><span class="stat-label">Sub Vendor payouts</span><span class="stat-val num">' + VN_inr(38000) + '</span></div></div>' +
      '<div style="margin-top:14px"><button class="btn btn-outline" data-act="topup">' + ic('plus') + 'Request top-up</button></div></div></div>' +
      '<div class="card"><div class="card-head"><div class="card-title">Settlement · ' + VN_es(VN_SETTLE.periodLabel) + '</div>' +
      '<span class="card-action chip ' + (VN_SETTLE.status === 'Open' ? 'info' : 'success') + '">' + VN_es(VN_SETTLE.status) + ' period</span></div>' +
      '<div class="grid-12">' +
      '<div class="span-6"><div class="card-title" style="margin-bottom:10px">Settlement ledger (C77)</div>' +
      '<div class="stat-list">' +
      '<div class="stat-row"><span class="stat-label">Gross collections</span><span class="stat-val num">' + VN_inr(VN_SETTLE.gross) + '</span></div>' +
      '<div class="stat-row"><span class="stat-label">Platform fees</span><span class="stat-val num">− ' + VN_inr(VN_SETTLE.platformFee) + '</span></div>' +
      '<div class="stat-row"><span class="stat-label">Commissions</span><span class="stat-val num">− ' + VN_inr(VN_SETTLE.commission) + '</span></div>' +
      '<div class="stat-row"><span class="stat-label">Refunds</span><span class="stat-val num">− ' + VN_inr(VN_SETTLE.refunds) + '</span></div>' +
      '<div class="stat-row"><span class="stat-label">Adjustments</span><span class="stat-val num">− ' + VN_inr(VN_SETTLE.adjustments) + '</span></div>' +
      '<div class="stat-row" style="border-top:1px solid var(--outline-variant);margin-top:6px;padding-top:8px"><span class="stat-label" style="font-weight:700">Net payable</span><span class="stat-val num" style="font-weight:700">' + VN_inr(VN_settleNet()) + '</span></div>' +
      '</div></div>' +
      '<div class="span-6">' + VN_facts([['Minimum payout threshold', '<span class="num">' + VN_inr(VN_SETTLE.threshold) + '</span> (set by Super Admin)'], ['Verified eligible funds', '<span class="num">' + VN_inr(VN_settleNet()) + '</span>'], ['Disputed amount held', '<span class="num">' + VN_inr(VN_SETTLE.disputed) + '</span>'], ['Status', VN_chip(VN_SETTLE.status, VN_SETTLE.status === 'Open' ? 'info' : 'success')]]) +
      VN_banner('info', 'Only verified, eligible funds are payable (C77)', 'Platform fees, commissions, refunds and adjustments are deducted before settlement. A withdrawal must be ≥ the minimum payout threshold and ≤ net payable.') +
      '<div style="margin-top:14px"><button class="btn btn-primary" data-act="open-withdraw">' + ic('wallet') + 'Request withdrawal</button></div></div>' +
      '</div>' +
      '<div class="card-head" style="margin-top:22px"><div class="card-title">Withdrawal history</div>' +
      '<span class="card-action chip">' + VN_num(VN_withdrawals.length) + ' requests</span></div>' +
      '<div class="table-wrap"><table class="data">' + VN_th('Request', 'Date', 'Amount', 'Destination', 'Type', 'Status') + '<tbody>' + wdRows + '</tbody></table></div>' +
      '</div>' +
      '<div class="card"><div class="card-head"><div class="card-title">Refund requests (own direct clients)</div>' +
      '<span class="card-action chip warn">1 pending</span></div>' +
      '<div class="table-wrap"><table class="data">' + VN_th('Refund', 'Client', 'Amount', 'Reason', 'Requested by', 'Status', '') +
      '<tbody>' + rRows + '</tbody></table></div>' +
      '<div style="margin-top:14px">' + VN_banner('info', 'Limited to your direct clients (C70)', 'You can raise and approve refunds for clients you own directly, within the permitted limits. Larger or Sub Vendor-linked refunds need Super Admin approval.') + '</div></div>' +
      '<div class="card"><div class="card-head"><div class="card-title">Wallet ledger</div>' +
      '<span class="card-action"><button class="btn btn-sm btn-outline" data-act="dl-ledger">' + ic('download') + 'Export</button></span></div>' +
      '<div class="table-wrap"><table class="data">' + VN_th('Entry', 'Date', 'Description', 'Type', 'Amount', 'Balance', '') +
      '<tbody>' + lRows + '</tbody></table></div></div>' +
      '<div class="card"><div class="card-head"><div class="card-title">Financial period close (C85)</div></div>' +
      VN_banner('warn', 'Closing is a controlled action', 'A closed period becomes read-only for you. Corrections go in as adjustment entries — never deletion or silent editing.') +
      '<div class="form-row" style="margin-top:16px;align-items:end">' +
      '<div class="field"><label>Period</label><select><option>November 2026 (open)</option><option>October 2026 (closed)</option></select></div>' +
      '<div class="field" style="justify-content:flex-end"><button class="btn btn-danger" data-act="close-period">Close period</button></div></div></div>' +
      '</div>';
  }

  /* ====================================================================
     Vendor finance screens — C83 expenses & profit, C71/C72 commission.
     Mock/demo data only; no real backend calls. Additive screens.
     ==================================================================== */
  function VN_spById(id) { return VN_find(VN_SALESPERSONS, id); }
  /* Commission orders are keyed by `order` (not `id`) — find by that key. */
  function VN_commOrder(id) {
    var hit = null;
    VN_COMMISSION_ORDERS.forEach(function (o) { if (String(o.order) === String(id)) hit = o; });
    return hit;
  }
  function VN_orderCommission(o) {
    if (VN_COMMISSION.cancelRefundExcluded && (o.cancelled || o.refunded)) return { amt: 0, payable: false, why: 'Excluded — cancelled / refunded (C71)' };
    var sp = VN_spById(o.sp);
    if (!sp) return { amt: 0, payable: false, why: 'Unattributed — earns none (C72)' };
    var amt;
    if (VN_COMMISSION.ruleType === 'fixed') amt = Math.min(VN_COMMISSION.fixedPer, VN_COMMISSION.maxFixed) * (Number(o.qty) || 1);
    else amt = (Number(o.amount) || 0) * Math.min(VN_COMMISSION.rate, VN_COMMISSION.maxRate) / 100;
    amt = Math.round(amt);
    var payable = !!(o.delivered && o.paid);
    return { amt: amt, payable: payable, why: payable ? 'Payable (delivered + verified payment)' : 'Accrued — pending delivery / payment' };
  }
  function VN_spYtd(spId) {
    var t = 0;
    VN_COMMISSION_ORDERS.forEach(function (o) { if (o.sp === spId) { var c = VN_orderCommission(o); if (c.payable) t += c.amt; } });
    return t;
  }

  function VN_screenExpenses() {
    var revenue = 0;
    VN_orders.forEach(function (o) { revenue += Number(o.amount) || 0; });
    var directCats = { 'Materials': 1, 'Labour': 1, 'Machinery Maintenance': 1, 'Courier': 1, 'Packaging': 1 };
    var direct = 0, operating = 0;
    VN_expenses.forEach(function (e) {
      if (directCats[e.cat]) direct += Number(e.amount) || 0;
      else operating += Number(e.amount) || 0;
    });
    var spComm = 0;
    VN_COMMISSION_ORDERS.forEach(function (o) { var c = VN_orderCommission(o); if (c.payable) spComm += c.amt; });
    var commissions = (Number(VN_SETTLE.commission) || 0) + spComm;
    var net = revenue - direct - operating - commissions;
    var rows = VN_expenses.map(function (e) {
      var tone = e.cat === 'Materials' ? 'primary' : e.cat === 'Labour' ? 'info' : e.cat === 'Electricity' ? 'warn' : '';
      return '<tr>' +
        '<td class="cell-sub num">' + VN_es(e.id) + '</td>' +
        '<td class="cell-sub num">' + VN_es(e.when) + '</td>' +
        '<td>' + VN_chip(e.cat, tone) + '</td>' +
        '<td class="cell-main">' + VN_es(e.desc) + '</td>' +
        '<td class="num">' + VN_inr(e.amount) + '</td>' +
        '<td><button class="btn btn-sm btn-text vn-docbtn" data-act="exp-doc" data-id="' + VN_es(e.id) + '" title="' + VN_es(e.doc) + '">' + ic('fileText') + VN_es(e.doc) + '</button></td>' +
        '<td><div class="cell-sub">' + VN_es(e.by) + ' · ' + VN_es(e.at) + (e.edited ? '<br><span class="chip warn"><span class="dot"></span>edited · audited</span>' : '') + '</div></td>' +
        '<td><div class="row-actions"><button class="icon-btn" data-act="exp-edit" data-id="' + VN_es(e.id) + '" aria-label="Edit expense">' + ic('edit') + '</button>' +
        '<span class="row-chev">' + ic('chevronRight') + '</span></div></td></tr>';
    }).join('');
    return VN_pageHead('Expenses & Profit', 'Record business expenses and view the profit report (C83). Mock/demo data only — no real backend calls.',
        '<button class="btn btn-primary" data-act="exp-open">' + ic('plus') + 'Add expense</button>') +
      VN_banner('info', 'Scope (C83)', 'Expenses are visible only to this Vendor (' + VN_es(VN_ME.code) + ') and authorised Super Admins. A Main Vendor can never see a Sub Vendor\u2019s internal expenses. Expenses do not automatically change invoices, commissions or settlements.') +
      '<div class="vn-stack">' +
      '<div class="grid-12">' +
      '<div class="card span-8"><div class="card-head"><div class="card-title">Business expenses</div>' +
      '<span class="card-action chip">' + VN_num(VN_expenses.length) + ' entries · this vendor</span></div>' +
      '<div class="table-wrap"><table class="data">' + VN_th('Entry', 'Date', 'Category', 'Description', 'Amount', 'Document', 'Audit', '') +
      '<tbody>' + rows + '</tbody></table></div>' +
      '<div style="margin-top:14px">' + VN_banner('warn', 'Entries and edits are audited (C83)', 'Every expense entry and edit is written to the immutable audit log with user, timestamp and reason. Deletion is not available here.') + '</div></div>' +
      '<div class="span-4">' +
      '<div class="card"><div class="card-head"><div class="card-title">Expense by category</div></div>' +
      '<div class="stat-list">' +
      VN_EXPENSE_CATS.map(function (c) {
        var t = 0, n = 0;
        VN_expenses.forEach(function (e) { if (e.cat === c) { t += Number(e.amount) || 0; n++; } });
        return '<div class="stat-row"><span class="stat-label">' + VN_es(c) + ' <span class="cell-sub">· ' + VN_num(n) + '</span></span><span class="stat-val num">' + (n ? VN_inr(t) : '—') + '</span></div>';
      }).join('') + '</div></div>' +
      '<div class="card" style="margin-top:16px"><div class="card-head"><div class="card-title">Profit report · ' + VN_es(VN_SETTLE.periodLabel) + '</div></div>' +
      '<div class="stat-list">' +
      '<div class="stat-row"><span class="stat-label">Revenue (excl. GST)</span><span class="stat-val num">' + VN_inr(revenue) + '</span></div>' +
      '<div class="stat-row"><span class="stat-label">Direct costs</span><span class="stat-val num">− ' + VN_inr(direct) + '</span></div>' +
      '<div class="stat-row"><span class="stat-label">Operating expenses</span><span class="stat-val num">− ' + VN_inr(operating) + '</span></div>' +
      '<div class="stat-row"><span class="stat-label">Commissions</span><span class="stat-val num">− ' + VN_inr(commissions) + '</span></div>' +
      '<div class="stat-row" style="border-top:1px solid var(--outline-variant);margin-top:6px;padding-top:8px"><span class="stat-label" style="font-weight:700">Net profit</span>' +
      '<span class="stat-val num vn-profit-val" style="' + (net >= 0 ? 'color:var(--success)' : 'color:var(--danger)') + '">' + (net >= 0 ? '' : '− ') + VN_inr(Math.abs(net)) + '</span></div>' +
      '</div>' +
      '<div class="cell-sub" style="margin-top:8px">Commissions = platform ' + VN_inr(VN_SETTLE.commission) + ' + sales-person ' + VN_inr(spComm) + ' (C71).</div>' +
      VN_banner('info', 'Profit is illustrative', 'Revenue from your own print orders (excl. GST); costs from your expense entries.') +
      '</div></div></div>' +
      '</div>';
  }

  function VN_screenCommission() {
    var spTotal = 0, pendingTotal = 0, settledTotal = 0, unattributed = 0;
    VN_COMMISSION_ORDERS.forEach(function (o) {
      var c = VN_orderCommission(o);
      if (c.payable) spTotal += c.amt;
      if (!o.sp) unattributed++;
    });
    VN_SP_PAYOUTS.forEach(function (p) { if (p.status === 'Pending') pendingTotal += p.amount; else settledTotal += p.amount; });
    var spRows = VN_SALESPERSONS.map(function (s) {
      var nOrders = VN_COMMISSION_ORDERS.filter(function (o) { return o.sp === s.id; }).length;
      return '<tr><td><div class="cell-main">' + VN_es(s.name) + '</div><div class="cell-sub">' + VN_es(s.id) + ' · ' + VN_es(s.linked) + '</div></td>' +
        '<td class="cell-sub">' + VN_es(s.mobile) + '</td>' +
        '<td class="num">' + VN_num(nOrders) + '</td>' +
        '<td class="num">' + VN_inr(VN_spYtd(s.id)) + '</td>' +
        '<td>' + VN_chip(s.status, s.tone) + '</td>' +
        '<td><div class="row-actions"><button class="icon-btn" data-act="sp-edit" data-id="' + VN_es(s.id) + '" aria-label="Edit sales person">' + ic('edit') + '</button>' +
        '<span class="row-chev">' + ic('chevronRight') + '</span></div></td></tr>';
    }).join('');
    var atRows = VN_COMMISSION_ORDERS.map(function (o) {
      var sp = VN_spById(o.sp);
      var c = VN_orderCommission(o);
      return '<tr>' +
        '<td><div class="cell-main num">' + VN_es(o.order) + '</div><div class="cell-sub">' + VN_es(o.client) + '</div></td>' +
        '<td class="num">' + VN_inr(o.amount) + '</td>' +
        '<td>' + (sp ? VN_chip(sp.name, sp.status === 'Active' ? 'primary' : 'warn') : '<span class="chip"><span class="dot"></span>Unattributed</span>') + '</td>' +
        '<td class="num">' + VN_inr(c.amt) + '</td>' +
        '<td class="cell-sub">' + VN_es(c.why) + '</td>' +
        '<td><button class="btn btn-sm btn-outline" data-act="sp-attr" data-id="' + VN_es(o.order) + '">' + ic('userPlus') + (sp ? 'Reassign' : 'Assign') + '</button></td></tr>';
    }).join('');
    var payRows = VN_SP_PAYOUTS.map(function (p) {
      return '<tr><td><div class="cell-main num">' + VN_es(p.id) + '</div><div class="cell-sub num">' + VN_es(p.period) + '</div></td>' +
        '<td><div class="cell-main">' + VN_es(p.name) + '</div><div class="cell-sub">' + VN_es(p.sp) + '</div></td>' +
        '<td class="num">' + VN_inr(p.amount) + '</td>' +
        '<td>' + VN_chip(p.status, p.tone) + '</td>' +
        '<td class="cell-sub">' + VN_es(p.note) + '</td>' +
        '<td>' + (p.status === 'Pending' ? '<button class="btn btn-sm btn-primary" data-act="sp-payout-approve" data-id="' + VN_es(p.id) + '">' + ic('check') + 'Approve</button>' : '<button class="btn btn-sm btn-outline disabled" disabled>Settled</button>') + '</td></tr>';
    }).join('');
    return VN_pageHead('Commission & Sales Person Payouts', 'Super Admin defines platform commission rules and maximum rates; you configure Sales Person commissions within limits (C71). Every Sales Person is linked to this Main Vendor (C72).',
        '<button class="btn btn-primary" data-act="sp-add">' + ic('userPlus') + 'Add Sales Person</button>') +
      '<div class="vn-stack">' +
      '<div class="grid-12">' +
      VN_mKpi('Sales-person earnings', 'trendingUp', VN_inrShort(spTotal), 'Payable commission', 1) +
      VN_mKpi('Pending payouts', 'wallet', VN_inrShort(pendingTotal), 'Awaiting approval', 0) +
      VN_mKpi('Completed settlements', 'checkCircle', VN_inrShort(settledTotal), 'Settled & audited', 1) +
      VN_mKpi('Unattributed orders', 'users', VN_num(unattributed), 'Earn none (C72)', 0) +
      '<div class="card span-6"><div class="card-head"><div class="card-title">Commission rules</div>' +
      '<span class="card-action"><button class="btn btn-sm btn-outline" data-act="rule-edit">' + ic('edit') + 'Edit rules</button></span></div>' +
      '<div class="stat-list">' +
      '<div class="stat-row"><span class="stat-label">Platform commission (Super Admin)</span><span class="stat-val num">' + VN_num(VN_COMMISSION.platformRate) + '%</span></div>' +
      '<div class="stat-row"><span class="stat-label">Your sales-person rule</span><span class="stat-val num">' + (VN_COMMISSION.ruleType === 'fixed' ? VN_inr(VN_COMMISSION.fixedPer) + ' / product' : VN_num(VN_COMMISSION.rate) + '% of amount') + '</span></div>' +
      '<div class="stat-row"><span class="stat-label">Super Admin ceiling</span><span class="stat-val num">≤ ' + VN_num(VN_COMMISSION.maxRate) + '% or ≤ ' + VN_inr(VN_COMMISSION.maxFixed) + ' / product</span></div>' +
      '<div class="stat-row"><span class="stat-label">Excludes</span><span class="stat-val">GST · cancelled items · refunded amounts</span></div>' +
      '<div class="stat-row"><span class="stat-label">Payable after</span><span class="stat-val">Delivery + verified customer payment</span></div></div>' +
      VN_banner('info', 'Refunds reverse or adjust commission (C71)', 'You configure your Sales Person commission within the limits Super Admin sets. Platform payouts are Super Admin-approved; your own Sales Person payouts are approved by you.') +
      '</div>' +
      '<div class="card span-6"><div class="card-head"><div class="card-title">Sales Persons · linked to ' + VN_es(VN_ME.code) + '</div>' +
      '<span class="card-action chip">' + VN_num(VN_SALESPERSONS.length) + ' linked</span></div>' +
      '<div class="table-wrap"><table class="data">' + VN_th('Sales Person', 'Mobile', 'Attributed orders', 'Earnings (payable)', 'Status', '') +
      '<tbody>' + spRows + '</tbody></table></div>' +
      '<div class="cell-sub" style="margin-top:8px">Main Vendor sees its own Sales Persons\u2019 records; Super Admin sees all (C72).</div>' +
      '</div>' +
      '<div class="card span-12"><div class="card-head"><div class="card-title">Order attribution</div>' +
      '<span class="card-action chip info">commission excludes GST · cancelled · refunded</span></div>' +
      '<div class="table-wrap"><table class="data">' + VN_th('Order', 'Value (excl. GST)', 'Attributed to', 'Commission', 'Status', '') +
      '<tbody>' + atRows + '</tbody></table></div>' +
      '<div style="margin-top:14px">' + VN_banner('info', 'Attribution rule (C72)', 'Commission is earned only on orders attributed to that person; attribution is recorded when the order is created or assigned. Unattributed orders earn none. Reassigned orders keep their original attribution unless an authorised change is approved with a reason and audit history.') + '</div></div>' +
      '<div class="card span-12"><div class="card-head"><div class="card-title">Sales-person payouts</div>' +
      '<span class="card-action chip warn">' + VN_num(VN_SP_PAYOUTS.filter(function (p) { return p.status === 'Pending'; }).length) + ' pending</span></div>' +
      '<div class="table-wrap"><table class="data">' + VN_th('Payout', 'Sales Person', 'Amount', 'Status', 'Note', '') +
      '<tbody>' + payRows + '</tbody></table></div>' +
      '<div style="margin-top:14px">' + VN_banner('warn', 'Main Vendor approves own payouts within limits (C71)', 'Super Admin approves platform payouts. You approve your own Sales Persons\u2019 payouts, within the configured limits. Payouts only from verified, eligible funds.') + '</div></div>' +
      '</div>' +
      '</div>';
  }

  /* ---- C83 expense modal ---- */
  var VN_expEditId = null;
  function VN_expFormHtml(e) {
    var cats = VN_EXPENSE_CATS.map(function (c) {
      return '<option' + (e && e.cat === c ? ' selected' : '') + '>' + VN_es(c) + '</option>';
    }).join('');
    return '<div class="form-row">' +
      '<div class="field"><label>Amount (₹, excl. GST)</label><input id="vnExpAmt" class="num" type="number" min="0" step="1" value="' + (e ? e.amount : '') + '" placeholder="e.g. 12500"></div>' +
      '<div class="field"><label>Date</label><input id="vnExpDate" type="text" value="' + (e ? VN_es(e.when) : '') + '" placeholder="e.g. 25 Nov 2026"></div>' +
      '</div>' +
      '<div class="field"><label>Category</label><select id="vnExpCat">' + cats + '</select></div>' +
      '<div class="field"><label>Description</label><input id="vnExpDesc" type="text" value="' + (e ? VN_es(e.desc) : '') + '" placeholder="What was this expense for?"></div>' +
      '<div class="field"><label>Supporting document (mock file name)</label><input id="vnExpDoc" type="text" value="' + (e ? VN_es(e.doc) : '') + '" placeholder="e.g. invoice_materials_2026-11.pdf"></div>' +
      '<div class="banner info">' + ic('shieldCheck') + '<div><strong>Audited (C83)</strong> This entry and any edit is written to the immutable audit log with user, timestamp and reason. Visible only to this Vendor and authorised Super Admins.</div></div>' +
      '<div class="cell-sub" id="vnExpErr" style="color:var(--danger);min-height:16px;margin-top:4px"></div>';
  }
  function VN_openExpense(id) {
    var e = id ? VN_find(VN_expenses, id) : null;
    VN_expEditId = e ? e.id : null;
    var body = document.getElementById('vnExpBody');
    if (body) body.innerHTML = VN_expFormHtml(e);
    var t = document.getElementById('vnExpTitle');
    if (t) t.textContent = e ? 'Edit expense · ' + e.id : 'Record expense';
    window.W_openModal('vnModalExpense');
  }
  function VN_saveExpense() {
    var amt = Number((document.getElementById('vnExpAmt') || {}).value);
    var when = ((document.getElementById('vnExpDate') || {}).value || '').trim();
    var cat = ((document.getElementById('vnExpCat') || {}).value || '').trim();
    var desc = ((document.getElementById('vnExpDesc') || {}).value || '').trim();
    var doc = ((document.getElementById('vnExpDoc') || {}).value || '').trim();
    var err = document.getElementById('vnExpErr');
    if (!(amt > 0)) { if (err) err.textContent = 'Enter an amount greater than zero.'; return; }
    if (!when) { if (err) err.textContent = 'Enter the expense date.'; return; }
    if (!cat) { if (err) err.textContent = 'Choose a category.'; return; }
    if (!desc) { if (err) err.textContent = 'Enter a description.'; return; }
    if (VN_expEditId) {
      var ex = VN_find(VN_expenses, VN_expEditId);
      if (ex) { ex.amount = amt; ex.when = when; ex.cat = cat; ex.desc = desc; ex.doc = doc || '—'; ex.edited = true; ex.by = 'You'; ex.at = 'Just now'; }
      window.W_closeModal('vnModalExpense');
      window.W_toast('Expense ' + VN_expEditId + ' updated · edit audited (C83)');
    } else {
      VN_expenses.unshift({ id: 'EXP-' + VN_expSeq++, when: when, cat: cat, desc: desc, amount: amt, doc: doc || '—', by: 'You', at: 'Just now', edited: false });
      window.W_closeModal('vnModalExpense');
      window.W_toast('Expense recorded · audited (C83)');
    }
    VN_render();
  }
  function VN_viewExpDoc(id) {
    var e = VN_find(VN_expenses, id);
    window.W_toast('Supporting document · ' + (e ? e.doc : id) + ' (mock — no real file)');
  }

  /* ---- C72 order attribution modal ---- */
  var VN_attrOrderId = null;
  function VN_spAttrFormHtml(o) {
    var sps = VN_SALESPERSONS.map(function (s) {
      return '<option' + (o.sp === s.id ? ' selected' : '') + ' value="' + VN_es(s.id) + '">' + VN_es(s.name) + (s.status !== 'Active' ? ' (on hold)' : '') + '</option>';
    }).join('');
    return '<dl class="kv">' +
      '<dt>Order</dt><dd class="num">' + VN_es(o.order) + ' · ' + VN_es(o.client) + '</dd>' +
      '<dt>Value (excl. GST)</dt><dd class="num">' + VN_inr(o.amount) + '</dd></dl>' +
      '<div class="field"><label>Sales Person</label><select id="vnAttrSp">' + sps + '</select></div>' +
      '<div class="field"><label>Reason / change note (required for reassignment)</label><input id="vnAttrReason" type="text" placeholder="e.g. order reassigned — sales person left the region"></div>' +
      '<div class="banner info">' + ic('info') + '<div><strong>C72</strong> Attribution is recorded when the order is created or assigned. Reassignment keeps the original attribution unless an authorised change is approved with a reason and audit history. Unattributed orders earn none.</div></div>' +
      '<div class="cell-sub" id="vnAttrErr" style="color:var(--danger);min-height:16px;margin-top:4px"></div>';
  }
  function VN_openSpAttr(orderId) {
    var o = VN_commOrder(orderId);
    if (!o) return;
    VN_attrOrderId = orderId;
    var body = document.getElementById('vnAttrBody');
    if (body) body.innerHTML = VN_spAttrFormHtml(o);
    window.W_openModal('vnModalSpAttr');
  }
  function VN_saveSpAttr() {
    var o = VN_commOrder(VN_attrOrderId);
    var spId = ((document.getElementById('vnAttrSp') || {}).value || '').trim();
    var reason = ((document.getElementById('vnAttrReason') || {}).value || '').trim();
    var err = document.getElementById('vnAttrErr');
    if (!o) return;
    if (o.sp && !reason) { if (err) err.textContent = 'Reassignment requires an authorised reason (C72).'; return; }
    var spName = (VN_spById(spId) || {}).name || '—';
    o.sp = spId;
    o.attrReason = reason || 'Attributed at order assignment';
    window.W_closeModal('vnModalSpAttr');
    window.W_toast('Order ' + o.order + ' attributed to ' + spName + ' · reason recorded · audited (C72)');
    VN_render();
  }

  /* ---- C71 commission rule modal ---- */
  function VN_ruleFormHtml() {
    return '<div class="form-row">' +
      '<div class="field"><label>Sales-person commission type</label><select id="vnRuleType">' +
      '<option value="percent"' + (VN_COMMISSION.ruleType === 'percent' ? ' selected' : '') + '>Percentage of order amount</option>' +
      '<option value="fixed"' + (VN_COMMISSION.ruleType === 'fixed' ? ' selected' : '') + '>Fixed amount per product</option></select></div>' +
      '<div class="field"><label>Rate (%)</label><input id="vnRuleRate" class="num" type="number" min="0" max="' + VN_COMMISSION.maxRate + '" step="0.5" value="' + VN_COMMISSION.rate + '"></div>' +
      '<div class="field"><label>Fixed per product (₹)</label><input id="vnRuleFixed" class="num" type="number" min="0" max="' + VN_COMMISSION.maxFixed + '" step="10" value="' + VN_COMMISSION.fixedPer + '"></div>' +
      '</div>' +
      '<div class="stat-list">' +
      '<div class="stat-row"><span class="stat-label">Super Admin ceiling</span><span class="stat-val num">≤ ' + VN_num(VN_COMMISSION.maxRate) + '% or ≤ ' + VN_inr(VN_COMMISSION.maxFixed) + ' / product</span></div>' +
      '<div class="stat-row"><span class="stat-label">Platform commission (Super Admin)</span><span class="stat-val num">' + VN_num(VN_COMMISSION.platformRate) + '%</span></div></div>' +
      '<div class="banner info">' + ic('info') + '<div><strong>C71</strong> Commission excludes GST, cancelled items and refunded amounts; payable after delivery and verified customer payment. Refunds reverse or adjust commission.</div></div>' +
      '<div class="cell-sub" id="vnRuleErr" style="color:var(--danger);min-height:16px;margin-top:4px"></div>';
  }
  function VN_openRule() {
    var body = document.getElementById('vnRuleBody');
    if (body) body.innerHTML = VN_ruleFormHtml();
    window.W_openModal('vnModalRule');
  }
  function VN_saveRule() {
    var type = ((document.getElementById('vnRuleType') || {}).value || 'percent');
    var rate = Number((document.getElementById('vnRuleRate') || {}).value);
    var fixed = Number((document.getElementById('vnRuleFixed') || {}).value);
    var err = document.getElementById('vnRuleErr');
    if (type === 'percent' && (!(rate > 0) || rate > VN_COMMISSION.maxRate)) { if (err) err.textContent = 'Rate must be > 0 and ≤ the Super Admin ceiling (' + VN_num(VN_COMMISSION.maxRate) + '%).'; return; }
    if (type === 'fixed' && (!(fixed > 0) || fixed > VN_COMMISSION.maxFixed)) { if (err) err.textContent = 'Fixed amount must be > 0 and ≤ the Super Admin ceiling (' + VN_inr(VN_COMMISSION.maxFixed) + ').'; return; }
    VN_COMMISSION.ruleType = type;
    if (type === 'percent') VN_COMMISSION.rate = Math.min(rate, VN_COMMISSION.maxRate);
    if (type === 'fixed') VN_COMMISSION.fixedPer = Math.min(fixed, VN_COMMISSION.maxFixed);
    window.W_closeModal('vnModalRule');
    window.W_toast('Commission rule saved · within Super Admin limit (C71)');
    VN_render();
  }

  /* ---- C72 sales-person modal ---- */
  var VN_spEditId = null;
  function VN_spFormHtml(s) {
    return '<div class="form-row">' +
      '<div class="field"><label>Full name</label><input id="vnSpName" type="text" value="' + (s ? VN_es(s.name) : '') + '" placeholder="e.g. Rakesh Kulkarni"></div>' +
      '<div class="field"><label>Mobile</label><input id="vnSpMobile" type="text" value="' + (s ? VN_es(s.mobile) : '') + '" placeholder="e.g. 98220 · ··4412"></div>' +
      '</div>' +
      '<div class="banner info">' + ic('info') + '<div><strong>C72</strong> Every Sales Person is linked to a specific Main Vendor (mID1008). You see your own Sales Persons\u2019 records; Super Admin sees all.</div></div>' +
      '<div class="cell-sub" id="vnSpErr" style="color:var(--danger);min-height:16px;margin-top:4px"></div>';
  }
  function VN_openSp(id) {
    var s = id ? VN_find(VN_SALESPERSONS, id) : null;
    VN_spEditId = s ? s.id : null;
    var body = document.getElementById('vnSpBody');
    if (body) body.innerHTML = VN_spFormHtml(s);
    var t = document.getElementById('vnSpTitle');
    if (t) t.textContent = s ? 'Edit Sales Person · ' + s.id : 'Add Sales Person';
    window.W_openModal('vnModalSp');
  }
  function VN_saveSp() {
    var name = ((document.getElementById('vnSpName') || {}).value || '').trim();
    var mobile = ((document.getElementById('vnSpMobile') || {}).value || '').trim();
    var err = document.getElementById('vnSpErr');
    if (!name) { if (err) err.textContent = 'Enter the Sales Person name.'; return; }
    if (VN_spEditId) {
      var s = VN_find(VN_SALESPERSONS, VN_spEditId);
      if (s) { s.name = name; s.mobile = mobile || s.mobile; }
      window.W_closeModal('vnModalSp');
      window.W_toast('Sales Person ' + VN_spEditId + ' updated · linked to mID1008 (C72)');
    } else {
      var nextId = 'SP-' + (VN_SALESPERSONS.length + 1).toString().padStart(2, '0');
      VN_SALESPERSONS.push({ id: nextId, name: name, mobile: mobile || '—', since: 'Dec 2026', linked: 'mID1008 · Main Vendor', status: 'Active', tone: 'success' });
      window.W_closeModal('vnModalSp');
      window.W_toast('Sales Person added · linked to mID1008 (C72)');
    }
    VN_render();
  }
  function VN_approveSpPayout(id) {
    var p = VN_find(VN_SP_PAYOUTS, id);
    if (!p) return;
    if (p.status === 'Pending') {
      p.status = 'Approved';
      p.tone = 'success';
      p.note = 'Approved by Main Vendor · within limit (C71)';
      window.W_toast('Sales-person payout ' + p.id + ' approved · ' + VN_inr(p.amount) + ' · within limits (C71)');
    } else {
      window.W_toast('Payout ' + p.id + ' already settled');
    }
    VN_render();
  }

  /* --------------------- detail renderers (drill-down) --------------------- */
  function VN_mKpi(label, icon, value, compare, upDown) {
    return '<div class="kpi"><div class="kpi-top"><span class="kpi-icon">' + ic(icon) + '</span>' + VN_es(label) + '</div>' +
      '<div class="kpi-value num">' + value + '</div><div class="kpi-compare">' + VN_es(compare) + '</div></div>';
  }
  function VN_facts(pairs) {
    return '<div class="card" style="padding:16px 20px">' + VN_kv(pairs) + '</div>';
  }
  function VN_toneChip(text, tone) { return VN_chip(text, tone); }

  function VN_detailClient(d, tab) {
    var c = VN_find(VN_clients, d.id);
    if (!c) return VN_empty('school', 'Client not found', 'This client is no longer in your book.');
    var tabs = ['Overview', 'Projects', 'Contacts', 'Invoices & Ledger', 'Complaints'];
    var projs = VN_byClient(VN_projects, c.id);
    var quotes = VN_byClient(VN_quotes, c.id);
    var orders = VN_byClient(VN_orders, c.id);
    var invs = VN_invoices.filter(function (x) { return x.client === c.id; });
    var comps = VN_complaints.filter(function (x) { return x.client === c.id; });
    var invTotal = invs.reduce(function (a, b) { return a + (b.total || 0); }, 0);
    var ordValue = orders.reduce(function (a, b) { return a + (b.amount || 0); }, 0);
    var head = VN_dhead({
      icon: 'school', name: c.name, code: 'mID1008-' + String(c.id).replace('C-', 'C0') + ' · ' + (c.sc || ''),
      chip: VN_toneChip(c.status, c.status === 'Active' ? 'success' : 'warn'),
      facts: '<div class="span-6">' + VN_facts([['Client ID', '<span class="num">' + VN_es(c.id) + '</span>'],
        ['Type', VN_es(c.type)], ['City / State', VN_es(c.city) + ' · ' + VN_es(c.st)], ['Students', '<span class="num">' + VN_num(c.students) + '</span>']]) + '</div>' +
        '<div class="span-6">' + VN_facts([['GSTIN', c.gstin ? '<span class="num">' + VN_es(c.gstin) + '</span>' : '<em>No GSTIN</em>'],
        ['Delivery', VN_es(c.mode)], ['Principal login', VN_chip('Created & active', 'success')], ['Client since', VN_es(c.since)]]) + '</div>',
      kpis: VN_mKpi('Projects', 'layers', VN_num(projs.length), projs.length + ' engagements') +
        VN_mKpi('Lifetime order value', 'printer', VN_inrShort(ordValue), orders.length + ' print orders') +
        VN_mKpi('Invoiced (incl. GST)', 'receipt', VN_inrShort(invTotal), invs.length + ' invoices') +
        VN_mKpi('Open complaints', 'alert', VN_num(comps.filter(function (x) { return x.status !== 'Resolved'; }).length), comps.length + ' raised to date')
    }, tabs, tab);
    var body = '';
    if (tab === 0) {
      body = '<div class="grid-12"><div class="span-6">' + VN_facts([['School code', '<span class="num">' + VN_es(c.sc) + '</span>'],
        ['Contact person', VN_es(c.contact)], ['Mobile', '<span class="num">' + VN_es(c.mobile) + '</span>'], ['Email', VN_es(c.email)],
        ['Address', VN_es(c.city) + ', ' + VN_es(c.dist) + ' — ' + VN_es(c.pin)]]) +
        VN_banner('success', 'Vendor never sees the password (BR-031)', 'The Principal login is created by the system and credentials are emailed + SMSed directly.') + '</div>' +
        '<div class="span-6">' + VN_facts([['Ownership', c.direct ? VN_chip('Direct', 'primary') : VN_chip('Via ' + VN_es(c.via || 'Sub Vendor'), 'info')],
        ['Owning vendor', VN_es(VN_ME.code) + ' · ' + VN_es(VN_ME.name)], ['Delivery mode', VN_es(c.mode)], ['Status', VN_chip(c.status, c.status === 'Active' ? 'success' : 'warn')]]) +
        VN_banner('info', 'Self-approved by you', 'As the owning Main Vendor you approved this client — no Super Admin step (19.3).') + '</div></div>' +
        '<div class="vn-owner" style="margin-top:20px"><div class="card-head" style="margin-bottom:8px"><div class="card-title">Ownership / Hierarchy</div>' +
        '<span class="card-action chip primary">' + VN_es(VN_ME.code) + '</span></div>' +
        VN_kv([['Owned by', VN_es(VN_ME.name) + ' · ' + VN_es(VN_ME.code)], ['Manages', VN_num(projs.length) + ' projects · ' + VN_num(quotes.length) + ' quotes · ' + VN_num(orders.length) + ' print orders'], ['Access', c.direct ? 'Direct · your own client' : 'Via ' + VN_es(c.via || 'Sub Vendor')]]) + '</div>';
    } else if (tab === 1) {
      body = VN_dtable(['Project', 'Group', 'Qty', 'Stage', 'Owner', 'Updated'], projs.map(function (p) {
        var tone = p.step === 4 ? 'warn' : p.step === 6 ? 'success' : p.step === 3 ? 'info' : '';
        return { drill: { entity: 'project', id: p.id }, cells: [
          '<div class="cell-main">' + VN_es(p.name) + '</div><div class="cell-sub num">' + VN_es(p.id) + '</div>',
          '<span class="cell-sub">' + VN_es(p.class) + '</span>', '<span class="num">' + VN_num(p.qty) + '</span>',
          VN_chip(VN_PROJ_STEPS[p.step], tone), '<span class="cell-sub">' + VN_es(p.owner) + '</span>',
          '<span class="cell-sub num">' + VN_es(p.updated) + '</span>'] };
      }), 'No projects yet — create one from an accepted quote.');
    } else if (tab === 2) {
      body = '<div class="grid-12">' + (c.contacts || [{ n: c.contact, r: 'Principal', m: c.mobile }]).map(function (p) {
        return '<div class="span-6">' + VN_facts([['Name', VN_es(p.n)], ['Role', VN_es(p.r || 'Contact')], ['Mobile', '<span class="num">' + VN_es(p.m) + '</span>'], ['Client', VN_es(c.name)]]) + '</div>';
      }).join('') + '</div>' + VN_banner('info', 'Credentials are never shown to you (BR-031)', 'Contacts are for delivery and approvals only — no login passwords are ever visible in this console.');
    } else if (tab === 3) {
      body = (invs.length ? VN_dtable(['Invoice', 'Date', 'Amount', 'GST', 'Total', 'Status', 'Linked PO'], invs.map(function (v) {
        return { drill: { entity: 'txn', id: v.po && VN_find(VN_orders, v.po) ? (VN_ledger.filter(function (l) { return l.link === v.po; })[0] || {}).id || v.id : v.id }, cells: [
          '<span class="cell-main num">' + VN_es(v.id) + '</span>', '<span class="cell-sub num">' + VN_es(v.when) + '</span>',
          '<span class="num">' + VN_inr(v.amount) + '</span>', '<span class="num">' + VN_inr(v.gst) + '</span>',
          '<span class="num">' + VN_inr(v.total) + '</span>', VN_chip(v.status, v.tone), '<span class="cell-sub num">' + VN_es(v.po || '—') + '</span>'] };
      })) : '<div class="empty">' + ic('receipt') + '<div class="empty-title">No invoices</div><div>This client has no invoices yet.</div></div>') +
        '<div class="card" style="margin-top:20px"><div class="card-head"><div class="card-title">Wallet ledger entries for this client</div></div>' +
        (VN_ledger.filter(function (l) { return (l.desc || '').indexOf(c.name.split(' ')[0]) > -1 || l.link; }).length ?
          VN_dtable(['Entry', 'Date', 'Description', 'Type', 'Amount', 'Balance'], VN_ledger.filter(function (l) { return l.link || (l.desc || '').indexOf(c.name.split(' ')[0]) > -1; }).map(function (l) {
            return { drill: { entity: 'txn', id: l.id }, cells: ['<span class="cell-main num">' + VN_es(l.id) + '</span>', '<span class="cell-sub num">' + VN_es(l.when) + '</span>',
              '<span>' + VN_es(l.desc) + '</span>', VN_chip(l.type, l.type === 'Credit' ? 'success' : 'danger'),
              '<span class="num">' + (l.type === 'Credit' ? '+' : '−') + VN_inr(l.amount) + '</span>', '<span class="num">' + VN_inr(l.bal) + '</span>'] };
          })) : '<div class="cell-sub">No ledger entries linked to this client.</div>') + '</div>';
    } else {
      body = comps.length ? VN_dtable(['Complaint', 'Issue', 'Severity', 'Status', 'Raised'], comps.map(function (x) {
        return { drill: null, cells: ['<span class="cell-main num">' + VN_es(x.id) + '</span>', '<span>' + VN_es(x.title) + '</span>',
          '<span class="cell-sub">' + VN_es(x.sev) + '</span>', VN_chip(x.status, x.tone), '<span class="cell-sub">' + VN_es(x.when) + '</span>'] };
      })) : '<div class="empty">' + ic('checkCircle') + '<div class="empty-title">No complaints</div><div>No complaints raised by this client.</div></div>';
    }
    return VN_detailFrame(VN_crumbTrail(VN_state.drill || []), head + body);
  }

  function VN_detailProject(d, tab) {
    var p = VN_find(VN_projects, d.id);
    if (!p) return VN_empty('layers', 'Project not found', 'This project is no longer available.');
    var tabs = ['Overview', '7-stage stepper', 'Data & Photos', 'Proofs', 'Quotes', 'Print Orders'];
    var cl = VN_find(VN_clients, p.client) || {};
    var orders = VN_orders.filter(function (o) { return (o.proj || '') === p.id; });
    var quotes = VN_byClient(VN_quotes, p.client);
    var batches = VN_batches.filter(function (b) { return b.project === p.id; });
    var proofs = VN_proofs.filter(function (x) { return x.project === p.id; });
    var photos = VN_photomatch2.filter(function (x) { return x.project === p.id; });
    var head = VN_dhead({
      icon: 'layers', name: p.name, code: p.id + ' · ' + (cl.id || '') + ' ' + (cl.name || ''),
      chip: VN_chip(VN_PROJ_STEPS[p.step], p.step === 4 ? 'warn' : p.step === 6 ? 'success' : p.step === 3 ? 'info' : ''),
      facts: '<div class="span-6">' + VN_facts([['Client', VN_es(cl.name || '—')], ['Class group', VN_es(p.class)], ['Quantity', '<span class="num">' + VN_num(p.qty) + '</span> cards']]) + '</div>' +
        '<div class="span-6">' + VN_facts([['Owner', VN_es(p.owner)], ['Started', VN_es(p.since || '—')], ['Target delivery', VN_es(p.due || '—')]]) + '</div>',
      kpis: VN_mKpi('Quantity', 'copy', VN_num(p.qty), VN_es(p.class)) +
        VN_mKpi('Stage', 'flag', (p.step + 1) + ' / ' + VN_PROJ_STEPS.length, VN_PROJ_STEPS[p.step]) +
        VN_mKpi('Proof version', 'image', proofs.length ? VN_es(proofs[proofs.length - 1].ver) : '—', proofs.length ? proofs[proofs.length - 1].state : 'No proof yet') +
        VN_mKpi('Print orders', 'printer', VN_num(orders.length), orders.length ? orders[0].id : 'None yet')
    }, tabs, tab);
    var body = '';
    if (tab === 0) {
      body = '<div class="grid-12"><div class="span-6">' + VN_facts([['Project ID', '<span class="num">' + VN_es(p.id) + '</span>'],
        ['Client', VN_es(cl.name || '—')], ['Owner', VN_es(p.owner)], ['Last updated', VN_es(p.updated)]]) +
        VN_banner('info', 'State machine (§5.2)', 'Proof Sent, Proof Rework and Proof Approved are three separate states. A change request moves the project to Proof Rework.') + '</div>' +
        '<div class="span-6"><div class="card"><div class="card-title" style="margin-bottom:12px">Stage progress</div>' + VN_stepper(VN_PROJ_STEPS, p.step) + '</div></div></div>';
    } else if (tab === 1) {
      body = '<div class="card">' + VN_stepper(VN_PROJ_STEPS, p.step) +
        '<div style="margin-top:18px">' + VN_banner('warn', 'Stages are skipped when the product does not need them (§5.2)', 'A missing stage in this stepper is usually correct — e.g. a PVC ID card has no Assembly stage.') + '</div></div>';
    } else if (tab === 2) {
      body = (batches.length ? VN_dtable(['Import batch', 'File', 'Rows', 'Accepted', 'Rejected', 'Status'], batches.map(function (b) {
        return { drill: null, cells: ['<span class="cell-main num">' + VN_es(b.id) + '</span>', '<span class="cell-sub">' + VN_es(b.file) + '</span>',
          '<span class="num">' + VN_num(b.rows) + '</span>', '<span class="num" style="color:var(--success)">' + VN_num(b.ok) + '</span>',
          '<span class="num" style="color:var(--danger)">' + VN_num(b.bad) + '</span>', VN_chip(b.status, b.status === 'Validated' ? 'info' : 'success')] };
      })) : '<div class="empty">' + ic('database') + '<div class="empty-title">No import yet</div><div>No data batch has been imported for this project.</div></div>') +
        '<div class="card" style="margin-top:20px"><div class="card-head"><div class="card-title">Photo match (Admission No → Roll No)</div><span class="card-action chip info">AI queue assistive (C20, C29)</span></div>' +
        (photos.length ? VN_dtable(['Admission No', 'Roll No', 'Photo file', 'State', 'Confidence'], photos.map(function (x) {
          var tone = x.state === 'Matched' ? 'success' : x.state === 'Duplicate' ? 'warn' : 'danger';
          return { drill: null, cells: ['<span class="cell-sub num">' + VN_es(x.adm) + '</span>', '<span class="num">' + VN_es(x.roll) + '</span>',
            '<span class="cell-sub">' + VN_es(x.file) + '</span>', VN_chip(x.state, tone), '<span class="cell-sub">' + VN_es(x.conf) + '</span>'] };
        })) : '<div class="cell-sub">No photo-match records for this project.</div>') + '</div>';
    } else if (tab === 3) {
      body = proofs.length ? VN_banner('warn', 'Proof — view-only', 'The Main Vendor views proof read-only. Approve / request-changes need an explicit action grant (§9.7) — open Design & Proof to act when granted.') + VN_dtable(['Proof', 'Version', 'Sent', 'State', 'Note'], proofs.map(function (x) {
        return { drill: null, cells: ['<span class="cell-main num">' + VN_es(x.id) + '</span>', VN_chip('Version ' + x.ver, 'primary'),
          '<span class="cell-sub num">' + VN_es(x.when) + '</span>', VN_chip(x.state, x.tone), '<span class="cell-sub">' + VN_es(x.note) + '</span>'] };
      })) : '<div class="empty">' + ic('image') + '<div class="empty-title">No proof yet</div><div>Generate a sample proof in Design & Proof.</div></div>';
    } else if (tab === 4) {
      body = quotes.length ? VN_dtable(['Quote', 'Title', 'Qty', 'Amount', 'State'], quotes.map(function (q) {
        return { drill: { entity: 'quote', id: q.id }, cells: ['<span class="cell-main num">' + VN_es(q.id) + '</span>', '<span>' + VN_es(q.title) + '</span>',
          '<span class="num">' + VN_num(q.qty) + '</span>', '<span class="num">' + VN_inr(q.amount) + '</span>', VN_chip(q.state, q.tone)] };
      })) : '<div class="empty">' + ic('receipt') + '<div class="empty-title">No quotes</div><div>No quote linked to this client yet.</div></div>';
    } else {
      body = orders.length ? VN_dtable(['Print order', 'From quote', 'Qty', 'Value', 'Status', 'Updated'], orders.map(function (o) {
        return { drill: { entity: 'order', id: o.id }, cells: ['<span class="cell-main num">' + VN_es(o.id) + '</span>', '<span class="cell-sub num">' + VN_es(o.quote) + '</span>',
          '<span class="num">' + VN_num(o.qty) + '</span>', '<span class="num">' + VN_inr(o.amount) + '</span>', VN_chip(o.status, o.tone), '<span class="cell-sub">' + VN_es(o.when) + '</span>'] };
      })) : '<div class="empty">' + ic('printer') + '<div class="empty-title">No print order yet</div><div>A print order is generated from an accepted quote.</div></div>';
    }
    return VN_detailFrame(VN_crumbTrail(VN_state.drill || []), head + body);
  }

  function VN_detailOrder(d, tab) {
    var o = VN_find(VN_orders, d.id);
    if (!o) return VN_empty('printer', 'Print order not found', 'This print order is no longer available.');
    var tabs = ['Overview', 'Line items', 'Payment eligibility', 'Production status', 'Dispatch & tracking'];
    var cl = VN_find(VN_clients, o.client) || {};
    var proj = VN_orderProject(o);
    var lines = VN_PO_LINES[o.id] || [];
    var stage = VN_PO_STAGES[o.id] != null ? VN_PO_STAGES[o.id] : o.step;
    var avail = 290000, fits = o.amount <= avail;
    var disp = VN_PO_DISPATCH[o.id];
    var head = VN_dhead({
      icon: 'printer', name: o.id + ' · ' + o.name, code: 'From quote ' + o.quote + ' · version ' + o.ver,
      chip: VN_chip(o.status, o.tone),
      facts: '<div class="span-6">' + VN_facts([['Client', VN_es(cl.name || o.name)], ['Project', proj ? VN_es(proj.id + ' · ' + proj.name) : '—'],
        ['Quantity', '<span class="num">' + VN_num(o.qty) + '</span> cards'], ['Order value', '<span class="num">' + VN_inr(o.amount) + '</span>']]) + '</div>' +
        '<div class="span-6">' + VN_facts([['Payment eligibility', fits ? VN_chip('Fits available credit', 'success') : VN_chip('Blocked at credit limit', 'danger')],
        ['Production stage', VN_es(VN_PO_PRODUCTION[stage] || o.status)], ['Released', VN_es(o.when)], ['Line items', '<span class="num">' + VN_num(lines.length) + '</span>']]) + '</div>',
      kpis: VN_mKpi('Quantity', 'copy', VN_num(o.qty), 'cards') +
        VN_mKpi('Order value', 'wallet', VN_inrShort(o.amount), 'excl. GST') +
        VN_mKpi('Production', 'factory', VN_es(VN_PO_PRODUCTION[stage] || o.status), (stage + 1) + ' of ' + VN_PO_PRODUCTION.length) +
        VN_mKpi('Dispatch', 'truck', disp ? VN_es(disp.status) : 'Not dispatched', disp ? 'ETA ' + VN_es(disp.eta) : 'After QC clears')
    }, tabs, tab);
    var body = '';
    if (tab === 0) {
      body = '<div class="grid-12"><div class="span-6">' + VN_facts([['Print order', '<span class="num">' + VN_es(o.id) + '</span>'],
        ['Client', VN_es(cl.name || o.name)], ['From quote', '<span class="num">' + VN_es(o.quote) + '</span> (accepted, pricing locked)'],
        ['Version', VN_es(o.ver)]]) + '</div><div class="span-6">' + VN_facts([['Quantity', '<span class="num">' + VN_num(o.qty) + '</span>'],
        ['Order value', '<span class="num">' + VN_inr(o.amount) + '</span>'], ['Status', VN_chip(o.status, o.tone)], ['Sub Vendors', '<span class="num">' + VN_num(lines.length) + '</span> assigned']]) + '</div></div>' +
        (o.id === 'PO-3308' ? VN_banner('warn', 'Never silently edited (BR-075)', 'A confirmed order cannot be edited in place — a new version (v2) was issued with its own approval trail. v1 stays readable for audit.') : '');
    } else if (tab === 1) {
      body = lines.length ? VN_dtable(['Line item', 'Qty', 'Rate', 'Amount', 'Sub Vendor'], lines.map(function (l) {
        return { drill: { entity: 'sub', id: l.sv }, cells: ['<span>' + VN_es(l.d) + '</span>', '<span class="num">' + VN_num(l.qty) + '</span>',
          '<span class="num">' + VN_inr(l.rate) + '</span>', '<span class="num">' + VN_inr(l.amt) + '</span>',
          '<span class="cell-sub">' + VN_es(l.svName) + ' · <span class="num">' + VN_es(l.sv) + '</span></span>'] };
      })) : '<div class="empty">' + ic('list') + '<div class="empty-title">No line items</div><div>No line items recorded for this order.</div></div>';
    } else if (tab === 2) {
      body = (fits ? VN_banner('success', 'Payment eligibility checked', 'Order value ' + VN_inr(o.amount) + ' fits inside available wallet credit of ' + VN_inr(avail) + ' (BR-093).')
        : VN_banner('danger', 'Blocked at credit limit (BR-093)', 'Order value ' + VN_inr(o.amount) + ' exceeds available wallet credit of ' + VN_inr(avail) + '. Settle the balance before releasing.')) +
        '<div class="card" style="margin-top:16px">' + VN_kv([['Order value', '<span class="num">' + VN_inr(o.amount) + '</span>'],
        ['Available wallet credit', '<span class="num">' + VN_inr(avail) + '</span>'], ['Headroom after release', '<span class="num">' + VN_inr(Math.max(avail - o.amount, 0)) + '</span>'],
        ['Credit rule', 'New orders block at the limit (BR-093)']]) + '</div>';
    } else if (tab === 3) {
      body = '<div class="card">' + VN_stepper(VN_PO_PRODUCTION, stage) +
        '<div style="margin-top:18px">' + VN_banner('danger', 'Release is irreversible', 'Releasing sends this order to production. A confirmed order is never silently edited (BR-075).') + '</div></div>';
    } else {
      body = disp ? '<div class="grid-12"><div class="span-6">' + VN_facts([['Courier', VN_es(disp.by)], ['LR / AWB', '<span class="num">' + VN_es(disp.lr) + '</span>'],
        ['Dispatched', VN_es(disp.dispatched)], ['ETA', VN_es(disp.eta)]]) + '</div><div class="span-6"><div class="card"><div class="card-head"><div class="card-title">Tracking</div></div>' +
        '<div class="timeline"><div class="tl-item"><span class="tl-dot success"></span><div class="tl-title">Order released to production</div><div class="tl-meta">' + VN_es(o.when) + '</div></div>' +
        '<div class="tl-item"><span class="tl-dot ' + (disp.tone === 'warn' ? 'warn' : 'success') + '"></span><div class="tl-title">' + VN_es(disp.status) + '</div><div class="tl-meta">Courier · ' + VN_es(disp.by) + '</div></div>' +
        '<div class="tl-item"><span class="tl-dot"></span><div class="tl-title">Delivery to school</div><div class="tl-meta">ETA ' + VN_es(disp.eta) + '</div></div></div></div></div></div>'
        : '<div class="empty">' + ic('truck') + '<div class="empty-title">Not dispatched</div><div>This order has not reached the dispatch stage yet.</div></div>';
    }
    return VN_detailFrame(VN_crumbTrail(VN_state.drill || []), head + body);
  }

  function VN_detailQuote(d, tab) {
    var q = VN_find(VN_quotes, d.id);
    if (!q) return VN_empty('receipt', 'Quote not found', 'This quote is no longer available.');
    var tabs = ['Overview', 'Line items', 'Revisions', 'Linked print order'];
    var cl = VN_find(VN_clients, q.client) || {};
    var lines = VN_QUOTE_LINES[q.id] || [];
    var revs = VN_QUOTE_REVISIONS[q.id] || [];
    var linked = VN_orders.filter(function (o) { return o.quote === q.id; });
    var sub = lines.reduce(function (a, b) { return a + (b.p * b.qty); }, 0);
    var tax = Math.round(sub * 0.18);
    var head = VN_dhead({
      icon: 'receipt', name: q.id + ' · ' + q.title, code: (cl.id || '') + ' ' + (cl.name || ''),
      chip: VN_chip(q.state, q.tone),
      facts: '<div class="span-6">' + VN_facts([['Client', VN_es(cl.name || q.name)], ['Quantity', '<span class="num">' + VN_num(q.qty) + '</span>'],
        ['Amount', '<span class="num">' + VN_inr(q.amount) + '</span>'], ['Validity', VN_es(q.valid || '14 days')]]) + '</div>' +
        '<div class="span-6">' + VN_facts([['State', VN_chip(q.state, q.tone)], ['Timeline', VN_es(q.when)], ['Revisions', '<span class="num">' + VN_num(revs.length) + '</span>'],
        ['Linked print order', linked.length ? '<span class="num">' + VN_es(linked[0].id) + '</span>' : '<em>None</em>']]) + '</div>',
      kpis: VN_mKpi('Quote value', 'wallet', VN_inrShort(q.amount), 'excl. GST') +
        VN_mKpi('Quantity', 'copy', VN_num(q.qty), 'cards') +
        VN_mKpi('Subtotal + GST', 'receipt', VN_inrShort(sub + tax), 'GST @ 18% = ' + VN_inr(tax)) +
        VN_mKpi('State', 'flag', VN_es(q.state), VN_es(q.when))
    }, tabs, tab);
    var body = '';
    if (tab === 0) {
      body = '<div class="grid-12"><div class="span-6">' + VN_facts([['Quote', '<span class="num">' + VN_es(q.id) + '</span>'], ['Client', VN_es(cl.name || q.name)],
        ['Title', VN_es(q.title)], ['Validity', VN_es(q.valid || '14 days')]]) + '</div><div class="span-6">' + VN_facts([['State', VN_chip(q.state, q.tone)],
        ['Timeline', VN_es(q.when)], ['Revisions', '<span class="num">' + VN_num(revs.length) + '</span>']]) +
        VN_banner('success', 'Accepted ≠ Print Order', 'Acceptance locks the pricing but does NOT create a Print Order — generate and confirm that separately.') + '</div></div>';
    } else if (tab === 1) {
      body = lines.length ? VN_dtable(['Line item', 'Unit price', 'Qty', 'Amount'], lines.map(function (l) {
        return { drill: null, cells: ['<span>' + VN_es(l.d) + '</span>', '<span class="num">' + VN_inr(l.p) + ' / ' + VN_es(l.u) + '</span>',
          '<span class="num">' + VN_num(l.qty) + '</span>', '<span class="num">' + VN_inr(l.p * l.qty) + '</span>'] };
      })) + '<div class="card" style="margin-top:16px">' + VN_kv([['Subtotal', '<span class="num">' + VN_inr(sub) + '</span>'],
        ['GST @ 18%', '<span class="num">' + VN_inr(tax) + '</span>'], ['Total', '<span class="num">' + VN_inr(sub + tax) + '</span>']]) + '</div>'
        : '<div class="empty">' + ic('list') + '<div class="empty-title">No line items stored</div><div>This quote was built in the quote builder.</div></div>';
    } else if (tab === 2) {
      body = revs.length ? '<div class="card"><div class="timeline">' + revs.map(function (r) {
        return '<div class="tl-item"><span class="tl-dot ' + (r.tone === 'success' ? 'success' : r.tone === 'warn' ? 'warn' : '') + '"></span>' +
          '<div class="tl-title">' + VN_es(r.state) + ' · ' + VN_es(r.v) + '</div><div class="tl-meta num">' + VN_es(r.when) + '</div>' +
          '<div class="tl-body">' + VN_es(r.note) + '</div></div>';
      }).join('') + '</div></div>' : '<div class="empty">' + ic('history') + '<div class="empty-title">No revisions</div><div>This quote has not been revised.</div></div>';
    } else {
      body = linked.length ? VN_dtable(['Print order', 'Qty', 'Value', 'Status', 'Updated'], linked.map(function (o) {
        return { drill: { entity: 'order', id: o.id }, cells: ['<span class="cell-main num">' + VN_es(o.id) + '</span>', '<span class="num">' + VN_num(o.qty) + '</span>',
          '<span class="num">' + VN_inr(o.amount) + '</span>', VN_chip(o.status, o.tone), '<span class="cell-sub">' + VN_es(o.when) + '</span>'] };
      })) : '<div class="empty">' + ic('printer') + '<div class="empty-title">No print order yet</div><div>' + (q.state === 'Accepted' ? 'Pricing is locked — generate a print order from this quote when ready.' : 'Only an Accepted quote can generate a print order.') + '</div></div>';
    }
    return VN_detailFrame(VN_crumbTrail(VN_state.drill || []), head + body);
  }

  function VN_detailSub(d, tab) {
    var s = VN_find(VN_subs, d.id);
    if (!s) return VN_empty('factory', 'Sub Vendor not found', 'This Sub Vendor is not linked to ' + VN_ME.code + '.');
    var tabs = ['Overview', 'Clients', 'Projects', 'Billing & margins'];
    var rows = VN_SV_COMMERCIAL[s.id] || [];
    var value = rows.reduce(function (a, b) { return a + (b.value || 0); }, 0);
    var qty = rows.reduce(function (a, b) { return a + (b.qty || 0); }, 0);
    var avgMargin = rows.length ? Math.round(rows.reduce(function (a, b) { return a + (b.margin || 0); }, 0) / rows.length) : s.margin;
    var head = VN_dhead({
      icon: 'factory', name: s.name, code: s.id + ' · ' + s.city,
      chip: VN_chip('View-only', 'warn') + ' ' + VN_chip(s.status, 'success'),
      facts: '<div class="span-6">' + VN_facts([['Sub Vendor ID', '<span class="num">' + VN_es(s.id) + '</span>'], ['Specialisation', VN_es(s.spec || '—')],
        ['GSTIN', '<span class="num">' + VN_es(s.gstin || '—') + '</span>'], ['Partner since', VN_es(s.since || '—')]]) + '</div>' +
        '<div class="span-6">' + VN_facts([['Clients', '<span class="num">' + VN_num(s.clients) + '</span>'], ['Projects', '<span class="num">' + VN_num(s.projects) + '</span>'],
        ['On-time delivery', '<span class="num">' + VN_num(s.ontime || 0) + '%</span>'], ['Your change authority', VN_chip('Request change (Super Admin)', 'warn')]]) + '</div>',
      kpis: VN_mKpi('Commercial value (YTD)', 'trendingUp', VN_inrShort(s.ytd || value), 'BR-005 · visible to you') +
        VN_mKpi('Projects tracked', 'layers', VN_num(rows.length), qty + ' cards') +
        VN_mKpi('Avg margin share', 'percent', avgMargin + '%', 'Your margin on their work') +
        VN_mKpi('Outstanding payout', 'wallet', VN_inrShort(s.outstanding || 0), 'Payable on dispatch')
    }, tabs, tab);
    var body = '';
    if (tab === 0) {
      body = '<div class="grid-12"><div class="span-6">' + VN_facts([['Sub Vendor', VN_es(s.name)], ['ID', '<span class="num">' + VN_es(s.id) + '</span>'],
        ['City', VN_es(s.city)], ['Status', VN_chip(s.status, 'success')]]) + '</div><div class="span-6">' + VN_facts([['Specialisation', VN_es(s.spec || '—')],
        ['On-time', '<span class="num">' + VN_num(s.ontime || 0) + '%</span>'], ['Your margin share', '<span class="num">' + VN_num(s.margin) + '%</span>']]) +
        VN_banner('warn', 'View-only role (BR-005)', 'You cannot edit or delete a Sub Vendor’s records. Any change needs Super Admin approval — use “Request change”.') + '</div></div>' +
        '<div class="vn-owner" style="margin-top:20px"><div class="card-head" style="margin-bottom:8px"><div class="card-title">Ownership / Hierarchy</div>' +
        '<span class="card-action chip warn">View-only (BR-005)</span></div>' +
        VN_kv([['Owned by', VN_es(VN_ME.name) + ' · ' + VN_es(VN_ME.code)], ['Manages', VN_num(s.clients) + ' clients · ' + VN_num(s.projects) + ' projects'], ['Change authority', 'Super Admin approval required (BR-005)']]) + '</div>' +
        (s.outstanding > 0 ? '<div class="card" style="margin-top:16px"><div class="card-head"><div class="card-title">Outstanding payout</div>' +
        '<span class="card-action chip warn">' + VN_inr(s.outstanding) + '</span></div>' +
        VN_banner('info', 'Sub Vendor requests through their Main Vendor (C77)', 'This settles the Sub Vendor’s agreed amount. It is deducted from your settlement ledger and recorded in the withdrawal history (C80 money flow).') +
        '<div style="margin-top:14px"><button class="btn btn-primary" data-act="open-withdraw" data-id="' + VN_es(s.id) + '">' + ic('wallet') + 'Settle payout</button></div></div>' : '');
    } else if (tab === 1) {
      var seen = {};
      var list = [];
      rows.forEach(function (r) { if (!seen[r.client]) { seen[r.client] = 1; list.push(r); } });
      body = list.length ? (VN_dtable(['Client', 'Projects', 'Commercial value'], list.map(function (r) {
        var mine = rows.filter(function (x) { return x.client === r.client; });
        return { drill: { entity: 'client', id: (VN_clients.filter(function (c) { return c.name === r.client; })[0] || {}).id || '' }, cells: [
          '<span class="cell-main">' + VN_es(r.client) + '</span>', '<span class="num">' + VN_num(mine.length) + '</span>',
          '<span class="num">' + VN_inr(mine.reduce(function (a, b) { return a + b.value; }, 0)) + '</span>'] };
      }), 'No clients assigned to this Sub Vendor.') +
        VN_banner('info', 'Cross-vendor access is blocked', 'You only see the clients this Sub Vendor services for you — never another vendor’s book.'))
        : '<div class="empty">' + ic('factory') + '<div class="empty-title">No clients</div><div>No clients assigned to this Sub Vendor.</div></div>';
    } else if (tab === 2) {
      body = rows.length ? VN_dtable(['Project', 'Client', 'Qty', 'Commercial value', 'Status'], rows.map(function (r) {
        return { drill: null, cells: ['<span class="cell-main">' + VN_es(r.project) + '</span>', '<span class="cell-sub">' + VN_es(r.client) + '</span>',
          '<span class="num">' + VN_num(r.qty) + '</span>', '<span class="num">' + VN_inr(r.value) + '</span>', VN_chip(r.status, 'info')] };
      })) : '<div class="empty">' + ic('layers') + '<div class="empty-title">No projects</div><div>No projects assigned to this Sub Vendor.</div></div>';
    } else {
      body = rows.length ? VN_dtable(['Project', 'Client', 'Commercial value', 'Your margin', 'Margin value'], rows.map(function (r) {
        return { drill: null, cells: ['<span class="cell-main">' + VN_es(r.project) + '</span>', '<span class="cell-sub">' + VN_es(r.client) + '</span>',
          '<span class="num">' + VN_inr(r.value) + '</span>', '<span class="num">' + VN_num(r.margin) + '%</span>',
          '<span class="num">' + VN_inr(Math.round(r.value * r.margin / 100)) + '</span>'] };
      })) : '<div class="empty">' + ic('barChart') + '<div class="empty-title">No billing</div><div>No commercial records for this Sub Vendor.</div></div>' +
        '<div class="vn-lock" style="margin-top:16px"><div class="vn-lock-ic">' + ic('lock') + '</div><div><div style="font-weight:650">Their internal overhead costs are hidden (BR-094)</div>' +
        '<div class="cell-sub">You see the commercial value and your margin only. Their own cost structure, salaries and supplier bills are never exposed to you.</div></div></div>';
    }
    return VN_detailFrame(VN_crumbTrail(VN_state.drill || []), head + body);
  }

  function VN_detailStaff(d, tab) {
    var u = VN_find(VN_staff, d.id);
    if (!u) return VN_empty('user', 'Staff member not found', 'This staff record is no longer available.');
    var tabs = ['Profile', 'Role screens', 'Activity'];
    var act = VN_staffActivity[u.id] || [];
    var screens = String(u.screens || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    var head = VN_dhead({
      icon: 'user', name: u.name, code: u.id + ' · ' + u.role,
      chip: VN_chip(u.status, u.status === 'Active' ? 'success' : u.status === 'Invited' ? 'info' : 'danger'),
      facts: '<div class="span-6">' + VN_facts([['Staff ID', '<span class="num">' + VN_es(u.id) + '</span>'], ['Role', VN_chip(u.role, 'primary')],
        ['Work email', VN_es(u.email)], ['Phone', '<span class="num">' + VN_es(u.phone || '—') + '</span>']]) + '</div>' +
        '<div class="span-6">' + VN_facts([['Joined', VN_es(u.joined || '—')], ['Location', VN_es(u.location || '—')],
        ['Last seen', VN_es(u.lastSeen || '—')], ['MFA', VN_chip(u.mfa || '—', u.mfa === 'Enabled' ? 'success' : 'warn')]]) + '</div>',
      kpis: VN_mKpi('Role', 'shield', VN_es(u.role), 'Functional role (C54)') +
        VN_mKpi('Screens visible', 'grid', VN_num(screens.length), screens.join(' · ')) +
        VN_mKpi('Status', 'checkCircle', VN_es(u.status), 'Account state') +
        VN_mKpi('Activity entries', 'activity', VN_num(act.length), 'Recent actions')
    }, tabs, tab);
    var body = '';
    if (tab === 0) {
      body = '<div class="grid-12"><div class="span-6">' + VN_facts([['Name', VN_es(u.name)], ['Staff ID', '<span class="num">' + VN_es(u.id) + '</span>'],
        ['Work email', VN_es(u.email)], ['Phone', '<span class="num">' + VN_es(u.phone || '—') + '</span>']]) + '</div><div class="span-6">' +
        VN_facts([['Role', VN_chip(u.role, 'primary')], ['Joined', VN_es(u.joined || '—')], ['Location', VN_es(u.location || '—')],
        ['Status', VN_chip(u.status, u.status === 'Active' ? 'success' : u.status === 'Invited' ? 'info' : 'danger')]]) +
        VN_banner('info', 'Credentials never shown to you (BR-031)', 'Staff set their own password from the invite. You can enable, disable or edit their role, but never see their password.') + '</div></div>';
    } else if (tab === 1) {
      body = '<div class="card"><div class="card-head"><div class="card-title">Screens ' + VN_es(u.name) + ' can see</div><span class="card-action chip primary">' + VN_es(u.role) + '</span></div>' +
        (screens.length ? '<div class="filter-row" style="margin-bottom:14px">' + screens.map(function (x) { return '<span class="chip success"><span class="dot"></span>' + VN_es(x) + '</span>'; }).join('') + '</div>'
          : '<div class="cell-sub">No screens assigned.</div>') +
        '<div class="stat-list">' + screens.map(function (x) {
          return '<div class="stat-row"><span class="stat-label">' + VN_es(x) + '</span><span class="stat-val">' + VN_chip('Allowed', 'success') + '</span></div>';
        }).join('') + '</div>' +
        '<div style="margin-top:14px">' + VN_banner('warn', 'Role-bound access', 'Each staff member sees only their own role’s screens — never the whole console. Hidden screens are not listed here.') + '</div></div>';
    } else {
      body = act.length ? '<div class="card"><div class="timeline">' + act.map(function (a) {
        return '<div class="tl-item"><span class="tl-dot ' + (a.state === 'success' ? 'success' : a.state === 'danger' ? 'danger' : '') + '"></span>' +
          '<div class="tl-title">' + VN_es(a.t) + '</div><div class="tl-meta num">' + VN_es(a.m) + '</div></div>';
      }).join('') + '</div></div>' : '<div class="empty">' + ic('activity') + '<div class="empty-title">No activity</div><div>No recent actions recorded for this staff member.</div></div>';
    }
    return VN_detailFrame(VN_crumbTrail(VN_state.drill || []), head + body);
  }

  function VN_detailTxn(d) {
    var l = VN_find(VN_ledger, d.id);
    if (!l) return VN_empty('wallet', 'Ledger entry not found', 'This wallet entry is no longer available.');
    var t = VN_txns.filter(function (x) { return x.ledger === l.id; })[0] || null;
    var inv = t && t.note ? VN_invoices.filter(function (v) { return (t.note || '').indexOf(v.id) > -1; })[0] || null : null;
    var order = l.link ? VN_find(VN_orders, l.link) : null;
    var head = VN_dhead({
      icon: 'wallet', name: l.desc, code: l.id + ' · ' + l.when,
      chip: VN_chip(l.type, l.type === 'Credit' ? 'success' : 'danger'),
      facts: '<div class="span-6">' + VN_facts([['Entry', '<span class="num">' + VN_es(l.id) + '</span>'], ['Date', '<span class="num">' + VN_es(l.when) + '</span>'],
        ['Type', VN_chip(l.type, l.type === 'Credit' ? 'success' : 'danger')], ['Amount', '<span class="num">' + (l.type === 'Credit' ? '+' : '−') + VN_inr(l.amount) + '</span>']]) + '</div>' +
        '<div class="span-6">' + VN_facts([['Running balance', '<span class="num">' + VN_inr(l.bal) + '</span>'], ['Linked document', order ? '<span class="num">' + VN_es(order.id) + '</span>' : (inv ? '<span class="num">' + VN_es(inv.id) + '</span>' : '<em>—</em>')],
        ['Payment mode', VN_es(t ? t.mode : '—')], ['Status', t ? VN_chip(t.status, t.tone) : VN_chip('Posted', 'success')]]) + '</div>',
      kpis: VN_mKpi('Amount', 'wallet', (l.type === 'Credit' ? '+' : '−') + VN_inrShort(l.amount), l.type) +
        VN_mKpi('Running balance', 'barChart', VN_inrShort(l.bal), 'After this entry') +
        VN_mKpi('Direction', l.type === 'Credit' ? 'arrowRight' : 'download', l.type === 'Credit' ? 'Credit' : 'Debit', l.type === 'Credit' ? 'Money in' : 'Money out') +
        VN_mKpi('Status', 'checkCircle', VN_es(t ? t.status : 'Posted'), t ? VN_es(t.mode) : 'Wallet ledger')
    }, [], 0);
    var body = '<div class="grid-12"><div class="span-6"><div class="card"><div class="card-head"><div class="card-title">Transaction detail</div></div>' +
      VN_kv([['Entry ID', '<span class="num">' + VN_es(l.id) + '</span>'], ['Date / time', '<span class="num">' + VN_es(t ? t.when : l.when) + '</span>'],
      ['Description', VN_es(l.desc)], ['Mode', VN_es(t ? t.mode : 'Wallet ledger')], ['Reference', '<span class="num">' + VN_es(t ? t.ref : '—') + '</span>'],
      ['Amount', '<span class="num">' + (l.type === 'Credit' ? '+' : '−') + VN_inr(l.amount) + '</span>'],
      ['Running balance', '<span class="num">' + VN_inr(l.bal) + '</span>']]) +
      (t ? '<div class="cell-sub" style="margin-top:10px">' + VN_es(t.note) + '</div>' : '') + '</div></div>' +
      '<div class="span-6"><div class="card"><div class="card-head"><div class="card-title">Linked records</div></div>' +
      (order ? VN_kv([['Print order', '<span class="num">' + VN_es(order.id) + '</span>'], ['Client', VN_es(order.name)],
      ['Value', '<span class="num">' + VN_inr(order.amount) + '</span>'], ['Status', VN_chip(order.status, order.tone)]]) +
        '<button class="btn btn-sm btn-tonal" data-act="drill-open" data-entity="order" data-id="' + VN_es(order.id) + '" style="margin-top:12px">Open print order ' + ic('chevronRight') + '</button>'
        : inv ? VN_kv([['Invoice', '<span class="num">' + VN_es(inv.id) + '</span>'], ['Client', VN_es(inv.name)], ['Total', '<span class="num">' + VN_inr(inv.total) + '</span>'],
        ['Status', VN_chip(inv.status, inv.tone)]]) : '<div class="cell-sub">No invoice or print order linked to this entry.</div>') +
      (l.link && !order && VN_find(VN_orders, l.link) ? '' : '') + '</div></div></div>' +
      '<div class="card" style="margin-top:20px"><div class="card-head"><div class="card-title">Wallet running balance trail</div></div>' +
      VN_dtable(['Entry', 'Date', 'Description', 'Type', 'Amount', 'Balance'], VN_ledger.map(function (x) {
        return { drill: { entity: 'txn', id: x.id }, cells: ['<span class="cell-main num">' + VN_es(x.id) + '</span>', '<span class="cell-sub num">' + VN_es(x.when) + '</span>',
          '<span>' + VN_es(VN_brief(x.desc, 46)) + '</span>', VN_chip(x.type, x.type === 'Credit' ? 'success' : 'danger'),
          '<span class="num">' + (x.type === 'Credit' ? '+' : '−') + VN_inr(x.amount) + '</span>', '<span class="num">' + VN_inr(x.bal) + '</span>'] };
      })) + '</div>';
    return VN_detailFrame(VN_crumbTrail(VN_state.drill || []), head + body);
  }

  /* ---- Online portal order detail (3-stream intake) ---- */
  function VN_detailOnline(d, tab) {
    var o = VN_find(VN_onlineOrders, d.id);
    if (!o) return VN_empty('globe', 'Online order not found', 'This portal order is no longer available.');
    var tabs = ['Overview', 'Items', 'Customer', 'Payment', 'Fulfilment & dispatch', 'Timeline'];
    var lines = VN_onlineLines[o.id] || [{ d: o.items, qty: o.qty, rate: Math.round(o.amount / Math.max(o.qty, 1)), amt: o.amount }];
    var icon = o.stream === 'Retail' ? 'globe' : o.stream === 'Vendor' ? 'factory' : 'school';
    var paidPct = o.amount ? Math.round((o.pay === 'Paid' ? o.amount : o.pay === 'Part paid' ? Math.round(o.amount * 0.5) : o.pay === 'Pending' ? 0 : o.pay === 'Refunded' ? 0 : 0) / o.amount * 100) : 0;
    var paidAmt = Math.round(o.amount * paidPct / 100), ptGate = VN_gateStatus(o.amount, paidAmt), ptSplit = VN_paySplit(o.amount, paidAmt);
    var head = VN_dhead({
      icon: icon, name: o.id + ' · ' + o.customer, code: o.stream + ' portal order · ' + o.date,
      chip: VN_srcBadge(o.stream) + ' ' + VN_chip(o.fulfil, o.fulfilTone),
      facts: '<div class="span-6">' + VN_facts([['Order ref', '<span class="num">' + VN_es(o.ref) + '</span>'], ['Source', VN_srcBadge(o.stream)],
        ['Customer', VN_es(o.customer)], ['Customer type', VN_es(o.custType)]]) + '</div>' +
        '<div class="span-6">' + VN_facts([['Product', VN_es(o.items)], ['Quantity', '<span class="num">' + VN_num(o.qty) + '</span>'],
        ['Order amount', '<span class="num">' + VN_inr(o.amount) + '</span>'], ['Placed on', VN_es(o.date)]]) + '</div>',
      kpis: VN_mKpi('Order value', 'wallet', VN_inrShort(o.amount), o.stream + ' stream') +
        VN_mKpi('Quantity', 'copy', VN_num(o.qty), o.items) +
        VN_mKpi('Payment', 'creditCard', o.pay, o.method) +
        VN_mKpi('Fulfilment', 'truck', o.fulfil, o.fulfilTone === 'success' ? 'Completed' : 'In progress')
    }, tabs, tab);
    var body = '';
    if (tab === 0) {
      body = '<div class="grid-12"><div class="span-6">' + VN_facts([['Order ref', '<span class="num">' + VN_es(o.ref) + '</span>'],
        ['Stream', VN_srcBadge(o.stream)], ['Customer', VN_es(o.customer)], ['Date', VN_es(o.date)]]) +
        VN_banner('info', 'Received via your online portal', 'This order came through your storefront (' + VN_es(VN_ME.name) + '), not the ID-card Print Orders workflow.') + '</div>' +
        '<div class="span-6">' + VN_facts([['Product', VN_es(o.items)], ['Quantity', '<span class="num">' + VN_num(o.qty) + '</span>'],
        ['Amount', '<span class="num">' + VN_inr(o.amount) + '</span>'], ['Payment', VN_chip(o.pay, o.payTone)]]) +
        VN_banner('warn', 'Portal intake, not a Print Order (PO-*)', 'Online portal orders are tracked separately from ID-card print orders. Dispatch still uses the shared fulfilment chain.') + '</div></div>';
    } else if (tab === 1) {
      body = VN_dtable(['Line item', 'Qty', 'Rate', 'Amount'], lines.map(function (l) {
        return { drill: null, cells: ['<span class="cell-main">' + VN_es(l.d) + '</span>', '<span class="num">' + VN_num(l.qty) + '</span>',
          '<span class="num">' + VN_inr(l.rate) + '</span>', '<span class="num">' + VN_inr(l.amt) + '</span>'] };
      }), 'No line items recorded for this order.') +
        '<div class="card" style="margin-top:16px">' + VN_kv([['Subtotal', '<span class="num">' + VN_inr(lines.reduce(function (a, b) { return a + b.amt; }, 0)) + '</span>'],
        ['GST @ 18%', '<span class="num">' + VN_inr(Math.round(o.amount * 0.18)) + '</span>'], ['Order total', '<span class="num">' + VN_inr(o.amount) + '</span>']]) + '</div>';
    } else if (tab === 2) {
      body = '<div class="grid-12"><div class="span-6">' + VN_facts([['Customer', VN_es(o.customer)], ['Type', VN_es(o.custType)],
        ['City', VN_es(o.city || '—')], ['Channel', o.stream === 'Retail' ? 'Public web portal' : o.stream === 'Vendor' ? 'Vendor-to-vendor (B2B)' : 'Own school-client']]) + '</div>' +
        '<div class="span-6">' + VN_facts([['Orders by this customer', '<span class="num">' + VN_num(VN_onlineOrders.filter(function (x) { return x.customer === o.customer; }).length) + '</span>'],
        ['Customer ref', '<span class="num">' + VN_es(o.txn) + '</span>'], ['Billing', VN_es(o.custType === 'School' ? 'School invoicing' : o.custType === 'Retail customer' ? 'Digital receipt' : 'B2B invoice')]]) + '</div></div>';
    } else if (tab === 3) {
      body = '<div class="grid-12"><div class="span-6">' + VN_facts([['Payment status', VN_chip(o.pay, o.payTone)], ['Method', VN_es(o.method)],
        ['Txn / ref', '<span class="num">' + VN_es(o.txn) + '</span>'], ['Amount', '<span class="num">' + VN_inr(o.amount) + '</span>']]) + '</div>' +
        '<div class="span-6">' + VN_kv([['Order amount', '<span class="num">' + VN_inr(o.amount) + '</span>'],
        ['Terms (C82)', VN_num(ptSplit.advPct) + '% advance / ' + VN_num(ptSplit.balPct) + '% balance'],
        ['Advance (' + VN_num(ptSplit.advPct) + '%)', '<span class="num">' + VN_inr(ptSplit.advance) + '</span>'],
        ['Balance (' + VN_num(ptSplit.balPct) + '%)', '<span class="num">' + VN_inr(ptSplit.balance) + '</span>'],
        ['Paid', '<span class="num">' + VN_inr(paidAmt) + '</span>'],
        ['Outstanding', '<span class="num">' + VN_inr(ptSplit.outstanding) + '</span>'],
        ['Payment gate', VN_chip(ptGate.text, ptGate.tone)]]) +
        '<div style="margin-top:14px">' + VN_banner(ptGate.tone, 'Payment gate (C82)', ptGate.note) + '</div></div></div>';
    } else if (tab === 4) {
      body = '<div class="grid-12"><div class="span-6">' + VN_facts([['Fulfilment status', VN_chip(o.fulfil, o.fulfilTone)],
        ['Dispatch mode', o.stream === 'Retail' ? 'Courier · customer address' : o.stream === 'Vendor' ? 'B2B courier / pickup' : 'Deliver to school / pickup'],
        ['Date', VN_es(o.date)]]) + '</div>' +
        '<div class="span-6"><div class="card"><div class="card-head"><div class="card-title">Tracking</div></div>' +
        '<div class="timeline"><div class="tl-item"><span class="tl-dot success"></span><div class="tl-title">Order received</div><div class="tl-meta">' + VN_es(o.date) + ' · ' + VN_es(o.stream) + ' stream</div></div>' +
        '<div class="tl-item"><span class="tl-dot ' + (o.pay === 'Paid' ? 'success' : 'warn') + '"></span><div class="tl-title">' + (o.pay === 'Paid' ? 'Payment received' : o.pay === 'Part paid' ? 'Part payment received' : 'Payment ' + VN_es(o.pay.toLowerCase())) + '</div><div class="tl-meta">' + VN_es(o.method) + '</div></div>' +
        '<div class="tl-item"><span class="tl-dot ' + (o.fulfilTone === 'success' ? 'success' : o.fulfilTone === 'danger' ? 'danger' : 'warn') + '"></span><div class="tl-title">' + VN_es(o.fulfil) + '</div><div class="tl-meta">Fulfilment & dispatch</div></div></div></div></div></div>';
    } else {
      var timeline = [
        { t: 'Order placed on portal', m: o.date + ' · ' + o.stream + ' stream', tone: 'success' },
        { t: o.pay === 'Paid' ? 'Payment received' : o.pay === 'Part paid' ? 'Part payment received' : o.pay === 'Refunded' ? 'Refund issued' : o.pay === 'Unpaid' ? 'Payment pending' : 'Payment processing', m: o.method + ' · ' + (o.txn || '—'), tone: o.pay === 'Paid' ? 'success' : o.pay === 'Unpaid' ? 'warn' : '' },
        { t: o.fulfil === 'Delivered' ? 'Delivered' : o.fulfil === 'Dispatched' ? 'Dispatched to customer' : o.fulfil === 'Cancelled' ? 'Order cancelled' : 'Fulfilment: ' + o.fulfil, m: o.date, tone: o.fulfil === 'Delivered' ? 'success' : o.fulfil === 'Cancelled' ? 'danger' : o.fulfilTone }
      ];
      body = '<div class="card"><div class="timeline">' + timeline.map(function (s) {
        return '<div class="tl-item"><span class="tl-dot ' + s.tone + '"></span><div class="tl-title">' + VN_es(s.t) + '</div><div class="tl-meta num">' + VN_es(s.m) + '</div></div>';
      }).join('') + '</div></div>';
    }
    return VN_detailFrame(VN_crumbTrail(VN_state.drill || []), head + body);
  }

  /* =================== Blueprint v2 §9.2 / §9.3 / §9.4 ===================
     Today board · My Vendor Profile · Vendor priority model.
     Additive: new screens + mock data only, no existing rule changed. */
  var VN_TODAY = [
    { school: 'Kendriya Vidyalaya', code: 'SCH-PUN-0421', scope: 'own', item: 'Confirm payment eligibility & release PO-3311', type: 'Order', due: 'Today 18:00', state: 'due', act: 'view-order', id: 'PO-3311' },
    { school: 'Kendriya Vidyalaya', code: 'SCH-PUN-0421', scope: 'own', item: 'Proof v2 rework overdue — name spelling on 12 cards', type: 'Proof', due: 'Was due 20 Nov', state: 'delayed', act: 'proj-open', id: 'P-5002' },
    { school: 'Delhi Public School', code: 'SCH-BLR-0733', scope: 'own', item: 'Import B-3306 — fix 28 rejected rows', type: 'Data', due: 'Today', state: 'due', act: 'proj-open', id: 'PRJ-2201' },
    { school: 'St. Anne’s High School', code: 'SCH-HYD-0188', scope: 'sub', sub: 'mID1009 Balaji Laminators', item: 'Class 6 photo capture — 180 of 240 captured', type: 'Field', due: 'Today', state: 'due', act: 'proj-open', id: 'P-5005' },
    { school: 'St. Anne’s High School', code: 'SCH-HYD-0188', scope: 'sub', sub: 'mID1009 Balaji Laminators', item: 'Field task overdue — Class 7 revisit', type: 'Field', due: 'Was due 22 Nov', state: 'delayed', act: 'proj-open', id: 'P-5005' },
    { school: 'Atomic Energy Central School', code: 'SCH-MUM-0612', scope: 'sub', sub: 'mID1009 Balaji Laminators', item: 'Proof awaiting school approval 6 days', type: 'Proof', due: 'Was due 19 Nov', state: 'delayed', act: 'proj-open', id: 'P-5009' },
    { school: 'Chinmaya Vidyalaya', code: 'SCH-CHE-0256', scope: 'own', item: 'Dispatch pending — 320 cards packed', type: 'Dispatch', due: 'Today', state: 'due', act: 'view-order', id: 'PO-3321' }
  ];
  function VN_todayCounts() {
    var c = { due: 0, delayed: 0, sub: 0, all: VN_TODAY.length };
    VN_TODAY.forEach(function (t) {
      if (t.state === 'delayed') c.delayed++; else c.due++;
      if (t.scope === 'sub') c.sub++;
    });
    return c;
  }
  function VN_screenToday() {
    var c = VN_todayCounts();
    var f = VN_state.todayFilter || 'all';
    var items = VN_TODAY.filter(function (t) {
      if (f === 'due') return t.state === 'due';
      if (f === 'delayed') return t.state === 'delayed';
      if (f === 'sub') return t.scope === 'sub';
      return true;
    });
    var chips = [['all', 'All (' + c.all + ')'], ['due', 'Due today (' + c.due + ')'], ['delayed', 'Delayed (' + c.delayed + ')'], ['sub', 'Sub Vendor scope (' + c.sub + ')']]
      .map(function (p) {
        return '<button class="chip' + (f === p[0] ? ' primary' : '') + '" data-act="today-filter" data-f="' + p[0] + '" aria-pressed="' + (f === p[0]) + '">' + VN_es(p[1]) + '</button>';
      }).join(' ');
    var groups = {}, order = [];
    items.forEach(function (t) { var k = t.code; if (!groups[k]) { groups[k] = []; order.push(k); } groups[k].push(t); });
    var body = order.map(function (k) {
      var g = groups[k], head = g[0];
      var rows = g.map(function (t) {
        return '<tr><td><div class="cell-main">' + VN_es(t.item) + '</div><div class="cell-sub">' + VN_es(t.type) + ' · ' + (t.scope === 'sub' ? 'Sub Vendor ' + VN_es(t.sub) : 'Own scope') + '</div></td>' +
          '<td>' + VN_chip(t.state === 'delayed' ? 'Delayed' : 'Due today', t.state === 'delayed' ? 'danger' : 'warn') + '</td>' +
          '<td class="cell-sub">' + VN_es(t.due) + '</td>' +
          '<td><div class="row-actions"><button class="btn btn-sm btn-tonal" data-act="' + VN_es(t.act) + '" data-id="' + VN_es(t.id) + '">Open</button>' +
          (t.scope === 'sub' ? '<button class="btn btn-sm btn-outline" data-act="nudge-sub" data-school="' + VN_es(head.school) + '" data-sub="' + VN_es(t.sub) + '">' + ic('send') + 'Nudge Sub Vendor</button>' : '') + '</div></td></tr>';
      }).join('');
      return '<div class="card" style="margin-bottom:16px"><div class="card-head"><div class="card-title">' + VN_es(head.school) + '</div>' +
        '<span class="card-action chip">' + VN_es(head.code) + '</span></div>' +
        '<div class="table-wrap"><table class="data">' + VN_th('Item', 'SLA', 'Due', 'Actions') + '<tbody>' + rows + '</tbody></table></div></div>';
    }).join('');
    return VN_pageHead('Today board', 'SLA due today / delayed across own and Sub Vendor scope, grouped by school (§9.2). Nudge a Sub Vendor to unblock their item.',
        '<span class="chip warn">' + VN_num(c.due) + ' due today</span> <span class="chip danger">' + VN_num(c.delayed) + ' delayed</span>') +
      VN_filterBanner() +
      '<div class="filter-row" style="margin-bottom:16px">' + chips + '</div>' +
      (body || VN_empty('checkCircle', 'Nothing due', 'No items match this filter.'));
  }

  /* ---- My Vendor Profile (§9.2): read view + request-update + documents ---- */
  var VN_PROFILE_DOCS = [
    { n: 'GST registration certificate', exp: '2028-03-31', state: 'Valid', tone: 'success' },
    { n: 'Shop & Establishment licence', exp: '2027-01-15', state: 'Valid', tone: 'success' },
    { n: 'MSME / Udyam certificate', exp: '2026-12-05', state: 'Expiring soon', tone: 'warn' },
    { n: 'Trade licence (Pune)', exp: '2026-11-20', state: 'Expired', tone: 'danger' }
  ];
  var VN_PROFILE_REQS = [
    { id: 'PUR-4412', field: 'GSTIN', from: '27AABCU9603R1ZM', to: '27AABCU9603R1ZN', status: 'Approved', by: 'Super Admin', note: 'Check digit corrected', date: '18 Nov 2026' },
    { id: 'PUR-4398', field: 'Legal name', from: 'Shree Balaji Print', to: 'Shree Balaji Print Solutions', status: 'Approved', by: 'Super Admin', note: 'Matches PAN record', date: '02 Nov 2026' }
  ];
  function VN_screenProfile() {
    var me = VN_ME;
    var docs = VN_PROFILE_DOCS.map(function (d) {
      return '<tr><td><div class="cell-main">' + VN_es(d.n) + '</div></td><td class="num">' + VN_es(d.exp) + '</td>' +
        '<td>' + VN_chip(d.state, d.tone) + '</td>' +
        '<td><div class="row-actions"><button class="btn btn-sm btn-outline" data-act="doc-upload">' + ic('upload') + 'Replace</button></div></td></tr>';
    }).join('');
    var hist = (VN_state.profReqHistory || []).concat(VN_PROFILE_REQS);
    var histRows = hist.map(function (r) {
      return '<tr><td><div class="cell-main">' + VN_es(r.id) + '</div><div class="cell-sub">' + VN_es(r.field) + ' · ' + VN_es(r.date) + '</div></td>' +
        '<td class="cell-sub num">' + VN_es(r.from) + '</td><td class="cell-sub num">' + VN_es(r.to) + '</td>' +
        '<td>' + VN_chip(r.status, r.status === 'Approved' ? 'success' : r.status === 'Rejected' ? 'danger' : 'warn') + '</td>' +
        '<td class="cell-sub">' + VN_es(r.by) + (r.note ? ' · ' + VN_es(r.note) : '') + '</td>' +
        '<td><div class="row-actions">' + (r.status === 'Pending' ? '<button class="btn btn-sm btn-tonal" data-act="prof-track" data-id="' + VN_es(r.id) + '">Track</button>' +
          '<button class="btn btn-sm btn-outline" data-act="prof-withdraw" data-id="' + VN_es(r.id) + '">Withdraw</button>' : '<button class="btn btn-sm btn-tonal" data-act="prof-track" data-id="' + VN_es(r.id) + '">Track</button>') + '</div></td></tr>';
    }).join('');
    var suspended = me.status === 'Suspended';
    return VN_pageHead('My Vendor Profile', 'Business details are read-only here. Changes to legal name, PAN or GSTIN go through a Profile update request approved by Super Admin (§9.2).',
        '<button class="btn btn-primary" data-act="open-prof-req">' + ic('edit') + 'Request update</button>') +
      (suspended ? VN_banner('danger', 'Account suspended', 'This vendor is suspended — new assignments and orders are blocked until Super Admin reinstates it.') : '') +
      '<div class="grid-12" style="margin-top:20px">' +
      '<div class="card span-7"><div class="card-head"><div class="card-title">Business details</div><span class="card-action chip ' + (suspended ? 'danger' : 'success') + '">' + VN_es(me.status || 'Active') + '</span></div>' +
      '<dl class="kv">' +
      '<dt>Vendor code</dt><dd class="num">' + VN_es(me.code) + ' <span class="cell-sub">(read-only, issued by Super Admin)</span></dd>' +
      '<dt>Legal name</dt><dd>' + VN_es(me.name) + '</dd>' +
      '<dt>Trade name</dt><dd>' + VN_es(me.name) + '</dd>' +
      '<dt>PAN</dt><dd class="num">AABCU9603R</dd>' +
      '<dt>GSTIN</dt><dd class="num">27AABCU9603R1ZM</dd>' +
      '<dt>Service city</dt><dd>' + VN_es(me.city) + '</dd>' +
      '<dt>Service area</dt><dd>Maharashtra · Pune, Pimpri-Chinchwad, Nagpur</dd>' +
      '<dt>Primary contact</dt><dd>Owner · +91 98220 10008</dd>' +
      '</dl></div>' +
      '<div class="card span-5"><div class="card-head"><div class="card-title">Account status</div></div>' +
      '<dl class="kv">' +
      '<dt>Status</dt><dd>' + VN_chip(me.status || 'Active', suspended ? 'danger' : 'success') + '</dd>' +
      '<dt>Onboarding</dt><dd>Approved by Super Admin</dd>' +
      '<dt>MFA</dt><dd>Mandatory on web + mobile (C73)</dd>' +
      '</dl>' +
      VN_banner('info', 'If this account is suspended', 'A suspended vendor cannot receive new assignments or orders. In-flight work is listed for Super Admin before suspension.') +
      '</div>' +
      '<div class="card"><div class="card-head"><div class="card-title">Documents</div><span class="card-action chip warn">1 expired · 1 expiring soon</span></div>' +
      '<div class="table-wrap"><table class="data">' + VN_th('Document', 'Expiry', 'State', 'Actions') + '<tbody>' + docs + '</tbody></table></div></div>' +
      '<div class="card"><div class="card-head"><div class="card-title">Profile update requests</div><span class="card-action chip">History</span></div>' +
      '<div class="table-wrap"><table class="data">' + VN_th('Request', 'From', 'To', 'Status', 'Reviewer', 'Actions') + '<tbody>' + histRows + '</tbody></table></div></div>' +
      '</div>';
  }

  /* ---- Vendor priority model (§9.4): High/Normal/Low + numeric rank ---- */
  var VN_PRIORITY_JOBS = [
    { job: 'JOB-7741', order: 'PO-3311', project: 'P-5002 · Kendriya Vidyalaya', qty: 1840, priority: 'High', rank: 1, reason: 'School function on 30 Nov', by: 'You', when: '24 Nov 2026' },
    { job: 'JOB-7744', order: 'PO-3317', project: 'mID1009 · Atomic Energy Central', qty: 3120, priority: 'High', rank: 2, reason: 'Contractual 10-day SLA', by: 'You', when: '23 Nov 2026' },
    { job: 'JOB-7748', order: 'PO-3321', project: 'P-5001 · Delhi Public School', qty: 2360, priority: 'Normal', rank: 1, reason: '', by: 'You', when: '22 Nov 2026' },
    { job: 'JOB-7750', order: 'PO-3325', project: 'mID1009 · St. Anne’s', qty: 1240, priority: 'Normal', rank: 2, reason: '', by: 'You', when: '21 Nov 2026' },
    { job: 'JOB-7753', order: 'PO-3330', project: 'P-5009 · Chinmaya Vidyalaya', qty: 1120, priority: 'Low', rank: 1, reason: 'Awaiting proof approval', by: 'You', when: '20 Nov 2026' }
  ];
  var VN_PRIORITY_AUDIT = [];
  function VN_screenPriority() {
    var rows = VN_PRIORITY_JOBS.map(function (j, i) {
      var tone = j.priority === 'High' ? 'danger' : j.priority === 'Normal' ? 'warn' : '';
      return '<tr data-drill="order:' + VN_es(j.order) + '" tabindex="0"><td><div class="cell-main">' + VN_es(j.job) + '</div><div class="cell-sub num">' + VN_es(j.order) + '</div></td>' +
        '<td class="cell-sub">' + VN_es(j.project) + '</td><td class="num">' + VN_num(j.qty) + '</td>' +
        '<td>' + VN_chip(j.priority, tone) + '</td><td class="num">' + VN_num(j.rank) + '</td>' +
        '<td class="cell-sub">' + (j.reason ? VN_es(j.reason) : '—') + '</td>' +
        '<td><div class="row-actions"><button class="btn btn-sm btn-primary" data-act="open-priority" data-i="' + i + '">' + ic('target') + 'Set priority</button>' +
        '<span class="row-chev">' + ic('chevronRight') + '</span></div></td></tr>';
    }).join('');
    var audit = VN_PRIORITY_AUDIT.slice().reverse().map(function (a) {
      return '<div class="tl-item"><span class="tl-dot"></span><div class="tl-title">' + VN_es(a.job) + ' → ' + VN_es(a.priority) + ' (rank ' + VN_num(a.rank) + ')</div>' +
        '<div class="tl-meta">Was ' + VN_es(a.was) + ' · by ' + VN_es(a.by) + ' · ' + VN_es(a.when) + (a.reason ? ' · ' + VN_es(a.reason) : '') + '</div></div>';
    }).join('');
    return VN_pageHead('Production priority', 'Vendor-set priority (High / Normal / Low plus numeric rank) per job (§9.4). A reason is required on every change and is audited.',
        '<span class="chip primary">Set by Main Vendor</span>') +
      '<div class="grid-12" style="margin-top:20px">' +
      '<div class="card"><div class="card-head"><div class="card-title">Production jobs</div><span class="card-action chip">' + VN_num(VN_PRIORITY_JOBS.length) + ' jobs</span></div>' +
      '<div class="table-wrap"><table class="data">' + VN_th('Job', 'Project', 'Qty', 'Priority', 'Rank', 'Reason on file', 'Actions') + '<tbody>' + rows + '</tbody></table></div></div>' +
      '<div class="card"><div class="card-head"><div class="card-title">Priority change audit</div></div>' +
      (audit ? '<div class="timeline">' + audit + '</div>' : '<div class="empty">' + ic('history') + '<div class="empty-title">No changes this session</div><div>Priority changes you make appear here with before / after values.</div></div>') +
      '<div style="margin-top:14px">' + VN_banner('info', 'Who sees priority', 'The Production Manager sees the vendor-set priority as READ-ONLY and plans the schedule around it. Super Admin sees it view-only. Only the Main Vendor sets it.') + '</div>' +
      '</div></div>';
  }
  function VN_openPriority(i) {
    var j = VN_PRIORITY_JOBS[Number(i)]; if (!j) return;
    var body = document.getElementById('vnPriorityBody'); if (!body) return;
    body.innerHTML =
      VN_banner('warn', 'Reason required', 'Every priority change needs a reason and is written to the audit trail with before / after values (§9.8).') +
      '<dl class="kv" style="margin-top:14px"><dt>Job</dt><dd>' + VN_es(j.job) + ' · ' + VN_es(j.order) + '</dd>' +
      '<dt>Project</dt><dd>' + VN_es(j.project) + '</dd><dt>Current priority</dt><dd>' + VN_es(j.priority) + ' (rank ' + VN_num(j.rank) + ')</dd></dl>' +
      '<div class="form-row" style="margin-top:12px"><div class="field"><label>Priority</label><select id="vnPrLevel">' +
      ['High', 'Normal', 'Low'].map(function (p) { return '<option' + (p === j.priority ? ' selected' : '') + '>' + p + '</option>'; }).join('') +
      '</select></div><div class="field"><label>Rank among same priority</label><input id="vnPrRank" class="num" value="' + VN_num(j.rank) + '"></div></div>' +
      '<div class="field"><label>Reason for change</label><textarea id="vnPrReason" placeholder="Why this job is being re-prioritised"></textarea></div>';
    body.setAttribute('data-job', String(i));
    window.W_openModal('vnModalPriority');
  }
  function VN_savePriority() {
    var body = document.getElementById('vnPriorityBody'); if (!body) return;
    var i = Number(body.getAttribute('data-job')); var j = VN_PRIORITY_JOBS[i]; if (!j) return;
    var lvl = (document.getElementById('vnPrLevel') || {}).value || j.priority;
    var rank = Number((document.getElementById('vnPrRank') || {}).value) || j.rank;
    var reason = ((document.getElementById('vnPrReason') || {}).value || '').trim();
    if (!reason) { window.W_toast('A reason is required to change priority'); return; }
    VN_PRIORITY_AUDIT.push({ job: j.job, was: j.priority + ' (rank ' + j.rank + ')', priority: lvl, rank: rank, reason: reason, by: 'You', when: 'Just now' });
    j.priority = lvl; j.rank = rank; j.reason = reason; j.when = 'Just now';
    window.W_closeModal('vnModalPriority');
    window.W_toast('Priority set to ' + lvl + ' (rank ' + rank + ') · audited · PM sees it read-only');
    VN_render();
  }

  /* Profile update request (§9.2) — legal name / PAN / GSTIN need approval. */
  function VN_openProfReq() {
    var body = document.getElementById('vnProfReqBody'); if (!body) return;
    body.innerHTML =
      VN_banner('info', 'Approved by Super Admin', 'Business details are read-only. A change to legal name, PAN or GSTIN is raised here and approved by Super Admin before it takes effect.') +
      '<div class="field" style="margin-top:12px"><label>Field to change</label><select id="vnPrqField">' +
      ['Legal name', 'Trade name', 'PAN', 'GSTIN', 'Service area', 'Primary contact'].map(function (f) { return '<option>' + f + '</option>'; }).join('') +
      '</select></div>' +
      '<div class="field"><label>Current value</label><input value="Shree Balaji Print Solutions" readonly class="num"></div>' +
      '<div class="field"><label>Requested value</label><input id="vnPrqTo" placeholder="New value"></div>' +
      '<div class="field"><label>Reason</label><textarea id="vnPrqReason" placeholder="Why this change is needed"></textarea></div>' +
      '<div class="hint">Supporting document (GST certificate / PAN) should be uploaded in Documents so Super Admin can verify.</div>';
    window.W_openModal('vnModalProfReq');
  }
  function VN_sendProfReq() {
    var to = ((document.getElementById('vnPrqTo') || {}).value || '').trim();
    var field = (document.getElementById('vnPrqField') || {}).value || 'Legal name';
    if (!to) { window.W_toast('Enter the requested value'); return; }
    var rid = 'PUR-' + (4420 + (VN_state.profReqHistory || []).length);
    VN_state.profReqHistory = (VN_state.profReqHistory || []);
    VN_state.profReqHistory.unshift({ id: rid, field: field, from: 'Shree Balaji Print Solutions', to: to, status: 'Pending', by: 'Super Admin (pending)', note: 'Awaiting review', date: '25 Nov 2026' });
    window.W_closeModal('vnModalProfReq');
    window.W_toast('Profile update request ' + rid + ' submitted · Super Admin approval pending');
    VN_render();
  }

  /* ---- C77 withdrawal request (settlement ledger) ---- */
  function VN_openWithdraw(id) {
    var body = document.getElementById('vnWdBody');
    if (!body) return;
    var net = VN_settleNet();
    var ctx = { kind: 'Vendor settlement', max: net, prefill: '', dest: 'HDFC Bank · ··3456 · Shree Balaji Print Solutions' };
    if (id) {
      var s = VN_find(VN_subs, id);
      if (s) {
        ctx.kind = 'Sub Vendor payout';
        ctx.max = Math.min(s.outstanding || 0, net);
        ctx.prefill = s.outstanding || 0;
        ctx.dest = 'SBI · ··2210 · ' + s.name;
      }
    }
    body.setAttribute('data-kind', ctx.kind);
    body.setAttribute('data-max', String(ctx.max));
    body.innerHTML =
      VN_banner('info', ctx.kind + ' · C77', 'The request is created as “Requested” and moves to “Pending approval” until a Super Admin decides. Only verified, eligible funds are payable.') +
      '<dl class="kv" style="margin-top:14px"><dt>Period</dt><dd>' + VN_es(VN_SETTLE.periodLabel) + ' (open)</dd>' +
      '<dt>Net payable</dt><dd class="num">' + VN_inr(net) + '</dd>' +
      '<dt>Minimum payout threshold</dt><dd class="num">' + VN_inr(VN_SETTLE.threshold) + '</dd></dl>' +
      '<div class="form-row" style="margin-top:12px">' +
      '<div class="field"><label>Amount to withdraw</label><input id="vnWdAmt" class="num" type="number" value="' + VN_num(ctx.prefill) + '" min="' + VN_SETTLE.threshold + '" max="' + net + '" placeholder="' + VN_inr(VN_SETTLE.threshold) + ' – ' + VN_inr(net) + '"></div>' +
      '<div class="field"><label>Destination account</label><select id="vnWdDest">' +
      ['HDFC Bank · ··3456 · Shree Balaji Print Solutions', 'ICICI · ··9087 · Shree Balaji Print Solutions', ctx.dest].filter(function (v, i, a) { return a.indexOf(v) === i; }).map(function (v) {
        return '<option' + (v === ctx.dest ? ' selected' : '') + '>' + VN_es(v) + '</option>';
      }).join('') + '</select></div></div>' +
      '<div class="field"><label>Reference / note (optional)</label><input id="vnWdNote" placeholder="e.g. November settlement"></div>' +
      '<div class="cell-sub" id="vnWdHint" style="margin-top:6px;color:var(--danger);min-height:16px"></div>';
    window.W_openModal('vnModalWithdraw');
  }
  function VN_submitWithdraw() {
    var body = document.getElementById('vnWdBody');
    if (!body) return;
    var amt = Number((document.getElementById('vnWdAmt') || {}).value);
    var dest = ((document.getElementById('vnWdDest') || {}).value || '').trim();
    var note = ((document.getElementById('vnWdNote') || {}).value || '').trim();
    var net = Number(body.getAttribute('data-max'));
    if (!(net > 0)) net = VN_settleNet();
    var kind = body.getAttribute('data-kind') || 'Vendor settlement';
    var err = document.getElementById('vnWdHint');
    if (!(amt > 0)) { if (err) err.textContent = 'Enter an amount greater than zero.'; return; }
    if (amt < VN_SETTLE.threshold) { if (err) err.textContent = 'Amount must be at least the minimum payout threshold (' + VN_inr(VN_SETTLE.threshold) + ').'; return; }
    if (amt > net) { if (err) err.textContent = 'Amount exceeds the verified eligible funds (' + VN_inr(net) + ').'; return; }
    if (!dest) { if (err) err.textContent = 'Choose a destination account.'; return; }
    VN_withdrawals.unshift({ id: 'WD-' + VN_wdSeq++, when: 'Just now', amount: amt, to: dest + (note ? ' · ' + note : ''), status: 'Requested', tone: 'warn', kind: kind, period: VN_SETTLE.period });
    window.W_closeModal('vnModalWithdraw');
    window.W_toast('Withdrawal requested · ' + VN_inr(amt) + ' · status Requested → pending Super Admin approval (C77)');
    VN_render();
  }
  /* Withdraw a PENDING profile update request before Super Admin review (§9.2). */
  function VN_withdrawProfReq(id) {
    var hit = null;
    (VN_state.profReqHistory || []).concat(VN_PROFILE_REQS).forEach(function (r) { if (String(r.id) === String(id)) hit = r; });
    if (hit && hit.status === 'Pending') { hit.status = 'Withdrawn'; hit.by = 'You'; hit.note = 'Withdrawn before review'; }
    window.W_toast('Profile update request ' + (id || '') + ' withdrawn before review · audited');
    VN_render();
  }

  /* =====================================================================
     Blueprint v2.1 gap-fill — Field Ops, Students & Photos, Delivery,
     Support, Reports, Settings, Audit + dialogs (Sub Vendor invite/scope,
     FE assign, school message/reassign, project create, ticket create).
     Additive mock-data screens. No existing rule changed.
     ===================================================================== */
  var VN_FIELD_FES = [
    { id: 'FE-1101', name: 'Sunil Pawar', mobile: '+91 98220 44101', status: 'Active', workload: 'Class 6-A · KV Pune', tasks: 3, captured: 420, target: 480, lastSync: '25 Nov 09:40', syncOk: true, failed: 0, perf: { perDay: 180, reject: '2.1%', avgTime: '38 min', revisit: '4%' } },
    { id: 'FE-1102', name: 'Meena Joshi', mobile: '+91 98220 44102', status: 'Active', workload: 'Class 6-B · DPS Pune', tasks: 2, captured: 230, target: 230, lastSync: '23 Nov 18:12', syncOk: false, failed: 0, perf: { perDay: 152, reject: '1.6%', avgTime: '45 min', revisit: '2%' } },
    { id: 'FE-1103', name: 'Ravi Kumar', mobile: '+91 98220 44103', status: 'Active', workload: 'Class 7-A · KV Pune', tasks: 2, captured: 140, target: 210, lastSync: '25 Nov 08:55', syncOk: true, failed: 2, perf: { perDay: 118, reject: '5.4%', avgTime: '52 min', revisit: '11%' } },
    { id: 'FE-1104', name: 'Farida Khan', mobile: '+91 98220 44104', status: 'Invited', workload: '— (invite pending)', tasks: 0, captured: 0, target: 0, lastSync: '—', syncOk: true, failed: 0, perf: { perDay: 0, reject: '—', avgTime: '—', revisit: '—' } }
  ];
  var VN_FIELD_TASKS = [
    { id: 'FT-501', project: 'P-5001', school: 'Delhi Public School', cls: 'Class 6-A', assigned: 'Sunil Pawar', qty: 240, captured: 180, incomplete: 60, due: '26 Nov', overdue: false, alerts: [] },
    { id: 'FT-502', project: 'P-5001', school: 'Delhi Public School', cls: 'Class 6-B', assigned: 'Meena Joshi', qty: 230, captured: 230, incomplete: 0, due: '26 Nov', overdue: false, alerts: ['unsynced'] },
    { id: 'FT-503', project: 'P-5002', school: 'Kendriya Vidyalaya', cls: 'Class 7-A', assigned: 'Ravi Kumar', qty: 210, captured: 140, incomplete: 70, due: '24 Nov', overdue: true, alerts: ['overdue', 'failed-upload'] },
    { id: 'FT-504', project: 'P-5005', school: 'St. Anne’s High School', cls: 'Class 6-A', assigned: '— (unassigned)', qty: 180, captured: 180, incomplete: 0, due: 'Today', overdue: false, alerts: [] },
    { id: 'FT-505', project: 'P-5005', school: 'St. Anne’s High School', cls: 'Class 6-B', assigned: 'Sunil Pawar', qty: 180, captured: 96, incomplete: 84, due: '27 Nov', overdue: false, alerts: [] }
  ];
  /* =====================================================================
     Student ID-card production workflow (shared ref §2–§8).
     Each student now carries: stage (0-6 current card stage), skip[]
     (stages not required — PRS §5.2), parentName (allowed for Main Vendor,
     PRS §4/C28 — NO phone/address/DOB), profilePct (data-field completeness,
     SEPARATE from print-readiness), print{} dispatch info, events[] as an
     APPEND-ONLY newest-first history (label + when + by-role + note?).
     Demo data only — no real PII.
     ===================================================================== */
  var VN_CARD_STAGES = [
    { id: 'ready', label: 'Ready / Not Sent', actor: 'School' },
    { id: 'sent', label: 'Sent for Print', actor: 'School' },
    { id: 'printing', label: 'Printing Started', actor: 'Production Manager' },
    { id: 'done', label: 'Printing Done', actor: 'Production Manager' },
    { id: 'transit', label: 'Packed & In Transit', actor: 'PM / dispatch' },
    { id: 'delivered', label: 'Delivered by Vendor', actor: 'Vendor' },
    { id: 'received', label: 'Received at School', actor: 'Principal / school' }
  ];
  var VN_STUDENTS = [
    { adm: 'KV-2401', name: 'Aarav Sharma', cls: 'Class 6-A', sec: 'A', roll: 12, photo: 'Captured', proof: 'Print-ready', status: 'Print-ready', tone: 'success', stage: 2, parentName: 'Rakesh Sharma', profilePct: 100, print: { order: 'PO-3311', batch: 'BCH-2026-88431', printer: 'Line 2 · Balaji Press', courier: 'Balaji Courier Hub', eta: 'ETA 26 Nov' }, events: [
      { label: 'Printing started', when: '27 Nov 2026 · 10:30 AM', by: 'Production Manager', note: 'Batch BCH-2026-88431 · on the line' },
      { label: 'Sent for print', when: '27 Nov 2026 · 09:05 AM', by: 'School' },
      { label: 'Proof approved', when: '26 Nov 2026 · 04:12 PM', by: 'Principal' },
      { label: 'Photo captured', when: '25 Nov 2026 · 11:20 AM', by: 'Field Executive', note: 'AI QC passed · 98% confidence' }
    ] },
    { adm: 'KV-2402', name: 'Diya Patel', cls: 'Class 6-A', sec: 'A', roll: 13, photo: 'Needs recapture', proof: '—', status: 'Correction requested', tone: 'warn', stage: 0, parentName: 'Priya Patel', profilePct: 60, events: [
      { label: 'Recapture requested', when: '24 Nov 2026 · 05:40 PM', by: 'AI QC', note: 'Photo blurry / eyes closed' },
      { label: 'Data imported', when: '23 Nov 2026 · 10:15 AM', by: 'Data Clerk' }
    ] },
    { adm: 'KV-2403', name: 'Ishaan Verma', cls: 'Class 6-A', sec: 'A', roll: 14, photo: 'Failed (AI)', proof: '—', status: 'AI needs review', tone: 'danger', stage: 0, parentName: 'Anil Verma', profilePct: 55, events: [
      { label: 'AI QC flagged photo', when: '23 Nov 2026 · 02:30 PM', by: 'AI QC', note: 'Low light / blur — needs review' },
      { label: 'Data imported', when: '23 Nov 2026 · 10:15 AM', by: 'Data Clerk' }
    ] },
    { adm: 'KV-2404', name: 'Myra Singh', cls: 'Class 6-A', sec: 'A', roll: 15, photo: 'Captured', proof: 'Ready', status: 'Print-ready', tone: 'success', stage: 1, parentName: 'Sunita Singh', profilePct: 100, events: [
      { label: 'Sent for print', when: '26 Nov 2026 · 03:50 PM', by: 'School' },
      { label: 'Proof approved', when: '26 Nov 2026 · 11:10 AM', by: 'Principal' },
      { label: 'Photo captured', when: '25 Nov 2026 · 09:45 AM', by: 'Field Executive', note: 'AI QC passed · 99% confidence' }
    ] },
    { adm: 'KV-2405', name: 'Vivaan Gupta', cls: 'Class 6-A', sec: 'A', roll: 16, photo: 'Captured', proof: 'In queue', status: 'In review', tone: 'info', stage: 0, parentName: 'Manoj Gupta', profilePct: 90, events: [
      { label: 'Proof generated · in queue', when: '26 Nov 2026 · 06:20 PM', by: 'Designer' },
      { label: 'Photo captured', when: '25 Nov 2026 · 01:05 PM', by: 'Field Executive', note: 'AI QC passed · 96% confidence' }
    ] },
    { adm: 'KV-2406', name: 'Ananya Iyer', cls: 'Class 6-B', sec: 'B', roll: 21, photo: 'Captured', proof: 'Ready', status: 'Delivered', tone: 'success', stage: 5, skip: [4], parentName: 'Karthik Iyer', profilePct: 100, print: { order: 'PO-3321', batch: 'BCH-2026-88412', printer: 'Line 1 · Balaji Press', courier: 'Direct school pick-up', eta: 'Delivered 22 Nov' }, events: [
      { label: 'Delivered by vendor', when: '22 Nov 2026 · 04:30 PM', by: 'Vendor', note: 'Handed over at school office · 240 cards' },
      { label: 'Printing done', when: '21 Nov 2026 · 06:10 PM', by: 'Production Manager' },
      { label: 'Printing started', when: '21 Nov 2026 · 09:00 AM', by: 'Production Manager' },
      { label: 'Sent for print', when: '20 Nov 2026 · 04:45 PM', by: 'School' },
      { label: 'Proof approved', when: '19 Nov 2026 · 12:30 PM', by: 'Principal' }
    ] },
    { adm: 'KV-2407', name: 'Kabir Khan', cls: 'Class 6-B', sec: 'A', roll: 8, photo: 'Captured', proof: 'Ready', status: 'Received at school', tone: 'success', stage: 6, parentName: 'Imran Khan', profilePct: 100, print: { order: 'PO-3317', batch: 'BCH-2026-88412', printer: 'Line 1 · Balaji Press', courier: 'BlueDart', eta: 'Received 22 Nov' }, events: [
      { label: 'Received at school', when: '22 Nov 2026 · 05:10 PM', by: 'Principal', note: 'Confirmed in school app (C26) — not settable from this console' },
      { label: 'Delivered by vendor', when: '22 Nov 2026 · 02:20 PM', by: 'Vendor' },
      { label: 'Printing done', when: '21 Nov 2026 · 05:50 PM', by: 'Production Manager' },
      { label: 'Sent for print', when: '19 Nov 2026 · 10:30 AM', by: 'School' }
    ] }
  ];
  var VN_STUDENT_QUEUES = {
    recapture: [{ adm: 'KV-2402', name: 'Diya Patel', reason: 'Photo blurry / eyes closed', raised: '24 Nov', by: 'AI QC' }],
    corrections: [{ adm: 'KV-2403', name: 'Ishaan Verma', reason: 'Name spelling mismatch', raised: '23 Nov', by: 'Teacher', state: 'Open' }],
    softDeleted: [{ adm: 'KV-2399', name: 'Reyansh Jain', reason: 'Duplicate entry', deleted: '21 Nov', by: 'You' }]
  };

  /* ---- Student ID-card journey helpers (ref §2–§6) ---- */
  function VN_stageTone(i) {
    if (i <= 1) return 'info';
    if (i <= 3) return 'primary';
    if (i === 4) return 'warn';
    return 'success';
  }
  function VN_stageLabel(i) { return (VN_CARD_STAGES[i] || {}).label || String(i); }
  /* Students are keyed by admission no (adm), not id — VN_find() keys on .id. */
  function VN_findStudent(adm) {
    for (var i = 0; i < VN_STUDENTS.length; i++) {
      if (String(VN_STUDENTS[i].adm) === String(adm)) return VN_STUDENTS[i];
    }
    return null;
  }
  /* 7-stage card stepper: done=success check, current=accent ring,
     skipped=dashed muted, pending=muted. Vertical <820px (ref §6). */
  function VN_cardStepper(cur, skip) {
    skip = skip || [];
    function st(i) {
      if (skip.indexOf(i) > -1) return 'skipped';
      if (i < cur) return 'done';
      if (i === cur) return 'current';
      return '';
    }
    function mark(i, k) {
      if (k === 'done') return ic('check');
      if (k === 'skipped') return ic('slash');
      return (i + 1);
    }
    function sub(k) {
      if (k === 'done') return 'Done';
      if (k === 'current') return 'In progress';
      if (k === 'skipped') return 'Skipped';
      return 'Pending';
    }
    var html = VN_CARD_STAGES.map(function (s, i) {
      var k = st(i);
      return '<div class="vn-card-step ' + k + '"><div class="vn-card-dot">' + mark(i, k) + '</div>' +
        '<div><div class="vn-card-label">' + VN_es(s.label) + '</div>' +
        '<div class="vn-card-sub">' + VN_es(sub(k)) + ' · ' + VN_es(s.actor) + '</div></div></div>';
    }).join('');
    return '<div class="vn-card-stepper" role="list" aria-label="Card production journey (7 stages)">' + html + '</div>';
  }
  function VN_cardJourney(s) {
    var st = s.stage || 0;
    var skip = s.skip || [];
    var print = s.print || null;
    var events = s.events || [];
    var pct = Math.max(0, Math.min(100, Number(s.profilePct) || 0));
    var pctTone = pct >= 100 ? 'success' : pct >= 70 ? '' : 'warn';
    /* PRS §4: Main Vendor sees parent NAME only — phone/address/DOB are never
       present on the record and never rendered. */
    var profileFields = [
      ['Student', VN_es(s.name)],
      ['Admission No', '<span class="num">' + VN_es(s.adm) + '</span>'],
      ['Class / Sec', VN_es(s.cls + ' / ' + s.sec)],
      ['Roll No', '<span class="num">' + VN_num(s.roll) + '</span>'],
      ['Photo', VN_chip(s.photo, s.photo === 'Captured' ? 'success' : s.photo === 'Needs recapture' ? 'warn' : 'danger')],
      ['Proof', VN_es(s.proof)],
      ['Parent / guardian', VN_es(s.parentName || '—')]
    ];
    var printRows = print
      ? [['Print order', '<span class="num">' + VN_es(print.order) + '</span>'], ['Batch', '<span class="num">' + VN_es(print.batch) + '</span>'], ['Printer', VN_es(print.printer)], ['Courier', VN_es(print.courier)], ['Status / ETA', VN_es(print.eta)]]
      : [['Status', 'Not yet in production'], ['Print order', '—'], ['Batch', '—'], ['Courier', '—']];
    function dotTone(by) {
      if (by === 'Vendor') return 'success';
      if (by === 'Principal' || by === 'School') return 'warn';
      if (by === 'AI QC') return 'danger';
      return '';
    }
    var timeline = events.length
      ? '<div class="timeline">' + events.map(function (e) {
          return '<div class="tl-item"><span class="tl-dot ' + dotTone(e.by) + '"></span>' +
            '<div class="tl-title">' + VN_es(e.label) + '</div>' +
            '<div class="tl-meta num">' + VN_es(e.when) + ' · by ' + VN_es(e.by) + '</div>' +
            (e.note ? '<div class="tl-body">' + VN_es(e.note) + '</div>' : '') + '</div>';
        }).join('') + '</div>'
      : '<div class="empty">' + ic('history') + '<div class="empty-title">No events yet</div><div>No journey events recorded for this student.</div></div>';
    return '<div class="vn-stack">' +
      '<div class="card"><div class="card-head"><div class="card-title">Current card stage — 7-stage journey</div>' +
        '<span class="card-action chip ' + VN_stageTone(st) + '">' + VN_es(VN_stageLabel(st)) + '</span></div>' +
        VN_cardStepper(st, skip) +
        (skip.length ? '<div class="cell-sub" style="margin-top:10px">Skipped stage(s) shown dashed — not required for this card (PRS §5.2).</div>' : '') +
        '<div style="margin-top:10px">' + VN_banner('info', 'Delivered ≠ complete', 'The journey completes only at “Received at School”, which the school confirms in the school app — never from this console.') + '</div>' +
        '<div style="margin-top:8px">' + VN_banner('warn', 'Sent for Print ≠ Printing Started', 'These are two separate events; a card cannot be “printing” until the Production Manager starts the print.') + '</div>' +
      '</div>' +
      '<div class="card"><div class="card-head"><div class="card-title">Profile — data fields (scope-filtered)</div>' +
        '<span class="card-action"><span class="vn-prof"><span class="progress ' + pctTone + '"><span style="width:' + pct + '%"></span></span><span class="cell-sub num">' + pct + '%</span></span></span></div>' +
        VN_kv(profileFields) +
        '<div class="cell-sub" style="margin-top:10px">' + ic('lock') + ' Parent phone, parent address and student DOB are not granted to the Main Vendor (PRS C28) — withheld server-side, never rendered.</div>' +
        '<div class="cell-sub" style="margin-top:6px">Profile completeness (%) counts data fields only. Print-readiness additionally requires proof approved.</div>' +
      '</div>' +
      '<div class="card"><div class="card-head"><div class="card-title">Print & dispatch</div>' +
        '<span class="card-action chip">' + (print ? 'dispatched' : 'not dispatched') + '</span></div>' +
        VN_kv(printRows) +
      '</div>' +
      '<div class="card"><div class="card-head"><div class="card-title">Event history</div>' +
        '<span class="card-action chip">' + VN_num(events.length) + ' events · newest first</span></div>' +
        timeline +
      '</div>' +
    '</div>';
  }
  var VN_DELIVERY_BATCHES = [
    { id: 'BCH-2026-88431', order: 'PO-3321', client: 'Jawahar Navodaya Vidyalaya', qty: 2360, packed: 2360, status: 'Dispatched', tone: 'info', courier: 'Balaji Courier Hub', eta: '26 Nov', when: '25 Nov', partial: false, confirmed: false },
    { id: 'BCH-2026-88430', order: 'PO-3311', client: 'Kendriya Vidyalaya', qty: 1840, packed: 1200, status: 'Partial', tone: 'warn', courier: '—', eta: '27 Nov', when: '24 Nov', partial: true, confirmed: false },
    { id: 'BCH-2026-88412', order: 'PO-3317', client: 'Atomic Energy Central School', qty: 3120, packed: 3120, status: 'Delivered', tone: 'success', courier: 'BlueDart', eta: 'Delivered 22 Nov', when: '22 Nov', partial: false, confirmed: true }
  ];
  var VN_DELIVERY_EXCEPTIONS = [
    { id: 'EX-112', batch: 'BCH-2026-88430', issue: '120 cards short vs packing slip', qty: 120, status: 'Open', tone: 'danger', raised: '24 Nov', sev: 'High' },
    { id: 'EX-110', batch: 'BCH-2026-88412', issue: '2 boxes damaged in transit', qty: 40, status: 'Resolved', tone: 'success', raised: '22 Nov', sev: 'Medium' }
  ];
  var VN_TICKETS = [
    { id: 'CMP-448', subject: 'Lanyard colour mismatch', cat: 'Quality', requester: 'Delhi Public School Pune', linked: 'C-2214 · DPS Pune', prio: 'High', status: 'Open', owner: 'Support Team · You', sla: '6h left', slaTone: 'warn', age: '4d', updated: '25 Nov', esc: false, pTone: 'danger' },
    { id: 'CMP-446', subject: 'Reprint invoice query', cat: 'Billing', requester: 'Kendriya Vidyalaya', linked: 'INV-8842', prio: 'Medium', status: 'Pending user', owner: 'You', sla: 'Paused', slaTone: 'info', age: '2d', updated: '24 Nov', esc: false, pTone: 'warn' },
    { id: 'CMP-444', subject: 'Duplicate card set delivered', cat: 'Delivery', requester: 'Sujal Foods', linked: 'PO-3321', prio: 'High', status: 'Escalated', owner: 'Super Admin', sla: 'Overdue', slaTone: 'danger', age: '6d', updated: '23 Nov', esc: true, pTone: 'danger' },
    { id: 'CMP-441', subject: 'Proof correction request', cat: 'Design', requester: 'Atomic Energy Central School', linked: 'P-5009', prio: 'Medium', status: 'In progress', owner: 'Farida K.', sla: '2d left', slaTone: 'success', age: '3d', updated: '25 Nov', esc: false, pTone: 'warn' },
    { id: 'CMP-439', subject: 'School contact update', cat: 'Onboarding', requester: 'New Era English Medium School', linked: 'C-2209', prio: 'Low', status: 'Resolved', owner: 'You', sla: 'Closed', slaTone: 'success', age: '9d', updated: '20 Nov', esc: false, pTone: '' }
  ];
  var VN_TICKET_THREAD = {
    'CMP-448': [
      { who: 'Delhi Public School Pune', role: 'Principal', text: 'The delivered lanyards are a different colour from the approved sample.', when: '21 Nov 10:12', internal: false },
      { who: 'You', role: 'Main Vendor', text: 'Acknowledged — checking the production batch ticket for this order.', when: '21 Nov 11:03', internal: false },
      { who: 'You', role: 'Main Vendor', text: 'Batch B-4412 used a different ribbon supplier. Raising a reprint quote for the affected 320 lanyards.', when: '23 Nov 15:41', internal: true },
      { who: 'Support Team · You', role: 'Support', text: 'Reprint estimate prepared — awaiting school confirmation on cost split.', when: '24 Nov 09:22', internal: false }
    ],
    'CMP-446': [
      { who: 'Kendriya Vidyalaya', role: 'Accounts', text: 'Please share the GST breakdown for invoice INV-8842.', when: '24 Nov 12:05', internal: false },
      { who: 'You', role: 'Main Vendor', text: 'GST @18% = ₹25,920. Invoice copy attached.', when: '24 Nov 12:40', internal: false }
    ]
  };
  var VN_TICKET_AUDIT = {
    'CMP-448': [
      { when: '21 Nov 10:12', who: 'Principal · DPS Pune', act: 'Ticket created', detail: 'Category Quality · priority High' },
      { when: '21 Nov 11:03', who: 'You', act: 'Assigned to Support Team', detail: 'Owner → Support Team · You' },
      { when: '23 Nov 15:41', who: 'You', act: 'Internal note added', detail: 'Not customer-visible' },
      { when: '24 Nov 09:22', who: 'You', act: 'Status → Open', detail: 'SLA clock resumed' }
    ],
    'CMP-444': [
      { when: '23 Nov 09:15', who: 'You', act: 'Escalated', detail: 'Reason: unresolved 5 days · target Super Admin' }
    ]
  };
  var VN_REPORTS = [
    { id: 'RPT-SCH', name: 'School / project performance', icon: 'school', desc: 'Progress, proof cycle, orders per school & project', cat: 'Business', tone: 'info' },
    { id: 'RPT-COLL', name: 'Collection report', icon: 'database', desc: 'Capture rate, rejections, revisit rate by class', cat: 'Field', tone: 'warn' },
    { id: 'RPT-PHOTO', name: 'Photo / data completion', icon: 'camera', desc: '% complete, incomplete records, AI queue status', cat: 'Field', tone: 'info' },
    { id: 'RPT-ORD', name: 'Orders / production', icon: 'printer', desc: 'Order value, production stages, priority mix', cat: 'Production', tone: 'warn' },
    { id: 'RPT-DEL', name: 'Delivery report', icon: 'truck', desc: 'Dispatched, partial, exceptions, ETA adherence', cat: 'Delivery', tone: 'info' },
    { id: 'RPT-SUB', name: 'Sub Vendor performance', icon: 'factory', desc: 'SLA, margin, volume per Sub Vendor', cat: 'Business', tone: 'warn' },
    { id: 'RPT-FE', name: 'Field staff performance', icon: 'users', desc: 'Per-day captured, rejected %, avg time, revisit', cat: 'Field', tone: 'info' },
    { id: 'RPT-SLA', name: 'SLA report', icon: 'clock', desc: 'Due, delayed, breached SLA by category', cat: 'QA', tone: 'danger' },
    { id: 'RPT-FIN', name: 'Finance report', icon: 'wallet', desc: 'Invoiced, collected, outstanding, GST summary', cat: 'Finance', tone: 'info' }
  ];
  var VN_SETTINGS_USERS = [
    { id: 'U-701', name: 'Rajesh More', role: 'Production Manager', status: 'Active', email: 'rajesh@balajiprints.in', last: '25 Nov' },
    { id: 'U-702', name: 'Kavita Rane', role: 'Accountant', status: 'Active', email: 'kavita@balajiprints.in', last: '24 Nov' },
    { id: 'U-703', name: 'Suresh Kadam', role: 'Field Supervisor', status: 'Invited', email: 'suresh@balajiprints.in', last: '—' }
  ];
  var VN_AUDIT_LOG = [
    { when: '25 Nov 09:38', who: 'You (Main Vendor)', act: 'Released print order PO-3311 to production', rec: 'PO-3311', detail: 'Verified → Released', tone: 'info' },
    { when: '24 Nov 16:20', who: 'You', act: 'Approved refund R-776', rec: 'R-776', detail: '₹1,800 · within limits', tone: 'success' },
    { when: '23 Nov 11:05', who: 'You', act: 'Invited Sub Vendor mID1011', rec: 'mID1011', detail: 'Invite sent · email unique', tone: '' },
    { when: '22 Nov 10:22', who: 'U-613 Designer', act: 'Bound template Classic Blue v3 to 9 fields', rec: 'T-11', detail: 'Version immutable', tone: '' },
    { when: '21 Nov 17:44', who: 'U-613', act: 'Sent proof v2 · PRJ-2201', rec: 'PRJ-2201', detail: 'Proof Rework → Proof Sent', tone: 'warn' },
    { when: '20 Nov 09:05', who: 'You', act: 'Wallet top-up ₹1,50,000', rec: 'WL-7730', detail: 'Operating account → wallet', tone: 'success' }
  ];
  var VN_SUB_SCOPE = {
    'mID1009': { schools: ['Atomic Energy Central School', 'Delhi Public School Pune', 'Jawahar Navodaya Vidyalaya'], projects: ['P-5005', 'PRJ-2201', 'P-5009'] },
    'mID1010': { schools: ['Kendriya Vidyalaya', 'Chinmaya Vidyalaya'], projects: ['P-5002', 'P-5010'] }
  };
  var VN_dlgCtx = { kind: '', id: '' };

  /* ---- locked affordance (above Main Vendor authority) ---- */
  function VN_lockedBtn(label, title) {
    return '<button class="btn btn-sm btn-outline disabled" disabled title="' + VN_es(title || 'Super Admin only') + '">' + ic('lock') + VN_es(label) + '<span class="vn-lock-tag">Super Admin only</span></button>';
  }
  function VN_lockedChip(label) {
    return '<span class="chip danger" title="Super Admin only">' + ic('lock') + VN_es(label) + ' · Super Admin only</span>';
  }
  function VN_dlgOpen(title, sub, body, foot, kind, id) {
    VN_dlgCtx = { kind: kind || '', id: id || '' };
    var t = document.getElementById('vnDlgTitle'), s = document.getElementById('vnDlgSub');
    if (t) t.textContent = title;
    if (s) s.textContent = sub || '';
    var b = document.getElementById('vnDlgBody'); if (b) b.innerHTML = body;
    var f = document.getElementById('vnDlgFoot'); if (f) f.innerHTML = foot;
    window.W_openModal('vnModalDlg');
  }
  function VN_dlgClose() { window.W_closeModal('vnModalDlg'); }
  function VN_dlgFoot(cancel, okAct, okLabel, okIcon) {
    return '<button class="btn btn-text" data-act="dlg-cancel">' + VN_es(cancel || 'Cancel') + '</button>' +
      '<button class="btn btn-primary" data-act="' + VN_es(okAct) + '">' + (okIcon ? ic(okIcon) : '') + VN_es(okLabel || 'Save') + '</button>';
  }

  /* ---- dialogs ---- */
  function VN_dlgInviteSv() {
    var schools = VN_clients.map(function (c) { return '<option value="' + VN_es(c.id) + '">' + VN_es(c.name) + '</option>'; }).join('');
    VN_dlgOpen('Invite a Sub Vendor', 'Workflow 19.6 · invite → review → accept → assign scope',
      VN_banner('info', 'Invitation by email', 'The Sub Vendor gets an email invite. On acceptance they complete profile + documents, then you assign their authorised scope.') +
      '<div class="form-row" style="margin-top:12px"><div class="field"><label>Business name</label><input id="vnSvName" placeholder="2–120 chars, required" maxlength="120"></div>' +
      '<div class="field"><label>Contact name</label><input id="vnSvContact" placeholder="e.g. R. Deshmukh"></div></div>' +
      '<div class="form-row"><div class="field"><label>Mobile</label><input class="num" placeholder="+91 98xxx xxxxx"></div>' +
      '<div class="field"><label>Work email</label><input type="email" placeholder="must be unique" id="vnSvEmail"></div></div>' +
      '<div class="field"><label>Service area</label><select multiple size="3"><option>Maharashtra · Pune</option><option>Maharashtra · Nagpur</option><option>Telangana · Hyderabad</option><option>Karnataka · Bengaluru</option></select><div class="hint">Multi-select, informational.</div></div>' +
      '<div class="field"><label>Initial scope — schools / projects to assign on acceptance</label><select id="vnSvScope" multiple size="2">' + schools + '</select></div>' +
      '<div class="field"><label>Message (included in the invitation)</label><textarea id="vnSvMsg" placeholder="Welcome note…"></textarea></div>',
      VN_dlgFoot('Cancel', 'invite-sv-send', 'Send invite', 'send'), 'invite-sv');
  }
  function VN_dlgScope(id) {
    var s = VN_find(VN_subs, id) || { id: id, name: id };
    var cur = VN_SUB_SCOPE[s.id] || { schools: [], projects: [] };
    var schoolOpts = VN_clients.map(function (c) {
      var on = cur.schools.indexOf(c.name) > -1;
      return '<label style="display:flex;gap:8px;align-items:center;margin-bottom:6px"><input type="checkbox" class="vn-scope-school" value="' + VN_es(c.name) + '"' + (on ? ' checked' : '') + ' style="width:18px;height:18px"> ' + VN_es(c.name) + '</label>';
    }).join('');
    VN_dlgOpen('Assign authorised schools / projects', 'Two-pane picker · available vs assigned · BR-005 view-only oversight',
      VN_banner('info', 'Scope assignment', 'Assign the schools and projects this Sub Vendor may work on. Unassigned schools are hidden from them on next request. Data stays intact.') +
      '<div class="grid-12" style="margin-top:12px"><div class="span-6"><div class="card-sub" style="margin-bottom:8px">Schools / clients</div>' + schoolOpts + '</div>' +
      '<div class="span-6"><div class="card-sub" style="margin-bottom:8px">Assigned projects</div>' +
      (cur.projects.length ? cur.projects.map(function (p) { return '<div class="vn-scope-pill">' + VN_es(p) + ' <span class="chip success" style="height:22px;padding:0 8px">assigned</span></div>'; }).join('') : '<div class="cell-sub">No projects assigned yet.</div>') +
      '<div class="cell-sub" style="margin-top:8px">Removing a project lists in-flight work first and requires a reason.</div></div></div>',
      VN_dlgFoot('Cancel', 'scope-save', 'Save scope', 'check'), 'scope', id);
  }
  function VN_dlgScopeRemove(id) {
    var s = VN_find(VN_subs, id) || { id: id, name: id };
    var cur = VN_SUB_SCOPE[s.id] || { schools: [], projects: [] };
    VN_dlgOpen('Remove an authorised school / project', 'Reason required · lists in-flight work · data stays with school & Main Vendor',
      VN_banner('warn', 'In-flight work listed first', 'Any task, order or collection still open under this scope must be reassigned before the scope is removed. The Sub Vendor will not see the school on their next request.') +
      '<dl class="kv" style="margin-top:12px"><dt>Sub Vendor</dt><dd>' + VN_es(s.name) + '</dd>' +
      '<dt>Currently assigned</dt><dd>' + VN_es(cur.schools.join(', ') || '—') + '</dd></dl>' +
      '<div class="field"><label>Remove school / project</label><select><option>' + VN_es(cur.schools[0] || 'Delhi Public School Pune') + '</option>' + cur.schools.slice(1).map(function (x) { return '<option>' + VN_es(x) + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label>Reason (audited)</label><textarea placeholder="Why this scope is being removed"></textarea></div>',
      VN_dlgFoot('Cancel', 'scope-remove-send', 'Remove scope', 'trash'), 'scope-remove', id);
  }
  function VN_dlgAssignFe() {
    var feOpts = VN_FIELD_FES.map(function (f) { return '<option value="' + VN_es(f.id) + '">' + VN_es(f.name) + ' · ' + VN_es(f.status) + '</option>'; }).join('');
    var taskOpts = VN_FIELD_TASKS.map(function (t) {
      return '<label style="display:flex;gap:8px;align-items:center;margin-bottom:6px"><input type="checkbox" class="vn-fe-task" value="' + VN_es(t.id) + '" checked style="width:18px;height:18px"> ' + VN_es(t.school + ' · ' + t.cls + ' (' + VN_num(t.qty) + ' cards)') + '</label>';
    }).join('');
    VN_dlgOpen('Assign Field Executive', 'Typeahead of active mobile users of this vendor only · tasks within assigned scope',
      '<div class="field"><label>Field Executive (typeahead)</label><input id="vnFePick" list="vnFeList" placeholder="Type to search active mobile users…"><datalist id="vnFeList">' + feOpts + '</datalist></div>' +
      '<div class="field"><label>School / project / class tasks</label>' + taskOpts + '</div>' +
      '<div class="form-row"><div class="field"><label>Due date</label><input type="date" class="num" value="2026-11-28" id="vnFeDue"></div>' +
      '<div class="field"><label>Note (visible on the mobile task)</label><input placeholder="e.g. Capture front-of-card only"></div></div>',
      VN_dlgFoot('Cancel', 'fe-assign-send', 'Assign task', 'userCheck'), 'fe-assign');
  }
  function VN_dlgMsg(id) {
    var c = VN_find(VN_clients, id) || { id: id, name: id };
    VN_dlgOpen('Message ' + VN_es(c.name), 'Client-visible communication · delivered via in-app + email',
      '<div class="field"><label>To</label><input value="' + VN_es(c.name) + '" readonly></div>' +
      '<div class="field"><label>Subject</label><input value="Update on your ID card project" id="vnMsgSubj"></div>' +
      '<div class="field"><label>Message</label><textarea placeholder="Write the client-visible message…" id="vnMsgBody"></textarea></div>' +
      '<div class="field"><label>Internal note (not sent to the client)</label><textarea placeholder="Only visible to your team" id="vnMsgNote"></textarea></div>',
      VN_dlgFoot('Cancel', 'msg-send', 'Send message', 'send'), 'msg', id);
  }
  function VN_dlgReassign(id) {
    var c = VN_find(VN_clients, id) || { id: id, name: id };
    VN_dlgOpen('Request school reassignment', 'To Super Admin · reason required · scope isolation preserved',
      VN_banner('warn', 'Super Admin approves', 'You request a transfer of this school to another Main Vendor. Until approved it stays in your scope. Reason is audited.') +
      '<dl class="kv" style="margin-top:12px"><dt>School</dt><dd>' + VN_es(c.name) + ' · ' + VN_es(c.id) + '</dd>' +
      '<dt>Target vendor</dt><dd><select><option>Select target Main Vendor</option><option>mID2001 · Apex Print House</option><option>mID3001 · Vivid Cards Co.</option></select></dd></dl>' +
      '<div class="field"><label>Reason</label><textarea placeholder="Why is this school being reassigned?"></textarea></div>',
      VN_dlgFoot('Cancel', 'reassign-send', 'Submit request', 'send'), 'reassign', id);
  }
  function VN_dlgProjCreate() {
    var clOpts = VN_clients.map(function (c) { return '<option value="' + VN_es(c.id) + '">' + VN_es(c.name) + ' · ' + VN_es(c.id) + '</option>'; }).join('');
    VN_dlgOpen('Create a project', 'F3 wizard · authorised creation · one project per client engagement',
      '<div class="field"><label>School / client</label><select>' + clOpts + '</select></div>' +
      '<div class="field"><label>Project name</label><input placeholder="e.g. Annual ID cards 2026-27"></div>' +
      '<div class="form-row"><div class="field"><label>Academic year</label><select><option>2026-27</option><option>2025-26</option></select></div>' +
      '<div class="field"><label>Group</label><select><option>Class 6-A</option><option>All classes</option><option>Staff</option></select></div></div>' +
      '<div class="form-row"><div class="field"><label>Products / scope</label><select multiple size="2"><option>ID card (standard)</option><option>Lanyard</option><option>Name plate</option></select></div>' +
      '<div class="field"><label>Card quantity</label><input class="num" value="1000"></div></div>' +
      '<div class="field"><label>Notes</label><textarea placeholder="Optional"></textarea></div>',
      VN_dlgFoot('Cancel', 'proj-create-send', 'Create project', 'plus'), 'proj-create');
  }
  function VN_dlgTicket(prefill) {
    var clOpts = VN_clients.map(function (c) { return '<option value="' + VN_es(c.id) + '">' + VN_es(c.name) + '</option>'; }).join('');
    VN_dlgOpen('Create a support ticket', 'Form F14 · linked records auto-filled when raised from a record',
      '<div class="form-row"><div class="field"><label>Category</label><select><option>Quality</option><option>Billing</option><option>Delivery</option><option>Design</option><option>Onboarding</option></select></div>' +
      '<div class="field"><label>Priority</label><select><option>High</option><option>Medium</option><option>Low</option></select></div></div>' +
      '<div class="field"><label>Subject</label><input placeholder="Short summary of the issue" value="' + VN_es(prefill || '') + '"></div>' +
      '<div class="field"><label>Linked school / client</label><select>' + clOpts + '</select></div>' +
      '<div class="field"><label>Describe the issue</label><textarea placeholder="What happened, when, impact…"></textarea></div>',
      VN_dlgFoot('Save draft', 'ticket-create-send', 'Submit ticket', 'send'), 'ticket-create');
  }
  function VN_dlgUser() {
    VN_dlgOpen('Add a vendor user', 'PM, Field Executive or accounts staff · sees only their role’s screens',
      '<div class="form-row"><div class="field"><label>Full name</label><input placeholder="e.g. Rajesh More"></div>' +
      '<div class="field"><label>Functional role</label><select><option>Production Manager</option><option>Field Executive</option><option>Accountant</option><option>Designer</option><option>Data Clerk</option></select></div></div>' +
      '<div class="field"><label>Work email</label><input type="email" placeholder="name@balajiprints.in"></div>' +
      '<div class="field"><label>Role permissions (template)</label><select><option>Default · role-based</option><option>Restricted · view-only</option><option>Custom</option></select><div class="hint">Edited within the limits Super Admin has set.</div></div>',
      VN_dlgFoot('Cancel', 'user-save', 'Add & invite', 'userPlus'), 'user');
  }

  /* ---- screens ---- */
  function VN_screenField() {
    var feRows = VN_FIELD_FES.map(function (f) {
      var alert = '';
      if (!f.syncOk) alert += '<span class="chip warn" title="No sync >24h">' + ic('cloud') + ' unsynced</span> ';
      if (f.failed > 0) alert += '<span class="chip danger" title="Repeated failed uploads">' + ic('alert') + ' failed uploads</span>';
      return '<tr data-drill="fe:' + VN_es(f.id) + '" tabindex="0"><td><div class="cell-main">' + VN_es(f.name) + '</div><div class="cell-sub num">' + VN_es(f.id) + ' · ' + VN_es(f.mobile) + '</div></td>' +
        '<td>' + VN_chip(f.status, f.status === 'Active' ? 'success' : 'info') + '</td>' +
        '<td class="cell-sub">' + VN_es(f.workload) + '</td><td class="num">' + VN_num(f.tasks) + '</td>' +
        '<td class="num">' + VN_num(f.captured) + ' / ' + VN_num(f.target) + '</td>' +
        '<td class="cell-sub num">' + VN_es(f.lastSync) + '</td><td>' + (alert || '—') + '</td>' +
        '<td><div class="row-actions"><button class="btn btn-sm btn-tonal" data-act="fe-assign">' + ic('userCheck') + 'Assign</button>' +
        (f.status === 'Active' ? '<button class="btn btn-sm btn-outline" data-act="fe-deactivate" data-id="' + VN_es(f.id) + '">Deactivate</button>' : '') +
        '<span class="row-chev">' + ic('chevronRight') + '</span></div></td></tr>';
    }).join('');
    var taskRows = VN_FIELD_TASKS.map(function (t) {
      var pct = t.qty ? Math.round(t.captured / t.qty * 100) : 0;
      var alerts = '';
      if (t.overdue) alerts += '<span class="chip danger">' + ic('alert') + ' overdue</span>';
      if (t.alerts.indexOf('unsynced') > -1) alerts += '<span class="chip warn">' + ic('cloud') + ' unsynced</span>';
      if (t.alerts.indexOf('failed-upload') > -1) alerts += '<span class="chip warn">' + ic('upload') + ' failed</span>';
      return '<tr data-drill="task:' + VN_es(t.id) + '" tabindex="0"><td><div class="cell-main">' + VN_es(t.school + ' · ' + t.cls) + '</div><div class="cell-sub num">' + VN_es(t.id) + ' · ' + VN_es(t.project) + '</div></td>' +
        '<td class="cell-sub">' + VN_es(t.assigned) + '</td><td class="num">' + VN_num(t.qty) + '</td>' +
        '<td class="num">' + VN_num(t.captured) + ' / ' + VN_num(t.incomplete) + ' left</td>' +
        '<td><div class="progress ' + (pct >= 100 ? 'success' : pct < 60 ? 'warn' : '') + '"><span style="width:' + pct + '%"></span></div></td>' +
        '<td class="cell-sub num">' + VN_es(t.due) + '</td><td>' + (alerts || '—') + '</td>' +
        '<td><div class="row-actions"><button class="btn btn-sm btn-outline" data-act="fe-reassign" data-id="' + VN_es(t.id) + '">Reassign</button>' +
        '<button class="btn btn-sm btn-text" data-act="nudge-fe" data-id="' + VN_es(t.id) + '">' + ic('send') + 'Nudge</button>' +
        '<span class="row-chev">' + ic('chevronRight') + '</span></div></td></tr>';
    }).join('');
    return VN_pageHead('Field Operations', 'Workflow 19.6 · Field Executive directory with workload, drag / bulk assign class tasks, monitor collection, nudge or reassign. Export is permission-controlled.',
        '<button class="btn btn-primary" data-act="fe-add">' + ic('userPlus') + 'Add Field Executive</button>') +
      '<div class="vn-stack">' +
      '<div class="card"><div class="card-head"><div class="card-title">Field Executive directory</div>' +
      '<span class="card-action chip">' + VN_num(VN_FIELD_FES.length) + ' staff</span></div>' +
      '<div class="table-wrap"><table class="data">' + VN_th('Field Executive', 'Status', 'Workload', 'Tasks', 'Captured / Target', 'Last sync', 'Alerts', '') +
      '<tbody>' + feRows + '</tbody></table></div></div>' +
      '<div class="card"><div class="card-head"><div class="card-title">School / project task board</div>' +
      '<span class="card-action"><button class="btn btn-sm btn-primary" data-act="fe-bulk-assign">' + ic('layers') + 'Bulk assign by class</button></span></div>' +
      '<div class="table-wrap"><table class="data">' + VN_th('Task', 'Assignee', 'Qty', 'Captured / incomplete', 'Progress', 'Due', 'Alerts', '') +
      '<tbody>' + taskRows + '</tbody></table></div></div>' +
      '<div class="card"><div class="card-head"><div class="card-title">Mobile field workflow</div></div>' +
      '<div class="grid-12"><div class="span-6">' + VN_facts([['Sync status', VN_chip('1 device unsynced >24h', 'warn')], ['Failed uploads', VN_chip('2 tasks with repeated failures', 'warn')], ['Device coverage', VN_chip('4 of 4 devices online', 'success')]]) + '</div>' +
      '<div class="span-6">' + VN_facts([['Captured this week', '<span class="num">1,240</span>'], ['Rejected %', '2.1%'], ['Avg time per task', '38 min'], ['Revisit rate', '4%']]) + '</div></div>' +
      '<button class="btn btn-outline" data-act="sync-issues" style="margin-top:14px">' + ic('wrench') + 'Open sync issues</button> ' +
      '<button class="btn btn-outline" data-act="exp-field">' + ic('download') + 'Export field data</button></div>' +
      '<div style="margin-top:14px">' + VN_banner('info', 'Scope-isolated', 'Field Executives and tasks are always within your own scope — you never see another Main Vendor’s staff.') + '</div></div>';
  }
  function VN_screenStudents() {
    var rows = VN_STUDENTS.map(function (s) {
      var pct = Math.max(0, Math.min(100, Number(s.profilePct) || 0));
      var pctTone = pct >= 100 ? 'success' : pct >= 70 ? '' : 'warn';
      var st = s.stage || 0;
      return '<tr data-drill="student:' + VN_es(s.adm) + '" tabindex="0"><td><div class="cell-main">' + VN_es(s.name) + '</div><div class="cell-sub num">' + VN_es(s.adm) + '</div></td>' +
        '<td class="cell-sub">' + VN_es(s.cls + ' / ' + s.sec) + '</td><td class="num">' + VN_num(s.roll) + '</td>' +
        '<td>' + VN_chip(s.photo, s.photo === 'Captured' ? 'success' : s.photo === 'Needs recapture' ? 'warn' : 'danger') + '</td>' +
        '<td><span class="vn-prof"><span class="progress ' + pctTone + '"><span style="width:' + pct + '%"></span></span><span class="cell-sub num">' + pct + '%</span></span></td>' +
        '<td>' + VN_chip(VN_stageLabel(st), VN_stageTone(st)) + '</td>' +
        '<td>' + VN_chip(s.status, s.tone) + '</td>' +
        '<td><div class="row-actions">' +
        (s.photo === 'Needs recapture' ? '<button class="btn btn-sm btn-outline" data-act="student-recapture" data-id="' + VN_es(s.adm) + '">Request recapture</button>' : '') +
        '<button class="btn btn-sm btn-tonal" data-act="student-open" data-id="' + VN_es(s.adm) + '">Open</button>' +
        '<span class="row-chev">' + ic('chevronRight') + '</span></div></td></tr>';
    }).join('');
    var corr = VN_STUDENT_QUEUES.corrections.map(function (c) {
      return '<tr data-drill="student:' + VN_es(c.adm) + '" tabindex="0"><td><div class="cell-main">' + VN_es(c.name) + '</div><div class="cell-sub num">' + VN_es(c.adm) + '</div></td>' +
        '<td class="cell-sub">' + VN_es(c.reason) + '</td><td class="cell-sub">' + VN_es(c.raised) + ' · ' + VN_es(c.by) + '</td>' +
        '<td>' + VN_chip(c.state, 'warn') + '</td>' +
        '<td><div class="row-actions"><button class="btn btn-sm btn-primary" data-act="correction-open" data-id="' + VN_es(c.adm) + '">Open</button>' +
        '<button class="btn btn-sm btn-outline" data-act="correction-return" data-id="' + VN_es(c.adm) + '">Return</button></div></td></tr>';
    }).join('');
    var del = VN_STUDENT_QUEUES.softDeleted.map(function (s) {
      return '<tr data-drill="softdel:' + VN_es(s.adm) + '" tabindex="0"><td><div class="cell-main">' + VN_es(s.name) + '</div><div class="cell-sub num">' + VN_es(s.adm) + '</div></td>' +
        '<td class="cell-sub">' + VN_es(s.reason) + '</td><td class="cell-sub">' + VN_es(s.deleted) + ' · ' + VN_es(s.by) + '</td>' +
        '<td><div class="row-actions"><button class="btn btn-sm btn-tonal" data-act="student-restore" data-id="' + VN_es(s.adm) + '">' + ic('undo') + 'Restore</button>' +
        '<span class="row-chev">' + ic('chevronRight') + '</span></div></td></tr>';
    }).join('');
    return VN_pageHead('Students & Photos', 'Workflow 19.5 · student directory in scope, photo collection status, AI review, recapture and correction queues. Proof / print-ready record view.',
        '<span class="chip info">' + VN_num(VN_STUDENTS.length) + ' students</span>') +
      '<div class="vn-stack">' +
      '<div class="card"><div class="card-head"><div class="card-title">Photo collection status</div>' +
      '<span class="card-action chip success">4 of 5 captured</span></div>' +
      '<div class="progress success"><span style="width:80%"></span></div>' +
      '<div class="cell-sub" style="margin-top:8px">AI review pipeline: 1 failed · 1 needs review · 1 correction open</div></div>' +
      '<div class="card"><div class="card-head"><div class="card-title">Student directory (in scope)</div>' +
      '<span class="card-action chip">' + VN_num(VN_STUDENTS.length) + ' students</span></div>' +
      '<div class="table-wrap"><table class="data">' + VN_th('Student', 'Class / Sec', 'Roll', 'Photo', 'Profile', 'Card stage', 'Status', '') + '<tbody>' + rows + '</tbody></table></div></div>' +
      '<div class="card"><div class="card-head"><div class="card-title">Correction requests</div>' +
      '<span class="card-action chip warn">' + VN_num(VN_STUDENT_QUEUES.corrections.length) + ' open</span></div>' +
      '<div class="table-wrap"><table class="data">' + VN_th('Student', 'Reason', 'Raised by', 'State', '') + '<tbody>' + corr + '</tbody></table></div></div>' +
      '<div class="card"><div class="card-head"><div class="card-title">Soft-deleted records</div>' +
      '<span class="card-action chip">' + VN_num(VN_STUDENT_QUEUES.softDeleted.length) + ' · reason-required · restore available</span></div>' +
      '<div class="table-wrap"><table class="data">' + VN_th('Student', 'Reason', 'Deleted', '') + '<tbody>' + del + '</tbody></table></div></div>' +
      '<div style="margin-top:14px">' + VN_banner('warn', 'Permanent deletion is not your action', 'Soft-delete / restore is permitted where granted. Permanent deletion is a Super Admin-only approval — it is never executed from this console.') + '</div>' +
      VN_lockedBtn('Permanent delete a record', 'Permanent deletion is a Super Admin-only approval (audited)') + '</div>';
  }
  function VN_screenDelivery() {
    var bRows = VN_DELIVERY_BATCHES.map(function (b) {
      return '<tr data-drill="batch:' + VN_es(b.id) + '" tabindex="0"><td><div class="cell-main num">' + VN_es(b.id) + '</div><div class="cell-sub num">' + VN_es(b.order) + '</div></td>' +
        '<td class="cell-sub">' + VN_es(b.client) + '</td><td class="num">' + VN_num(b.qty) + '</td>' +
        '<td class="num">' + VN_num(b.packed) + '</td>' +
        '<td>' + VN_chip(b.status, b.tone) + '</td><td class="cell-sub">' + VN_es(b.courier) + '</td><td class="cell-sub num">' + VN_es(b.eta) + '</td>' +
        '<td><div class="row-actions">' +
        (b.status !== 'Delivered' ? '<button class="btn btn-sm btn-outline" data-act="batch-remind" data-id="' + VN_es(b.id) + '">' + ic('send') + 'Remind</button>' : '') +
        (b.partial ? '<button class="btn btn-sm btn-outline" data-act="partial-dispatch" data-id="' + VN_es(b.id) + '">Partial dispatch</button>' : '') +
        '<button class="btn btn-sm btn-tonal" data-act="batch-open" data-id="' + VN_es(b.id) + '">Open</button>' +
        '<span class="row-chev">' + ic('chevronRight') + '</span></div></td></tr>';
    }).join('');
    var eRows = VN_DELIVERY_EXCEPTIONS.map(function (e) {
      return '<tr data-drill="exception:' + VN_es(e.id) + '" tabindex="0"><td><div class="cell-main num">' + VN_es(e.id) + '</div><div class="cell-sub num">' + VN_es(e.batch) + '</div></td>' +
        '<td class="cell-sub">' + VN_es(e.issue) + '</td><td class="num">' + VN_num(e.qty) + '</td>' +
        '<td>' + VN_chip(e.status, e.tone) + '</td><td class="cell-sub">' + VN_es(e.sev) + ' · ' + VN_es(e.raised) + '</td>' +
        '<td><div class="row-actions"><button class="btn btn-sm btn-tonal" data-act="exception-open" data-id="' + VN_es(e.id) + '">Open</button>' +
        '<button class="btn btn-sm btn-outline" data-act="exception-ticket" data-id="' + VN_es(e.id) + '">' + ic('messageSquare') + 'Raise ticket</button></div></td></tr>';
    }).join('');
    return VN_pageHead('Delivery & Dispatch', 'Workflow 19.9 · dispatch batches, remind schools to confirm delivery, handle partial dispatch, review delivered orders and exceptions. Raise a support ticket from an exception.',
        '<span class="chip success">' + VN_num(VN_DELIVERY_BATCHES.filter(function (b) { return b.status === 'Delivered'; }).length) + ' delivered</span>') +
      '<div class="vn-stack">' +
      '<div class="card"><div class="card-head"><div class="card-title">Dispatch batches</div>' +
      '<span class="card-action chip">' + VN_num(VN_DELIVERY_BATCHES.length) + ' batches</span></div>' +
      '<div class="table-wrap"><table class="data">' + VN_th('Batch', 'Client', 'Qty', 'Packed', 'Status', 'Courier', 'ETA', '') + '<tbody>' + bRows + '</tbody></table></div></div>' +
      '<div class="card"><div class="card-head"><div class="card-title">Delivery exceptions / discrepancies</div>' +
      '<span class="card-action chip danger">' + VN_num(VN_DELIVERY_EXCEPTIONS.filter(function (e) { return e.status === 'Open'; }).length) + ' open</span></div>' +
      '<div class="table-wrap"><table class="data">' + VN_th('Exception', 'Issue', 'Qty', 'Status', 'Severity / raised', '') + '<tbody>' + eRows + '</tbody></table></div></div>' +
      '<div style="margin-top:14px">' + VN_banner('info', 'Confirmation is the school’s step', 'You dispatch and remind; the school confirms receipt. A discrepancy opens an exception queue that you can turn into a support ticket.') + '</div></div>';
  }
  function VN_screenSupport() {
    var counts = { open: 0, pending: 0, escalated: 0, resolved: 0, overdue: 0 };
    VN_TICKETS.forEach(function (t) {
      if (t.status === 'Open') counts.open++;
      if (t.status === 'Pending user' || t.status === 'Pending internal') counts.pending++;
      if (t.status === 'Escalated') counts.escalated++;
      if (t.status === 'Resolved' || t.status === 'Closed') counts.resolved++;
      if (t.slaTone === 'danger') counts.overdue++;
    });
    var rows = VN_TICKETS.map(function (t) {
      return '<tr data-drill="ticket:' + VN_es(t.id) + '" tabindex="0"><td><div class="cell-main num">' + VN_es(t.id) + '</div><div class="cell-sub">' + VN_es(t.cat) + '</div></td>' +
        '<td><div class="cell-main">' + VN_es(t.subject) + '</div><div class="cell-sub">' + VN_es(t.requester) + '</div></td>' +
        '<td class="cell-sub">' + VN_es(t.linked) + '</td>' +
        '<td>' + VN_chip(t.prio, t.pTone) + '</td><td>' + VN_chip(t.status, t.status === 'Open' ? 'info' : t.status === 'Escalated' ? 'danger' : t.status === 'Resolved' ? 'success' : 'warn') + '</td>' +
        '<td class="cell-sub">' + VN_es(t.owner) + '</td><td>' + VN_chip(t.sla, t.slaTone) + '</td><td class="cell-sub num">' + VN_es(t.age) + '</td>' +
        '<td><div class="row-actions"><button class="btn btn-sm btn-tonal" data-act="ticket-open" data-id="' + VN_es(t.id) + '">Open</button>' +
        '<button class="btn btn-sm btn-text" data-act="ticket-reply" data-id="' + VN_es(t.id) + '">Reply</button></div></td></tr>';
    }).join('');
    return VN_pageHead('Support Tickets', 'Your own and scoped tickets · create, reply, escalate in scope. Status flow: Open → Assigned → In Progress → Pending User / Internal → Escalated → Resolved → Closed.',
        '<button class="btn btn-primary" data-act="ticket-create">' + ic('plus') + 'Create ticket</button>') +
      '<div class="vn-kpis">' +
      VN_mKpi('Open', 'inbox', VN_num(counts.open), 'Own + scoped') +
      VN_mKpi('Pending user', 'clock', VN_num(counts.pending), 'Awaiting reply') +
      VN_mKpi('Escalated', 'alert', VN_num(counts.escalated), 'To Super Admin') +
      VN_mKpi('Overdue SLA', 'alertCircle', VN_num(counts.overdue), 'Breached') +
      VN_mKpi('Resolved', 'checkCircle', VN_num(counts.resolved), 'Last 30 days') + '</div>' +
      '<div class="card" style="margin-top:20px"><div class="card-head"><div class="card-title">Ticket list</div>' +
      '<span class="card-action"><button class="btn btn-sm btn-text" data-act="ticket-filter">' + ic('filter') + 'Filter</button></span></div>' +
      '<div class="table-wrap"><table class="data">' + VN_th('ID', 'Subject / requester', 'Linked', 'Priority', 'Status', 'Owner', 'SLA', 'Age', '') +
      '<tbody>' + rows + '</tbody></table></div></div>' +
      VN_banner('info', 'Escalation & SLA', 'Near-breach and breach raise a notification to the owner’s lead. SLA clocks pause in Pending User and resume on reply.') + '</div>';
  }
  function VN_screenReports() {
    var cards = VN_REPORTS.map(function (r) {
      return '<div class="card span-4"><div class="kpi-top" style="margin-bottom:10px"><span class="kpi-icon">' + ic(r.icon) + '</span>' + VN_es(r.name) + '</div>' +
        '<div class="cell-sub" style="margin-bottom:12px">' + VN_es(r.desc) + '</div>' +
        '<div class="filter-row"><span class="chip ' + r.tone + '">' + VN_es(r.cat) + '</span>' +
        '<span class="spacer" style="margin-left:auto"></span>' +
        '<button class="btn btn-sm btn-tonal" data-act="report-open" data-id="' + VN_es(r.id) + '">' + ic('eye') + 'View</button>' +
        '<button class="btn btn-sm btn-outline" data-act="report-export" data-id="' + VN_es(r.id) + '">' + ic('download') + 'Export</button></div></div>';
    }).join('');
    return VN_pageHead('Reports', 'Report runner · catalogue within your own scope. Export is permission-controlled — the export button is locked without permission.',
        '<span class="chip info">' + VN_num(VN_REPORTS.length) + ' reports</span>') +
      '<div class="vn-stack">' +
      '<div class="grid-12">' + cards + '</div>' +
      '<div style="margin-top:14px">' + VN_banner('info', 'Scope-isolated', 'Every report is computed only over your own schools, Sub Vendors, orders and staff — never platform-wide.') + '</div>' +
      VN_lockedBtn('Export any report (permission-controlled)', 'Report export requires explicit permission') + '</div>';
  }

  /* ---------- Custom role builder (vendor staff, own hierarchy — PRS §14.15 · BR-012) ---------- */
  function VN_rbSection() {
    var b = VN_state.rb;
    var h = '<div class="card"><div class="card-head"><div class="card-title">Custom roles for vendor staff</div>' +
      '<span class="card-action"><button class="btn btn-sm btn-primary" data-act="vn-rb-new">' + ic('plus') + 'New role</button></span></div>' +
      '<div class="cell-sub" style="margin-bottom:12px">Create scoped roles for your own staff and assign module permissions (PRS §14.15). Staff never see another vendor\u2019s data (C39/C83).</div>';
    if (b) {
      var nSel = VN_RB_MODULES.filter(function (m) { return b.perms[m.id]; }).length;
      h += '<div class="card-sub" style="font-weight:650;margin-bottom:10px">' + (b.id ? 'Edit custom role' : 'New custom role') + '</div>' +
        '<div class="form-row">' +
        '<div class="field"><label>Role name</label><input id="VN-rb-name" type="text" placeholder="e.g. Production Scheduler" value="' + VN_es(b.name) + '"></div>' +
        '<div class="field"><label>Purpose (optional)</label><input id="VN-rb-desc" type="text" placeholder="What this role is for" value="' + VN_es(b.desc) + '"></div>' +
        '</div>' +
        '<div class="card-sub" style="font-weight:650;margin:6px 0 8px">Module permissions <span class="cell-sub">· ' + VN_num(nSel) + ' of ' + VN_num(VN_RB_MODULES.length) + '</span> <span class="cell-sub" style="margin-left:8px">each module maps to its canonical backend permission key</span></div>' +
        '<div class="grid-12">' + VN_RB_MODULES.map(function (m) {
          var on = !!b.perms[m.id];
          return '<div class="span-3" style="border:1px solid var(--outline-variant);border-radius:10px;padding:10px;background:var(--surface)">' +
            '<label style="display:flex;gap:8px;align-items:flex-start;cursor:pointer">' +
            '<input type="checkbox" data-act="vn-rb-perm" data-perm="' + m.id + '"' + (on ? ' checked' : '') + '>' +
            '<span><strong>' + VN_es(m.label) + '</strong><br><span class="cell-sub">' + VN_es(m.sub) + '</span><br><span class="cell-sub" style="font-family:monospace;font-size:11px;word-break:break-all">' + (m.key ? VN_es(m.key) : '— no canonical key') + '</span></span></label></div>';
        }).join('') + '</div>' +
        '<div class="banner info" style="margin-top:16px">' + ic('shield') + '<div><strong>BR-012</strong> You cannot grant a permission you do not hold yourself. Vendor staff custom roles sit below your own ceiling and never cross your hierarchy (C39/C83).</div></div>' +
        '<div style="display:flex;gap:10px;margin-top:16px">' +
        '<button class="btn btn-outline" data-act="vn-rb-cancel">Cancel</button>' +
        '<button class="btn btn-primary" data-act="vn-rb-save">' + ic('check') + (b.id ? 'Save changes' : 'Create role') + '</button></div>';
    } else {
      h += '<div class="table-wrap"><table class="data">' + VN_th('Role', 'Modules', 'Key mapping', 'Type', '') + '<tbody>' +
        VN_customRoles.map(function (r) {
          var n = VN_RB_MODULES.filter(function (m) { return r.perms[m.id]; }).length;
          var keys = VN_RB_MODULES.filter(function (m) { return r.perms[m.id]; }).map(function (m) { return m.key; }).filter(function (k) { return k; });
          return '<tr><td><div class="cell-main">' + VN_es(r.name) + '</div><div class="cell-sub">' + VN_es(r.desc || '') + '</div></td>' +
            '<td class="cell-sub">' + VN_num(n) + ' module' + (n === 1 ? '' : 's') + '</td>' +
            '<td class="cell-sub" style="font-family:monospace;font-size:11px;word-break:break-all">' + (keys.length ? VN_es(keys.join(', ')) : '—') + '</td>' +
            '<td><span class="chip warn"><span class="dot"></span>Custom</span></td>' +
            '<td><button class="btn btn-sm btn-outline" data-act="vn-rb-open" data-id="' + r.id + '">' + ic('edit') + 'Edit</button></td></tr>';
        }).join('') + '</tbody></table></div>' +
        '<div class="banner info" style="margin-top:14px">' + ic('info') + '<div><strong>Own hierarchy only.</strong> Sub Vendor is single-user at launch (C54) — vendor staff roles apply to your own staff and never expose another vendor\u2019s data (C39/C83).</div></div>';
    }
    h += '</div>';
    return h;
  }

  /* ---------- ABAC section (vendor own clients/projects — effective = RBAC AND ABAC) ---------- */
  function VN_abacSection() {
    var c = VN_abac;
    var conds = [
      { id: 'client', label: 'Client / project scope', desc: 'Restrict to your own clients & projects (C39/C83) — never another vendor\u2019s data.' },
      { id: 'role', label: 'Role scope', desc: 'Restrict the grant to a specific functional role (C23).' },
      { id: 'device', label: 'Device / network trust', desc: 'Require a trusted device or managed network (C73).' },
      { id: 'time', label: 'Time window', desc: 'Allow access only inside a configured operating window.' },
      { id: 'session', label: 'Session cap', desc: 'Cap the number of concurrent sessions.' },
      { id: 'stepup', label: 'Step-up re-auth', desc: 'Re-authenticate before sensitive actions (C61).' },
      { id: 'audit', label: 'Audit', desc: 'Every grant / ABAC change is written to the immutable audit log (mandatory).', locked: true }
    ];
    var rows = conds.map(function (x) {
      var on = !!c[x.id];
      return '<tr><td><div class="cell-main">' + VN_es(x.label) + (x.locked ? ' <span class="chip warn"><span class="dot"></span>Mandatory</span>' : '') + '</div><div class="cell-sub">' + VN_es(x.desc) + '</div></td>' +
        '<td style="width:90px;text-align:center"><input type="checkbox" data-act="vn-abac-toggle" data-c="' + x.id + '"' + (on ? ' checked' : '') + (x.locked ? ' disabled title="Audit is mandatory and cannot be switched off"' : '') + ' aria-label="' + VN_es(x.label) + '"></td></tr>';
    }).join('');
    var active = conds.filter(function (x) { return !x.locked && c[x.id]; }).length;
    var eff = [
      ['Design & Proof', null], ['Data & Photos', 'student.edit'], ['Quotes', 'quote.send'],
      ['Print Orders', 'order.confirm'], ['Dispatch', null], ['Wallet & Finance', 'billing.view'],
      ['Clients', 'student.view'], ['Staff', 'vendor_staff.create']
    ].map(function (r) {
      var eff2 = (active > 0 ? 'RBAC∧ABAC' : 'RBAC');
      return '<tr><td><div class="cell-main">' + VN_es(r[0]) + '</div><div class="cell-sub" style="font-family:monospace;font-size:11px;word-break:break-all">' + (r[1] ? VN_es(r[1]) : '— no canonical key') + '</div></td>' +
        '<td><span class="chip ' + (active > 0 ? 'info' : 'success') + '"><span class="dot"></span>' + eff2 + '</span></td></tr>';
    }).join('');
    return '<div class="card"><div class="card-head"><div class="card-title">Attribute-based access control (ABAC)</div>' +
      '<span class="card-action chip info">' + VN_num(active) + ' of ' + VN_num(conds.length - 1) + ' narrowing</span></div>' +
      '<div class="banner info" style="margin-bottom:16px">' + ic('info') + '<div><strong>Effective = RBAC AND ABAC</strong> Conditions NARROW the RBAC grant within your own clients/projects. Turning a condition ON can only remove access, never add it. Server-side authorization is authoritative; this UI is a design prototype.</div></div>' +
      '<div class="table-wrap"><table class="data">' + VN_th('Attribute condition', 'Active') + '<tbody>' + rows + '</tbody></table></div>' +
      '<div style="display:flex;gap:10px;margin-top:16px"><button class="btn btn-primary" data-act="vn-abac-save">' + ic('check') + 'Save ABAC policy</button>' +
      '<button class="btn btn-outline" data-act="vn-abac-diff">' + ic('eye') + 'Review effective matrix</button></div>' +
      '<div class="card-sub" style="font-weight:650;margin:20px 0 8px">Effective access (RBAC AND ABAC)</div>' +
      '<div class="table-wrap"><table class="data">' + VN_th('Module', 'Canonical key', 'Effective') + '<tbody>' + eff + '</tbody></table></div>' +
      '<div class="banner warn" style="margin-top:16px">' + ic('lock') + '<div><strong>Own data only.</strong> Vendor staff ABAC never crosses your hierarchy — a Sub Vendor is single-user at launch (C54), and no vendor sees another vendor\u2019s data (C39/C83).</div></div>' +
      '</div>';
  }

  function VN_screenSettings() {
    var uRows = VN_SETTINGS_USERS.map(function (u) {
      return '<tr data-drill="staff:' + VN_es(u.id) + '" tabindex="0"><td><div class="cell-main">' + VN_es(u.name) + '</div><div class="cell-sub">' + VN_es(u.email) + '</div></td>' +
        '<td>' + VN_chip(u.role, 'primary') + '</td><td>' + VN_chip(u.status, u.status === 'Active' ? 'success' : 'info') + '</td>' +
        '<td class="cell-sub num">' + VN_es(u.last) + '</td>' +
        '<td><div class="row-actions"><button class="btn btn-sm btn-outline" data-act="user-edit" data-id="' + VN_es(u.id) + '">Edit</button>' +
        '<button class="btn btn-sm btn-outline" data-act="user-role" data-id="' + VN_es(u.id) + '">Role perms</button></div></td></tr>';
    }).join('');
    return VN_pageHead('Settings', 'Vendor users, role permissions, products / pricing, notification and operational preferences. Anything above your authority shows as a locked Super Admin affordance.',
        '<button class="btn btn-primary" data-act="user-add">' + ic('userPlus') + 'Add vendor user</button>') +
      '<div class="vn-stack">' +
      '<div class="card"><div class="card-head"><div class="card-title">Vendor users</div>' +
      '<span class="card-action chip">' + VN_num(VN_SETTINGS_USERS.length) + ' users</span></div>' +
      '<div class="table-wrap"><table class="data">' + VN_th('User', 'Role', 'Status', 'Last active', '') + '<tbody>' + uRows + '</tbody></table></div></div>' +
      '<div class="card"><div class="card-head"><div class="card-title">Role permissions (templates within limits)</div></div>' +
      '<div class="form-row"><div class="field"><label>Production Manager</label><select><option>Full production oversight</option><option>Read-only schedule</option></select></div>' +
      '<div class="field"><label>Field Executive</label><select><option>Collection + proof view</option><option>Collection only</option></select></div></div>' +
      '<div class="form-row"><div class="field"><label>Accountant</label><select><option>Finance + wallet</option><option>Finance view-only</option></select></div>' +
      '<div class="field"><label>Designer</label><select><option>Design & Proof</option><option>Design only</option></select></div></div>' +
      '<div class="field"><label>Edit products / pricing</label><input placeholder="Products & pricing are authorised — within platform limits (C57)" value="ID card standard ₹12 · Lanyard ₹25" readonly></div>' +
      '<div class="field"><label>Notification preferences</label><select><option>In-app + email</option><option>In-app only</option><option>In-app + SMS / WhatsApp</option></select><div class="hint">Security and approval notifications are mandatory and cannot be switched off.</div></div>' +
      '<div class="field"><label>Operational preferences</label><select><option>Default 300 DPI · 3 mm bleed</option><option>600 DPI for premium cards</option></select></div></div>' +
      '<div class="card"><div class="card-head"><div class="card-title">Authority — locked to Super Admin</div>' +
      '<span class="card-action chip danger">outside vendor authority</span></div>' +
      '<div class="filter-row">' +
      VN_lockedBtn('Permanent-delete execution') +
      VN_lockedBtn('Start printing') +
      VN_lockedBtn('Verify payment') +
      VN_lockedBtn('Platform config') +
      VN_lockedBtn('Other vendor data') +
      VN_lockedBtn('Approve vendor application') +
      VN_lockedBtn('Delete audit entries') + '</div>' +
      '<div class="cell-sub" style="margin-top:10px">These functions belong to Super Admin / Admin only. The affordances are shown locked so you can see the capability boundary — none of them execute from here.</div></div>' +
      '<div class="card"><div class="card-head"><div class="card-title">Vendor audit logs</div>' +
      '<span class="card-action"><button class="btn btn-sm btn-outline" data-act="audit-view">' + ic('history') + 'Open full audit</button></span></div>' +
      '<div class="cell-sub">Logins, permission changes, status transitions, approvals, exports, soft-delete / restore and assignment changes are always audited. Entries are immutable.</div>' +
      VN_lockedBtn('Delete an audit entry', 'Audit entries are immutable and cannot be deleted from the UI') + '</div>' +
      VN_rbSection() + VN_abacSection() + '</div>';
  }
  function VN_screenAudit() {
    var rows = VN_AUDIT_LOG.map(function (a) {
      return '<tr><td class="cell-sub num">' + VN_es(a.when) + '</td><td class="cell-sub">' + VN_es(a.who) + '</td>' +
        '<td><div class="cell-main">' + VN_es(a.act) + '</div><div class="cell-sub">' + VN_es(a.rec) + '</div></td>' +
        '<td class="cell-sub">' + VN_es(a.detail) + '</td>' +
        '<td>' + (a.tone ? VN_chip(a.tone === 'success' ? 'OK' : a.tone === 'warn' ? 'Change' : 'Action', a.tone) : VN_chip('Recorded', 'info')) + '</td></tr>';
    }).join('');
    return VN_pageHead('Vendor Audit Logs', 'Scoped audit tab · who, role, action, record, timestamp, before / after, reason. Entries are immutable — never deletable from the UI.',
        '<span class="chip info">' + VN_num(VN_AUDIT_LOG.length) + ' events</span>') +
      '<div class="vn-stack">' +
      '<div class="card"><div class="card-head"><div class="card-title">Audit trail</div></div>' +
      '<div class="table-wrap"><table class="data">' + VN_th('When', 'Actor', 'Action', 'Detail', '') + '<tbody>' + rows + '</tbody></table></div></div>' +
      '<div style="margin-top:14px">' + VN_banner('info', 'Always-audited events', 'Logins, permission changes, status transitions, approvals, exports, soft-delete / restore, assignment changes and locks / unlocks are recorded with before / after values.') + '</div>' +
      VN_lockedBtn('Delete an audit entry', 'Audit entries are immutable') + '</div>';
  }

  /* ---- detail renderers (drill-down) ---- */
  function VN_detailTicket(d, tab) {
    var t = VN_find(VN_TICKETS, d.id);
    if (!t) return VN_empty('messageSquare', 'Ticket not found', 'This ticket is no longer available.');
    var tabs = ['Overview', 'Conversation', 'Audit trail'];
    var head = VN_dhead({
      icon: 'messageSquare', name: t.id + ' · ' + t.subject, code: t.cat + ' · ' + t.requester,
      chip: VN_chip(t.status, t.status === 'Open' ? 'info' : t.status === 'Escalated' ? 'danger' : t.status === 'Resolved' ? 'success' : 'warn') + ' ' + VN_chip(t.prio, t.pTone) + ' ' + VN_chip(t.sla, t.slaTone),
      facts: '<div class="span-6">' + VN_facts([['Ticket', '<span class="num">' + VN_es(t.id) + '</span>'], ['Category', VN_es(t.cat)], ['Requester', VN_es(t.requester)], ['Linked entity', VN_es(t.linked)]]) + '</div>' +
        '<div class="span-6">' + VN_facts([['Priority', VN_chip(t.prio, t.pTone)], ['Status', VN_chip(t.status, 'info')], ['Owner', VN_es(t.owner)], ['Age / last update', '<span class="num">' + VN_es(t.age) + ' · ' + VN_es(t.updated) + '</span>']]) + '</div>',
      kpis: VN_mKpi('SLA state', 'clock', t.sla, t.slaTone === 'danger' ? 'Overdue' : t.slaTone === 'warn' ? 'At risk' : 'Healthy') +
        VN_mKpi('Priority', 'flag', t.prio, t.cat) +
        VN_mKpi('Escalated', 'alert', t.esc ? 'Yes' : 'No', t.esc ? 'To Super Admin' : 'Not escalated') +
        VN_mKpi('Replies', 'messageSquare', VN_num((VN_TICKET_THREAD[t.id] || []).length), 'thread messages')
    }, tabs, tab);
    var body = '';
    if (tab === 0) {
      body = '<div class="grid-12"><div class="span-6">' + VN_facts([['First response', '21 Nov 11:03 (52 min)'], ['Resolution target', '28 Nov'], ['SLA clock', t.slaTone === 'danger' ? 'Breached — escalated' : t.slaTone === 'warn' ? 'At risk' : 'Running']]) + '</div>' +
        '<div class="span-6">' + VN_facts([['Team', 'Support Team'], ['Assigned to', VN_es(t.owner)], ['Linked records', VN_es(t.linked)]]) + '</div></div>' +
        '<div class="filter-row" style="margin-top:16px">' +
        '<button class="btn btn-sm btn-primary" data-act="ticket-reply" data-id="' + VN_es(t.id) + '">' + ic('send') + 'Reply</button>' +
        '<button class="btn btn-sm btn-outline" data-act="ticket-internal" data-id="' + VN_es(t.id) + '">' + ic('lock') + 'Internal note</button>' +
        '<button class="btn btn-sm btn-outline" data-act="ticket-assign" data-id="' + VN_es(t.id) + '">' + ic('userCog') + 'Assign</button>' +
        '<button class="btn btn-sm btn-outline" data-act="ticket-escalate" data-id="' + VN_es(t.id) + '">' + ic('alert') + 'Escalate</button>' +
        '<button class="btn btn-sm btn-tonal" data-act="ticket-resolve" data-id="' + VN_es(t.id) + '">' + ic('checkCircle') + 'Resolve</button>' +
        '<button class="btn btn-sm btn-text" data-act="ticket-close" data-id="' + VN_es(t.id) + '">' + ic('x') + 'Close</button>' +
        '<button class="btn btn-sm btn-text" data-act="ticket-reopen" data-id="' + VN_es(t.id) + '">' + ic('refresh') + 'Reopen</button></div>' +
        VN_banner('info', 'SLA pauses in Pending User', 'SLA clocks pause when the ticket is Pending User and resume on reply. Business-hours calendar applies.') + '</div>';
    } else if (tab === 1) {
      var thread = (VN_TICKET_THREAD[t.id] || [{ who: 'Support Team · You', role: 'Support', text: 'No conversation yet.', when: '—', internal: false }]);
      body = '<div class="vn-thread">' + thread.map(function (m) {
        return '<div class="vn-msg' + (m.internal ? ' internal' : '') + '">' +
          '<div class="vn-msg-head"><strong>' + VN_es(m.who) + '</strong> ' + VN_chip(m.role, 'primary') +
          (m.internal ? ' ' + VN_chip('Internal', 'warn') : '') + '<span class="cell-sub num" style="margin-left:auto">' + VN_es(m.when) + '</span></div>' +
          '<div class="vn-msg-body">' + VN_es(m.text) + '</div></div>';
      }).join('') + '</div>' +
        '<div class="card" style="margin-top:16px"><div class="field"><label>Reply (customer-visible)</label><textarea placeholder="Type your reply…"></textarea></div>' +
        '<div class="filter-row"><select style="max-width:260px"><option>Canned response…</option><option>Acknowledged, investigating</option><option>Please share more details</option><option>Resolved — refund issued</option></select>' +
        '<button class="btn btn-sm btn-outline" data-act="ticket-canned">' + ic('list') + 'Use canned</button>' +
        '<button class="btn btn-sm btn-outline" data-act="ticket-attach">' + ic('paperclip') + 'Attach</button>' +
        '<span class="spacer" style="margin-left:auto"></span>' +
        '<button class="btn btn-sm btn-primary" data-act="ticket-reply-send">' + ic('send') + 'Reply & set Pending User</button></div></div>';
    } else {
      var audit = VN_TICKET_AUDIT[t.id] || [{ when: '—', who: '—', act: 'No audit entries', detail: '' }];
      body = '<div class="timeline">' + audit.map(function (a) {
        return '<div class="tl-item"><span class="tl-dot"></span><div class="tl-title">' + VN_es(a.act) + '</div>' +
          '<div class="tl-meta num">' + VN_es(a.when) + ' · ' + VN_es(a.who) + (a.detail ? ' · ' + VN_es(a.detail) : '') + '</div></div>';
      }).join('') + '</div>';
    }
    return VN_detailFrame(VN_crumbTrail(VN_state.drill || []), head + body);
  }
  function VN_detailReport(d, tab) {
    var r = VN_find(VN_REPORTS, d.id);
    if (!r) return VN_empty('barChart', 'Report not found', 'This report is no longer available.');
    var tabs = ['Overview', 'Data', 'Export'];
    var head = VN_dhead({
      icon: r.icon, name: r.name, code: r.cat + ' · own scope',
      chip: VN_chip(r.cat, r.tone),
      facts: '<div class="span-6">' + VN_facts([['Report', VN_es(r.name)], ['Category', VN_es(r.cat)], ['Scope', 'Your own data only']]) + '</div>' +
        '<div class="span-6">' + VN_facts([['Period', 'November 2026'], ['Generated', '25 Nov 09:00'], ['Rows', '124']]) + '</div>',
      kpis: VN_mKpi('Records', 'database', '124', 'In scope') +
        VN_mKpi('Value', 'wallet', VN_inrShort(845000), 'Booked this month') +
        VN_mKpi('Attainment', 'target', '92%', 'vs target') +
        VN_mKpi('Export', 'download', 'Locked', 'Permission-controlled')
    }, tabs, tab);
    var body = '';
    if (tab === 0) {
      body = VN_dtable(['Metric', 'Value', 'Trend', 'Status'], [
        { drill: null, cells: ['<span class="cell-main">Schools covered</span>', '<span class="num">6</span>', '<span class="num">+1</span>', VN_chip('On track', 'success')] },
        { drill: null, cells: ['<span class="cell-main">Cards printed</span>', '<span class="num">8,460</span>', '<span class="num">+12%</span>', VN_chip('On track', 'success')] },
        { drill: null, cells: ['<span class="cell-main">Defect rate</span>', '<span class="num">1.2%</span>', '<span class="num">−0.3pt</span>', VN_chip('Improving', 'success')] },
        { drill: null, cells: ['<span class="cell-main">SLA breaches</span>', '<span class="num">2</span>', '<span class="num">+1</span>', VN_chip('Needs attention', 'warn')] }
      ]) + VN_banner('info', 'Scope-isolated', 'This report covers only your own schools, Sub Vendors and orders.');
    } else if (tab === 1) {
      body = VN_dtable(['School / Project', 'Stage', 'Qty', 'Value', 'SLA'], [
        { drill: { entity: 'project', id: 'P-5001' }, cells: ['<span class="cell-main">Delhi Public School</span><div class="cell-sub num">P-5001</div>', '<span class="cell-sub">Proof Approved</span>', '<span class="num">2,360</span>', '<span class="num">' + VN_inr(169920) + '</span>', VN_chip('On track', 'success')] },
        { drill: { entity: 'project', id: 'P-5002' }, cells: ['<span class="cell-main">Kendriya Vidyalaya</span><div class="cell-sub num">P-5002</div>', '<span class="cell-sub">Proof Rework</span>', '<span class="num">1,840</span>', '<span class="num">' + VN_inr(271872) + '</span>', VN_chip('Delayed', 'danger')] },
        { drill: { entity: 'project', id: 'P-5005' }, cells: ['<span class="cell-main">St. Anne’s High School</span><div class="cell-sub num">P-5005</div>', '<span class="cell-sub">Data Collection</span>', '<span class="num">1,240</span>', '<span class="num">' + VN_inr(104076) + '</span>', VN_chip('On track', 'success')] }
      ]);
    } else {
      body = VN_banner('warn', 'Export is permission-controlled', 'You do not have export permission for this report. Request it from Super Admin, or export a permission-controlled report you already hold.') + VN_lockedBtn('Export this report', 'Report export requires explicit permission');
    }
    return VN_detailFrame(VN_crumbTrail(VN_state.drill || []), head + body);
  }
  function VN_detailTask(d, tab) {
    var t = VN_find(VN_FIELD_TASKS, d.id);
    if (!t) return VN_empty('map', 'Field task not found', 'This task is no longer available.');
    var tabs = ['Overview', 'Students', 'Actions'];
    var pct = t.qty ? Math.round(t.captured / t.qty * 100) : 0;
    var head = VN_dhead({
      icon: 'map', name: t.school + ' · ' + t.cls, code: t.id + ' · ' + t.project,
      chip: (t.overdue ? VN_chip('Overdue', 'danger') : VN_chip('Due ' + t.due, 'warn')),
      facts: '<div class="span-6">' + VN_facts([['Task', '<span class="num">' + VN_es(t.id) + '</span>'], ['Assignee', VN_es(t.assigned)], ['Due', VN_es(t.due)], ['Quantity', '<span class="num">' + VN_num(t.qty) + '</span>']]) + '</div>' +
        '<div class="span-6">' + VN_facts([['Captured', '<span class="num">' + VN_num(t.captured) + '</span>'], ['Incomplete', '<span class="num">' + VN_num(t.incomplete) + '</span>'], ['Progress', '<span class="num">' + pct + '%</span>']]) + '</div>',
      kpis: VN_mKpi('Progress', 'target', pct + '%', t.captured + ' of ' + t.qty) +
        VN_mKpi('Incomplete', 'alert', VN_num(t.incomplete), t.overdue ? 'Overdue' : 'Remaining') +
        VN_mKpi('Assignee', 'user', VN_es(t.assigned), 'Field Executive')
    }, tabs, tab);
    var body = '';
    if (tab === 0) {
      body = '<div class="card"><div class="card-title" style="margin-bottom:12px">Progress</div>' +
        '<div class="progress ' + (pct >= 100 ? 'success' : pct < 60 ? 'warn' : '') + '"><span style="width:' + pct + '%"></span></div></div>' +
        VN_banner(t.overdue ? 'danger' : 'info', t.overdue ? 'Overdue task' : 'Task on track', t.overdue ? 'This task breached its SLA. Reassign or nudge the assignee to clear it.' : 'Capture is progressing within the collection window.');
    } else if (tab === 1) {
      body = VN_dtable(['Student', 'Roll', 'Photo', 'Status'], VN_STUDENTS.slice(0, 3).map(function (s) {
        return { drill: { entity: 'student', id: s.adm }, cells: ['<span class="cell-main">' + VN_es(s.name) + '</span><div class="cell-sub num">' + VN_es(s.adm) + '</div>', '<span class="num">' + VN_num(s.roll) + '</span>', '<span class="cell-sub">' + VN_es(s.photo) + '</span>', VN_chip(s.status, s.tone)] };
      }));
    } else {
      body = '<div class="filter-row">' +
        '<button class="btn btn-sm btn-primary" data-act="fe-reassign" data-id="' + VN_es(t.id) + '">' + ic('userCheck') + 'Reassign</button>' +
        '<button class="btn btn-sm btn-outline" data-act="nudge-fe" data-id="' + VN_es(t.id) + '">' + ic('send') + 'Nudge Field Executive</button>' +
        '<button class="btn btn-sm btn-outline" data-act="fe-bulk-assign">' + ic('layers') + 'Bulk assign class</button></div>' +
        VN_banner('info', 'Reassign requires a reason', 'Every reassignment is audited with before / after assignee and reason.');
    }
    return VN_detailFrame(VN_crumbTrail(VN_state.drill || []), head + body);
  }
  function VN_detailFe(d, tab) {
    var f = VN_find(VN_FIELD_FES, d.id);
    if (!f) return VN_empty('user', 'Field Executive not found', 'This staff member is no longer available.');
    var tabs = ['Overview', 'Tasks', 'Performance'];
    var head = VN_dhead({
      icon: 'user', name: f.name, code: f.id + ' · ' + f.mobile,
      chip: VN_chip(f.status, f.status === 'Active' ? 'success' : 'info'),
      facts: '<div class="span-6">' + VN_facts([['Field Executive', VN_es(f.name)], ['Mobile', '<span class="num">' + VN_es(f.mobile) + '</span>'], ['Workload', VN_es(f.workload)], ['Status', VN_chip(f.status, f.status === 'Active' ? 'success' : 'info')]]) + '</div>' +
        '<div class="span-6">' + VN_facts([['Last sync', '<span class="num">' + VN_es(f.lastSync) + '</span>'], ['Sync health', f.syncOk ? VN_chip('OK', 'success') : VN_chip('Unsynced >24h', 'warn')], ['Failed uploads', '<span class="num">' + VN_num(f.failed) + '</span>']]) + '</div>',
      kpis: VN_mKpi('Captured', 'camera', VN_num(f.captured), 'of ' + VN_num(f.target)) +
        VN_mKpi('Tasks', 'clipboard', VN_num(f.tasks), 'assigned') +
        VN_mKpi('Reject %', 'alertCircle', f.perf.reject, 'avg time ' + f.perf.avgTime)
    }, tabs, tab);
    var body = '';
    if (tab === 0) {
      body = VN_banner('info', 'Collection performance card', 'Per-day captured, rejected %, average time and revisit rate are tracked automatically from the mobile app.');
    } else if (tab === 1) {
      body = VN_dtable(['Task', 'School', 'Due', 'Captured / target', 'State'], VN_FIELD_TASKS.filter(function (t) { return t.assigned === f.name; }).map(function (t) {
        return { drill: { entity: 'task', id: t.id }, cells: ['<span class="cell-main">' + VN_es(t.cls) + '</span><div class="cell-sub num">' + VN_es(t.id) + '</div>', '<span class="cell-sub">' + VN_es(t.school) + '</span>', '<span class="cell-sub num">' + VN_es(t.due) + '</span>', '<span class="num">' + VN_num(t.captured) + ' / ' + VN_num(t.qty) + '</span>', t.overdue ? VN_chip('Overdue', 'danger') : VN_chip('Open', 'info')] };
      }));
    } else {
      body = '<div class="grid-12"><div class="span-6">' + VN_facts([['Per-day captured', '<span class="num">' + VN_num(f.perf.perDay) + '</span>'], ['Rejected %', f.perf.reject]]) + '</div>' +
        '<div class="span-6">' + VN_facts([['Average time', f.perf.avgTime], ['Revisit rate', f.perf.revisit]]) + '</div></div>';
    }
    return VN_detailFrame(VN_crumbTrail(VN_state.drill || []), head + body);
  }
  function VN_detailBatch(d, tab) {
    var b = VN_find(VN_DELIVERY_BATCHES, d.id);
    if (!b) return VN_empty('truck', 'Batch not found', 'This dispatch batch is no longer available.');
    var tabs = ['Overview', 'Packing', 'Tracking'];
    var pct = b.qty ? Math.round(b.packed / b.qty * 100) : 0;
    var head = VN_dhead({
      icon: 'truck', name: b.id + ' · ' + b.client, code: b.order + ' · ' + b.when,
      chip: VN_chip(b.status, b.tone),
      facts: '<div class="span-6">' + VN_facts([['Batch', '<span class="num">' + VN_es(b.id) + '</span>'], ['Order', '<span class="num">' + VN_es(b.order) + '</span>'], ['Client', VN_es(b.client)], ['Quantity', '<span class="num">' + VN_num(b.qty) + '</span>']]) + '</div>' +
        '<div class="span-6">' + VN_facts([['Packed', '<span class="num">' + VN_num(b.packed) + '</span>'], ['Courier', VN_es(b.courier)], ['AWB', '<span class="num">' + VN_es((VN_SHIPMENTS[b.id] || {}).awb || '—') + '</span>'], ['ETA', VN_es(b.eta)], ['Status', VN_chip(b.status, b.tone)]]) + '</div>',
      kpis: VN_mKpi('Packed', 'packageCheck', pct + '%', b.packed + ' of ' + b.qty) +
        VN_mKpi('Mode', 'truck', b.partial ? 'Partial' : 'Full', b.courier) +
        VN_mKpi('Confirmed', 'checkCircle', b.confirmed ? 'Yes' : 'No', b.confirmed ? 'By school' : 'Awaiting')
    }, tabs, tab);
    var body = '';
    if (tab === 0) {
      body = '<div class="filter-row">' +
        '<button class="btn btn-sm btn-primary" data-act="batch-remind" data-id="' + VN_es(b.id) + '">' + ic('send') + 'Remind school</button>' +
        '<button class="btn btn-sm btn-outline" data-act="partial-dispatch" data-id="' + VN_es(b.id) + '">' + ic('packageCheck') + 'Partial dispatch</button>' +
        '<button class="btn btn-sm btn-outline" data-act="exception-ticket" data-id="' + VN_es(b.id) + '">' + ic('messageSquare') + 'Raise ticket</button></div>' +
        VN_banner('info', 'Confirmation is the school’s step', 'You dispatch and remind; the school confirms receipt. Discrepancies open an exception.');
    } else if (tab === 1) {
      body = '<div class="card"><div class="card-title" style="margin-bottom:12px">Packing progress</div>' +
        '<div class="progress ' + (pct >= 100 ? 'success' : 'warn') + '"><span style="width:' + pct + '%"></span></div>' +
        '<div class="cell-sub" style="margin-top:8px">' + VN_num(b.packed) + ' of ' + VN_num(b.qty) + ' cards packed' + (b.partial ? ' · partial dispatch in progress' : '') + '</div></div>';
    } else {
      var ship = VN_SHIPMENTS[b.id] || null;
      if (!ship) {
        body = VN_empty('truck', 'No Shiprocket shipment', 'This batch has no Shiprocket shipment record yet — manual dispatch fallback until the channel is configured.');
      } else {
        var scans = ship.scans.map(function (sc) {
          return '<div class="tl-item"><span class="tl-dot ' + (sc.tone || '') + '"></span>' +
            '<div class="tl-title">' + VN_es(sc.label) + '</div>' +
            '<div class="tl-meta num">' + VN_es(sc.when) + (sc.detail ? ' · ' + VN_es(sc.detail) : '') + '</div></div>';
        }).join('');
        body = '<div class="card"><div class="card-head"><div class="card-title">Shipment · Shiprocket</div>' +
          '<span class="card-action chip ' + (ship.tone || '') + '">' + VN_es(ship.status) + '</span></div>' +
          VN_kv([['Courier', VN_es(ship.courier)], ['AWB number', '<span class="num">' + VN_es(ship.awb) + '</span>'],
            ['Tracking no', '<span class="num">' + VN_es(ship.trackingNo) + '</span>'], ['Order', '<span class="num">' + VN_es(b.order) + '</span>'],
            ['Client', VN_es(b.client)], ['Channel', VN_chip('Shiprocket', 'info')]]) +
          '</div>' +
          '<div class="card" style="margin-top:16px"><div class="card-head"><div class="card-title">Tracking timeline</div>' +
          '<span class="card-action chip">' + VN_num(ship.scans.filter(function (s) { return s.tone; }).length) + ' events</span></div>' +
          '<div class="timeline">' + scans + '</div></div>' +
          VN_banner('info', 'Manual fallback until configured', 'Tracking is mocked for this prototype. When SHIPROCKET_ENABLED=true the gateway calls Shiprocket’s track endpoint and normalises delivered / out_for_delivery / in_transit / dispatched.');
      }
    }
    return VN_detailFrame(VN_crumbTrail(VN_state.drill || []), head + body);
  }
  function VN_detailException(d, tab) {
    var e = VN_find(VN_DELIVERY_EXCEPTIONS, d.id);
    if (!e) return VN_empty('alert', 'Exception not found', 'This delivery exception is no longer available.');
    var tabs = ['Overview', 'Actions'];
    var head = VN_dhead({
      icon: 'alert', name: e.id + ' · ' + e.issue, code: e.batch + ' · ' + e.raised,
      chip: VN_chip(e.status, e.tone),
      facts: '<div class="span-6">' + VN_facts([['Exception', '<span class="num">' + VN_es(e.id) + '</span>'], ['Batch', '<span class="num">' + VN_es(e.batch) + '</span>'], ['Quantity affected', '<span class="num">' + VN_num(e.qty) + '</span>'], ['Severity', VN_es(e.sev)]]) + '</div>' +
        '<div class="span-6">' + VN_facts([['Status', VN_chip(e.status, e.tone)], ['Raised', VN_es(e.raised)], ['Resolution', e.status === 'Resolved' ? 'Replacement dispatched' : 'Open — action needed']]) + '</div>',
      kpis: VN_mKpi('Status', 'alertCircle', e.status, e.sev) +
        VN_mKpi('Affected', 'packageCheck', VN_num(e.qty), 'cards') +
        VN_mKpi('Linked batch', 'truck', e.batch, 'dispatch')
    }, tabs, tab);
    var body = tab === 0
      ? VN_banner('warn', 'Discrepancy queue', 'A short or damaged delivery. Resolve by replacement dispatch, credit note, or raise a support ticket.')
      : '<div class="filter-row"><button class="btn btn-sm btn-primary" data-act="exception-ticket" data-id="' + VN_es(e.id) + '">' + ic('messageSquare') + 'Raise ticket</button>' +
        '<button class="btn btn-sm btn-outline" data-act="exception-resolve" data-id="' + VN_es(e.id) + '">' + ic('checkCircle') + 'Mark resolved</button>' +
        '<button class="btn btn-sm btn-outline" data-act="partial-dispatch" data-id="' + VN_es(e.batch) + '">' + ic('packageCheck') + 'Replacement dispatch</button></div>';
    return VN_detailFrame(VN_crumbTrail(VN_state.drill || []), head + body);
  }
  function VN_detailStudent(d, tab) {
    var s = VN_findStudent(d.id);
    if (!s) return VN_empty('camera', 'Student not found', 'This student record is no longer available.');
    var st = s.stage || 0;
    var tabs = ['Card journey', 'Profile', 'Photos', 'Corrections'];
    var head = VN_dhead({
      icon: 'camera', name: s.name, code: s.adm + ' · ' + s.cls + ' / ' + s.sec + ' · Roll ' + VN_num(s.roll),
      chip: VN_chip(VN_stageLabel(st), VN_stageTone(st)),
      facts: '<div class="span-6">' + VN_facts([['Student', VN_es(s.name)], ['Admission No', '<span class="num">' + VN_es(s.adm) + '</span>'], ['Class / Sec', VN_es(s.cls + ' / ' + s.sec)], ['Roll', '<span class="num">' + VN_num(s.roll) + '</span>']]) + '</div>' +
        '<div class="span-6">' + VN_facts([['Card stage', VN_chip(VN_stageLabel(st), VN_stageTone(st))], ['Profile complete', '<span class="num">' + (s.profilePct || 0) + '%</span>'], ['Photo', VN_chip(s.photo, s.photo === 'Captured' ? 'success' : 'warn')], ['Proof', VN_es(s.proof)]]) + '</div>',
      kpis: VN_mKpi('Card stage', 'printer', (st + 1) + ' / 7', VN_stageLabel(st)) +
        VN_mKpi('Profile', 'database', (s.profilePct || 0) + '%', 'data fields') +
        VN_mKpi('Photo', 'camera', s.photo, s.status)
    }, tabs, tab);
    var body = '';
    if (tab === 0) {
      body = VN_cardJourney(s);
    } else if (tab === 1) {
      body = '<div class="card"><div class="card-title" style="margin-bottom:12px">Record (§5.1)</div>' +
        VN_kv([['Student', VN_es(s.name)], ['Admission No', '<span class="num">' + VN_es(s.adm) + '</span>'], ['Class / Sec', VN_es(s.cls + ' / ' + s.sec)], ['Roll No', '<span class="num">' + VN_num(s.roll) + '</span>'], ['Parent / guardian', VN_es(s.parentName || '—')], ['Guardian contact', '— (PII redacted in console · PRS C28)']]) + '</div>';
    } else if (tab === 2) {
      body = '<div class="card"><div class="card-title" style="margin-bottom:12px">Photo & proof</div>' +
        '<div class="grid-12"><div class="span-6">' + VN_facts([['Photo', VN_chip(s.photo, s.photo === 'Captured' ? 'success' : 'warn')], ['Proof status', VN_es(s.proof)]]) + '</div>' +
        '<div class="span-6">' + VN_facts([['Print-ready', VN_chip(s.status === 'Print-ready' ? 'Yes' : 'No', s.status === 'Print-ready' ? 'success' : 'warn')], ['AI review', s.photo === 'Failed (AI)' ? VN_chip('Needs review', 'danger') : VN_chip('Cleared', 'success')]]) + '</div></div>' +
        '<div class="filter-row" style="margin-top:14px">' +
        (s.photo === 'Needs recapture' ? '<button class="btn btn-sm btn-primary" data-act="student-recapture" data-id="' + VN_es(s.adm) + '">' + ic('camera') + 'Request recapture</button>' : '') +
        '<button class="btn btn-sm btn-outline" data-act="proof-open-approved" data-id="' + VN_es(s.adm) + '">' + ic('eye') + 'View proof</button>' +
        '<button class="btn btn-sm btn-text" data-act="student-softdel" data-id="' + VN_es(s.adm) + '">' + ic('trash') + 'Soft-delete</button></div>' +
        VN_banner('warn', 'Permanent deletion is Super Admin-only', 'Soft-delete is reason-required and reversible. Permanent deletion is never executed here.');
    } else {
      body = VN_banner('info', 'Correction / recapture history', 'Requested, decided and returned corrections for this student are recorded here with the requester and approver roles.');
    }
    return VN_detailFrame(VN_crumbTrail(VN_state.drill || []), head + body);
  }

  /* Soft-deleted student record — read-only detail with restore. Permanent
     delete stays Super Admin-only. Reached from the Students screen queue. */
  function VN_detailSoftDel(d, tab) {
    var s = null;
    (VN_STUDENT_QUEUES.softDeleted || []).forEach(function (x) { if (String(x.adm) === String(d.id)) s = x; });
    if (!s) return VN_empty('camera', 'Record not found', 'This soft-deleted record is no longer in the queue.');
    var head = VN_dhead({
      icon: 'camera', name: s.name, code: s.adm + ' · soft-deleted record',
      chip: VN_chip('Soft-deleted', 'warn'),
      facts: '<div class="span-6">' + VN_facts([['Record', '<span class="num">' + VN_es(s.adm) + '</span>'], ['Student', VN_es(s.name)], ['Reason', VN_es(s.reason)]]) + '</div>' +
        '<div class="span-6">' + VN_facts([['Deleted', VN_es(s.deleted)], ['Deleted by', VN_es(s.by)], ['Action', VN_chip('Restore available', 'info')]]) + '</div>',
      kpis: VN_mKpi('Status', 'alert', 'Soft-deleted', 'not in active directory') +
        VN_mKpi('Action', 'undo', 'Restore', 'audited & reversible')
    }, ['Overview'], tab || 0);
    var body =
      VN_banner('warn', 'Soft-deleted, not gone', 'This record was removed from the active directory. It can be restored while it sits in this queue — restoration is audited and reversible.') +
      '<div class="card" style="margin-top:16px"><div class="card-head"><div class="card-title">Restore this record</div></div>' +
      '<div style="margin-top:10px;display:flex;gap:10px;flex-wrap:wrap">' +
      '<button class="btn btn-primary" data-act="student-restore" data-id="' + VN_es(s.adm) + '">' + ic('undo') + 'Restore ' + VN_es(s.name) + '</button>' +
      '<button class="btn btn-outline" data-act="drill-back">' + ic('arrowLeft') + 'Back to queue</button></div></div>' +
      VN_lockedBtn('Permanently delete this record', 'Permanent deletion is a Super Admin-only approval (audited)');
    return VN_detailFrame(VN_crumbTrail(VN_state.drill || []), head + body);
  }

  var VN_details = {
    client: VN_detailClient,
    project: VN_detailProject,
    order: VN_detailOrder,
    quote: VN_detailQuote,
    sub: VN_detailSub,
    staff: VN_detailStaff,
    txn: VN_detailTxn,
    online: VN_detailOnline,
    ticket: VN_detailTicket,
    report: VN_detailReport,
    task: VN_detailTask,
    fe: VN_detailFe,
    batch: VN_detailBatch,
    exception: VN_detailException,
    student: VN_detailStudent,
    softdel: VN_detailSoftDel
  };

  /* V-card Fee / Payment — school-configurable extras (settings store → vcard_extras). */
  function VN_screenVcardFee() {
    var sel = VN_state.vcfClient || (VN_clients[0] && VN_clients[0].id);
    var client = null; for (var i = 0; i < VN_clients.length; i++) if (VN_clients[i].id === sel) client = VN_clients[i];
    var ex = VN_state.vcardFee[sel] || {};
    var upiLink = 'upi://pay?pa=' + encodeURIComponent(ex.upiId || '') + '&pn=' + encodeURIComponent((client && client.name) || '') + '&cu=INR';
    if (ex.feeAmount) upiLink += '&am=' + String(ex.feeAmount).replace(/[^0-9.]/g, '');
    var qrImg = ex.upiId
      ? '<img src="https://api.qrserver.com/v1/create-qr-code/?size=180x180&color=00696e&bgcolor=ffffff&margin=0&data=' + encodeURIComponent(upiLink) + '" alt="Fee QR" style="width:130px;height:130px">'
      : (ex.feeQr ? '<img src="' + VN_es(ex.feeQr) + '" alt="Fee QR" style="width:130px;height:130px;object-fit:contain">' : '');
    var opts = VN_clients.filter(function (c) { return c.direct; }).map(function (c) {
      return '<option value="' + VN_es(c.id) + '"' + (c.id === sel ? ' selected' : '') + '>' + VN_es(c.name) + '</option>';
    }).join('');
    return VN_pageHead('V-card Fee / Payment', 'School apne public V-card par fee/payment block khud set karta hai. Ye settings school ke student V-card par render hoti hain (settings store → vcard_extras).') +
      '<div class="vn-stack">' +
      '<div class="card"><div class="card-head"><div class="card-title">School ke liye configure karein</div></div>' +
        '<div class="grid-12">' +
        '<div class="span-6"><div class="field"><label>School / Client</label><select id="vcfClient">' + opts + '</select></div></div>' +
        '<div class="span-6"><div class="field"><label>UPI ID (school@upi) — QR khud generate hoga</label><input id="vcfUpi" value="' + VN_es(ex.upiId || '') + '" placeholder="school@upi"></div></div>' +
        '<div class="span-6"><div class="field"><label>Fee QR image link (ya upar UPI ID)</label><input id="vcfQr" value="' + VN_es(ex.feeQr || '') + '" placeholder="https://cdn/fee.png"></div></div>' +
        '<div class="span-6"><div class="field"><label>Fee amount (₹)</label><input id="vcfAmt" value="' + VN_es(ex.feeAmount || '') + '" placeholder="1500"></div></div>' +
        '<div class="span-6"><div class="field"><label>Payment link (Pay Online button)</label><input id="vcfPay" value="' + VN_es(ex.paymentLink || '') + '" placeholder="https://razorpay.me/..."></div></div>' +
        '<div class="span-6"><div class="field"><label>Hero video (page ke sabse upar mp4)</label><input id="vcfHero" value="' + VN_es(ex.heroVideo || '') + '" placeholder="https://cdn/hero.mp4"></div></div>' +
        '<div class="span-6"><div class="field"><label>YouTube channel URL</label><input id="vcfYt" value="' + VN_es(ex.youtube || '') + '" placeholder="https://youtube.com/@school"></div></div>' +
        '</div>' +
        '<div style="margin-top:14px"><button class="btn btn-primary" data-act="save-vcard-fee">' + ic('check') + ' Save Fee / Payment</button></div>' +
      '</div>' +
      '<div class="card"><div class="card-head"><div class="card-title">Preview — is school ka V-card fee block</div></div>' +
        '<div style="display:flex;gap:20px;align-items:flex-start;flex-wrap:wrap">' +
        (ex.feeAmount ? '<div><div class="kpi-value num">₹' + VN_es(ex.feeAmount) + '</div><div class="cell-sub">Fee amount</div></div>' : '') +
        (qrImg ? '<div style="text-align:center"><div style="background:#fff;border:1px solid var(--outline-variant);border-radius:10px;padding:8px;display:inline-block">' + qrImg + '</div><div class="cell-sub" style="margin-top:6px">' + VN_es(ex.upiId || 'Fee QR') + '</div></div>' : '') +
        (ex.paymentLink ? '<a class="btn btn-primary" href="' + VN_es(ex.paymentLink) + '" target="_blank" rel="noopener">Pay Online</a>' : '') +
        '</div>' +
        (!(ex.upiId || ex.feeQr || ex.feeAmount || ex.paymentLink) ? '<div class="cell-sub">Abhi kuch set nahi — upar fields bharo aur Save karo.</div>' : '') +
      '</div>' +
      '</div>';
  }

  function VN_saveVcardFee() {
    var selEl = document.getElementById('vcfClient');
    var sel = selEl ? selEl.value : VN_state.vcfClient;
    var g = function (id) { var e = document.getElementById(id); return e ? e.value.trim() : ''; };
    VN_state.vcardFee[sel] = { upiId: g('vcfUpi'), feeQr: g('vcfQr'), feeAmount: g('vcfAmt'), paymentLink: g('vcfPay'), heroVideo: g('vcfHero'), youtube: g('vcfYt') };
    try { localStorage.setItem('vn_vcard_fee', JSON.stringify(VN_state.vcardFee)); } catch (e) {}
    window.W_toast('V-card fee/payment saved — school ke student V-card par render hoga');
    VN_render();
  }

  /* =================== PRS C81 — Financial documents ===================
     Six-document set: Quotation, Proforma Invoice, Tax Invoice, Payment
     Receipt, Credit Note, Payment Link. Mock/demo generation only — every
     generated document carries a unique number, issue date, legal issuer +
     customer, a GST breakdown and references. Quotations, proformas and
     receipts never substitute a tax invoice; credit notes reference the
     original invoice. No backend calls — records live in memory. */
  var VN_ME_GSTIN = '27AABCU9603R1ZM';
  var VN_FDOC_CATALOG = [
    { type: 'Quotation', code: 'QT', icon: 'receipt', purpose: 'Commercial offer to the customer — price, quantity and validity.', gst: 'Indicative (offer stage, not a tax document)', refOf: null, series: 'QT-2026' },
    { type: 'Proforma Invoice', code: 'PI', icon: 'fileText', purpose: 'Payment request raised after the quotation is accepted.', gst: 'Indicative — not a tax invoice', refOf: 'Quotation', series: 'PI-2026' },
    { type: 'Tax Invoice', code: 'TI', icon: 'fileText', purpose: 'Official sales invoice issued under the seller’s GST rules.', gst: 'GST charged — CGST 9% + SGST 9%', refOf: 'Proforma Invoice', series: 'TI-2026' },
    { type: 'Payment Receipt', code: 'PR', icon: 'creditCard', purpose: 'Acknowledges a verified advance, partial or final payment.', gst: 'Not applicable — payment acknowledgement', refOf: 'Tax Invoice', series: 'PR-2026' },
    { type: 'Credit Note', code: 'CN', icon: 'refresh', purpose: 'Approved refund or reduction against an issued invoice.', gst: 'Reverses GST on the adjusted amount', refOf: 'Tax Invoice', series: 'CN-2026' },
    { type: 'Payment Link', code: 'PL', icon: 'wallet', purpose: 'Collection of a specified amount via an online gateway link.', gst: 'Collected amount settles against the invoice', refOf: 'Tax Invoice', series: 'PL-2026' }
  ];
  var VN_fdocSeq = { QT: 1, PI: 1, TI: 1, PR: 1, CN: 1, PL: 1 };
  var VN_FDOCS = [];
  var VN_FDOC_FALLBACK_REF = { 'Quotation': 'QT-2026-1000', 'Proforma Invoice': 'PI-2026-1000', 'Tax Invoice': 'TI-2026-1000' };
  /* Customers with a GSTIN, cycled so each generated document names a real
     mock customer + GSTIN. */
  var VN_FDOC_CUSTOMERS = VN_clients.filter(function (c) { return c.gstin; });

  function VN_genFdoc(type) {
    var def = null;
    for (var i = 0; i < VN_FDOC_CATALOG.length; i++) if (VN_FDOC_CATALOG[i].type === type) def = VN_FDOC_CATALOG[i];
    if (!def) return null;
    if (type === 'Payment Link') {
      window.W_toast('Payment Link is generated from the V-card Fee / Payment screen');
      return null;
    }
    var cust = VN_FDOC_CUSTOMERS.length ? VN_FDOC_CUSTOMERS[VN_FDOCS.length % VN_FDOC_CUSTOMERS.length] : VN_clients[0];
    var base = 150000 + ((VN_FDOCS.length * 21400) % 90000);
    var gstRate = 18;
    var gst = Math.round(base * gstRate / 100);
    var num = def.series + '-' + String(1000 + (VN_fdocSeq[def.code] || 1));
    VN_fdocSeq[def.code] = (VN_fdocSeq[def.code] || 1) + 1;
    var refs = [];
    if (def.refOf) {
      var parent = null;
      for (var j = VN_FDOCS.length - 1; j >= 0; j--) if (VN_FDOCS[j].type === def.refOf) { parent = VN_FDOCS[j]; break; }
      refs.push({ type: def.refOf, number: parent ? parent.number : (VN_FDOC_FALLBACK_REF[def.refOf] || '—') });
    }
    var rec = {
      id: 'FD-' + (VN_FDOCS.length + 1), type: type, code: def.code, number: num,
      issueDate: '02 Dec 2026', issuer: VN_ME.name, issuerGstin: VN_ME_GSTIN,
      customer: cust.name, customerGstin: cust.gstin || '—',
      base: base, gstRate: gstRate, cgst: Math.round(gst / 2), sgst: gst - Math.round(gst / 2),
      gst: gst, total: base + gst, refs: refs, status: 'Generated', tone: 'info'
    };
    VN_FDOCS.push(rec);
    return rec;
  }

  function VN_fdocRefText(f) {
    if (!f.refs || !f.refs.length) return '— (top of chain)';
    return f.refs.map(function (r) { return r.type + ' ' + r.number; }).join(', ');
  }

  function VN_screenFinDocs() {
    var cards = VN_FDOC_CATALOG.map(function (d) {
      var isPL = d.type === 'Payment Link';
      var btn = isPL
        ? '<button class="btn btn-sm btn-outline" data-nav="vcard-fee">' + ic('wallet') + 'Open Payment Link</button>'
        : '<button class="btn btn-sm btn-primary" data-act="fdoc-gen" data-ftype="' + VN_es(d.type) + '">' + ic('plus') + 'Generate</button>';
      return '<div class="card vn-doc-card">' +
        '<div class="vn-doc-top"><span class="vn-doc-ic">' + ic(d.icon) + '</span><span class="chip">' + VN_es(d.code) + ' series</span></div>' +
        '<div class="card-title" style="margin-top:10px">' + VN_es(d.type) + '</div>' +
        '<div class="cell-sub">' + VN_es(d.purpose) + '</div>' +
        '<dl class="kv" style="margin-top:10px"><dt>GST</dt><dd>' + VN_es(d.gst) + '</dd>' +
        '<dt>References</dt><dd>' + VN_es(d.refOf || '— (top of chain)') + '</dd></dl>' +
        '<div style="margin-top:12px">' + btn + '</div></div>';
    }).join('');
    var rows = VN_FDOCS.map(function (f) {
      return { drill: null, cells: [
        '<span class="cell-main num">' + VN_es(f.number) + '</span><div class="cell-sub">' + VN_es(f.type) + '</div>',
        '<span class="cell-sub num">' + VN_es(f.issueDate) + '</span>',
        '<span class="cell-main">' + VN_es(f.customer) + '</span><div class="cell-sub num">' + VN_es(f.customerGstin) + '</div>',
        '<span class="num">' + VN_inr(f.gst) + '</span>',
        '<span class="num">' + VN_inr(f.total) + '</span>',
        '<span class="cell-sub">' + VN_es(VN_fdocRefText(f)) + '</span>',
        VN_chip(f.status, f.tone),
        '<div class="row-actions"><button class="btn btn-sm btn-tonal" data-act="fdoc-view" data-id="' + VN_es(f.id) + '">' + ic('eye') + 'View</button></div>'
      ] };
    });
    return VN_pageHead('Financial Documents', 'Six-document set (C81): Quotation, Proforma Invoice, Tax Invoice, Payment Receipt, Credit Note and Payment Link. Mock generation only — each document carries a unique number, issue date, legal issuer + customer, a GST breakdown and references. Quotations, proformas and receipts never substitute a tax invoice; credit notes reference the original invoice.',
        '<span class="chip">' + VN_num(VN_FDOC_CATALOG.length) + ' document types</span>') +
      '<div class="vn-doc-grid">' + cards + '</div>' +
      '<div class="card" style="margin-top:20px"><div class="card-head"><div class="card-title">Generated documents</div><span class="card-action chip">' + VN_num(VN_FDOCS.length) + ' on file</span></div>' +
      (VN_FDOCS.length
        ? '<div class="table-wrap"><table class="data">' + VN_th('Document', 'Issue date', 'Customer', 'GST', 'Total', 'References', 'Status', 'Actions') + '<tbody>' +
          rows.map(function (r) { return '<tr>' + r.cells.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>'
        : VN_empty('fileText', 'No documents generated yet', 'Use Generate on a document type above to create a mock record. Payment Link already works from V-card Fee / Payment.')) +
      '</div>';
  }

  function VN_viewFdoc(id) {
    var f = VN_find(VN_FDOCS, id);
    if (!f) return;
    var body = document.getElementById('vnFdocBody');
    if (!body) return;
    var refsHtml = (f.refs && f.refs.length)
      ? f.refs.map(function (r) { return '<dt>References · ' + VN_es(r.type) + '</dt><dd class="num">' + VN_es(r.number) + '</dd>'; }).join('')
      : '<dt>References</dt><dd>— (top of the document chain)</dd>';
    body.innerHTML =
      '<div class="vn-fdoc-prev">' +
      '<div class="vn-fdoc-head"><div><div class="card-title">' + VN_es(f.type) + '</div><div class="card-sub num">' + VN_es(f.number) + '</div></div>' + VN_chip(f.status, f.tone) + '</div>' +
      '<div class="grid-12" style="margin-top:14px">' +
        '<div class="span-6">' + VN_facts([['Legal issuer', VN_es(f.issuer)], ['Issuer GSTIN', '<span class="num">' + VN_es(f.issuerGstin) + '</span>'], ['Service city', VN_es(VN_ME.city)]]) + '</div>' +
        '<div class="span-6">' + VN_facts([['Customer', VN_es(f.customer)], ['Customer GSTIN', '<span class="num">' + VN_es(f.customerGstin) + '</span>'], ['Issue date', '<span class="num">' + VN_es(f.issueDate) + '</span>']]) + '</div>' +
      '</div>' +
      '<dl class="kv" style="margin-top:14px">' + refsHtml + '</dl>' +
      '<div class="card" style="margin-top:14px"><div class="card-title">GST breakdown</div>' +
        '<dl class="kv" style="margin-top:8px">' +
        '<dt>Taxable value</dt><dd class="num">' + VN_inr(f.base) + '</dd>' +
        '<dt>CGST @ ' + VN_num(f.gstRate / 2) + '%</dt><dd class="num">' + VN_inr(f.cgst) + '</dd>' +
        '<dt>SGST @ ' + VN_num(f.gstRate / 2) + '%</dt><dd class="num">' + VN_inr(f.sgst) + '</dd>' +
        '<dt>Total GST</dt><dd class="num">' + VN_inr(f.gst) + '</dd>' +
        '<dt>Grand total</dt><dd class="num">' + VN_inr(f.total) + '</dd>' +
        '</dl></div>' +
      VN_banner('info', 'Document standing', f.type === 'Tax Invoice'
        ? 'Official sales invoice under GST. Issued invoices are never silently overwritten (C8, C86).'
        : 'Quotations, proformas and receipts never substitute a tax invoice (C81).') +
      '</div>';
    window.W_openModal('vnModalFdoc');
  }

  /* =================== PRS C82 — Default payment terms ===================
     50% advance before production / 50% balance before dispatch by default.
     Main Vendors set the advance % within Super Admin limits. The system
     calculates advance, balance and outstanding; production and dispatch
     stay blocked until the payment condition is met or an authorised
     exception is recorded. */
  var VN_PAYTERMS = (function () {
    var d = { advance: 50, limitMin: 25, limitMax: 75, selOrder: 'PO-3311' };
    try {
      var s = JSON.parse(localStorage.getItem('vn_payterms') || '{}');
      if (s && s.advance) d.advance = Number(s.advance);
    } catch (e) {}
    return d;
  })();
  var VN_PT_ORDERS = [
    { id: 'PO-3311', name: 'Kendriya Vidyalaya', total: 230400, paid: 57600 },
    { id: 'PO-3317', name: 'Delhi Public School Pune', total: 374400, paid: 187200 },
    { id: 'PO-3321', name: 'Jawahar Navodaya Vidyalaya', total: 88200, paid: 88200 },
    { id: 'PO-3318', name: 'Delhi Public School Pune', total: 64000, paid: 0 }
  ];
  function VN_paySplit(total, paid) {
    var t = Number(total) || 0, p = Number(paid) || 0;
    var advPct = Number(VN_PAYTERMS.advance) || 50;
    var advance = Math.round(t * advPct / 100);
    return { advPct: advPct, balPct: 100 - advPct, total: t, advance: advance, balance: Math.max(t - advance, 0), paid: p, outstanding: Math.max(t - p, 0) };
  }
  function VN_gateStatus(total, paid) {
    var s = VN_paySplit(total, paid);
    if (s.outstanding <= 0) return { tone: 'success', text: 'Fully settled', note: 'Payment condition met — production and dispatch are not gated.' };
    if (s.paid >= s.advance) return { tone: 'warn', text: 'Advance met · balance due before dispatch', note: 'Advance condition met, so production may proceed. Dispatch stays blocked until the ' + VN_num(s.balPct) + '% balance is received or an authorised exception is recorded (C82).' };
    return { tone: 'danger', text: 'Advance not met · production blocked', note: 'Production stays blocked until the ' + VN_num(s.advPct) + '% advance is received or an authorised exception is recorded (C82).' };
  }
  function VN_screenPayTerms() {
    var t = VN_PAYTERMS, bal = 100 - t.advance;
    var sel = VN_find(VN_PT_ORDERS, t.selOrder) || VN_PT_ORDERS[0];
    var ss = VN_paySplit(sel.total, sel.paid), sg = VN_gateStatus(sel.total, sel.paid);
    var cfg = '<div class="card"><div class="card-head"><div class="card-title">Terms configuration</div><span class="card-action chip">' + VN_num(t.limitMin) + '–' + VN_num(t.limitMax) + '% Super Admin limit</span></div>' +
      '<div class="grid-12">' +
      '<div class="span-6"><div class="field"><label for="ptAdv">Advance % (before production)</label><input id="ptAdv" type="number" min="' + VN_num(t.limitMin) + '" max="' + VN_num(t.limitMax) + '" value="' + VN_num(t.advance) + '"></div>' +
      '<div class="cell-sub">Balance before dispatch = ' + VN_num(bal) + '%. Platform default is 50% / 50%. Individual quotations may set other terms (C82).</div></div>' +
      '<div class="span-6">' + VN_banner('info', 'Who sets what', 'Super Admin controls platform defaults and the ' + VN_num(t.limitMin) + '–' + VN_num(t.limitMax) + '% limits. Main Vendors set terms within those limits; Sub Vendors follow their Main Vendor. Credit or deferred-payment exceptions need authorised approval (C82).') + '</div>' +
      '</div><div style="margin-top:14px"><button class="btn btn-primary" data-act="pt-save">' + ic('check') + 'Save payment terms</button></div></div>';
    var selCard = '<div class="card"><div class="card-head"><div class="card-title">Order payment summary — ' + VN_es(sel.id) + '</div><span class="card-action chip">' + VN_es(sel.name) + '</span></div>' +
      '<div class="vn-dkpi">' +
      VN_mKpi('Order value', 'wallet', VN_inr(sel.total), 'total contract value') +
      VN_mKpi('Advance (' + VN_num(ss.advPct) + '%)', 'creditCard', VN_inr(ss.advance), 'due before production') +
      VN_mKpi('Balance (' + VN_num(ss.balPct) + '%)', 'fileText', VN_inr(ss.balance), 'due before dispatch') +
      VN_mKpi('Outstanding', 'alertCircle', VN_inr(ss.outstanding), 'paid ' + VN_inr(ss.paid)) +
      '</div>' +
      '<div class="vn-split"><div class="vn-split-bar"><span class="vn-seg adv" style="width:' + VN_num(ss.advPct) + '%">Advance ' + VN_num(ss.advPct) + '%</span><span class="vn-seg bal" style="width:' + VN_num(ss.balPct) + '%">Balance ' + VN_num(ss.balPct) + '%</span></div></div>' +
      '<div style="margin-top:14px">' + VN_banner(sg.tone, 'Payment gate — ' + sg.text, sg.note) + '</div></div>';
    var orderRows = VN_PT_ORDERS.map(function (o) {
      var s = VN_paySplit(o.total, o.paid), g = VN_gateStatus(o.total, o.paid);
      return '<tr' + (o.id === sel.id ? ' class="vn-row-sel"' : '') + ' data-act="pt-order" data-id="' + VN_es(o.id) + '" tabindex="0">' +
        '<td><span class="cell-main num">' + VN_es(o.id) + '</span><div class="cell-sub">' + VN_es(o.name) + '</div></td>' +
        '<td class="num">' + VN_inr(o.total) + '</td>' +
        '<td class="num">' + VN_inr(s.advance) + '</td>' +
        '<td class="num">' + VN_inr(s.balance) + '</td>' +
        '<td class="num">' + VN_inr(o.paid) + '</td>' +
        '<td class="num">' + VN_inr(s.outstanding) + '</td>' +
        '<td>' + VN_chip(g.text, g.tone) + '</td></tr>';
    }).join('');
    var ordersCard = '<div class="card" style="margin-top:20px"><div class="card-head"><div class="card-title">Payment split by order</div><span class="card-action chip">' + VN_num(VN_PT_ORDERS.length) + ' orders</span></div>' +
      '<div class="table-wrap"><table class="data">' + VN_th('Order', 'Order value', 'Advance', 'Balance', 'Paid', 'Outstanding', 'Payment gate') + '<tbody>' + orderRows + '</tbody></table></div>' +
      '<div style="margin-top:14px">' + VN_banner('info', 'Production / dispatch gate', 'Production is released only after the advance condition is met, and dispatch only after the balance is received — unless an authorised exception is recorded (C82). Click an order to focus it above.') + '</div></div>';
    return VN_pageHead('Payment Terms', 'Default terms (C82): ' + VN_num(t.advance) + '% advance before production and ' + VN_num(bal) + '% balance before dispatch. Main Vendors set terms within Super Admin limits; the system calculates advance, balance and outstanding.',
        '<span class="chip primary">' + VN_num(t.advance) + '/' + VN_num(bal) + ' advance / balance</span>') +
      cfg + selCard + ordersCard;
  }
  function VN_savePayTerms() {
    var el = document.getElementById('ptAdv');
    if (!el) return;
    var v = Math.round(Number(el.value));
    if (!isFinite(v)) { window.W_toast('Enter a valid advance percentage'); return; }
    if (v < VN_PAYTERMS.limitMin) v = VN_PAYTERMS.limitMin;
    if (v > VN_PAYTERMS.limitMax) v = VN_PAYTERMS.limitMax;
    VN_PAYTERMS.advance = v;
    try { localStorage.setItem('vn_payterms', JSON.stringify({ advance: v })); } catch (e) {}
    window.W_toast('Payment terms saved — ' + VN_num(v) + '% advance / ' + VN_num(100 - v) + '% balance (within Super Admin limits)');
    VN_render();
  }

  var VN_screens = {
    dashboard: VN_screenDashboard,
    today: VN_screenToday,
    clients: VN_screenClients,
    projects: VN_screenProjects,
    data: VN_screenData,
    design: VN_screenDesign,
    quotes: VN_screenQuotes,
    orders: VN_screenOrders,
    'online-orders': VN_screenOnlineOrders,
    'vcard-fee': VN_screenVcardFee,
    subs: VN_screenSubs,
    priority: VN_screenPriority,
    profile: VN_screenProfile,
    staff: VN_screenStaff,
    rates: VN_screenRates,
    wallet: VN_screenWallet,
    field: VN_screenField,
    students: VN_screenStudents,
    delivery: VN_screenDelivery,
    support: VN_screenSupport,
    reports: VN_screenReports,
    expenses: VN_screenExpenses,
    commission: VN_screenCommission,
    fdocs: VN_screenFinDocs,
    payterms: VN_screenPayTerms,
    settings: VN_screenSettings,
    audit: VN_screenAudit,
    designstudio: VN_screenDesignStudio
  };

  /* ------------------------------ render ------------------------------ */
  /* ===================== HIERARCHICAL DRILL-DOWN ======================
     View navigation only. VN_state.drill is a stack of
     {entity, id, tab}; when non-empty the detail view renders instead of
     the route list. Back pops one level; breadcrumbs jump to any parent.
     Every detail uses the shared .card / .kpi / .table-wrap > table.data /
     .tabs / .tab / .timeline / .kv / .chip / .btn vocabulary. Rows inside a
     tab carry [data-drill] to go DEEPER. No business rules are changed. */
  var VN_ENT = {
    client: { route: 'clients', icon: 'school' },
    project: { route: 'projects', icon: 'layers' },
    quote: { route: 'quotes', icon: 'receipt' },
    order: { route: 'orders', icon: 'printer' },
    sub: { route: 'subs', icon: 'factory' },
    staff: { route: 'staff', icon: 'user' },
    txn: { route: 'wallet', icon: 'wallet' },
    online: { route: 'online-orders', icon: 'globe' },
    ticket: { route: 'support', icon: 'messageSquare' },
    report: { route: 'reports', icon: 'barChart' },
    task: { route: 'field', icon: 'map' },
    fe: { route: 'field', icon: 'user' },
    batch: { route: 'delivery', icon: 'truck' },
    exception: { route: 'delivery', icon: 'alert' },
    student: { route: 'students', icon: 'camera' }
  };

  function VN_find(list, id) {
    var hit = null;
    for (var i = 0; i < list.length; i++) { if (String(list[i].id) === String(id)) { hit = list[i]; break; } }
    return hit;
  }
  function VN_byClient(list, cid) {
    return list.filter(function (x) { return x.client === cid; });
  }
  /* Resolve the project a print order belongs to (parent chain PO → Project). */
  function VN_orderProject(o) {
    if (o.proj) { var p = VN_find(VN_projects, o.proj); if (p) return p; }
    var hits = VN_byClient(VN_projects, o.client);
    return hits[0] || null;
  }

  /* ========================================================================
     Cross-cutting shell features (Blueprint v2): context switcher, notification
     centre, universal task centre, global search, clickable KPI drill-through.
     Scope is ALWAYS the vendor's own assigned data — never platform-wide.
     ======================================================================== */

  /* ---- scope filtering (mock, deterministic, own-scope only) ---- */
  var VN_SUB_CLIENTS = { mID1009: ['C-2206', 'C-2211', 'C-2214', 'C-2215'], mID1010: ['C-2201', 'C-2205', 'C-2214'] };
  function VN_scopeClients() {
    var s = VN_state.scope;
    if (!s) return VN_clients;
    var out = VN_clients;
    if (s.vendor && s.vendor !== 'mID1008') {
      var allow = VN_SUB_CLIENTS[s.vendor] || [];
      out = out.filter(function (c) { return allow.indexOf(c.id) > -1; });
    }
    if (s.client) out = out.filter(function (c) { return c.id === s.client; });
    if (s.year) out = out.filter(function (c) { return c.ay === s.year; });
    return out;
  }
  function VN_scopeProjects() {
    var ids = {}; VN_scopeClients().forEach(function (c) { ids[c.id] = 1; });
    var s = VN_state.scope;
    return VN_projects.filter(function (p) {
      if (!ids[p.client]) return false;
      if (s && s.project && p.id !== s.project) return false;
      return true;
    });
  }
  function VN_scopeOrders() {
    var projs = {}; VN_scopeProjects().forEach(function (p) { projs[p.id] = 1; });
    var clients = {}; VN_scopeClients().forEach(function (c) { clients[c.id] = 1; });
    return VN_orders.filter(function (o) {
      if (!clients[o.client]) return false;
      var pj = VN_orderProject(o);
      if (pj && !projs[pj.id]) return false;
      return true;
    });
  }
  /* Named list filters (KPI drill-through). listFilter = { key, label }. */
  function VN_orderMatchesFilter(o, key) {
    var st = VN_PO_STAGES[o.id] != null ? VN_PO_STAGES[o.id] : 0;
    if (key === 'production') return o.status === 'In Production' || (st >= 4 && st < 7);
    if (key === 'release') return o.status === 'Verified';
    if (key === 'dispatch') return o.status === 'Dispatched' || st >= 6;
    return true;
  }
  function VN_filteredOrders() {
    var f = VN_state.listFilter, list = VN_scopeOrders();
    if (!f || f.route !== 'orders' || !f.key) return list;
    return list.filter(function (o) { return VN_orderMatchesFilter(o, f.key); });
  }
  function VN_filterBanner() {
    var f = VN_state.listFilter;
    if (!f || !f.label) return '';
    return '<div class="vn-listfilter">' + ic('filter') +
      '<span class="grow">' + VN_es(f.label) + '</span>' +
      '<button class="btn btn-sm btn-text" data-act="clear-filter">Clear filter ' + ic('x') + '</button></div>';
  }
  /* Deep-link helper used by notifications, tasks and search. */
  function VN_goDrill(entity, id) {
    var ent = VN_ENT[entity];
    if (ent && ent.route) { VN_state.route = ent.route; VN_renderNav(); }
    VN_state.listFilter = null;
    VN_state.drill = null;
    VN_drillOpen(entity, id);
  }
  function VN_applyListFilter(f) {
    VN_state.listFilter = f;
    VN_state.route = f.route;
    VN_state.drill = null;
    VN_renderNav();
    VN_render();
  }

  /* ---- popover plumbing ---- */
  var VN_POPS = ['vnPopCtx', 'vnPopNotifs', 'vnPopTasks'];
  function VN_closePops(except) {
    VN_POPS.forEach(function (id) {
      if (id === except) return;
      var p = document.getElementById(id);
      if (p) p.classList.remove('open');
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-act="toggle-ctx"],[data-act="toggle-notifs"],[data-act="toggle-tasks"]'), function (b) {
      if (b.getAttribute('aria-controls') !== except) b.setAttribute('aria-expanded', 'false');
    });
  }
  function VN_togglePop(id) {
    var p = document.getElementById(id);
    if (!p) return;
    var willOpen = !p.classList.contains('open');
    VN_closePops(id);
    if (willOpen) p.classList.add('open');
    var btn = document.querySelector('[aria-controls="' + id + '"]');
    if (btn) btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
  }
  function VN_closeSearch() {
    var pop = document.getElementById('vnSearchPop');
    if (pop) pop.classList.remove('open');
  }

  /* ---- notification centre ---- */
  var VN_notifs = [
    { id: 'N01', cat: 'AI-processing result', icon: 'zap', title: '62 AI photo jobs failed', meta: 'Blur / low light · reprocess or recapture (C20, C29)', ago: '12m', read: false, entity: 'project', ref: 'P-5001' },
    { id: 'N02', cat: 'Order confirmation', icon: 'printer', title: 'PO-3311 verified — ready to release', meta: 'Confirm payment eligibility before release (BR-093)', ago: '38m', read: false, entity: 'order', ref: 'PO-3311' },
    { id: 'N03', cat: 'Proof review / approval', icon: 'eye', title: '2 proofs awaiting Principal', meta: 'P-5005 sent 24 Nov · P-5002 in Proof Rework', ago: '1h', read: false, entity: 'project', ref: 'P-5005' },
    { id: 'N04', cat: 'Proof review / approval', icon: 'checkCircle', title: 'Proof PF-7690 approved', meta: 'PRJ-2208 cleared for print order', ago: '3h', read: true, entity: 'project', ref: 'PRJ-2208' },
    { id: 'N05', cat: 'Dispatch / delivery', icon: 'truck', title: 'PO-3321 dispatched', meta: 'Balaji Courier Hub · BCH-2026-88431 · ETA 25 Nov', ago: '5h', read: true, entity: 'order', ref: 'PO-3321' },
    { id: 'N06', cat: 'Payment / invoice', icon: 'receipt', title: 'Invoice INV-8842 part paid', meta: '₹1,44,000 received · ₹25,920 balance', ago: '1d', read: true, entity: 'txn', ref: 'WL-7718' },
    { id: 'N07', cat: 'Production milestone', icon: 'activity', title: 'PO-3317 reached Printing stage', meta: 'mID1009 · 3,120 cards on the line', ago: '1d', read: true, entity: 'order', ref: 'PO-3317' },
    { id: 'N08', cat: 'Data correction', icon: 'database', title: 'Import B-3306 — 28 rows rejected', meta: 'DPS Pune master · fix and re-upload the rejected rows', ago: '2d', read: true, entity: 'project', ref: 'PRJ-2201' },
    { id: 'N09', cat: 'Student / photo collection', icon: 'camera', title: 'Photo collection 92% complete', meta: 'PRJ-2208 · 902 of 980 photos captured', ago: '2d', read: true, entity: 'project', ref: 'PRJ-2208' },
    { id: 'N10', cat: 'Support ticket', icon: 'messageSquare', title: 'Lanyard colour mismatch', meta: 'CMP-448 · Delhi Public School Pune · under review', ago: '3d', read: true, entity: 'client', ref: 'C-2214' },
    { id: 'N11', cat: 'SLA / escalation', icon: 'alert', title: 'SLA at risk — proof rework', meta: 'P-5002 in rework 6 days · breaches 7-day SLA', ago: '3d', read: false, entity: 'project', ref: 'P-5002' },
    { id: 'N12', cat: 'Assignment change', icon: 'userCheck', title: 'Designer reassigned', meta: 'Farida K. now owns PRJ-2201 proof cycle', ago: '4d', read: true, entity: 'staff', ref: 'U-613' }
  ];
  function VN_unreadCount() {
    var n = 0; VN_notifs.forEach(function (x) { if (!x.read) n++; }); return n;
  }
  function VN_renderNotifPanel() {
    var list = document.getElementById('vnNotifList');
    if (!list) return;
    var sub = document.getElementById('vnNotifSub');
    if (sub) sub.textContent = VN_unreadCount() + ' unread · own data only · mID1008';
    list.innerHTML = VN_notifs.map(function (n) {
      return '<button class="vn-pop-item ' + (n.read ? 'read' : 'unread') + '" data-act="notif-open" data-entity="' + n.entity + '" data-id="' + VN_es(n.ref) + '" data-nid="' + n.id + '" aria-label="' + VN_es(n.title) + '">' +
        '<span class="pi-icon">' + ic(n.icon) + '</span>' +
        '<span class="pi-body"><span class="pi-title">' + VN_es(n.title) + '</span>' +
        '<span class="pi-meta">' + VN_es(n.meta) + '</span>' +
        '<span class="pi-row2">' + VN_chip(n.cat, n.read ? '' : 'primary') + '</span></span>' +
        '<span class="pi-time">' + VN_es(n.ago) + '</span>' +
        '<span class="pi-dot"></span></button>';
    }).join('');
  }
  function VN_markAllRead() {
    VN_notifs.forEach(function (n) { n.read = true; });
    VN_renderNotifPanel();
    VN_updateBadges();
    window.W_toast('All notifications marked read');
  }

  /* ---- universal task centre ---- */
  var VN_tasks = [
    { id: 'T1', tab: 'overdue', title: 'Approve proof v2 (rework overdue)', ref: 'P-5002', owner: 'Rahul M.', due: 'Was due 20 Nov', overdue: true, priority: 'High', pTone: 'danger', next: 'Open Design & Proof', age: '6d', entity: 'project', id2: 'P-5002' },
    { id: 'T2', tab: 'overdue', title: 'Resolve lanyard colour mismatch', ref: 'CMP-448', owner: 'You', due: 'Was due 24 Nov', overdue: true, priority: 'Medium', pTone: 'warn', next: 'Review complaint', age: '4d', entity: 'client', id2: 'C-2214' },
    { id: 'T3', tab: 'today', title: 'Confirm payment eligibility & release PO-3311', ref: 'PO-3311', owner: 'You', due: 'Due today 18:00', overdue: false, priority: 'High', pTone: 'danger', next: 'Open print order', age: '2d', entity: 'order', id2: 'PO-3311' },
    { id: 'T4', tab: 'today', title: 'Reprocess 62 failed AI photo jobs', ref: 'P-5001', owner: 'Meena J.', due: 'Due today', overdue: false, priority: 'High', pTone: 'danger', next: 'Open Data & Photos', age: '1d', entity: 'project', id2: 'P-5001' },
    { id: 'T5', tab: 'approvals', title: 'Principal approval pending — proof v2', ref: 'PRJ-2201', owner: 'Principal · DPS Pune', due: 'Sent 21 Nov', overdue: false, priority: 'Medium', pTone: 'warn', next: 'View proof status', age: '5d', entity: 'project', id2: 'PRJ-2201' },
    { id: 'T6', tab: 'approvals', title: 'Sub Vendor record change awaiting Super Admin', ref: 'mID1009', owner: 'Super Admin', due: 'Raised 23 Nov', overdue: false, priority: 'Low', pTone: '', next: 'View sub vendor', age: '3d', entity: 'sub', id2: 'mID1009' },
    { id: 'T7', tab: 'mine', title: 'Build & send quote for New Era English Medium', ref: 'Q-8805', owner: 'You', due: 'Due 27 Nov', overdue: false, priority: 'Medium', pTone: 'warn', next: 'Open quote', age: '1d', entity: 'quote', id2: 'Q-8805' },
    { id: 'T8', tab: 'mine', title: 'Import staff + drivers data (640 rows)', ref: 'PRJ-2202', owner: 'Sunil P.', due: 'Due 28 Nov', overdue: false, priority: 'Low', pTone: '', next: 'Open project', age: '2d', entity: 'project', id2: 'PRJ-2202' },
    { id: 'T9', tab: 'mine', title: 'Reconcile wallet ledger for Nov close', ref: 'WL-7741', owner: 'You', due: 'Due 30 Nov', overdue: false, priority: 'Medium', pTone: 'warn', next: 'Open wallet', age: '1d', entity: 'txn', id2: 'WL-7741' },
    { id: 'T10', tab: 'recent', title: 'Proof PF-7690 approved by Principal', ref: 'PRJ-2208', owner: 'Principal · JNV', due: 'Closed 18 Nov', overdue: false, priority: 'Low', pTone: '', next: 'View project', age: '8d', entity: 'project', id2: 'PRJ-2208' },
    { id: 'T11', tab: 'recent', title: 'PO-3321 dispatched to JNV Nashik', ref: 'PO-3321', owner: 'System', due: 'Closed 20 Nov', overdue: false, priority: 'Low', pTone: '', next: 'View print order', age: '6d', entity: 'order', id2: 'PO-3321' },
    { id: 'T12', tab: 'recent', title: 'Designer reassigned to PRJ-2201', ref: 'U-613', owner: 'You', due: 'Updated 22 Nov', overdue: false, priority: 'Low', pTone: '', next: 'View staff', age: '4d', entity: 'staff', id2: 'U-613' }
  ];
  var VN_TASK_TABS = [
    { k: 'mine', label: 'Assigned to me' },
    { k: 'approvals', label: 'Pending approvals' },
    { k: 'today', label: 'Due today' },
    { k: 'overdue', label: 'Overdue' },
    { k: 'recent', label: 'Recently updated' }
  ];
  function VN_overdueCount() {
    var n = 0; VN_tasks.forEach(function (t) { if (t.overdue) n++; }); return n;
  }
  function VN_renderTaskPanel() {
    var tabs = document.getElementById('vnTaskTabs');
    var list = document.getElementById('vnTaskList');
    if (!tabs || !list) return;
    tabs.innerHTML = VN_TASK_TABS.map(function (t) {
      var n = 0; VN_tasks.forEach(function (x) { if (x.tab === t.k) n++; });
      return '<button class="vn-task-tab' + (VN_state.taskTab === t.k ? ' active' : '') + '" role="tab" data-act="task-tab" data-vttab="' + t.k + '">' + VN_es(t.label) + ' (' + n + ')</button>';
    }).join('');
    var rows = VN_tasks.filter(function (t) { return t.tab === VN_state.taskTab; });
    if (!rows.length) { list.innerHTML = '<div class="vn-empty-mini">Nothing here — you are all caught up.</div>'; return; }
    list.innerHTML = rows.map(function (t) {
      return '<button class="vn-pop-item' + (t.overdue ? ' overdue' : '') + '" data-act="task-open" data-entity="' + t.entity + '" data-id="' + VN_es(t.id2) + '" aria-label="' + VN_es(t.title) + '">' +
        '<span class="pi-icon">' + ic('clipboard') + '</span>' +
        '<span class="pi-body"><span class="pi-title">' + VN_es(t.title) + '</span>' +
        '<span class="pi-meta"><span class="pi-ref">' + VN_es(t.ref) + '</span> · ' + VN_es(t.owner) + ' · age ' + VN_es(t.age) + '</span>' +
        '<span class="pi-next">Next: ' + VN_es(t.next) + '</span>' +
        '<span class="pi-row2">' +
          (t.overdue ? '<span class="chip danger"><span class="dot"></span>Overdue · ' + VN_es(t.due) + '</span>' : '<span class="chip"><span class="dot"></span>SLA ' + VN_es(t.due) + '</span>') +
          (t.pTone ? VN_chip(t.priority, t.pTone) : '<span class="chip"><span class="dot"></span>' + VN_es(t.priority) + '</span>') +
        '</span></span></button>';
    }).join('');
    var sub = document.getElementById('vnTaskSub');
    if (sub) sub.textContent = VN_overdueCount() + ' overdue · ' + VN_tasks.length + ' open tasks';
  }

  /* ---- global search (own permitted entities only) ---- */
  function VN_searchGroups(q) {
    q = q.toLowerCase();
    function m(str) { return String(str || '').toLowerCase().indexOf(q) > -1; }
    var g = [];
    var clients = VN_scopeClients().filter(function (c) { return m(c.name) || m(c.id) || m(c.sc) || m(c.city); }).slice(0, 4);
    if (clients.length) g.push({ label: 'Schools / Clients', icon: 'school', items: clients.map(function (c) { return { name: c.name, sub: c.city + ' · ' + c.type, id: c.id, entity: 'client' }; }) });
    var projects = VN_scopeProjects().filter(function (p) { return m(p.name) || m(p.id); }).slice(0, 4);
    if (projects.length) g.push({ label: 'Projects', icon: 'layers', items: projects.map(function (p) { return { name: p.name, sub: p.client + ' · ' + VN_PROJ_STEPS[p.step], id: p.id, entity: 'project' }; }) });
    var quotes = VN_quotes.filter(function (x) { return m(x.id) || m(x.name) || m(x.title); }).slice(0, 4);
    if (quotes.length) g.push({ label: 'Quotes', icon: 'receipt', items: quotes.map(function (x) { return { name: x.title, sub: x.name + ' · ' + x.state, id: x.id, entity: 'quote' }; }) });
    var orders = VN_scopeOrders().filter(function (x) { return m(x.id) || m(x.name) || m(x.status); }).slice(0, 4);
    if (orders.length) g.push({ label: 'Print Orders', icon: 'printer', items: orders.map(function (x) { return { name: x.name, sub: x.status + ' · ' + VN_inrShort(x.amount), id: x.id, entity: 'order' }; }) });
    var subs = VN_subs.filter(function (x) { return m(x.name) || m(x.id) || m(x.spec); }).slice(0, 4);
    if (subs.length) g.push({ label: 'Sub Vendors', icon: 'factory', items: subs.map(function (x) { return { name: x.name, sub: x.spec + ' · view-only', id: x.id, entity: 'sub' }; }) });
    var staff = VN_staff.filter(function (x) { return m(x.name) || m(x.id) || m(x.role); }).slice(0, 4);
    if (staff.length) g.push({ label: 'My Staff', icon: 'user', items: staff.map(function (x) { return { name: x.name, sub: x.role + ' · ' + x.status, id: x.id, entity: 'staff' }; }) });
    return g;
  }
  function VN_renderSearch(q) {
    var pop = document.getElementById('vnSearchPop');
    if (!pop) return;
    if (!q || q.trim().length < 2) { VN_closeSearch(); pop.innerHTML = ''; return; }
    var g = VN_searchGroups(q.trim());
    var total = 0; g.forEach(function (x) { total += x.items.length; });
    if (!total) {
      pop.innerHTML = '<div class="vn-empty-mini">No matches in your permitted records for “' + VN_es(q.trim()) + '”.</div>';
      pop.classList.add('open');
      return;
    }
    pop.innerHTML = g.map(function (grp) {
      return '<div class="vn-search-grp">' + VN_es(grp.label) + '</div>' + grp.items.map(function (it) {
        return '<button class="vn-search-item" data-act="search-open" data-entity="' + it.entity + '" data-id="' + VN_es(it.id) + '">' +
          ic(grp.icon) + '<span class="si-main"><span class="si-name">' + VN_es(it.name) + '</span>' +
          '<span class="si-sub">' + VN_es(it.sub) + '</span></span><span class="si-id">' + VN_es(it.id) + '</span></button>';
      }).join('');
    }).join('');
    pop.classList.add('open');
  }

  /* ---- context switcher ---- */
  function VN_scopeLabel() {
    var s = VN_state.scope;
    if (!s) return 'Own scope';
    var parts = [];
    if (s.vendor && s.vendor !== 'mID1008') {
      var v = VN_find(VN_subs, s.vendor);
      parts.push(v ? v.name : s.vendor);
    }
    if (s.client) { var c = VN_find(VN_clients, s.client); parts.push(c ? c.name : s.client); }
    if (s.project) parts.push(s.project);
    if (s.year) parts.push('AY ' + s.year);
    return parts.length ? parts.join(' · ') : 'Own scope';
  }
  function VN_updateScopeUI() {
    var label = VN_scopeLabel();
    var chip = document.getElementById('vnScopeChip');
    if (chip) {
      var on = !!VN_state.scope;
      chip.hidden = !on;
      chip.innerHTML = ic('filter') + '<span>' + VN_es(label) + '</span>';
      chip.setAttribute('aria-label', 'Active scope: ' + label);
    }
    var lbl = document.getElementById('vnCtxLabel');
    if (lbl) lbl.textContent = VN_state.scope ? label : 'Own scope';
    var btn = document.getElementById('vnCtxBtn');
    if (btn) btn.setAttribute('aria-label', 'Context switcher — current scope: ' + label);
  }
  function VN_fillCtxSelects() {
    var s = VN_state.scope || {};
    var vSel = document.getElementById('vnCtxVendor');
    var cSel = document.getElementById('vnCtxClient');
    var pSel = document.getElementById('vnCtxProject');
    var ySel = document.getElementById('vnCtxYear');
    if (!vSel || !cSel || !pSel || !ySel) return;
    vSel.innerHTML = '<option value="mID1008">Shree Balaji Print Solutions (mID1008) · you</option>' +
      VN_subs.map(function (v) { return '<option value="' + v.id + '">' + VN_es(v.name) + ' (' + v.id + ') · authorized, view-only</option>'; }).join('');
    var vend = s.vendor || 'mID1008';
    vSel.value = vend;
    var cscope = vend === 'mID1008' ? VN_clients : VN_clients.filter(function (c) { return (VN_SUB_CLIENTS[vend] || []).indexOf(c.id) > -1; });
    cSel.innerHTML = '<option value="">All my clients (' + cscope.length + ')</option>' +
      cscope.map(function (c) { return '<option value="' + c.id + '">' + VN_es(c.name) + ' · ' + c.id + '</option>'; }).join('');
    var pc = s.client || '';
    var plist = pc ? VN_projects.filter(function (p) { return p.client === pc; }) : VN_projects.filter(function (p) { return cscope.some(function (c) { return c.id === p.client; }); });
    pSel.innerHTML = '<option value="">All projects (' + plist.length + ')</option>' +
      plist.map(function (p) { return '<option value="' + p.id + '">' + VN_es(p.name) + ' · ' + p.id + '</option>'; }).join('');
    ySel.innerHTML = '<option value="">All years</option><option value="2026-27">2026-27</option><option value="2025-26">2025-26</option><option value="2024-25">2024-25</option>';
    cSel.value = s.client || '';
    pSel.value = s.project || '';
    ySel.value = s.year || '';
    function chain() {
      var cl = cSel.value;
      var pl = cl ? VN_projects.filter(function (p) { return p.client === cl; })
        : VN_projects.filter(function (p) { return cscope.some(function (c) { return c.id === p.client; }); });
      var keep = pSel.value;
      pSel.innerHTML = '<option value="">All projects (' + pl.length + ')</option>' +
        pl.map(function (p) { return '<option value="' + p.id + '">' + VN_es(p.name) + ' · ' + p.id + '</option>'; }).join('');
      pSel.value = pl.some(function (p) { return p.id === keep; }) ? keep : '';
    }
    cSel.onchange = chain;
    vSel.onchange = function () {
      var nv = vSel.value;
      var cs = nv === 'mID1008' ? VN_clients : VN_clients.filter(function (c) { return (VN_SUB_CLIENTS[nv] || []).indexOf(c.id) > -1; });
      cSel.innerHTML = '<option value="">All my clients (' + cs.length + ')</option>' +
        cs.map(function (c) { return '<option value="' + c.id + '">' + VN_es(c.name) + ' · ' + c.id + '</option>'; }).join('');
      cSel.value = ''; pSel.innerHTML = '<option value="">All projects</option>'; ySel.value = ySel.value;
    };
  }
  function VN_applyScope() {
    var v = (document.getElementById('vnCtxVendor') || {}).value || 'mID1008';
    var c = (document.getElementById('vnCtxClient') || {}).value || '';
    var p = (document.getElementById('vnCtxProject') || {}).value || '';
    var y = (document.getElementById('vnCtxYear') || {}).value || '';
    if (v === 'mID1008' && !c && !p && !y) VN_state.scope = null;
    else VN_state.scope = { vendor: v, client: c, project: p, year: y };
    VN_updateScopeUI();
    VN_closePops();
    VN_state.drill = null;
    VN_state.route = 'dashboard';
    VN_renderNav();
    VN_render();
    window.W_toast(VN_state.scope ? 'Scope applied · ' + VN_scopeLabel() : 'Scope cleared · showing all your own data');
  }
  function VN_clearScope() {
    VN_state.scope = null;
    VN_updateScopeUI();
    VN_fillCtxSelects();
    VN_closePops();
    VN_render();
    window.W_toast('Scope cleared · showing all your own data');
  }

  /* ---- topbar badges ---- */
  function VN_updateBadges() {
    var bell = document.querySelector('[data-act="toggle-notifs"]');
    if (bell) {
      var n = VN_unreadCount();
      var old = bell.querySelector('.vn-count');
      if (old) old.remove();
      if (n > 0) bell.insertAdjacentHTML('beforeend', '<span class="vn-count">' + n + '</span>');
    }
    var clip = document.querySelector('[data-act="toggle-tasks"]');
    if (clip) {
      var od = VN_overdueCount();
      var oldc = clip.querySelector('.vn-count');
      if (oldc) oldc.remove();
      if (od > 0) clip.insertAdjacentHTML('beforeend', '<span class="vn-count warn">' + od + '</span>');
    }
  }

  function VN_drillOpen(entity, id, tab) {
    var d = VN_state.drill || (VN_state.drill = []);
    var top = d[d.length - 1];
    if (top && top.entity === entity && String(top.id) === String(id)) {
      top.tab = tab || top.tab || 0;
    } else {
      d.push({ entity: entity, id: id, tab: tab || 0 });
    }
    VN_render();
  }
  function VN_drillBack() {
    var d = VN_state.drill || [];
    if (d.length) d.pop();
    VN_render();
  }
  function VN_drillTo(idx) {
    var d = VN_state.drill || [];
    if (idx < 0) VN_state.drill = null;
    else if (idx < d.length) d.length = idx + 1;
    VN_render();
  }
  function VN_drillTab(i) {
    var d = VN_state.drill || [];
    if (d.length) d[d.length - 1].tab = i;
    VN_render();
  }

  /* Generic helpers */
  function VN_kv(pairs) {
    return '<dl class="kv">' + pairs.map(function (p) {
      return '<dt>' + VN_es(p[0]) + '</dt><dd>' + p[1] + '</dd>';
    }).join('') + '</dl>';
  }
  function VN_tabs(tabs, active) {
    return '<div class="tabs">' + tabs.map(function (t, i) {
      return '<button class="tab' + (i === active ? ' active' : '') + '" data-tab="' + i + '">' + VN_es(t) + '</button>';
    }).join('') + '</div>';
  }
  /* A drillable table. rows: [{cells:[..], drill:{entity,id}}] */
  function VN_dtable(heads, rows, emptyText) {
    if (!rows.length) {
      return '<div class="empty">' + ic('inbox') + '<div class="empty-title">Nothing here yet</div><div>' + VN_es(emptyText || 'No records linked to this record.') + '</div></div>';
    }
    var body = rows.map(function (r) {
      var attr = r.drill ? ' data-drill="' + VN_es(r.drill.entity + ':' + r.drill.id) + '"' : '';
      return '<tr' + attr + '>' + r.cells.map(function (c) { return '<td>' + c + '</td>'; }).join('') +
        (r.drill ? '<td><span class="row-chev">' + ic('chevronRight') + '</span></td>' : '') + '</tr>';
    }).join('');
    return '<div class="table-wrap"><table class="data">' + VN_th.apply(null, heads.concat(rows[0].drill ? [''] : [])) +
      '<tbody>' + body + '</tbody></table></div>';
  }
  function VN_dhead(o, tabs, active) {
    return '<div class="vn-dhead"><div class="vn-dicon">' + ic(o.icon) + '</div>' +
      '<div class="vn-dtitle" style="flex:1 1 auto;min-width:0"><div><h1>' + VN_es(o.name) + '</h1>' +
      '<div class="vn-dcode num">' + VN_es(o.code || '') + '</div></div>' + (o.chip || '') + '</div></div>' +
      '<div class="grid-12" style="margin-bottom:20px">' + (o.facts || '') + '</div>' +
      '<div class="vn-dkpi">' + (o.kpis || '') + '</div>' +
      VN_tabs(tabs || [], active || 0);
  }
  function VN_detailFrame(crumbTrail, content) {
    return '<button class="vn-back" data-act="drill-back">' + ic('arrowLeft') + '<span>Back to ' + VN_es(crumbTrail.backLabel) + '</span></button>' +
      '<nav class="vn-crumbs" aria-label="Breadcrumb">' + crumbTrail.html + '</nav>' + content;
  }
  /* Breadcrumb chain built from the drill stack (true click history). */
  function VN_crumbTrail(d) {
    var parts = ['<button class="vn-crumb" data-drill-home="1">' + VN_es(VN_routeLabel(VN_state.route)) + '</button>'];
    d.forEach(function (s, i) {
      parts.push('<span class="sep">' + ic('chevronRight') + '</span>');
      var label = i === d.length - 1 ? '<span class="vn-crumb crumb-here">' + VN_es(VN_drillLabel(s)) + '</span>'
        : '<button class="vn-crumb" data-drill-to="' + i + '">' + VN_es(VN_drillLabel(s)) + '</button>';
      parts.push(label);
    });
    var prev = d.length > 1 ? VN_drillLabel(d[d.length - 2]) : VN_routeLabel(VN_state.route);
    return { html: parts.join(''), backLabel: prev };
  }
  function VN_routeLabel(id) {
    var r = VN_routes.filter(function (x) { return x.id === id; })[0];
    return r ? r.label : 'Dashboard';
  }
  function VN_drillLabel(s) {
    if (s.entity === 'client') { var c = VN_find(VN_clients, s.id) || {}; return (c.name || 'Client') + ' · ' + (c.id || s.id); }
    if (s.entity === 'project') { var p = VN_find(VN_projects, s.id) || {}; return (p.name || 'Project') + ' · ' + (p.id || s.id); }
    if (s.entity === 'quote') { var q = VN_find(VN_quotes, s.id) || {}; return (q.id || s.id) + ' · ' + (q.name || 'Quote'); }
    if (s.entity === 'order') { var o = VN_find(VN_orders, s.id) || {}; return (o.id || s.id) + ' · ' + (o.name || 'Print Order'); }
    if (s.entity === 'sub') { var v = VN_find(VN_subs, s.id) || {}; return (v.name || 'Sub Vendor') + ' · ' + (v.id || s.id); }
    if (s.entity === 'staff') { var u = VN_find(VN_staff, s.id) || {}; return (u.name || 'Staff') + ' · ' + (u.id || s.id); }
    if (s.entity === 'txn') { var t = VN_find(VN_ledger, s.id) || {}; return (t.id || s.id); }
    if (s.entity === 'online') { var oo = VN_find(VN_onlineOrders, s.id) || {}; return (oo.ref || s.id) + ' · ' + (oo.customer || 'Online Order'); }
    if (s.entity === 'ticket') { var tk = VN_find(VN_TICKETS, s.id) || {}; return (tk.id || s.id) + ' · ' + (tk.subject || 'Ticket'); }
    if (s.entity === 'report') { var rp = VN_find(VN_REPORTS, s.id) || {}; return (rp.name || 'Report'); }
    if (s.entity === 'task') { var tk2 = VN_find(VN_FIELD_TASKS, s.id) || {}; return (tk2.school || 'Task') + ' · ' + (tk2.cls || s.id); }
    if (s.entity === 'fe') { var fe = VN_find(VN_FIELD_FES, s.id) || {}; return (fe.name || 'Field Executive') + ' · ' + (fe.id || s.id); }
    if (s.entity === 'batch') { var bc = VN_find(VN_DELIVERY_BATCHES, s.id) || {}; return (bc.id || s.id) + ' · ' + (bc.client || 'Batch'); }
    if (s.entity === 'exception') { var ex = VN_find(VN_DELIVERY_EXCEPTIONS, s.id) || {}; return (ex.id || s.id) + ' · ' + (ex.issue || 'Exception'); }
    if (s.entity === 'student') { var st = VN_findStudent(s.id) || {}; return (st.name || 'Student') + ' · ' + (st.adm || s.id); }
    if (s.entity === 'softdel') { return 'Soft-deleted record · ' + (s.id || ''); }
    return '';
  }
  function VN_brief(text, max) {
    text = String(text == null ? '' : text);
    return text.length > max ? text.slice(0, max - 1) + '…' : text;
  }
  function VN_stepper(steps, cur, extraCls) {
    function cls(i) { return i < cur ? 'done' : i === cur ? 'current' : ''; }
    return '<div class="vn-stepper' + (extraCls ? ' ' + extraCls : '') + '">' + steps.map(function (s, i) {
      var mark = i < cur ? ic('check') : (i + 1);
      var sub = i < cur ? 'Done' : i === cur ? 'In progress' : 'Pending';
      return '<div class="vn-step ' + cls(i) + '"><div class="vn-step-dot">' + mark + '</div>' +
        '<div class="vn-step-label">' + VN_es(s) + '</div><div class="vn-step-sub">' + VN_es(sub) + '</div></div>';
    }).join('') + '</div>';
  }


  function VN_render() {
    var r = VN_routes.filter(function (x) { return x.id === VN_state.route; })[0] || VN_routes[0];
    var idx = VN_routes.indexOf(r) + 1;
    var badge = document.getElementById('vn-badge');
    var title = document.getElementById('vn-title');
    if (badge) badge.textContent = 'VN' + idx;
    var view = document.getElementById('view');
    var d = VN_state.drill || [];
    var renderFn = null;
    if (d.length) {
      var top = d[d.length - 1];
      renderFn = VN_details[top.entity] || null;
      if (renderFn) title.textContent = r.label + ' · ' + VN_drillLabel(top);
    }
    if (!renderFn) { if (title) title.textContent = r.label; VN_state.drill = null; }
    view.innerHTML = renderFn ? renderFn(d[d.length - 1], d[d.length - 1].tab || 0) : (VN_screens[r.id] || VN_screenDashboard)();
    window.W_closeNav();
    VN_mountDesignStudio();
  }

    function VN_screenDesignStudio() {
    return '<section class="vn-panel"><div id="vn-ds-host" class="edumds-host"></div></section>';
  }
  function VN_mountDesignStudio() {
    var h = document.getElementById('vn-ds-host');
    if (h && !h._edumdsU && window.EdumDS) window.EdumDS.mount(h, { role: 'production', chrome: false });
  }

/* ------------------------------ modals ------------------------------ */

  function VN_openAddClient() {
    var form = document.getElementById('vnClientForm');
    if (form) { form.reset(); }
    var err = document.getElementById('vnGstinErr');
    if (err) err.classList.remove('show');
    var wrap = document.getElementById('vnGstinField');
    if (wrap) wrap.classList.remove('invalid');
    window.W_openModal('vnModalClient');
  }

  function VN_saveClient() {
    var g = document.getElementById('vnClGstin');
    var wrap = document.getElementById('vnGstinField');
    var err = document.getElementById('vnGstinErr');
    var val = (g && g.value ? g.value : '').trim().toUpperCase();
    if (val && !VN_validGstin(val)) {
      if (wrap) wrap.classList.add('invalid');
      if (err) err.classList.add('show');
      if (g) g.focus();
      window.W_toast('GSTIN format is invalid — 15 characters, e.g. 27AABCU9603R1ZM');
      return;
    }
    window.W_closeModal('vnModalClient');
    window.W_toast('Client added · Principal login created, credentials sent by email + SMS (BR-031)');
    VN_render();
  }

  function VN_openQuote() {
    var body = document.getElementById('vnQuoteBody');
    if (!body) return;
    var opts = VN_clients.filter(function (c) { return c.direct; }).map(function (c) {
      return '<option value="' + VN_es(c.id) + '"' + (c.id === VN_state.quoteClient ? ' selected' : '') + '>' + VN_es(c.name) + '</option>';
    }).join('');
    var items = VN_QITEMS.map(function (it, i) {
      return '<option value="' + i + '">' + VN_es(it.d) + ' — ' + VN_inr(it.p) + ' / ' + VN_es(it.u) + '</option>';
    }).join('');
    body.innerHTML =
      '<div class="field"><label>Client</label><select id="vnQClient">' + opts + '</select></div>' +
      '<div class="field"><label>Quote title</label><input id="vnQTitle" value="Annual ID card contract 2026-27"></div>' +
      '<div class="field"><label>Validity (days)</label><input id="vnQValid" value="14" class="num">' +
      '<div class="hint">Quote expires automatically after this many days.</div></div>' +
      '<div class="card-sub" style="margin-bottom:8px">Line items</div><div id="vnQRows"></div>' +
      '<button class="btn btn-sm btn-text" data-act="quote-add-row" style="margin-top:4px">' + ic('plus') + 'Add line item</button>' +
      '<dl class="kv" style="margin-top:14px"><dt>Subtotal</dt><dd class="num" id="vnQSub">—</dd>' +
      '<dt>GST @ 18%</dt><dd class="num" id="vnQTax">—</dd><dt>Total</dt><dd class="num" id="vnQTotal">—</dd></dl>' +
      '<div style="margin-top:12px">' + VN_banner('info', 'Acceptance locks pricing', 'Once the Principal accepts, these prices are locked. Acceptance does NOT create a Print Order — you generate that separately.') + '</div>';
    body.setAttribute('data-items', items);
    VN_renderQuoteRows();
    window.W_openModal('vnModalQuote');
  }

  function VN_renderQuoteRows() {
    var box = document.getElementById('vnQRows');
    var qbody = document.getElementById('vnQuoteBody');
    if (!box || !qbody) return;
    var items = qbody.getAttribute('data-items') || '';
    var html = VN_state.quoteRows.map(function (ri, k) {
      return '<div class="form-row" style="align-items:end;margin-bottom:8px">' +
        '<div class="field" style="margin-bottom:0"><label>Item ' + (k + 1) + '</label>' +
        '<select class="vn-q-sel">' + items + '</select></div>' +
        '<div class="field" style="margin-bottom:0"><label>Quantity</label><input class="num vn-q-qty" value="1000"></div></div>';
    }).join('');
    box.innerHTML = html;
    var sel2 = box.querySelectorAll('select.vn-q-sel');
    for (var i = 0; i < sel2.length; i++) sel2[i].value = String(VN_state.quoteRows[i]);
    VN_calcQuote();
    var qtys = box.querySelectorAll('input.vn-q-qty');
    for (var j = 0; j < qtys.length; j++) {
      qtys[j].addEventListener('input', VN_calcQuote);
    }
    var sels = box.querySelectorAll('select.vn-q-sel');
    for (var k = 0; k < sels.length; k++) {
      sels[k].addEventListener('change', VN_calcQuote);
    }
  }

  function VN_calcQuote() {
    var box = document.getElementById('vnQRows');
    if (!box) return;
    var sels = box.querySelectorAll('select.vn-q-sel');
    var qtys = box.querySelectorAll('input.vn-q-qty');
    var sub = 0;
    for (var i = 0; i < sels.length; i++) {
      var it = VN_QITEMS[Number(sels[i].value)] || { p: 0 };
      var q = Number((qtys[i] || {}).value) || 0;
      sub += it.p * q;
    }
    var tax = Math.round(sub * 0.18);
    var elS = document.getElementById('vnQSub'), elT = document.getElementById('vnQTax'), elG = document.getElementById('vnQTotal');
    if (elS) elS.textContent = VN_inr(sub);
    if (elT) elT.textContent = VN_inr(tax);
    if (elG) elG.textContent = VN_inr(sub + tax);
  }

  function VN_sendQuote() {
    var t = document.getElementById('vnQTitle');
    window.W_closeModal('vnModalQuote');
    window.W_toast('Quote sent to Principal · valid 14 days · state Draft → Sent');
    if (t) VN_state.quoteClient = (document.getElementById('vnQClient') || {}).value || VN_state.quoteClient;
    VN_render();
  }

  function VN_openPO(id) {
    var o = null;
    VN_orders.forEach(function (x) { if (x.id === id) o = x; });
    if (!o) return;
    VN_state.poId = o.id;
    var avail = 290000, fits = o.amount <= avail;
    var body = document.getElementById('vnPoBody');
    body.innerHTML =
      '<dl class="kv"><dt>Print order</dt><dd class="num">' + VN_es(o.id) + '</dd>' +
      '<dt>Client</dt><dd>' + VN_es(o.name) + '</dd><dt>From quote</dt><dd class="num">' + VN_es(o.quote) + ' (accepted, pricing locked)</dd>' +
      '<dt>Quantity</dt><dd class="num">' + VN_num(o.qty) + ' cards</dd><dt>Order value</dt><dd class="num">' + VN_inr(o.amount) + '</dd></dl>' +
      '<div style="margin-top:14px">' + (fits
        ? VN_banner('success', 'Payment eligibility checked', 'Order value ' + VN_inr(o.amount) + ' fits inside available wallet credit of ' + VN_inr(avail) + ' (BR-093).')
        : VN_banner('danger', 'Blocked at credit limit (BR-093)', 'Order value ' + VN_inr(o.amount) + ' exceeds available wallet credit of ' + VN_inr(avail) + '. Settle the balance before releasing.')) + '</div>' +
      '<div style="margin-top:14px">' + VN_banner('danger', 'Release is irreversible', 'Releasing sends this order to production. A confirmed order is never silently edited (BR-075) — any later change is issued as a new version. Type RELEASE to confirm.') + '</div>' +
      '<div class="field"><label>Type RELEASE to confirm</label><input id="vnPoConfirm" placeholder="RELEASE" autocomplete="off"></div>';
    var btn = document.getElementById('vnPoGo');
    if (btn) btn.disabled = !fits;
    window.W_openModal('vnModalPO');
  }

  function VN_confirmPO() {
    var val = (document.getElementById('vnPoConfirm') || {}).value || '';
    if (val.trim().toUpperCase() !== 'RELEASE') {
      window.W_toast('Type RELEASE exactly to confirm production release');
      return;
    }
    VN_orders.forEach(function (o) { if (o.id === VN_state.poId) { o.step = 2; o.status = 'Released'; o.tone = 'success'; o.when = 'Released 25 Nov'; } });
    window.W_closeModal('vnModalPO');
    window.W_toast('Print order released to production · irreversible, audited (BR-075)');
    VN_render();
  }

  function VN_openSvRequest(id) {
    var s = null;
    VN_subs.forEach(function (x) { if (x.id === id) s = x; });
    if (!s) return;
    document.getElementById('vnSvBody').innerHTML =
      VN_banner('warn', 'Super Admin approval required', 'You cannot edit or delete a Sub Vendor’s records yourself (BR-005). This raises an audited request for Super Admin.') +
      '<dl class="kv" style="margin-top:14px"><dt>Sub Vendor</dt><dd>' + VN_es(s.name) + ' · ' + VN_es(s.id) + '</dd>' +
      '<dt>Requested change</dt><dd>Correct margin share on one project</dd>' +
      '<dt>Your authority</dt><dd>View-only · commercial figures and margins (BR-005)</dd>' +
      '<dt>Hidden to you</dt><dd>Their internal overhead costs (BR-094)</dd></dl>' +
      '<div class="field" style="margin-top:8px"><label>Reason (goes to the audit trail)</label><textarea placeholder="Why this change is needed"></textarea></div>';
    window.W_openModal('vnModalSv');
  }

  /* ------------------------------ actions ------------------------------ */
  function VN_act(action, el) {
    var id = el.getAttribute('data-id');
    var i = el.getAttribute('data-i');
    switch (action) {
      /* ---- Blueprint v2 additions: today board / profile / priority / proof ---- */
      case 'today-filter': VN_state.todayFilter = el.getAttribute('data-f') || 'all'; VN_render(); break;
      case 'nudge-sub': window.W_toast('Nudge sent to ' + (el.getAttribute('data-sub') || 'Sub Vendor') + ' · ' + (el.getAttribute('data-school') || 'school') + ' item flagged (audited)'); break;
      case 'doc-upload': window.W_toast('Document replace · upload a signed copy; expiry is re-validated on save'); break;
      case 'open-prof-req': VN_openProfReq(); break;
      case 'close-prof-req': window.W_closeModal('vnModalProfReq'); break;
      case 'send-prof-req': VN_sendProfReq(); break;
      case 'prof-track': window.W_toast('Request ' + (id || '') + ' · status Pending with Super Admin · you are notified on decision'); break;
      case 'prof-withdraw': VN_withdrawProfReq(id); break;
      case 'open-withdraw': VN_openWithdraw(id); break;
      case 'close-withdraw': window.W_closeModal('vnModalWithdraw'); break;
      /* ---- C83 expenses + C71/C72 commission & sales-person actions ---- */
      case 'exp-open': VN_openExpense(null); break;
      case 'exp-edit': VN_openExpense(id); break;
      case 'exp-close': window.W_closeModal('vnModalExpense'); break;
      case 'exp-save': VN_saveExpense(); break;
      case 'exp-doc': VN_viewExpDoc(id); break;
      case 'sp-attr': VN_openSpAttr(id); break;
      case 'sp-attr-close': window.W_closeModal('vnModalSpAttr'); break;
      case 'sp-attr-save': VN_saveSpAttr(); break;
      case 'rule-edit': VN_openRule(); break;
      case 'rule-close': window.W_closeModal('vnModalRule'); break;
      case 'rule-save': VN_saveRule(); break;
      case 'sp-add': VN_openSp(null); break;
      case 'sp-edit': VN_openSp(id); break;
      case 'sp-close': window.W_closeModal('vnModalSp'); break;
      case 'sp-save': VN_saveSp(); break;
      case 'sp-payout-approve': VN_approveSpPayout(id); break;
      case 'submit-withdraw': VN_submitWithdraw(); break;
      case 'open-priority': VN_openPriority(i); break;
      case 'close-priority': window.W_closeModal('vnModalPriority'); break;
      case 'save-priority': VN_savePriority(); break;
      case 'proof-grant': VN_state.proofGrant = !VN_state.proofGrant; window.W_toast(VN_state.proofGrant ? 'Proof action granted for this session' : 'Proof action grant removed — view-only'); VN_render(); break;
      case 'open-add-client': VN_openAddClient(); break;
      case 'save-client': VN_saveClient(); break;
      case 'close-client': window.W_closeModal('vnModalClient'); break;
      case 'validate-gstin': break;
      case 'open-quote': VN_openQuote(); break;
      case 'close-quote': window.W_closeModal('vnModalQuote'); break;
      case 'send-quote': VN_sendQuote(); break;
      case 'quote-add-row': VN_state.quoteRows.push(1); VN_renderQuoteRows(); break;
      case 'open-po': VN_openPO(id); break;
      case 'close-po': window.W_closeModal('vnModalPO'); break;
      case 'confirm-po': VN_confirmPO(); break;
      case 'save-vcard-fee': VN_saveVcardFee(); break;
      case 'fdoc-gen': { var fdrec = VN_genFdoc(el.getAttribute('data-ftype') || ''); if (fdrec) window.W_toast(fdrec.type + ' generated · ' + fdrec.number + ' · mock record on file'); VN_render(); break; }
      case 'fdoc-view': VN_viewFdoc(id); break;
      case 'fdoc-close': window.W_closeModal('vnModalFdoc'); break;
      case 'pt-save': VN_savePayTerms(); break;
      case 'pt-order': VN_PAYTERMS.selOrder = el.getAttribute('data-id') || VN_PAYTERMS.selOrder; VN_render(); break;
      case 'open-notifs': VN_togglePop('vnPopNotifs'); break;
      case 'toggle-notifs': VN_renderNotifPanel(); VN_togglePop('vnPopNotifs'); break;
      case 'toggle-tasks': VN_renderTaskPanel(); VN_togglePop('vnPopTasks'); break;
      case 'toggle-ctx': VN_fillCtxSelects(); VN_togglePop('vnPopCtx'); break;
      case 'ctx-apply': VN_applyScope(); break;
      case 'ctx-clear': VN_clearScope(); break;
      case 'notifs-mark-read': VN_markAllRead(); break;
      case 'notif-open': {
        var n = null; VN_notifs.forEach(function (x) { if (x.id === el.getAttribute('data-nid')) n = x; });
        if (n) n.read = true;
        VN_updateBadges();
        VN_renderNotifPanel();
        VN_closePops();
        VN_goDrill(el.getAttribute('data-entity'), el.getAttribute('data-id'));
        break;
      }
      case 'task-tab': VN_state.taskTab = el.getAttribute('data-vttab') || 'mine'; VN_renderTaskPanel(); break;
      case 'task-open':
        VN_closePops();
        VN_goDrill(el.getAttribute('data-entity'), el.getAttribute('data-id'));
        window.W_toast('Opened task record');
        break;
      case 'search-open':
        VN_closeSearch();
        var sv = document.getElementById('vn-search'); if (sv) sv.value = '';
        VN_goDrill(el.getAttribute('data-entity'), el.getAttribute('data-id'));
        break;
      case 'clear-filter':
        VN_state.listFilter = null;
        VN_render();
        window.W_toast('List filter cleared');
        break;
      case 'sv-request': VN_openSvRequest(id); break;
      case 'close-sv': window.W_closeModal('vnModalSv'); break;
      case 'send-sv': window.W_closeModal('vnModalSv'); window.W_toast('Change request sent to Super Admin · audited'); break;
      case 'view-client': VN_drillOpen('client', el.getAttribute('data-id') || VN_clients[0].id); break;
      case 'drill-back': VN_drillBack(); break;
      case 'drill-open': VN_drillOpen(el.getAttribute('data-entity'), el.getAttribute('data-id')); break;
      case 'more': window.W_toast('Row actions · view / more'); break;
      case 'proj-open': VN_drillOpen('project', id); break;
      case 'proj-to-order': window.W_toast('Print order generated from approved proof · verify before release'); break;
      case 'open-send-proof': window.W_toast('Proof queued to Principal · email + in-app notification'); break;
      case 'open-design': VN_state.route = 'design'; VN_renderNav(); VN_render(); break;
      case 'proof-approved': window.W_toast('Proof approved · project moved to Ready for Print Order (§5.2)'); break;
      case 'proof-changes': window.W_toast('Change requested · project moved to Proof Rework'); break;
      case 'gen-proof': window.W_toast('Sample proof v1 generated · 300 DPI, 3 mm bleed'); break;
      case 'tmpl-select': VN_state.tmplId = id; VN_render(); break;
      case 'import-data': window.W_toast('Bulk import wizard · map columns, preview, validate'); break;
      case 'dl-errors': window.W_toast('Error file downloaded · 46 rejected rows with reasons'); break;
      case 'commit-import': window.W_toast('1,796 accepted rows committed · 46 rejected kept aside'); break;
      case 'run-match': window.W_toast('Photo match re-run · Admission No → Roll No key'); break;
      case 'approve-photo': window.W_toast('Photo approved for print'); break;
      case 'reject-photo': window.W_toast('Photo rejected · operator must recapture'); break;
      case 'reprocess-photo': window.W_toast('Reprocessing queued · AI crop + background clean'); break;
      case 'quote-revise': window.W_toast('Quote revised · state → Revised, previous version kept'); break;
      case 'quote-to-order': window.W_toast('Print order generated from accepted quote · now verify & confirm'); break;
      case 'view-quote': VN_drillOpen('quote', el.getAttribute('data-id') || VN_quotes[0].id); break;
      case 'view-order': VN_drillOpen('order', el.getAttribute('data-id') || VN_orders[0].id); break;
      case 'view-txn': VN_drillOpen('txn', el.getAttribute('data-id') || VN_ledger[0].id); break;
      case 'staff-create': window.W_toast('Staff created & invited · sees only their role’s screens (C54)'); break;
      case 'staff-new': window.W_toast('Add a Designer, Data Clerk, Field Operator or Accountant'); break;
      case 'staff-edit': window.W_toast('Edit staff role · access changes apply at next sign-in'); break;
      case 'staff-disable': window.W_toast('Staff disabled · access revoked, records kept'); break;
      case 'staff-enable': window.W_toast('Staff re-enabled · invite link resent'); break;
      case 'save-rate': window.W_toast('Reprint rate saved · within the platform limit (C57)'); break;
      case 'refund-approve': window.W_toast('Refund approved · own direct client, within limits (C70)'); break;
      case 'topup': window.W_toast('Top-up request raised · credits on settlement'); break;
      case 'dl-ledger': window.W_toast('Wallet ledger exported'); break;
      case 'close-period': window.W_toast('Period close requires typed confirmation · becomes read-only (C85)'); break;
      case 'online-filter-clear': VN_state.onlineFilters = { pay: '', fulfil: '', q: '' }; VN_state.onlineTab = VN_state.onlineTab || 'Retail'; VN_render(); break;
      case 'pm-open': window.W_toast('Production Manager module lands in Batch 4+ · currently managed under My Staff'); break;
      case 'storefront': window.W_toast('Storefront link: https://balajiprints.edumid.in/ · opens your public online portal'); break;
      /* ===== Blueprint v2.1 gap-fill actions ===== */
      case 'dlg-cancel': VN_dlgClose(); break;
      case 'invite-sv-send': VN_dlgClose(); window.W_toast('Sub Vendor invite sent · email unique · pending application review (audited)'); break;
      case 'scope-save': VN_dlgClose(); window.W_toast('Sub Vendor scope saved · unassigned schools hidden on next request (BR-005)'); break;
      case 'scope-remove-send': VN_dlgClose(); window.W_toast('Scope removal requested · reason audited · in-flight work must be reassigned'); break;
      case 'fe-assign-send': VN_dlgClose(); window.W_toast('Field Executive assigned · task pushed to their mobile app'); break;
      case 'msg-send': VN_dlgClose(); window.W_toast('Message sent to client · in-app + email · internal note kept private'); break;
      case 'reassign-send': VN_dlgClose(); window.W_toast('School reassignment request sent to Super Admin · scope isolation preserved'); break;
      case 'proj-create-send': VN_dlgClose(); window.W_toast('Project created · Draft · assign Field Executives and import data'); break;
      case 'ticket-create-send': VN_dlgClose(); window.W_toast('Support ticket submitted · assigned to Support Team · SLA clock started'); break;
      case 'user-save': VN_dlgClose(); window.W_toast('Vendor user added & invited · sees only their role’s screens (C54)'); break;
      case 'fe-add': VN_dlgAssignFe(); break;
      case 'fe-assign': VN_dlgAssignFe(); break;
      case 'fe-deactivate': window.W_toast('Field Executive deactivated · records kept · reassign open tasks first'); break;
      case 'fe-reassign': VN_dlgAssignFe(); window.W_toast('Reassignment requires a reason · audited before / after'); break;
      case 'fe-bulk-assign': VN_dlgAssignFe(); break;
      case 'nudge-fe': window.W_toast('Nudge sent to Field Executive · reminder on incomplete record'); break;
      case 'exp-field': window.W_toast('Field data export requested · permission-controlled, logged to audit'); break;
      case 'sync-issues': window.W_toast('1 device unsynced >24h · 2 tasks with repeated failed uploads · open repair queue'); break;
      case 'student-recapture': window.W_toast('Photo recapture requested · AI QC and operator notified'); break;
      case 'student-open': VN_drillOpen('student', el.getAttribute('data-id')); break;
      case 'correction-open': VN_drillOpen('student', el.getAttribute('data-id')); break;
      case 'correction-return': window.W_toast('Correction returned to operator · reason required · audited'); break;
      case 'student-restore': window.W_toast('Soft-deleted record restored · undo logged to audit'); break;
      case 'student-softdel': window.W_toast('Soft-delete requires a reason · record retained, restore available'); break;
      case 'proof-open-approved': window.W_toast('Approved proof opened · view-by-default · read-only'); break;
      case 'batch-open': VN_drillOpen('batch', el.getAttribute('data-id')); break;
      case 'batch-remind': window.W_toast('Delivery confirmation reminder sent to school · email + SMS'); break;
      case 'partial-dispatch': window.W_toast('Partial dispatch recorded · remainder held · school notified'); break;
      case 'exception-open': VN_drillOpen('exception', el.getAttribute('data-id')); break;
      case 'exception-ticket': VN_dlgTicket('Delivery discrepancy — raise from exception queue'); break;
      case 'exception-resolve': window.W_toast('Delivery exception resolved · replacement dispatched · audited'); break;
      case 'ticket-create': VN_dlgTicket(); break;
      case 'ticket-open': VN_drillOpen('ticket', el.getAttribute('data-id')); break;
      case 'ticket-reply': VN_drillOpen('ticket', el.getAttribute('data-id') || VN_TICKETS[0].id, 1); window.W_toast('Reply composer ready · customer-visible'); break;
      case 'ticket-reply-send': window.W_toast('Reply sent · status set to Pending User · SLA clock paused'); break;
      case 'ticket-internal': window.W_toast('Internal note added · amber, not customer-visible · audited'); break;
      case 'ticket-assign': window.W_toast('Assign ticket to a team and person · assignment audited'); break;
      case 'ticket-escalate': window.W_toast('Ticket escalated with reason + target · lead & Super Admin notified'); break;
      case 'ticket-resolve': window.W_toast('Ticket resolved with resolution summary · auto-close after configured days'); break;
      case 'ticket-close': window.W_toast('Ticket closed · reopen window applies'); break;
      case 'ticket-reopen': window.W_toast('Ticket reopened within the reopen window · SLA restarts'); break;
      case 'ticket-canned': window.W_toast('Canned response inserted · ready to send'); break;
      case 'ticket-attach': window.W_toast('Attach files in composer · image / PDF'); break;
      case 'ticket-filter': window.W_toast('Filter by status, priority, category, owner, SLA state, date range'); break;
      case 'report-open': VN_drillOpen('report', el.getAttribute('data-id')); break;
      case 'report-export': window.W_toast('Report export is permission-controlled · request permission from Super Admin'); break;
      case 'user-add': VN_dlgUser(); break;
      case 'user-edit': window.W_toast('Edit vendor user · role and screens update at next sign-in'); break;
      case 'user-role': window.W_toast('Edit role permissions within the limits Super Admin has set'); break;
      case 'audit-view': VN_state.route = 'audit'; VN_state.drill = null; VN_renderNav(); VN_render(); break;
      case 'sv-invite': VN_dlgInviteSv(); break;
      case 'sv-scope': VN_dlgScope(id); break;
      case 'sv-scope-remove': VN_dlgScopeRemove(id); break;
      case 'sv-audit': window.W_toast('Sub Vendor audit trail · scoped, view-only'); break;
      case 'sv-perms': window.W_toast('Set per-school Sub Vendor permissions · collect / view proof / view orders / view finance'); break;
      /* ---- Custom role builder (vendor staff, own hierarchy) ---- */
      case 'vn-rb-new': VN_state.rb = { id: null, name: '', desc: '', perms: {} }; VN_render(); break;
      case 'vn-rb-cancel': VN_state.rb = null; VN_render(); break;
      case 'vn-rb-perm': {
        var vp = el.getAttribute('data-perm');
        if (!VN_state.rb || !vp) break;
        VN_state.rb.perms[vp] = !VN_state.rb.perms[vp];
        VN_render(); break;
      }
      case 'vn-rb-open': {
        var vr = VN_customRoles.filter(function (x) { return x.id === id; })[0];
        if (!vr) break;
        VN_state.rb = { id: vr.id, name: vr.name, desc: vr.desc || '', perms: Object.assign({}, vr.perms) };
        VN_render(); break;
      }
      case 'vn-rb-save': {
        var vb = VN_state.rb;
        if (!vb) break;
        var vnEl = document.getElementById('VN-rb-name');
        var vdEl = document.getElementById('VN-rb-desc');
        var vn = (vnEl && vnEl.value.trim()) || '';
        var vd = (vdEl && vdEl.value.trim()) || '';
        if (!vn) { window.W_toast('Give the role a name.', 'warn'); if (vnEl) vnEl.focus(); break; }
        if (vb.id) {
          var vex = VN_customRoles.filter(function (x) { return x.id === vb.id; })[0];
          if (vex) { vex.name = vn; vex.desc = vd; vex.perms = Object.assign({}, vb.perms); }
          window.W_toast('Custom role "' + vn + '" updated.');
        } else {
          VN_customRoles.push({ id: 'VCR-' + (VN_customRoles.length + 1).toString().padStart(2, '0'), name: vn, desc: vd, perms: Object.assign({}, vb.perms), core: false });
          window.W_toast('Custom role "' + vn + '" created — never exceeds your own permissions (BR-012).');
        }
        VN_state.rb = null;
        VN_render(); break;
      }
      /* ---- ABAC (vendor own clients/projects, effective = RBAC AND ABAC) ---- */
      case 'vn-abac-toggle': {
        var vc = el.getAttribute('data-c');
        if (vc === 'audit') { window.W_toast('Audit is mandatory and cannot be switched off', 'warn'); break; }
        if (VN_abac[vc] !== undefined) { VN_abac[vc] = !VN_abac[vc]; VN_render(); }
        window.W_toast('ABAC condition toggled · save to write the audited policy change'); break;
      }
      case 'vn-abac-save': window.W_toast('ABAC policy saved · reason + re-authentication recorded, sessions asked to refresh'); break;
      case 'vn-abac-diff': window.W_toast('Effective matrix · RBAC AND ABAC shown; narrowing conditions can only remove access'); break;
      case 'sv-deactivate': window.W_toast('Deactivate Sub Vendor assignment · lifecycle action · audited'); break;
      case 'sv-export': window.W_toast('Sub Vendor data export is permission-controlled'); break;
      case 'school-onboard': window.W_toast('Onboarding checklist · contacts, principal invite, classes, project'); break;
      case 'school-campus': window.W_toast('Add an independent campus / location · separate campus record'); break;
      case 'school-projhist': window.W_toast('Project history for this school · past engagements'); break;
      case 'school-resend': window.W_toast('Principal onboarding invite re-sent · email + SMS'); break;
      case 'school-step': window.W_toast('Onboarding step marked complete · checklist updated'); break;
      case 'school-msg': VN_dlgMsg(id); break;
      case 'school-note': window.W_toast('Internal note added · not client-visible'); break;
      case 'school-reassign': VN_dlgReassign(id); break;
      case 'school-bulkfe': VN_dlgAssignFe(); break;
      case 'proj-create': VN_dlgProjCreate(); break;
      case 'proj-edit': window.W_toast('Edit project configuration · authorised edit · audited'); break;
      case 'proj-year': window.W_toast('Set academic year in the setup tab'); break;
      case 'proj-products': window.W_toast('Set products / scope in the setup tab'); break;
      case 'proj-close': window.W_toast('Close project · only when all orders are closed · audited'); break;
      case 'order-hold': window.W_toast('Order held · permission-controlled · reason required'); break;
      case 'order-cancel': window.W_toast('Order cancellation · permission-controlled · linked wallet entries flagged'); break;
      case 'reprint-approve': window.W_toast('Reprint request approved · linked reprint job created (vendor/admin approval)'); break;
      case 'reprint-reject': window.W_toast('Reprint request rejected with reason · school notified'); break;
      case 'reprint-rates': window.W_toast('Reprint rates within platform limits (C57): Standard ₹12 · Premium ₹25 · Bulk ₹9 · Expedited ₹40'); break;
      case 'pm-assign': window.W_toast('Assign a Production Manager within your vendor hierarchy'); break;
      case 'pm-remove': window.W_toast('Remove Production Manager · active jobs must be reassigned first'); break;
      case 'pm-worklist': window.W_toast('PM worklist · workload view of jobs per Production Manager'); break;
      case 'lock-tap': window.W_toast('This function is Super Admin only · locked from this console'); break;
      case 'logout': window.W_toast('Sign-out — prototype'); break;
      default: break;
    }
  }

  /* ------------------------------ wiring ------------------------------ */
  function VN_wire() {
    var menuBtn = document.querySelector('[data-act="toggle-nav"]');
    if (menuBtn) menuBtn.innerHTML = ic('menu');
    var themeBtn = document.querySelector('[data-act="toggle-theme"]');
    if (themeBtn) themeBtn.innerHTML = ic(document.documentElement.getAttribute('data-theme') === 'dark' ? 'sun' : 'moon');
    var bellBtn = document.querySelector('[data-act="toggle-notifs"]');
    if (bellBtn) bellBtn.insertAdjacentHTML('afterbegin', ic('bell'));
    var logoutBtn = document.querySelector('[data-act="logout"]');
    if (logoutBtn) logoutBtn.innerHTML = ic('logout');
    var clipBtn = document.querySelector('[data-act="toggle-tasks"]');
    if (clipBtn) clipBtn.insertAdjacentHTML('afterbegin', ic('clipboard'));
    var ctxIcon = document.querySelector('#vnCtxBtn .vn-ctx-icon');
    if (ctxIcon) ctxIcon.innerHTML = ic('sliders');
    var ctxCaret = document.querySelector('#vnCtxBtn .vn-ctx-caret');
    if (ctxCaret) ctxCaret.innerHTML = ic('chevronDown');
    VN_updateBadges();
    VN_updateScopeUI();

    /* Global search: typing >= 2 chars opens a grouped result dropdown. */
    var sIn = document.getElementById('vn-search');
    if (sIn) {
      sIn.addEventListener('input', function () { VN_renderSearch(sIn.value); });
      sIn.addEventListener('focus', function () { if (sIn.value && sIn.value.trim().length >= 2) VN_renderSearch(sIn.value); });
    }

    /* Online Orders in-route filters (delegated — keep focus while typing). */
    document.addEventListener('change', function (e) {
      var el = e.target;
      var of = el && el.getAttribute ? el.getAttribute('data-of') : null;
      if (!of || VN_state.route !== 'online-orders') return;
      if (!VN_state.onlineFilters) VN_state.onlineFilters = {};
      VN_state.onlineFilters[of] = el.value || '';
      var tbl = document.getElementById('vn-otable');
      if (tbl) tbl.innerHTML = VN_onlineRows(VN_onlineFiltered());
    });
    document.addEventListener('input', function (e) {
      var el = e.target;
      if (!el || el.getAttribute('data-of') !== 'q' || VN_state.route !== 'online-orders') return;
      if (!VN_state.onlineFilters) VN_state.onlineFilters = {};
      VN_state.onlineFilters.q = el.value || '';
      var tbl = document.getElementById('vn-otable');
      if (tbl) tbl.innerHTML = VN_onlineRows(VN_onlineFiltered());
    });

    document.addEventListener('click', function (e) {
      var t = e.target;
      var nav = t.closest ? t.closest('[data-nav]') : null;
      if (nav) {
        VN_state.route = nav.getAttribute('data-nav');
        VN_state.drill = null;
        VN_state.listFilter = null;
        VN_closePops();
        VN_closeSearch();
        VN_renderNav(); VN_render(); return;
      }
      /* ---- KPI drill-through (Blueprint v2 §6.1 / §9.1) ---- */
      var kpi = t.closest ? t.closest('[data-kpi]') : null;
      if (kpi) {
        var kRoute = kpi.getAttribute('data-kpi-route');
        var kFilter = kpi.getAttribute('data-kpi-filter');
        if (kRoute === 'tasks') {
          VN_state.taskTab = 'overdue';
          VN_renderTaskPanel();
          VN_togglePop('vnPopTasks');
          return;
        }
        VN_applyListFilter(kFilter
          ? { route: kRoute, key: kFilter, label: 'Filtered · ' + (kFilter === 'production' ? 'Orders in production' : kFilter === 'dispatch' ? 'Dispatch pending' : kFilter) }
          : { route: kRoute, key: '', label: '' });
        return;
      }
      /* ---- drill-down: breadcrumb + Back + tab switching (view nav only) ---- */
      if (t.closest && t.closest('[data-drill-home]')) { VN_state.drill = null; VN_render(); return; }
      var crumbTo = t.closest ? t.closest('[data-drill-to]') : null;
      if (crumbTo) { VN_drillTo(Number(crumbTo.getAttribute('data-drill-to'))); return; }
      var otabBtn = t.closest ? t.closest('[data-otab]') : null;
      if (otabBtn) {
        VN_state.onlineTab = otabBtn.getAttribute('data-otab') || 'Retail';
        VN_state.onlineFilters = { pay: '', fulfil: '', q: '' };
        VN_render();
        return;
      }
      var tabBtn = t.closest ? t.closest('[data-tab]') : null;
      if (tabBtn) { VN_drillTab(Number(tabBtn.getAttribute('data-tab'))); return; }
      var dr = t.closest ? t.closest('[data-drill]') : null;
      if (dr) {
        // Never steal a click from an interactive child (button/link/input/select/label).
        // An interactive child runs its own [data-act] (or does nothing) instead of
        // triggering the row drill — that is what "interactive children win" means.
        var interactive = t.closest ? t.closest('button, a, input, select, textarea, label') : null;
        if (interactive && interactive !== dr) { /* fall through to data-act below */ }
        else {
          var pair = String(dr.getAttribute('data-drill') || '').split(':');
          if (pair[0] && pair[1]) { VN_drillOpen(pair[0], pair.slice(1).join(':')); return; }
        }
      }
      var actEl = t.closest ? t.closest('[data-act]') : null;
      if (actEl) {
        var act = actEl.getAttribute('data-act');
        if (act === 'toggle-theme') { window.W_toggleTheme(); return; }
        if (act === 'toggle-nav') {
          if (window.matchMedia('(max-width:820px)').matches) window.W_toggleNav();
          else window.W_toggleRail();
          return;
        }
        if (act === 'rate-input') return;
        VN_act(act, actEl);
        /* Close popovers when an in-panel action resolves (apply/clear/mark-read). */
        if (act === 'ctx-apply' || act === 'ctx-clear') VN_closePops();
        return;
      }
      /* Click outside any popover / search results closes them. */
      if (!t.closest('.vn-pop')) VN_closePops();
      if (!t.closest('.topbar-search')) VN_closeSearch();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { VN_closePops(); VN_closeSearch(); window.W_closeModal(); }
    });
    /* Keyboard activation for clickable KPI tiles (role=button). */
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var k = e.target && e.target.closest ? e.target.closest('[data-kpi]') : null;
      if (!k) return;
      e.preventDefault();
      k.click();
    });

    var gst = document.getElementById('vnClGstin');
    if (gst) {
      gst.addEventListener('input', function () {
        var ok = VN_validGstin(gst.value);
        var wrap = document.getElementById('vnGstinField');
        var err = document.getElementById('vnGstinErr');
        if (gst.value.length >= 15) {
          if (wrap) wrap.classList.toggle('invalid', !ok);
          if (err) err.classList.toggle('show', !ok);
        } else {
          if (wrap) wrap.classList.remove('invalid');
          if (err) err.classList.remove('show');
        }
      });
    }

    Array.prototype.forEach.call(document.querySelectorAll('.modal-scrim'), function (sc) {
      sc.addEventListener('click', function (e) {
        if (e.target === sc) sc.classList.remove('open');
      });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') window.W_closeModal();
    });
  }

  VN_wire();
  VN_renderNav();
  VN_render();
})();

