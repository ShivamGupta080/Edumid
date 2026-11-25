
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
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  userPlus: '<path d="M15 19v-1a4 4 0 0 0-4-4h-4a4 4 0 0 0-4 4v1"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6"/><path d="M22 11h-6"/>',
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
  sliders: '<path d="M4 21v-7"/><path d="M4 10V3"/><path d="M12 21v-9"/><path d="M12 8V3"/><path d="M20 21v-5"/><path d="M20 12V3"/><path d="M1 14h6"/><path d="M9 8h6"/><path d="M17 16h6"/>'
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
  function VN_kpi(label, icon, value, compare, upDown, spark, sparkTone) {
    return '<div class="kpi">' +
      '<div class="kpi-top"><span class="kpi-icon">' + ic(icon) + '</span>' + VN_es(label) + '</div>' +
      '<div class="kpi-value num">' + value + '</div>' +
      '<div class="kpi-compare"><span class="' + (upDown > 0 ? 'up' : upDown < 0 ? 'down' : '') + '">' +
      (upDown > 0 ? '▲' : upDown < 0 ? '▼' : '•') + '</span>' + VN_es(compare) + '</div>' +
      '<div class="kpi-spark">' + VN_spark(spark, sparkTone) + '</div>' +
      '</div>';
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
    { id: 'C-2201', sc: 'SCH-PUN-0421', name: 'Kendriya Vidyalaya', type: 'School', contact: 'Anita Deshmukh', mobile: '+91 98220 41207', email: 'principal@kv Pune.edu.in', city: 'Pune', st: 'Maharashtra', dist: 'Pune', pin: '411001', gstin: '27AABCU9603R1ZM', mode: 'Deliver to school', students: 1840, status: 'Active', since: 'Apr 2024', direct: true },
    { id: 'C-2202', sc: 'SCH-HYD-0188', name: 'St. Anne’s High School', type: 'School', contact: 'Fr. Joseph Mathew', mobile: '+91 98480 33412', email: 'office@stannehyd.in', city: 'Hyderabad', st: 'Telangana', dist: 'Hyderabad', pin: '500004', gstin: '36AABCS1429P1ZK', mode: 'Pickup by vendor', students: 1240, status: 'Active', since: 'Jul 2024', direct: true },
    { id: 'C-2203', sc: 'SCH-BLR-0733', name: 'Delhi Public School', type: 'School', contact: 'Meera Iyer', mobile: '+91 99860 77123', email: 'admin@ dpsblr.edu.in', city: 'Bengaluru', st: 'Karnataka', dist: 'Bengaluru Urban', pin: '560061', gstin: '29AABCD5021K1ZR', mode: 'Deliver to school', students: 2360, status: 'Active', since: 'Jan 2025', direct: true },
    { id: 'C-2205', sc: 'SCH-CHE-0256', name: 'Chinmaya Vidyalaya', type: 'School', contact: 'R. Subramanian', mobile: '+91 94440 55210', email: ' principal@chinmayache.in', city: 'Chennai', st: 'Tamil Nadu', dist: 'Chennai', pin: '600041', gstin: '33AABCC8804L1ZP', mode: 'Courier', students: 1120, status: 'Active', since: 'May 2025', direct: true },
    { id: 'C-2209', sc: 'SCH-NAG-0190', name: 'New Era English Medium School', type: 'School', contact: 'Sunita Kale', mobile: '+91 97660 21098', email: 'neweranagpur@gmail.com', city: 'Nagpur', st: 'Maharashtra', dist: 'Nagpur', pin: '440015', gstin: '', mode: 'Deliver to school', students: 760, status: 'Onboarding', since: 'Nov 2026', direct: true },
    { id: 'C-2211', sc: 'COR-PUN-0044', name: 'Sujal Foods Pvt Ltd', type: 'Company', contact: 'Harshad Patil', mobile: '+91 98900 45567', email: 'hr@sujalfoods.in', city: 'Pimpri-Chinchwad', st: 'Maharashtra', dist: 'Pune', pin: '411018', gstin: '27AAECS7712M1Z8', mode: 'Deliver to site', students: 320, status: 'Active', since: 'Sep 2025', direct: true },
    { id: 'C-2206', sc: 'SCH-MUM-0612', name: 'Atomic Energy Central School', type: 'School', contact: 'Vandana Rao', mobile: '+91 98200 90011', email: 'aecs@atomic.edu.in', city: 'Mumbai', st: 'Maharashtra', dist: 'Mumbai Suburban', pin: '400094', gstin: '27AABCA1109H1Z5', mode: 'Courier', students: 1520, status: 'Active', since: 'Feb 2025', direct: false, via: 'mID1009 Balaji Laminators' }
  ];

  var VN_PROJ_STEPS = ['Draft', 'Data Collection', 'Design', 'Proof Sent', 'Proof Rework', 'Proof Approved', 'Ready for Print Order'];
  var VN_projects = [
    { id: 'P-5001', client: 'C-2201', name: 'Annual ID Cards 2026-27', class: 'All classes', qty: 1840, step: 0, updated: '24 Nov 2026', owner: 'Designer · Rahul M.' },
    { id: 'P-5002', client: 'C-2201', name: 'Class 6-8 ID Cards', class: 'Classes 6, 7, 8', qty: 820, step: 4, updated: '22 Nov 2026', owner: 'Designer · Rahul M.' },
    { id: 'P-5003', client: 'C-2203', name: 'Staff + Student Cards', class: 'All + staff', qty: 2400, step: 5, updated: '20 Nov 2026', owner: 'Designer · Farida K.' },
    { id: 'P-5004', client: 'C-2205', name: 'Student ID + Lanyard Set', class: 'All classes', qty: 1120, step: 6, updated: '18 Nov 2026', owner: 'Designer · Rahul M.' },
    { id: 'P-5005', client: 'C-2202', name: 'Student ID Cards 2026-27', class: 'All classes', qty: 1240, step: 3, updated: '24 Nov 2026', owner: 'Designer · Farida K.' },
    { id: 'P-5006', client: 'C-2211', name: 'Employee ID Cards', class: 'All staff', qty: 320, step: 1, updated: '25 Nov 2026', owner: 'Data Clerk · Sunil P.' }
  ];

  var VN_batches = [
    { id: 'B-3301', project: 'P-5001', client: 'C-2201', file: 'KV_Pune_Master_2026.xlsx', rows: 1842, ok: 1796, bad: 46, when: '24 Nov 2026 11:20', status: 'Validated' },
    { id: 'B-3300', project: 'P-5006', client: 'C-2211', file: 'Sujal_EmpList_Nov.csv', rows: 320, ok: 320, bad: 0, when: '25 Nov 2026 09:05', status: 'Imported' },
    { id: 'B-3298', project: 'P-5005', client: 'C-2202', file: 'StAnne_Master.xlsx', rows: 1240, ok: 1231, bad: 9, when: '22 Nov 2026 16:40', status: 'Imported' }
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

  var VN_subs = [
    { id: 'mID1009', name: 'Balaji Laminators', city: 'Pune, MH', clients: 3, projects: 4, margin: 18, status: 'Active' },
    { id: 'mID1010', name: 'Balaji Card Finishing', city: 'Pimpri, MH', clients: 2, projects: 2, margin: 12, status: 'Active' }
  ];
  var VN_subDetail = [
    { sv: 'mID1009', client: 'Atomic Energy Central School', project: 'Student ID + staff cards', qty: 1520, value: 182400, margin: 18, status: 'In design' },
    { sv: 'mID1009', client: 'Sujal Foods Pvt Ltd', project: 'Employee ID cards', qty: 320, value: 41600, margin: 15, status: 'Proof sent' },
    { sv: 'mID1010', client: 'Kendriya Vidyalaya', project: 'Lanyard + card finishing', qty: 1840, value: 55200, margin: 12, status: 'Ready' },
    { sv: 'mID1010', client: 'Chinmaya Vidyalaya', project: 'Lanyard supply', qty: 1120, value: 33600, margin: 12, status: 'In production' }
  ];

  var VN_staff = [
    { id: 'U-611', name: 'Sunil Patil', email: 'sunil.p@balajiprints.in', role: 'Accountant', screens: 'Quotes, Print Orders, Wallet, Rates', status: 'Active' },
    { id: 'U-612', name: 'Rahul Menon', email: 'rahul.m@balajiprints.in', role: 'Designer', screens: 'Design & Proof', status: 'Active' },
    { id: 'U-613', name: 'Farida Khan', email: 'farida.k@balajiprints.in', role: 'Designer', screens: 'Design & Proof', status: 'Active' },
    { id: 'U-614', name: 'Meena Joshi', email: 'meena.j@balajiprints.in', role: 'Data Clerk', screens: 'Data & Photos', status: 'Active' },
    { id: 'U-615', name: 'Ganesh Bhosale', email: 'ganesh.b@balajiprints.in', role: 'Field Operator', screens: 'Clients (view), Data & Photos', status: 'Invited' },
    { id: 'U-609', name: 'Pravin Shinde', email: 'pravin.s@balajiprints.in', role: 'Data Clerk', screens: 'Data & Photos', status: 'Disabled' }
  ];
  var VN_ROLES = ['Designer', 'Data Clerk', 'Field Operator', 'Accountant'];

  var VN_rates = [
    { n: 'Standard ID card reprint', s: 'Per card, single side', def: '₹12', range: '₹8 – ₹20', mine: 12 },
    { n: 'Premium ID card reprint', s: 'Per card, dual side + lamination', def: '₹25', range: '₹18 – ₹40', mine: 25 },
    { n: 'Bulk reprint (≥ 100 cards)', s: 'Per card, volume discount', def: '₹9', range: '₹6 – ₹15', mine: 9 },
    { n: 'Expedited reprint (24 hr)', s: 'Per card, priority queue', def: '₹40', range: '₹30 – ₹60', mine: 40 }
  ];

  var VN_ledger = [
    { id: 'WL-7741', when: '25 Nov 2026', desc: 'Card stock purchase — 5,000 blank PVC', type: 'Debit', amount: 42500, bal: 290000 },
    { id: 'WL-7739', when: '24 Nov 2026', desc: 'Client receipt — Kendriya Vidyalaya advance', type: 'Credit', amount: 60000, bal: 332500 },
    { id: 'WL-7736', when: '22 Nov 2026', desc: 'Sub Vendor payout — mID1009', type: 'Debit', amount: 38000, bal: 272500 },
    { id: 'WL-7730', when: '20 Nov 2026', desc: 'Top-up from operating account', type: 'Credit', amount: 150000, bal: 310500 },
    { id: 'WL-7721', when: '18 Nov 2026', desc: 'Courier + finishing charges', type: 'Debit', amount: 9800, bal: 160500 }
  ];
  var VN_refunds = [
    { id: 'R-781', client: 'C-2201', name: 'Kendriya Vidyalaya', amount: 4300, reason: '12 cards printed with wrong section', status: 'Pending', tone: 'warn', requested: 'Principal, 24 Nov' },
    { id: 'R-776', client: 'C-2211', name: 'Sujal Foods Pvt Ltd', amount: 1800, reason: 'Duplicate card set delivered', status: 'Approved', tone: 'success', requested: 'Accountant U-611, 20 Nov' }
  ];

  /* ------------------------------ routes ------------------------------ */
  var VN_routes = [
    { id: 'dashboard', label: 'Dashboard', icon: 'dashboard', group: 'Overview' },
    { id: 'clients', label: 'Clients', icon: 'school', group: 'Business' },
    { id: 'projects', label: 'Projects', icon: 'layers', group: 'Business' },
    { id: 'quotes', label: 'Quotes', icon: 'receipt', group: 'Business', badge: 2, badgeTone: 'warn' },
    { id: 'orders', label: 'Print Orders', icon: 'printer', group: 'Business', badge: 1, badgeTone: 'info' },
    { id: 'data', label: 'Data & Photos', icon: 'database', group: 'Production', badge: 3, badgeTone: 'danger' },
    { id: 'design', label: 'Design & Proof', icon: 'image', group: 'Production' },
    { id: 'subs', label: 'Sub Vendors', icon: 'factory', group: 'Production' },
    { id: 'staff', label: 'My Staff', icon: 'users', group: 'Team & Settings' },
    { id: 'rates', label: 'Reprint Rates', icon: 'percent', group: 'Team & Settings' },
    { id: 'wallet', label: 'Wallet & Payments', icon: 'wallet', group: 'Team & Settings' }
  ];

  var VN_state = { route: 'dashboard', projId: 'P-5002', tmplId: 'T-11', quoteRows: [0, 2], quoteClient: 'C-2201', poId: 'PO-3311' };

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
    var kpis =
      VN_kpi('My clients', 'school', VN_num(6), 'Direct · 1 via Sub Vendor', 1, [4, 5, 5, 6, 6, 6], '') +
      VN_kpi('Active projects', 'layers', VN_num(VN_projects.length), 'Across 5 clients', 1, [3, 4, 4, 5, 5, 6], '') +
      VN_kpi('Quotes sent / accepted', 'receipt', '4 / 1', '1 awaiting acceptance', 0, [2, 3, 3, 4, 4, 4], '') +
      VN_kpi('Open print orders', 'printer', VN_num(2), '1 verified · 1 in production', 0, [1, 1, 2, 2, 2, 2], '') +
      VN_kpi('Revenue this month', 'trendingUp', VN_inrShort(845000), 'vs ₹7.9 L last month', 1, [62, 68, 71, 74, 79, 84], '') +
      VN_kpi('Wallet credit used', 'wallet', '42%', '₹2.1 L of ₹5 L limit (BR-093)', 0, [30, 33, 36, 38, 40, 42], 'warn');
    var rows = [
      { t: '2 quotes awaiting acceptance', m: 'Q-8801 viewed, not accepted · Q-8804 expired, needs revision', tone: 'warn', act: 'Open Quotes', route: 'quotes' },
      { t: '2 proofs awaiting Principal approval', m: 'P-5005 sent 24 Nov · P-5002 in rework', tone: 'warn', act: 'Open Projects', route: 'projects' },
      { t: '1 print order ready to release', m: 'PO-3311 verified · payment eligibility to confirm', tone: 'info', act: 'Open Orders', route: 'orders' },
      { t: '62 AI photo jobs failed', m: 'Blur / low light — reprocess or recapture (C20, C29)', tone: 'danger', act: 'Open Data & Photos', route: 'data' }
    ];
    var queue = rows.map(function (r) {
      return '<div class="tl-item"><span class="tl-dot ' + (r.tone === 'success' ? 'success' : r.tone === 'danger' ? 'danger' : r.tone === 'warn' ? 'warn' : '') + '"></span>' +
        '<div class="tl-title">' + VN_es(r.t) + '</div><div class="tl-meta">' + VN_es(r.m) + '</div>' +
        '<button class="btn btn-sm btn-text" data-nav="' + r.route + '" style="margin-top:4px;padding-left:0">' + VN_es(r.act) + ' ' + ic('arrowRight') + '</button></div>';
    }).join('');
    return VN_pageHead('Business overview', 'Own data only · Main Vendor is web + mobile with mandatory MFA (C73). Wallet credit blocks new orders at the limit (BR-093).') +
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
    var rows = VN_clients.map(function (c, i) {
      return '<tr><td><div class="cell-main">' + VN_es(c.name) + '</div><div class="cell-sub">' + VN_es(c.type) + ' · ' + VN_es(c.city) + ' · ' + VN_es(c.sc) + '</div></td>' +
        '<td><div class="cell-sub">' + VN_es(c.contact) + '<br>' + VN_es(c.mobile) + '</div></td>' +
        '<td class="cell-sub">' + (c.gstin ? VN_es(c.gstin) : '<em>No GSTIN</em>') + '</td>' +
        '<td class="cell-sub">' + VN_es(c.mode) + '</td>' +
        '<td class="num">' + VN_num(c.students) + '</td>' +
        '<td>' + (c.direct ? VN_chip('Direct', 'primary') : VN_chip('Via ' + VN_es(c.via.split(' ')[0]), 'info')) + '</td>' +
        '<td>' + VN_chip(c.status, c.status === 'Active' ? 'success' : 'warn') + '</td>' +
        '<td><div class="row-actions"><button class="icon-btn" data-act="view-client" data-i="' + i + '" aria-label="View">' + ic('eye') + '</button>' +
        '<button class="icon-btn" data-act="more" aria-label="More">' + ic('more') + '</button></div></td></tr>';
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
    return VN_pageHead('Clients', 'Workflow 19.3 · you add a client, self-approve it and the system creates the Principal login. Sub Vendor-owned clients appear read-only.',
      '<button class="btn btn-primary" data-act="open-add-client">' + ic('userPlus') + 'Add client</button>') +
      '<div class="vn-stack">' +
      '<div class="table-wrap"><table class="data">' + VN_th('Client', 'Contact', 'GSTIN', 'Delivery', 'Students', 'Ownership', 'Status', '') +
      '<tbody>' + rows + '</tbody></table></div>' +
      VN_banner('info', 'Self-approval', 'As the owning Main Vendor you approve your own clients — no Super Admin step. Adding a client also creates the Principal login and sends credentials by email + SMS.') +
      detail + '</div>';
  }

  function VN_screenProjects() {
    var cur = null;
    VN_projects.forEach(function (p) { if (p.id === VN_state.projId) cur = p; });
    if (!cur) cur = VN_projects[0];
    var cl = VN_clients.filter(function (c) { return c.id === cur.client; })[0] || {};
    var rows = VN_projects.map(function (p) {
      var c = VN_clients.filter(function (x) { return x.id === p.client; })[0] || {};
      var tone = p.step === 4 ? 'warn' : p.step === 6 ? 'success' : p.step === 3 ? 'info' : '';
      return '<tr><td><div class="cell-main">' + VN_es(p.name) + '</div><div class="cell-sub">' + VN_es(p.id) + ' · ' + VN_es(c.name) + '</div></td>' +
        '<td class="cell-sub">' + VN_es(p.class) + '</td><td class="num">' + VN_num(p.qty) + '</td>' +
        '<td>' + VN_chip(VN_PROJ_STEPS[p.step], tone) + '</td><td class="cell-sub">' + VN_es(p.owner) + '</td>' +
        '<td class="cell-sub num">' + VN_es(p.updated) + '</td>' +
        '<td><div class="row-actions"><button class="btn btn-sm btn-tonal" data-act="proj-open" data-id="' + p.id + '">Open</button></div></td></tr>';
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
      '<button class="btn btn-outline" data-act="import-data">' + ic('upload') + 'Import project data</button>') +
      '<div class="vn-stack">' +
      '<div class="table-wrap"><table class="data">' + VN_th('Project', 'Group', 'Qty', 'State', 'Owner', 'Updated', '') +
      '<tbody>' + rows + '</tbody></table></div>' +
      '<div class="vn-proj"><div class="vn-proj-head">' +
      '<div class="avatar lg">' + VN_es((cl.name || 'CL').slice(0, 2).toUpperCase()) + '</div>' +
      '<div><div style="font-weight:700;font-size:16px">' + VN_es(cur.name) + '</div>' +
      '<div class="cell-sub">' + VN_es(cur.id) + ' · ' + VN_es(cl.name) + ' · ' + VN_es(cur.class) + ' · ' + VN_num(cur.qty) + ' cards</div></div>' +
      VN_chip(VN_PROJ_STEPS[cur.step], cur.step === 4 ? 'warn' : cur.step === 6 ? 'success' : cur.step === 3 ? 'info' : '') +
      '<span class="spacer" style="margin-left:auto"></span>' + nextAction + '</div>' +
      '<div class="vn-proj-body">' + stepper +
      '<div class="grid-12" style="margin-top:18px"><div class="span-7">' + VN_banner('info', 'State machine (§5.2)', 'Proof Sent, Proof Rework and Proof Approved are three separate states. A change request moves the project to Proof Rework; the corrected proof must be re-sent before it can reach Proof Approved.') + '</div>' +
      '<div class="span-5"><div class="card-title" style="margin-bottom:12px">Approval trail</div><div class="timeline">' + timeline + '</div></div></div>' +
      '</div></div></div>';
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
      '<div class="filter-row"><button class="btn btn-outline" data-act="open-send-proof">' + ic('send') + 'Send / re-send proof</button>' +
      '<button class="btn btn-success" data-act="proof-approved">' + ic('checkCircle') + 'Mark approved</button>' +
      '<button class="btn btn-outline" data-act="proof-changes">' + ic('edit') + 'Request changes</button></div>' +
      '<div style="margin-top:14px">' + VN_banner('info', 'Changes loop back', 'Requesting changes moves the project to Proof Rework. The corrected proof is versioned v2 and must be re-sent for approval before printing.') + '</div>' +
      '</div></div></div></div>';
  }

  function VN_screenQuotes() {
    var rows = VN_quotes.map(function (q, i) {
      var acts = '';
      if (q.state === 'Draft') acts = '<button class="btn btn-sm btn-primary" data-act="open-quote" data-i="' + i + '">Build & send</button>';
      else if (q.state === 'Viewed') acts = '<button class="btn btn-sm btn-tonal" data-act="quote-revise" data-i="' + i + '">Revise</button>';
      else if (q.state === 'Accepted') acts = '<button class="btn btn-sm btn-primary" data-act="quote-to-order" data-i="' + i + '">Create print order</button>';
      else if (q.state === 'Expired') acts = '<button class="btn btn-sm btn-outline" data-act="quote-revise" data-i="' + i + '">Revise & resend</button>';
      else acts = '<button class="btn btn-sm btn-outline" data-act="view-quote" data-i="' + i + '">View</button>';
      return '<tr><td><div class="cell-main">' + VN_es(q.id) + '</div><div class="cell-sub">' + VN_es(q.title) + '</div></td>' +
        '<td><div class="cell-main">' + VN_es(q.name) + '</div><div class="cell-sub">' + VN_es(q.client) + '</div></td>' +
        '<td class="num">' + VN_num(q.qty) + '</td><td class="num">' + VN_inr(q.amount) + '</td>' +
        '<td>' + VN_chip(q.state, q.tone) + '</td><td class="cell-sub">' + VN_es(q.when) + '</td>' +
        '<td><div class="row-actions">' + acts + '<button class="icon-btn" data-act="more" aria-label="More">' + ic('more') + '</button></div></td></tr>';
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
    var rows = VN_orders.map(function (o) {
      var acts = '';
      if (o.step === 1) acts = '<button class="btn btn-sm btn-primary" data-act="open-po" data-id="' + o.id + '">Confirm & release</button>';
      else acts = '<button class="btn btn-sm btn-outline" data-act="view-order" data-id="' + o.id + '">View</button>';
      var stepper = '<div class="vn-stepper" style="margin-top:10px">' + VN_ORDER_STEPS.map(function (s, i) {
        var cls = i < o.step ? 'done' : i === o.step ? 'current' : '';
        return '<div class="vn-step ' + cls + '"><div class="vn-step-dot">' + (i < o.step ? ic('check') : (i + 1)) + '</div>' +
          '<div class="vn-step-label">' + VN_es(s) + '</div></div>';
      }).join('') + '</div>';
      return '<div class="vn-proj"><div class="vn-proj-head">' +
        '<div class="avatar">' + VN_es(o.name.slice(0, 2).toUpperCase()) + '</div>' +
        '<div><div style="font-weight:650;font-size:15px">' + VN_es(o.id) + ' · ' + VN_es(o.name) + '</div>' +
        '<div class="cell-sub">from ' + VN_es(o.quote) + ' · ' + VN_num(o.qty) + ' cards · ' + VN_inr(o.amount) + '</div></div>' +
        VN_chip('Order ' + o.ver, 'primary') + VN_chip(o.status, o.tone) +
        '<span class="spacer" style="margin-left:auto"></span>' + acts + '</div>' +
        '<div class="vn-proj-body">' + stepper +
        (o.id === 'PO-3308' ? '<div style="margin-top:12px">' + VN_banner('warn', 'Never silently edited (BR-075)', 'The school requested 80 extra staff cards on 24 Nov. A confirmed order cannot be edited in place — a new version (v2) was issued with its own approval trail. v1 stays readable for audit.') + '</div>' : '') +
        '</div></div>';
    }).join('');
    return VN_pageHead('Print Orders', 'Workflow 19.8 · generate from an accepted quote, verify and confirm, check payment eligibility, then release to production. Release is irreversible.') +
      '<div class="vn-stack">' +
      VN_banner('info', 'From accepted quote only', 'A print order can only be generated from an Accepted quote (locked pricing). Draft, Viewed, Rejected and Expired quotes cannot create one.') +
      rows + '</div>';
  }

  function VN_screenSubs() {
    var rows = VN_subs.map(function (s) {
      return '<tr><td><div class="cell-main">' + VN_es(s.name) + '</div><div class="cell-sub">' + VN_es(s.id) + ' · ' + VN_es(s.city) + '</div></td>' +
        '<td class="num">' + VN_num(s.clients) + '</td><td class="num">' + VN_num(s.projects) + '</td>' +
        '<td class="num">' + s.margin + '%</td>' +
        '<td>' + VN_chip(s.status, 'success') + '</td>' +
        '<td><div class="row-actions"><button class="btn btn-sm btn-outline" data-act="sv-request" data-id="' + s.id + '">Request change</button>' +
        '<button class="icon-btn" data-act="more" aria-label="More">' + ic('more') + '</button></div></td></tr>';
    }).join('');
    var dRows = VN_subDetail.map(function (d) {
      return '<tr><td><div class="cell-main">' + VN_es(d.project) + '</div><div class="cell-sub">' + VN_es(d.client) + '</div></td>' +
        '<td class="cell-sub num">' + VN_es(d.sv) + '</td><td class="num">' + VN_num(d.qty) + '</td>' +
        '<td class="num">' + VN_inr(d.value) + '</td><td class="num">' + d.margin + '%</td>' +
        '<td>' + VN_chip(d.status, 'info') + '</td></tr>';
    }).join('');
    return VN_pageHead('Sub Vendors', 'View-only · my Sub Vendors and their clients/projects (BR-005). You see commercial figures and margins, never their internal overhead costs (BR-094).') +
      '<div class="vn-stack">' +
      '<div class="table-wrap"><table class="data">' + VN_th('Sub Vendor', 'Clients', 'Projects', 'Margin', 'Status', '') +
      '<tbody>' + rows + '</tbody></table></div>' +
      '<div class="vn-lock"><div class="vn-lock-ic">' + ic('lock') + '</div>' +
      '<div><div style="font-weight:650">Their internal overhead costs are hidden (BR-094)</div>' +
      '<div class="cell-sub">You see the commercial value and your margin. Their own cost structure, salaries and supplier bills are never exposed to you.</div></div></div>' +
      '<div class="card"><div class="card-head"><div class="card-title">Sub Vendor clients & projects</div>' +
      '<span class="card-action chip info">read-only</span></div>' +
      '<div class="table-wrap"><table class="data">' + VN_th('Project', 'Sub Vendor', 'Qty', 'Value', 'Margin', 'Status') +
      '<tbody>' + dRows + '</tbody></table></div>' +
      '<div style="margin-top:14px">' + VN_banner('warn', 'No edit or delete without approval', 'You cannot edit or delete a Sub Vendor’s records. Any change you need must be approved by Super Admin — use “Request change” to raise an audited request.') + '</div></div></div>';
  }

  function VN_screenStaff() {
    var rows = VN_staff.map(function (u) {
      return '<tr><td><div class="cell-main">' + VN_es(u.name) + '</div><div class="cell-sub">' + VN_es(u.email) + '</div></td>' +
        '<td>' + VN_chip(u.role, 'primary') + '</td><td class="cell-sub">' + VN_es(u.screens) + '</td>' +
        '<td>' + VN_chip(u.status, u.status === 'Active' ? 'success' : u.status === 'Invited' ? 'info' : 'danger') + '</td>' +
        '<td><div class="row-actions">' +
        (u.status === 'Disabled' ? '<button class="btn btn-sm btn-outline" data-act="staff-enable" data-id="' + u.id + '">Enable</button>' : '') +
        '<button class="btn btn-sm btn-outline" data-act="staff-edit" data-id="' + u.id + '">Edit</button>' +
        (u.status !== 'Disabled' ? '<button class="btn btn-sm btn-danger" data-act="staff-disable" data-id="' + u.id + '">Disable</button>' : '') +
        '</div></td></tr>';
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
      return '<tr><td class="cell-sub num">' + VN_es(l.id) + '</td><td class="cell-sub num">' + VN_es(l.when) + '</td>' +
        '<td class="cell-main">' + VN_es(l.desc) + '</td>' +
        '<td>' + VN_chip(l.type, l.type === 'Credit' ? 'success' : 'danger') + '</td>' +
        '<td class="num">' + (l.type === 'Credit' ? '+' : '−') + VN_inr(l.amount) + '</td>' +
        '<td class="num">' + VN_inr(l.bal) + '</td></tr>';
    }).join('');
    var rRows = VN_refunds.map(function (r) {
      return '<tr><td class="cell-sub num">' + VN_es(r.id) + '</td><td><div class="cell-main">' + VN_es(r.name) + '</div><div class="cell-sub">' + VN_es(r.client) + '</div></td>' +
        '<td class="num">' + VN_inr(r.amount) + '</td><td class="cell-sub">' + VN_es(r.reason) + '</td>' +
        '<td class="cell-sub">' + VN_es(r.requested) + '</td><td>' + VN_chip(r.status, r.tone) + '</td>' +
        '<td><div class="row-actions">' + (r.status === 'Pending' ? '<button class="btn btn-sm btn-primary" data-act="refund-approve" data-id="' + r.id + '">Approve</button>' : '<button class="btn btn-sm btn-outline disabled" disabled>Settled</button>') + '</div></td></tr>';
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
      '<div class="card"><div class="card-head"><div class="card-title">Refund requests (own direct clients)</div>' +
      '<span class="card-action chip warn">1 pending</span></div>' +
      '<div class="table-wrap"><table class="data">' + VN_th('Refund', 'Client', 'Amount', 'Reason', 'Requested by', 'Status', '') +
      '<tbody>' + rRows + '</tbody></table></div>' +
      '<div style="margin-top:14px">' + VN_banner('info', 'Limited to your direct clients (C70)', 'You can raise and approve refunds for clients you own directly, within the permitted limits. Larger or Sub Vendor-linked refunds need Super Admin approval.') + '</div></div>' +
      '<div class="card"><div class="card-head"><div class="card-title">Wallet ledger</div>' +
      '<span class="card-action"><button class="btn btn-sm btn-outline" data-act="dl-ledger">' + ic('download') + 'Export</button></span></div>' +
      '<div class="table-wrap"><table class="data">' + VN_th('Entry', 'Date', 'Description', 'Type', 'Amount', 'Balance') +
      '<tbody>' + lRows + '</tbody></table></div></div>' +
      '<div class="card"><div class="card-head"><div class="card-title">Financial period close (C85)</div></div>' +
      VN_banner('warn', 'Closing is a controlled action', 'A closed period becomes read-only for you. Corrections go in as adjustment entries — never deletion or silent editing.') +
      '<div class="form-row" style="margin-top:16px;align-items:end">' +
      '<div class="field"><label>Period</label><select><option>November 2026 (open)</option><option>October 2026 (closed)</option></select></div>' +
      '<div class="field" style="justify-content:flex-end"><button class="btn btn-danger" data-act="close-period">Close period</button></div></div></div>' +
      '</div>';
  }

  var VN_screens = {
    dashboard: VN_screenDashboard,
    clients: VN_screenClients,
    projects: VN_screenProjects,
    data: VN_screenData,
    design: VN_screenDesign,
    quotes: VN_screenQuotes,
    orders: VN_screenOrders,
    subs: VN_screenSubs,
    staff: VN_screenStaff,
    rates: VN_screenRates,
    wallet: VN_screenWallet
  };

  /* ------------------------------ render ------------------------------ */
  function VN_render() {
    var r = VN_routes.filter(function (x) { return x.id === VN_state.route; })[0] || VN_routes[0];
    var idx = VN_routes.indexOf(r) + 1;
    var badge = document.getElementById('vn-badge');
    var title = document.getElementById('vn-title');
    if (badge) badge.textContent = 'VN' + idx;
    if (title) title.textContent = r.label;
    var view = document.getElementById('view');
    view.innerHTML = (VN_screens[r.id] || VN_screenDashboard)();
    window.W_closeNav();
  }

  /* ------------------------------ modals ------------------------------ */
  function VN_renderNotifs() {
    var items = [
      { t: '62 AI photo jobs failed', m: 'Blur / low light · reprocess or recapture (C20, C29)', tone: 'danger' },
      { t: '1 print order ready to release', m: 'PO-3311 verified · confirm payment eligibility first', tone: 'info' },
      { t: '2 proofs awaiting Principal', m: 'P-5005 sent 24 Nov · P-5002 in Proof Rework', tone: 'warn' },
      { t: 'Quote Q-8804 expired', m: '14-day validity ended 15 Nov · revise and resend', tone: 'warn' },
      { t: 'Wallet at 42% of credit limit', m: '₹2.1 L of ₹5 L · orders block at the limit (BR-093)', tone: 'info' }
    ];
    document.getElementById('vnNotifsBody').innerHTML = items.map(function (n) {
      return '<div class="banner ' + n.tone + '" style="margin-bottom:10px">' + ic(n.tone === 'info' ? 'info' : 'alert') +
        '<div><strong>' + VN_es(n.t) + '</strong>' + VN_es(n.m) + '</div></div>';
    }).join('');
  }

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
      case 'open-notifs': VN_renderNotifs(); window.W_openModal('vnModalNotifs'); break;
      case 'close-notifs': window.W_closeModal('vnModalNotifs'); break;
      case 'sv-request': VN_openSvRequest(id); break;
      case 'close-sv': window.W_closeModal('vnModalSv'); break;
      case 'send-sv': window.W_closeModal('vnModalSv'); window.W_toast('Change request sent to Super Admin · audited'); break;
      case 'view-client': window.W_toast('Client detail shown below · owning vendor ' + VN_ME.code); break;
      case 'more': window.W_toast('Row actions · view / more'); break;
      case 'proj-open': VN_state.projId = id; VN_render(); break;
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
      case 'view-quote': window.W_toast('Read-only quote view · pricing locked on acceptance'); break;
      case 'view-order': window.W_toast('Read-only order view · confirmed orders issue a new version on change (BR-075)'); break;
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
      default: break;
    }
  }

  /* ------------------------------ wiring ------------------------------ */
  function VN_wire() {
    var menuBtn = document.querySelector('[data-act="toggle-nav"]');
    if (menuBtn) menuBtn.innerHTML = ic('menu');
    var themeBtn = document.querySelector('[data-act="toggle-theme"]');
    if (themeBtn) themeBtn.innerHTML = ic(document.documentElement.getAttribute('data-theme') === 'dark' ? 'sun' : 'moon');
    var bellBtn = document.querySelector('[data-act="open-notifs"]');
    if (bellBtn) bellBtn.insertAdjacentHTML('afterbegin', ic('bell'));

    document.addEventListener('click', function (e) {
      var t = e.target;
      var nav = t.closest ? t.closest('[data-nav]') : null;
      if (nav) {
        VN_state.route = nav.getAttribute('data-nav');
        VN_renderNav(); VN_render(); return;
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
      }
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

