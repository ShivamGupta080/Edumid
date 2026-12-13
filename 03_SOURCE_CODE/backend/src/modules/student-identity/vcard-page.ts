/**
 * Public digital V-Card page renderer (white-label, self-contained HTML).
 *
 * The school admin's V-Card builder form allows MANY details — name, tagline,
 * contact, hero (logo/video), about (facilities), fee/payment, social, gallery,
 * business hours, principal signature, theme. This renderer shows them ALL, in
 * a design that mirrors the vCard Builder reference look: a PLAYING YouTube
 * hero video at the top, then the school name + big logo on an attractive
 * brand gradient, then the person + every form-settings-allowed detail section.
 *
 * Pure (no DB / no DI) so it can be unit-tested with representative bundles;
 * `publicVcardPage()` in the service resolves the data and delegates here.
 * No external assets/fonts — offline-safe (the YouTube iframe is the only
 * network resource, and it is exactly the "video in header" the design needs).
 *
 * The whole page restyles to the school's selected V-Card design (t1–t100)
 * from the parametrized catalog in ./vcard-page-designs — ONE engine, 100
 * designs, each varying palette, pattern, logo/photo shape, heading font,
 * card radius and band layout. When no design is selected, the page falls
 * back to the school's own brand color (white-label default).
 */

import { themeFor, shapeStyle, fontFamily } from './vcard-page-designs';
import { qrSvgUri } from './vcard-page-qr';

/** HTML-escape a value for safe interpolation into a public page. */
export function esc(v: unknown): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/** The friendly "link invalid or expired" page (HTTP 200, JSON path is 401). */
export const INVALID_LINK_PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>V-Card · Invalid link</title></head>
<body style="margin:0;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;background:#f3f4f6;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:24px">
<div style="max-width:420px;width:100%;background:#fff;border-radius:20px;box-shadow:0 10px 40px rgba(0,0,0,.08);padding:40px 28px;text-align:center">
<div style="font-size:44px">🔗</div>
<h1 style="font-size:20px;margin:12px 0 8px;color:#111827">Link invalid or expired</h1>
<p style="color:#6b7280;font-size:14px;line-height:1.6;margin:0">This digital V-Card link is no longer valid. Ask the school for a fresh link, or scan the card's QR again.</p>
</div></body></html>`;

/** Shape of the resolved public-V-card bundle (`getPublicVcard` result). */
export interface VcardPageData {
  data: {
    kind: string;
    person: Record<string, unknown>;
    school: Record<string, unknown>;
    fields?: Array<{ key: string; text: string }>;
    verification_url?: string;
  };
}

/** Extract a YouTube video id from a watch/short/embed/you.tu.be URL. */
function ytId(url: string): string {
  const m = String(url).match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/,
  );
  return m ? m[1] : '';
}

/** A 16:9 embedded YouTube player (autoplay muted — browsers allow muted autoplay). */
function videoHero(url: string, accent: string): string {
  const id = ytId(url);
  if (!id) return '';
  return `<div style="position:relative;width:100%;padding-top:56.25%;background:#000">
<iframe src="https://www.youtube.com/embed/${id}?autoplay=1&mute=1&rel=0&playsinline=1&color=white"
  title="School video" loading="lazy"
  style="position:absolute;inset:0;width:100%;height:100%;border:0"
  allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>
</div>
<div style="position:relative;display:flex;align-items:center;gap:6px;justify-content:center;padding:8px;background:${accent}0f;color:${accent};font-size:11px;font-weight:700;letter-spacing:.04em;text-transform:uppercase">▶ ${esc('Playing the school video')}</div>`;
}

/** A titled section wrapper (label colored from the design's muted tone). */
function section(title: string, body: string, muted: string): string {
  if (!body) return '';
  return `<div style="margin:22px 0 0">
<div style="font-size:12px;color:${muted};text-transform:uppercase;letter-spacing:.06em;font-weight:700;margin-bottom:10px">${esc(title)}</div>
${body}
</div>`;
}

/** EdumID brand social links for the mandatory "Powered by EdumID" footer. */
const EDUMID_SOCIAL: Array<[string, string, string]> = [
  ['yt', 'YouTube', 'https://youtube.com/@EdumID'],
  ['ig', 'Instagram', 'https://instagram.com/edumid'],
  ['fb', 'Facebook', 'https://facebook.com/edumid'],
  ['web', 'Website', 'https://edumid.in'],
  ['app', 'Play Store', 'https://play.google.com/store/apps/details?id=com.edumid.edumid_app'],
];

/** 24×24 social icon paths (the prototype's SP set + Play Store). */
const SP: Record<string, string> = {
  fb: 'M22 12a10 10 0 1 0-11.6 9.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.2.2 2.2.2v2.5h-1.3c-1.2 0-1.6.8-1.6 1.6V12h2.8l-.4 2.9h-2.4v7A10 10 0 0 0 22 12z',
  ig: 'M12 2.2c3.2 0 3.6 0 4.9.1 1.2.1 1.8.3 2.2.4.6.2 1 .5 1.4.9.4.4.7.8.9 1.4.2.4.4 1 .4 2.2.1 1.3.1 1.7.1 4.9s0 3.6-.1 4.9c-.1 1.2-.3 1.8-.4 2.2-.2.6-.5 1-.9 1.4-.4.4-.8.7-1.4.9-.4.2-1 .4-2.2.4-1.3.1-1.7.1-4.9.1s-3.6 0-4.9-.1c-1.2-.1-1.8-.3-2.2-.4-.6-.2-1-.5-1.4-.9-.4-.4-.7-.8-.9-1.4-.2-.4-.4-1-.4-2.2C2.2 15.6 2.2 15.2 2.2 12s0-3.6.1-4.9c.1-1.2.3-1.8.4-2.2.2-.6.5-1 .9-1.4.4-.4.8-.7 1.4-.9.4-.2 1-.4 2.2-.4C8.4 2.2 8.8 2.2 12 2.2zm0 3.2a6.6 6.6 0 1 0 0 13.2 6.6 6.6 0 0 0 0-13.2zm0 10.9a4.3 4.3 0 1 1 0-8.6 4.3 4.3 0 0 1 0 8.6zm8.4-11.2a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0z',
  yt: 'M23 12s0-3.3-.4-4.8c-.2-.8-.9-1.5-1.7-1.7C19.4 5 12 5 12 5s-7.4 0-8.9.5c-.8.2-1.5.9-1.7 1.7C1 8.7 1 12 1 12s0 3.3.4 4.8c.2.8.9 1.5 1.7 1.7C4.6 19 12 19 12 19s7.4 0 8.9-.5c.8-.2 1.5-.9 1.7-1.7.4-1.5.4-4.8.4-4.8zM9.8 15.3V8.7L15.8 12l-6 3.3z',
  web: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm6.9 6h-2.9a15 15 0 0 0-1.4-3.5A8 8 0 0 1 18.9 8zM12 4.1c.8 1.1 1.4 2.4 1.8 3.9h-3.6c.4-1.5 1-2.8 1.8-3.9zM4.3 14a8 8 0 0 1 0-4h3.3a17 17 0 0 0 0 4H4.3zm.8 2h2.9c.3 1.3.8 2.5 1.4 3.5A8 8 0 0 1 5.1 16zm2.9-8H5.1a8 8 0 0 1 4.3-3.5C8.8 5.5 8.3 6.7 8 8zm4 11.9c-.8-1.1-1.4-2.4-1.8-3.9h3.6c-.4 1.5-1 2.8-1.8 3.9zm2.2-5.9H9.8a15 15 0 0 1 0-4h4.4a15 15 0 0 1 0 4zm.6 5.5c.6-1 1-2.2 1.4-3.5h2.9a8 8 0 0 1-4.3 3.5zm1.7-5.5a17 17 0 0 0 0-4h3.3a8 8 0 0 1 0 4h-3.3z',
  app: 'M3 20.5V3.5C3 2.91 3.34 2.39 3.84 2.15L13.69 12 3.84 21.85C3.34 21.6 3 21.09 3 20.5M16.81 15.12L6.05 21.34 14.54 12.85 16.81 15.12M20.16 10.81C20.5 11.08 20.75 11.5 20.75 12C20.75 12.5 20.5 12.92 20.16 13.19L17.92 14.5 15.38 12 17.92 9.5 20.16 10.81M6.05 2.66L16.81 8.88 14.54 11.15 6.05 2.66Z',
};

function ensureHttp(u: string): string {
  const s = String(u ?? '').trim();
  return /^https?:\/\//i.test(s) ? s : `https://${s}`;
}

/**
 * Turn a school "Map link" (Google Maps place URL / search URL / free-text
 * address / lat,lng) into an EMBEDDABLE Google Maps iframe URL. Already-embed
 * URLs (output=embed or /maps/embed) pass through untouched.
 */
function mapEmbedUrl(input: string): string {
  const s = String(input ?? '').trim();
  if (!s) return '';
  if (/output=embed/i.test(s) || /\/maps\/embed/i.test(s)) return s;
  const q = /^https?:\/\//i.test(s)
    ? (/(?:[?&])q=/.test(s) ? s.split(/[?&]q=/)[1].split('&')[0] : s)
    : s;
  return 'https://www.google.com/maps?q=' + encodeURIComponent(q) + '&output=embed';
}

/**
 * Default "service" images (library / sports / labs / canteen / campus …) as
 * SELF-CONTAINED SVG data-URIs in the school's accent palette. Used when the
 * admin does NOT provide a custom image for a facility — so every service
 * card still looks "good for display". Matches by keyword in the title.
 */
const SERVICE_DEFAULTS: Array<[RegExp, string, string]> = [
  [/campus|main building|infra|ground/i, '🏫', 'Campus'],
  [/library|book/i, '📚', 'Library'],
  [/sport|playground|court|game|gym/i, '🏟️', 'Sports'],
  [/lab|science|computer|tech/i, '🔬', 'Labs'],
  [/canteen|food|mess|kitchen|caf/i, '🍽️', 'Canteen'],
  [/auditorium|hall|event|stage/i, '🎭', 'Auditorium'],
  [/transport|bus|van|travel|vehicle/i, '🚌', 'Transport'],
  [/play|kinderg|pre|nursery/i, '🧸', 'Play Area'],
  [/music|art|dance|craft/i, '🎨', 'Creative'],
  [/health|medic|nurse|clinic|first/i, '🩺', 'Health'],
  [/hostel|resident|dorm/i, '🛏️', 'Hostel'],
  [/security|safe/i, '🛡️', 'Safety'],
];

function defaultServiceImage(title: string, accent: string, accentDark: string): string {
  const key = String(title ?? '').toLowerCase();
  const hit = SERVICE_DEFAULTS.find(([re]) => re.test(key));
  const emoji = hit ? hit[1] : '✦';
  const label = hit ? hit[2] : String(title ?? 'Service');
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="220" viewBox="0 0 400 220">` +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0" stop-color="${accent}"/><stop offset="1" stop-color="${accentDark}"/>` +
    `</linearGradient></defs>` +
    `<rect width="400" height="220" fill="url(#g)"/>` +
    `<circle cx="340" cy="30" r="95" fill="#ffffff" opacity=".12"/>` +
    `<circle cx="30" cy="200" r="75" fill="#ffffff" opacity=".08"/>` +
    `<circle cx="200" cy="120" r="52" fill="#ffffff" opacity=".10"/>` +
    `<text x="200" y="112" font-size="64" text-anchor="middle" dominant-baseline="middle">${emoji}</text>` +
    `<text x="200" y="176" font-size="15" font-weight="700" text-anchor="middle" fill="#ffffff" opacity=".92" font-family="system-ui,-apple-system,sans-serif" letter-spacing="1">${esc(label)}</text>` +
    `</svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

/** Mandatory "Powered by EdumID" signature footer (brand links + trust tags). */
function poweredByFooter(verifyText: string): string {
  const soc = EDUMID_SOCIAL
    .map(([key, label, url]) =>
      `<a href="${esc(ensureHttp(url))}" target="_blank" rel="noopener" title="EdumID ${esc(label)}" style="display:inline-flex;align-items:center;justify-content:center;width:42px;height:42px;border-radius:13px;background:rgba(156,241,246,.13);color:#9cf1f6;text-decoration:none"><svg viewBox="0 0 24 24" width="20" height="20" style="fill:currentColor"><path d="${SP[key] || SP.web}"/></svg></a>`)
    .join('');
  const tags = ['🔐 Tamper-proof ID', '🏫 School Verified', '📡 QR + NFC', '⚡ PWA']
    .map((t) => `<span style="font-size:10px;font-weight:700;padding:4px 10px;border-radius:20px;background:rgba(156,241,246,.13);color:#9cf1f6">${t}</span>`)
    .join('');
  return `<div style="margin-top:24px;padding:24px 18px;border-radius:20px;background:radial-gradient(circle at 85% 15%,rgba(156,241,246,.16),transparent 45%),linear-gradient(135deg,#0c2a2b,#00383b);color:#dff3f4;text-align:center;position:relative;overflow:hidden">
<div style="display:inline-flex;align-items:center;gap:10px;font-size:17px;font-weight:800;position:relative;z-index:1"><span style="width:34px;height:34px;border-radius:11px;background:#9cf1f6;color:#002022;display:inline-flex;align-items:center;justify-content:center;font-size:18px">🐴</span> Powered by EdumID</div>
<div style="font-size:12.5px;opacity:.85;margin-top:9px;position:relative;z-index:1">Digital Student Identity · Verified School Network</div>
<div style="display:flex;justify-content:center;gap:10px;margin-top:14px;position:relative;z-index:1">${soc}</div>
<div style="font-size:11px;opacity:.72;margin-top:7px;position:relative;z-index:1">Follow EdumID · @EdumID on YouTube &amp; Instagram</div>
<div style="display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin-top:14px;position:relative;z-index:1">${tags}</div>
<div style="margin-top:12px;font-size:11px;opacity:.78;position:relative;z-index:1;font-family:ui-monospace,SFMono-Regular,Menlo,monospace">${esc(verifyText)}</div>
</div>`;
}

/**
 * Render the full public V-Card page from the resolved bundle. Honest-empty:
 * every school-configurable section hides when its value is unset.
 */
export function buildVcardPage(result: VcardPageData, opts?: { baseUrl?: string }): string {
  const d = result.data ?? (result as unknown as Record<string, unknown>);
  const person = (d.person ?? {}) as Record<string, unknown>;
  const school = (d.school ?? {}) as Record<string, unknown>;
  const fields = Array.isArray(d.fields) ? d.fields : [];
  const kind = String(d.kind ?? 'student');
  const verificationUrl = String(d.verification_url ?? '');
  // Optional absolute base URL (from the request host) so the QR encodes a
  // SCANNABLE absolute link, not a relative path. Tests may omit it.
  const absVerify = verificationUrl
    ? (opts?.baseUrl ? String(opts.baseUrl).replace(/\/$/, '') + verificationUrl : verificationUrl)
    : '';
  const name = String(person.name ?? '');
  const role = String(person.role ?? (kind === 'student' ? 'Student' : 'Staff'));
  const sub = kind === 'student'
    ? String(person.admission_no ?? '') || `Roll ${String(person.roll_no ?? '')}`
    : String(person.staff_id ?? '') || String(person.email ?? '');
  const logo = String(school.logo_url ?? '');
  const schoolName = String(school.name ?? 'Institution');
  const photo = String(person.photo_url ?? '');

  // Design theme (school's vcard_profile) — defensively extracted.
  let profile: Record<string, unknown> = {};
  try {
    const p = (school as any)?.profile;
    profile = typeof p === 'string' ? JSON.parse(p) : (p ?? {});
  } catch { profile = {}; }
  const theme = (profile.theme ?? profile) as Record<string, unknown>;
  const brandHex = String(theme?.primary ?? profile.brandColor ?? school.primary_color ?? '');
  const tplId = String(profile.tpl ?? '');

  // Resolve the parametrized design (or the school-brand fallback).
  const T = themeFor(tplId, brandHex);
  const accent = T.accent;
  const accentDark = T.accentDark;
  const accentText = T.accentText;
  const onAccent = T.onAccent;
  const gold = T.gold;
  const pageBg = T.pageBg;
  const cardBg = T.cardBg;
  const onText = T.onText;
  const subText = T.subText;
  const mutedText = T.mutedText;
  const line = T.line;
  const chipBg = T.chipBg;
  const font = T.font;
  const rad = T.rad;
  const radSm = Math.round(rad * 0.7);
  const pattern = T.pattern;
  const shape = T.shape;
  const layout = T.layout;
  const shapeCss = shapeStyle(shape);
  const fontCss = fontFamily(font);
  const hero = String(profile.hero ?? '');
  const tagline = String(profile.tagline ?? '');
  const about = String(profile.about ?? '');
  const logoData = String(profile.logoData ?? '');
  const sign = String(profile.principalSign ?? '');
  const socialArr = Array.isArray(profile.social) ? profile.social : [];
  const galleryArr = Array.isArray(profile.gallery) ? profile.gallery : [];
  const facilitiesArr = Array.isArray(profile.facilities) ? profile.facilities : [];
  const hoursArr = Array.isArray(profile.hours) ? profile.hours : [];
  const testimonialsArr = Array.isArray(profile.testimonials) ? profile.testimonials : [];
  const contact = (profile.contact ?? {}) as Record<string, unknown>;
  const youtubeUrl = String(profile.youtube ?? '');
  const heroVideo = String(profile.heroVideo ?? '');
  const feeQr = String(profile.feeQr ?? '');
  const upiId = String(profile.upiId ?? '');
  const feeAmount = String(profile.feeAmount ?? '');
  const paymentLink = String(profile.paymentLink ?? '');
  const email = String(person.email ?? '');

  // ── Hero video (PLAYS in the header — the reference design's signature) ──
  const videoHtml = videoHero(heroVideo || youtubeUrl, accentText)
    || ((heroVideo || youtubeUrl)
      ? `<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;padding:14px;background:${accentText}0f;font-size:13px">${
          heroVideo ? `<a href="${esc(heroVideo)}" target="_blank" rel="noopener" style="color:${accentText};font-weight:700">🎬 Watch hero video</a>` : ''
        }${heroVideo && youtubeUrl ? ' · ' : ''}${
          youtubeUrl ? `<a href="${esc(youtubeUrl)}" target="_blank" rel="noopener" style="color:${accentText};font-weight:700">📺 YouTube channel</a>` : ''
        }</div>` : '');

  // ── Brand band: BIG logo + school name + tagline, in the design's palette/pattern ──
  const logoImg = (logo || logoData)
    ? `<img src="${esc(logo || logoData)}" alt="school logo" style="width:96px;height:96px;object-fit:cover;background:rgba(255,255,255,.16);padding:8px;box-shadow:0 8px 24px rgba(0,0,0,.18);${shapeCss}">`
    : `<div style="width:96px;height:96px;background:rgba(255,255,255,.18);display:flex;align-items:center;justify-content:center;font-size:46px;box-shadow:0 8px 24px rgba(0,0,0,.18);${shapeCss}">🏫</div>`;
  const bandText = `<div style="font-size:25px;font-weight:800;letter-spacing:-.01em;line-height:1.25;font-family:${fontCss}">${esc(schoolName)}</div>${tagline ? `<div style="font-size:14px;opacity:.92;margin-top:6px">${esc(tagline)}</div>` : ''}`;
  let bandInner: string;
  if (layout === 'left') {
    bandInner = `<div style="display:flex;gap:16px;align-items:center;text-align:left">${logoImg}<div>${bandText}</div></div>`;
  } else if (layout === 'split') {
    bandInner = `<div style="display:flex;gap:16px;align-items:center;justify-content:space-between">${logoImg}<div style="text-align:right">${bandText}</div></div>`;
  } else {
    bandInner = `<div style="text-align:center">${logoImg}<div style="margin-top:14px">${bandText}</div></div>`;
  }
  const brandBand = `
<div style="background:${pattern},linear-gradient(160deg,${accent} 0%,${accentDark} 100%);padding:30px 24px 34px;color:#fff;position:relative;overflow:hidden">
  <div style="position:absolute;top:-40px;right:-40px;width:160px;height:160px;border-radius:50%;background:rgba(255,255,255,.10)"></div>
  <div style="position:absolute;bottom:-60px;left:-30px;width:180px;height:180px;border-radius:50%;background:rgba(255,255,255,.08)"></div>
  <div style="position:relative">${bandInner}</div>
</div>`;

  // ── Person ──
  const photoHtml = photo
    ? `<div style="position:relative;display:inline-block;margin-bottom:16px">
  <img src="${esc(photo)}" alt="photo" style="width:124px;height:124px;object-fit:cover;border:4px solid ${cardBg};box-shadow:0 0 0 3px ${gold},0 12px 30px rgba(0,0,0,.20);${shapeCss}">
  <span style="position:absolute;bottom:2px;right:2px;width:32px;height:32px;border-radius:50%;background:${accent};color:${onAccent};display:flex;align-items:center;justify-content:center;font-size:15px;font-weight:800;box-shadow:0 4px 10px rgba(0,0,0,.28);border:2px solid ${cardBg}">✓</span>
</div>`
    : '';
  const personBlock = `
<div style="padding:26px 24px 4px;text-align:center">
  ${photoHtml}
  <div style="font-size:24px;font-weight:800;color:${onText};letter-spacing:-.01em;font-family:${fontCss}">${esc(name || '—')}</div>
  <div style="display:inline-block;margin-top:8px;background:${gold}22;color:${gold};border-radius:999px;padding:5px 14px;font-size:12px;font-weight:800;letter-spacing:.05em;text-transform:uppercase">${esc(role)}</div>
  ${sub ? `<div style="margin-top:8px;font-size:14px;color:${mutedText}">${esc(sub)}</div>` : ''}
  ${email ? `<div style="margin-top:4px;font-size:13px;color:${mutedText}">${esc(email)}</div>` : ''}
</div>`;

  // ── Contact (email/phone/address from the form's contact block) ──
  const cEmail = String(contact.email ?? '');
  const cPhone = String(contact.phone ?? '');
  const cAddress = String(contact.address ?? '');
  const contactHtml = section('Contact', [
    cEmail ? `<div style="display:flex;gap:8px;align-items:center;padding:7px 0;font-size:14px;color:${subText}"><span style="width:20px;text-align:center">✉️</span><a href="mailto:${esc(cEmail)}" style="color:${accentText};text-decoration:none">${esc(cEmail)}</a></div>` : '',
    cPhone ? `<div style="display:flex;gap:8px;align-items:center;padding:7px 0;font-size:14px;color:${subText}"><span style="width:20px;text-align:center">📞</span><a href="tel:${esc(cPhone)}" style="color:${accentText};text-decoration:none">${esc(cPhone)}</a></div>` : '',
    cAddress ? `<div style="display:flex;gap:8px;align-items:center;padding:7px 0;font-size:14px;color:${subText}"><span style="width:20px;text-align:center">📍</span>${esc(cAddress)}</div>` : '',
  ].join(''), mutedText);

  // ── About / hero text ──
  const aboutHtml = section('About', (hero || about)
    ? `<p style="font-size:14px;color:${subText};line-height:1.7;margin:0">${esc(hero || about)}</p>`
    : '', mutedText);

  // ── Facilities (the reference "Our Services") — image cards:
  // custom image when the admin provides one, else a self-contained default
  // SVG (accent palette + emoji + label) matched by the facility title. ──
  const facilitiesHtml = facilitiesArr.length
    ? section('Our Facilities', `<div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px">${facilitiesArr
        .map((f: unknown) => {
          const row = Array.isArray(f) ? f : [];
          const icon = String(row[0] ?? '');
          const title = String(row[1] ?? row[0] ?? '');
          const desc = String(row[2] ?? '');
          const img = String(row[3] ?? '');
          const imgSrc = img || (title ? defaultServiceImage(title, accent, accentDark) : '');
          return `<div style="background:${cardBg};border:1px solid ${line};border-radius:${radSm}px;overflow:hidden;display:flex;flex-direction:column">${imgSrc ? `<div style="position:relative"><img src="${esc(imgSrc)}" alt="${esc(title)}" loading="lazy" style="width:100%;height:92px;object-fit:cover;display:block">${icon ? `<span style="position:absolute;bottom:6px;left:8px;font-size:20px;filter:drop-shadow(0 2px 4px rgba(0,0,0,.45))">${esc(icon)}</span>` : ''}</div>` : ''}<div style="padding:10px 12px 12px"><div style="font-size:13px;font-weight:700;color:${onText}">${esc(title)}</div>${desc ? `<div style="font-size:11px;color:${mutedText};margin-top:2px">${esc(desc)}</div>` : ''}</div></div>`;
        })
        .join('')}</div>`, mutedText)
    : '';

  // ── Location map (reference template: embedded map) — honest-empty ──
  const mapUrl = String(profile.mapUrl ?? profile.map ?? '');
  const mapHtml = mapUrl
    ? section('Location', `<div style="border:1px solid ${line};border-radius:${radSm}px;overflow:hidden;background:#e5e7eb"><iframe src="${esc(mapEmbedUrl(mapUrl))}" title="School location" style="width:100%;height:190px;border:0;display:block" loading="lazy" allowfullscreen referrerpolicy="no-referrer-when-downgrade"></iframe></div>`, mutedText)
    : '';

  // ── School photo gallery data — folded into the merged School Gallery ──
  const photoGalleryArr = Array.isArray(profile.photoGallery) ? profile.photoGallery : [];

  // ── EdumID stores (reference template "WhatsApp Stores" → Visit buttons) ──
  const storesArr = Array.isArray(profile.stores) ? profile.stores : [];
  const storesHtml = storesArr.length
    ? section('EdumID Stores', `<div style="display:flex;flex-direction:column;gap:10px"><div style="display:flex;align-items:center;gap:10px;padding:2px 2px 4px"><span style="width:34px;height:34px;border-radius:10px;background:${accent};color:${onAccent};display:flex;align-items:center;justify-content:center;font-size:16px;font-weight:900">E</span><div><div style="font-size:13.5px;font-weight:800;color:${onText}">EdumID Store Network</div><div style="font-size:11px;color:${mutedText}">Official partner stores · ${esc(schoolName)}</div></div></div>${storesArr
        .map((s: unknown) => {
          const row = Array.isArray(s) ? s : [];
          const sName = String((row as any).name ?? row[0] ?? '');
          const sDesc = String((row as any).desc ?? row[1] ?? '');
          const sUrl = String((row as any).url ?? row[2] ?? '');
          const sImg = String((row as any).image ?? row[3] ?? '');
          if (!sName && !sUrl) return '';
          const storeIcon = sImg
            ? `<img src="${esc(sImg)}" alt="" style="width:46px;height:46px;border-radius:10px;object-fit:cover">`
            : `<div style="width:46px;height:46px;border-radius:10px;background:${accent}18;color:${accent};display:flex;align-items:center;justify-content:center;font-size:20px">🏪</div>`;
          return `<a href="${esc(sUrl)}" target="_blank" rel="noopener" style="display:flex;align-items:center;gap:12px;background:${chipBg};border:1px solid ${line};border-radius:${radSm}px;padding:12px;text-decoration:none">${storeIcon}<div style="flex:1;min-width:0"><div style="font-size:13.5px;font-weight:700;color:${onText}">${esc(sName)}</div>${sDesc ? `<div style="font-size:11.5px;color:${mutedText};margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(sDesc)}</div>` : ''}</div><span style="font-size:11px;font-weight:800;color:${accentText};background:${accentText}14;padding:5px 10px;border-radius:999px;white-space:nowrap">Visit →</span></a>`;
        })
        .join('')}</div>`, mutedText)
    : '';

  // ── Social chips ──
  const socialHtml = socialArr
    .map((s: unknown) => {
      const row = Array.isArray(s) ? s : [];
      const label = String(row[1] ?? '');
      const href = String(row[2] ?? '');
      if (!href) return '';
      const icon = String(row[0] ?? '');
      const glyph = icon === 'yt' ? '▶' : icon === 'ig' ? '◉' : icon === 'fb' ? 'f' : icon === 'wa' ? '✆' : icon === 'web' ? '🌐' : '↗';
      return `<a href="${esc(href)}" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;gap:6px;background:${accentText}14;color:${accentText};border-radius:999px;padding:6px 12px;font-size:12px;font-weight:700;text-decoration:none">${glyph} ${esc(label || icon)}</a>`;
    })
    .join('');
  const socialSection = socialHtml ? section('Connect', `<div style="display:flex;gap:8px;flex-wrap:wrap">${socialHtml}</div>`, mutedText) : '';

  // ── Testimonials (reference vCard feature — InfyVcards/Kard) — honest-empty ──
  const testimonialsHtml = testimonialsArr.length
    ? section('Testimonials', `<div style="display:flex;flex-direction:column;gap:10px">${testimonialsArr
        .map((t: unknown) => {
          const row = (Array.isArray(t) ? t : []) as Record<string, unknown> & Array<unknown>;
          const tName = String((row as any).name ?? (row as any)[0] ?? '');
          const tRole = String((row as any).role ?? (row as any)[1] ?? '');
          const tText = String((row as any).text ?? (row as any)[2] ?? (row as any)[1] ?? '');
          return `<div style="background:${chipBg};border-radius:${radSm}px;padding:14px"><div style="font-size:14px;color:${subText};line-height:1.6">${esc(tText)}</div><div style="font-size:12px;font-weight:800;color:${onText};margin-top:8px">${esc(tName)}</div>${tRole ? `<div style="font-size:11px;color:${mutedText}">${esc(tRole)}</div>` : ''}</div>`;
        })
        .join('')}</div>`, mutedText)
    : '';

  // ── Person fields (form-settings-allowed attributes) ──
  const fieldRows = fields
    .filter((f) => f?.text)
    .map((f) => `<tr><td style="padding:7px 0;color:${mutedText};font-size:12px;text-transform:uppercase;letter-spacing:.04em;white-space:nowrap;padding-right:16px">${esc(f.key.replace(/_/g, ' '))}</td><td style="padding:7px 0;font-size:15px;font-weight:600;color:${onText}">${esc(f.text)}</td></tr>`)
    .join('');
  const fieldSection = fieldRows ? section('Details', `<table style="width:100%;border-collapse:collapse">${fieldRows}</table>`, mutedText) : '';

  // ── School Gallery (merged: emoji-divided facility cards + legacy photos) ──
  // gallery rows are [icon, title, desc, image?]; a bare photoGallery entry
  // becomes an image-only tile. One section only — no duplicate "Gallery".
  const galleryItems = [
    ...galleryArr.map((g: unknown) => {
      const r = Array.isArray(g) ? g : [];
      return { kind: 'card', icon: String(r[0] ?? ''), title: String(r[1] ?? r[0] ?? ''), desc: String(r[2] ?? ''), img: String(r[3] ?? '') };
    }),
    ...photoGalleryArr.map((g: unknown) => {
      const r = Array.isArray(g) ? g : [g];
      return { kind: 'photo', title: '', desc: '', icon: '', img: String(r[0] ?? '') };
    }),
  ].filter((it) => it.img || it.title);
  const galleryHtml = galleryItems.length
    ? section('School Gallery', `<div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px">${galleryItems
        .map((it) => {
          if (it.kind === 'photo') {
            return `<img src="${esc(it.img)}" alt="School photo" loading="lazy" style="width:100%;aspect-ratio:1;object-fit:cover;border-radius:${radSm}px;border:1px solid ${line}">`;
          }
          const imgSrc = it.img || (it.title ? defaultServiceImage(it.title, accent, accentDark) : '');
          return `<div style="background:${cardBg};border:1px solid ${line};border-radius:${radSm}px;overflow:hidden;display:flex;flex-direction:column">${imgSrc ? `<div style="position:relative"><img src="${esc(imgSrc)}" alt="${esc(it.title)}" loading="lazy" style="width:100%;height:96px;object-fit:cover;display:block">${it.icon ? `<span style="position:absolute;bottom:6px;left:8px;font-size:20px;filter:drop-shadow(0 2px 4px rgba(0,0,0,.45))">${esc(it.icon)}</span>` : ''}</div>` : ''}<div style="padding:10px 12px 12px"><div style="font-size:13px;font-weight:700;color:${onText}">${esc(it.title)}</div>${it.desc ? `<div style="font-size:11px;color:${mutedText};margin-top:2px">${esc(it.desc)}</div>` : ''}</div></div>`;
        })
        .join('')}</div>`, mutedText)
    : '';

  // ── Business hours ──
  const hoursHtml = hoursArr.length
    ? section('Business Hours', `<div style="border:1px solid ${line};border-radius:${radSm}px;overflow:hidden">${hoursArr
        .map((h: unknown) => {
          const row = Array.isArray(h) ? h : [];
          const day = String(row[0] ?? '');
          const hrs = String(row[1] ?? '');
          if (!hrs) return '';
          return `<div style="display:flex;justify-content:space-between;padding:9px 14px;font-size:13px;border-bottom:1px solid ${line};color:${subText}"><span style="font-weight:600">${esc(day)}</span><span style="color:${mutedText}">${esc(hrs)}</span></div>`;
        })
        .join('')}</div>`, mutedText)
    : '';

  // ── Fee info ──
  const feeHtml = (feeQr || upiId || feeAmount || paymentLink)
    ? section('Fee info', `<div style="padding:14px;background:${accent}0d;border:1px solid ${accent}22;border-radius:${radSm}px"><div style="display:flex;gap:14px;align-items:center">${feeQr ? `<img src="${esc(feeQr)}" alt="fee QR" style="width:84px;height:84px;border-radius:10px;background:#fff;padding:4px;border:1px solid #e5e7eb">` : ''}<div style="font-size:13px;color:${subText};line-height:1.8">${upiId ? `<div>UPI: <b>${esc(upiId)}</b></div>` : ''}${feeAmount ? `<div>Fee: <b>₹${esc(feeAmount)}</b></div>` : ''}${paymentLink ? `<div><a href="${esc(paymentLink)}" target="_blank" rel="noopener" style="color:${accentText};font-weight:700;text-decoration:none">Pay online →</a></div>` : ''}</div></div></div>`, mutedText)
    : '';

  // ── Principal signature ──
  const signHtml = sign
    ? `<div style="margin-top:22px;text-align:right"><img src="${esc(sign)}" alt="signature" style="height:56px;opacity:.85"><div style="font-size:11px;color:${mutedText};margin-top:2px">Principal signature</div></div>`
    : '';

  // ── Verify CTA (QR entry) ──
  const verifyHtml = verificationUrl
    ? `<a href="${esc(verificationUrl)}" style="display:block;text-align:center;margin-top:22px;background:${accent};color:${onAccent};text-decoration:none;border-radius:${radSm}px;padding:14px;font-weight:800;font-size:14px;box-shadow:0 6px 18px ${accent}33">Verify this card · Scan QR</a>`
    : '';

  // ── Scan-to-verify QR (reference vCard-SaaS feature; offline-safe data URI) ──
  // profile.qr !== false → on by default; error-correction H lets the school
  // logo sit in the center without breaking phone scans (advanced feature).
  const showQr = absVerify && (profile.qr !== false);
  const qrHtml = showQr
    ? `<div style="margin-top:22px;text-align:center;background:${cardBg};border:1px solid ${line};border-radius:${radSm}px;padding:18px 16px">
  <div style="font-size:12px;font-weight:800;color:${mutedText};text-transform:uppercase;letter-spacing:.06em;margin-bottom:12px">Scan to verify · QR</div>
  <div style="position:relative;display:inline-block;background:#fff;padding:10px;border-radius:14px;box-shadow:0 4px 16px rgba(0,0,0,.08)">
    <img src="${qrSvgUri(absVerify, accentDark, '#ffffff')}" alt="Scan to verify QR" style="width:172px;height:172px;display:block">
    ${(logo || logoData) ? `<span style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);background:#fff;border-radius:10px;padding:4px;box-shadow:0 2px 8px rgba(0,0,0,.18)"><img src="${esc(logo || logoData)}" alt="logo" style="width:36px;height:36px;object-fit:contain;border-radius:7px"></span>` : ''}
  </div>
  <div style="font-size:11.5px;color:${mutedText};margin-top:12px">${esc(name || schoolName)} · verified by ${esc(schoolName)}</div>
</div>`
    : '';

  // ── Save contact (.vcf) — reference vCard feature (InfyVcards "all fields in VCF") ──
  const vcfLines = [
    'BEGIN:VCARD', 'VERSION:3.0',
    `FN:${name || schoolName}`,
    `ORG:${schoolName}`,
    `TITLE:${role}`,
    `NOTE:Digital V-Card · ${schoolName}`,
    email ? `EMAIL:${email}` : '',
    cEmail ? `EMAIL;TYPE=WORK:${cEmail}` : '',
    cPhone ? `TEL;TYPE=CELL:${cPhone}` : '',
    'END:VCARD',
  ].filter(Boolean);
  const vcfUri = 'data:text/vcard;charset=utf-8,' + encodeURIComponent(vcfLines.join('\r\n'));
  const saveHtml = `<a href="${vcfUri}" download="edumid-vcard.vcf" style="display:block;text-align:center;margin-top:12px;background:${chipBg};color:${onText};text-decoration:none;border-radius:${radSm}px;padding:14px;font-weight:800;font-size:14px;border:1px solid ${line}">⬇ Save contact</a>`;

  // ── Share row — reference vCard feature (66vcard social share buttons) ──
  const shareHtml = `<div style="display:flex;gap:8px;justify-content:center;margin-top:14px;flex-wrap:wrap">
  <a href="#" onclick="window.open('https://wa.me/?text='+encodeURIComponent(document.title+' '+location.href),'_blank')" title="Share on WhatsApp" style="display:inline-flex;align-items:center;gap:6px;background:${accentText}14;color:${accentText};border-radius:999px;padding:7px 14px;font-size:12px;font-weight:700;text-decoration:none">✆ WhatsApp</a>
  <a href="#" onclick="navigator.clipboard.writeText(location.href);this.textContent='✓ Copied!'" title="Copy link" style="display:inline-flex;align-items:center;gap:6px;background:${accentText}14;color:${accentText};border-radius:999px;padding:7px 14px;font-size:12px;font-weight:700;text-decoration:none">⧉ Copy link</a>
  <a href="#" onclick="window.location.href='mailto:?subject='+encodeURIComponent(document.title)+'&body='+encodeURIComponent(location.href)" title="Share by email" style="display:inline-flex;align-items:center;gap:6px;background:${accentText}14;color:${accentText};border-radius:999px;padding:7px 14px;font-size:12px;font-weight:700;text-decoration:none">✉ Email</a>
</div>`;

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(schoolName)} · Digital V-Card</title></head>
<body style="margin:0;font-family:${fontCss};background:${pageBg};min-height:100vh;padding:0 0 32px">
<div style="max-width:520px;margin:0 auto;background:${cardBg};min-height:100vh;box-shadow:0 10px 40px rgba(0,0,0,.06);overflow:hidden">
  ${videoHtml}
  ${brandBand}
  ${personBlock}
  <div style="padding:6px 24px 28px">
    ${contactHtml}
    ${aboutHtml}
    ${facilitiesHtml}
    ${mapHtml}
    ${socialSection}
    ${fieldSection}
    ${galleryHtml}
    ${testimonialsHtml}
    ${hoursHtml}
    ${feeHtml}
    ${signHtml}
    ${qrHtml}
    ${verifyHtml}
    ${saveHtml}
    ${shareHtml}
    ${storesHtml}
    <div style="margin-top:22px;text-align:center;font-size:12px;color:${mutedText};border-top:1px solid ${line};padding-top:16px">Signed digital identity · link is expiring &amp; time-limited</div>
    ${poweredByFooter(`${schoolName} · Digital V-Card · ${kind}`)}
  </div>
</div>
</body></html>`;
}
