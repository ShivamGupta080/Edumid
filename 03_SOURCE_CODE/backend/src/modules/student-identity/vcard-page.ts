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
 */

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

/** Normalize a hex color to `#rrggbb` (or fall back to the default). */
function normHex(c: string, fallback: string): string {
  return /^#?[0-9a-fA-F]{6}$/.test(c.trim())
    ? `#${c.trim().replace(/^#/, '')}`
    : fallback;
}

/** Darken a hex color by a factor for the gradient's lower stop. */
function shade(hex: string, f: number): string {
  const h = hex.replace('#', '');
  const n = parseInt(h, 16);
  const r = Math.max(0, Math.round(((n >> 16) & 255) * f));
  const g = Math.max(0, Math.round(((n >> 8) & 255) * f));
  const b = Math.max(0, Math.round((n & 255) * f));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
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

/** A titled section wrapper. */
function section(title: string, body: string): string {
  if (!body) return '';
  return `<div style="margin:22px 0 0">
<div style="font-size:12px;color:#6b7280;text-transform:uppercase;letter-spacing:.06em;font-weight:700;margin-bottom:10px">${esc(title)}</div>
${body}
</div>`;
}

/**
 * Render the full public V-Card page from the resolved bundle. Honest-empty:
 * every school-configurable section hides when its value is unset.
 */
export function buildVcardPage(result: VcardPageData): string {
  const d = result.data ?? (result as unknown as Record<string, unknown>);
  const person = (d.person ?? {}) as Record<string, unknown>;
  const school = (d.school ?? {}) as Record<string, unknown>;
  const fields = Array.isArray(d.fields) ? d.fields : [];
  const kind = String(d.kind ?? 'student');
  const verificationUrl = String(d.verification_url ?? '');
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
  const primary = normHex(
    String(theme?.primary ?? profile.brandColor ?? school.primary_color ?? ''),
    '#00696e',
  );
  const accent = primary;
  const accentDark = shade(accent, 0.72);
  const hero = String(profile.hero ?? '');
  const tagline = String(profile.tagline ?? '');
  const about = String(profile.about ?? '');
  const logoData = String(profile.logoData ?? '');
  const sign = String(profile.principalSign ?? '');
  const socialArr = Array.isArray(profile.social) ? profile.social : [];
  const galleryArr = Array.isArray(profile.gallery) ? profile.gallery : [];
  const facilitiesArr = Array.isArray(profile.facilities) ? profile.facilities : [];
  const hoursArr = Array.isArray(profile.hours) ? profile.hours : [];
  const contact = (profile.contact ?? {}) as Record<string, unknown>;
  const youtubeUrl = String(profile.youtube ?? '');
  const heroVideo = String(profile.heroVideo ?? '');
  const feeQr = String(profile.feeQr ?? '');
  const upiId = String(profile.upiId ?? '');
  const feeAmount = String(profile.feeAmount ?? '');
  const paymentLink = String(profile.paymentLink ?? '');
  const email = String(person.email ?? '');

  // ── Hero video (PLAYS in the header — the reference design's signature) ──
  const videoHtml = videoHero(heroVideo || youtubeUrl, accent)
    || ((heroVideo || youtubeUrl)
      ? `<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;padding:14px;background:${accent}0f;font-size:13px">${
          heroVideo ? `<a href="${esc(heroVideo)}" target="_blank" rel="noopener" style="color:${accent};font-weight:700">🎬 Watch hero video</a>` : ''
        }${heroVideo && youtubeUrl ? ' · ' : ''}${
          youtubeUrl ? `<a href="${esc(youtubeUrl)}" target="_blank" rel="noopener" style="color:${accent};font-weight:700">📺 YouTube channel</a>` : ''
        }</div>` : '');

  // ── Brand band: BIG logo + school name + tagline ──
  const logoImg = (logo || logoData)
    ? `<img src="${esc(logo || logoData)}" alt="school logo" style="width:96px;height:96px;border-radius:24px;object-fit:cover;background:rgba(255,255,255,.16);padding:8px;box-shadow:0 8px 24px rgba(0,0,0,.18)">`
    : `<div style="width:96px;height:96px;border-radius:24px;background:rgba(255,255,255,.18);display:flex;align-items:center;justify-content:center;font-size:46px;box-shadow:0 8px 24px rgba(0,0,0,.18)">🏫</div>`;
  const brandBand = `
<div style="background:linear-gradient(160deg,${accent} 0%,${accentDark} 100%);padding:30px 24px 34px;text-align:center;color:#fff;position:relative;overflow:hidden">
  <div style="position:absolute;top:-40px;right:-40px;width:160px;height:160px;border-radius:50%;background:rgba(255,255,255,.10)"></div>
  <div style="position:absolute;bottom:-60px;left:-30px;width:180px;height:180px;border-radius:50%;background:rgba(255,255,255,.08)"></div>
  <div style="position:relative">${logoImg}</div>
  <div style="position:relative;font-size:25px;font-weight:800;letter-spacing:-.01em;margin-top:14px;line-height:1.25">${esc(schoolName)}</div>
  ${tagline ? `<div style="position:relative;font-size:14px;opacity:.92;margin-top:6px">${esc(tagline)}</div>` : ''}
</div>`;

  // ── Person ──
  const photoHtml = photo
    ? `<img src="${esc(photo)}" alt="photo" style="width:96px;height:96px;border-radius:50%;object-fit:cover;border:4px solid ${accent}22;margin-bottom:12px">`
    : '';
  const personBlock = `
<div style="padding:26px 24px 4px;text-align:center">
  ${photoHtml}
  <div style="font-size:24px;font-weight:800;color:#111827;letter-spacing:-.01em">${esc(name || '—')}</div>
  <div style="display:inline-block;margin-top:8px;background:${accent}12;color:${accent};border-radius:999px;padding:5px 14px;font-size:12px;font-weight:800;letter-spacing:.05em;text-transform:uppercase">${esc(role)}</div>
  ${sub ? `<div style="margin-top:8px;font-size:14px;color:#6b7280">${esc(sub)}</div>` : ''}
  ${email ? `<div style="margin-top:4px;font-size:13px;color:#6b7280">${esc(email)}</div>` : ''}
</div>`;

  // ── Contact (email/phone/address from the form's contact block) ──
  const cEmail = String(contact.email ?? '');
  const cPhone = String(contact.phone ?? '');
  const cAddress = String(contact.address ?? '');
  const contactHtml = section('Contact', [
    cEmail ? `<div style="display:flex;gap:8px;align-items:center;padding:7px 0;font-size:14px;color:#374151"><span style="width:20px;text-align:center">✉️</span><a href="mailto:${esc(cEmail)}" style="color:${accent};text-decoration:none">${esc(cEmail)}</a></div>` : '',
    cPhone ? `<div style="display:flex;gap:8px;align-items:center;padding:7px 0;font-size:14px;color:#374151"><span style="width:20px;text-align:center">📞</span><a href="tel:${esc(cPhone)}" style="color:${accent};text-decoration:none">${esc(cPhone)}</a></div>` : '',
    cAddress ? `<div style="display:flex;gap:8px;align-items:center;padding:7px 0;font-size:14px;color:#374151"><span style="width:20px;text-align:center">📍</span>${esc(cAddress)}</div>` : '',
  ].join(''));

  // ── About / hero text ──
  const aboutHtml = section('About', (hero || about)
    ? `<p style="font-size:14px;color:#4b5563;line-height:1.7;margin:0">${esc(hero || about)}</p>`
    : '');

  // ── Facilities / services (the reference "Our Services") ──
  const facilitiesHtml = facilitiesArr.length
    ? section('Our Services', `<div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px">${facilitiesArr
        .map((f: unknown) => {
          const row = Array.isArray(f) ? f : [];
          const icon = String(row[0] ?? '');
          const title = String(row[1] ?? row[0] ?? '');
          const desc = String(row[2] ?? '');
          return `<div style="background:#f9fafb;border-radius:14px;padding:12px"><div style="font-size:20px">${esc(icon || '✦')}</div><div style="font-size:13px;font-weight:700;color:#111827;margin-top:6px">${esc(title)}</div>${desc ? `<div style="font-size:11px;color:#6b7280;margin-top:2px">${esc(desc)}</div>` : ''}</div>`;
        })
        .join('')}</div>`)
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
      return `<a href="${esc(href)}" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;gap:6px;background:${accent}14;color:${accent};border-radius:999px;padding:6px 12px;font-size:12px;font-weight:700;text-decoration:none">${glyph} ${esc(label || icon)}</a>`;
    })
    .join('');
  const socialSection = socialHtml ? section('Connect', `<div style="display:flex;gap:8px;flex-wrap:wrap">${socialHtml}</div>`) : '';

  // ── Person fields (form-settings-allowed attributes) ──
  const fieldRows = fields
    .filter((f) => f?.text)
    .map((f) => `<tr><td style="padding:7px 0;color:#6b7280;font-size:12px;text-transform:uppercase;letter-spacing:.04em;white-space:nowrap;padding-right:16px">${esc(f.key.replace(/_/g, ' '))}</td><td style="padding:7px 0;font-size:15px;font-weight:600;color:#111827">${esc(f.text)}</td></tr>`)
    .join('');
  const fieldSection = fieldRows ? section('Details', `<table style="width:100%;border-collapse:collapse">${fieldRows}</table>`) : '';

  // ── Gallery ──
  const galleryHtml = galleryArr.length
    ? section('Gallery', `<div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px">${galleryArr
        .map((g: unknown) => {
          const row = Array.isArray(g) ? g : [];
          const icon = String(row[0] ?? '');
          const title = String(row[1] ?? '');
          const desc = String(row[2] ?? '');
          return `<div style="background:#f9fafb;border-radius:14px;padding:12px"><div style="font-size:22px">${esc(icon || '🏫')}</div><div style="font-size:13px;font-weight:700;color:#111827;margin-top:4px">${esc(title)}</div>${desc ? `<div style="font-size:11px;color:#6b7280">${esc(desc)}</div>` : ''}</div>`;
        })
        .join('')}</div>`)
    : '';

  // ── Business hours ──
  const hoursHtml = hoursArr.length
    ? section('Business Hours', `<div style="border:1px solid #f0f0f3;border-radius:14px;overflow:hidden">${hoursArr
        .map((h: unknown) => {
          const row = Array.isArray(h) ? h : [];
          const day = String(row[0] ?? '');
          const hrs = String(row[1] ?? '');
          if (!hrs) return '';
          return `<div style="display:flex;justify-content:space-between;padding:9px 14px;font-size:13px;border-bottom:1px solid #f5f5f7;color:#374151"><span style="font-weight:600">${esc(day)}</span><span style="color:#6b7280">${esc(hrs)}</span></div>`;
        })
        .join('')}</div>`)
    : '';

  // ── Fee info ──
  const feeHtml = (feeQr || upiId || feeAmount || paymentLink)
    ? section('Fee info', `<div style="padding:14px;background:${accent}0d;border:1px solid ${accent}22;border-radius:14px"><div style="display:flex;gap:14px;align-items:center">${feeQr ? `<img src="${esc(feeQr)}" alt="fee QR" style="width:84px;height:84px;border-radius:10px;background:#fff;padding:4px;border:1px solid #e5e7eb">` : ''}<div style="font-size:13px;color:#374151;line-height:1.8">${upiId ? `<div>UPI: <b>${esc(upiId)}</b></div>` : ''}${feeAmount ? `<div>Fee: <b>₹${esc(feeAmount)}</b></div>` : ''}${paymentLink ? `<div><a href="${esc(paymentLink)}" target="_blank" rel="noopener" style="color:${accent};font-weight:700;text-decoration:none">Pay online →</a></div>` : ''}</div></div></div>`)
    : '';

  // ── Principal signature ──
  const signHtml = sign
    ? `<div style="margin-top:22px;text-align:right"><img src="${esc(sign)}" alt="signature" style="height:56px;opacity:.85"><div style="font-size:11px;color:#6b7280;margin-top:2px">Principal signature</div></div>`
    : '';

  // ── Verify CTA + footer ──
  const verifyHtml = verificationUrl
    ? `<a href="${esc(verificationUrl)}" style="display:block;text-align:center;margin-top:22px;background:${accent};color:#fff;text-decoration:none;border-radius:14px;padding:14px;font-weight:800;font-size:14px;box-shadow:0 6px 18px ${accent}33">Verify this card · Scan QR</a>`
    : '';

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(schoolName)} · Digital V-Card</title></head>
<body style="margin:0;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;background:#eef1f6;min-height:100vh;padding:0 0 32px">
<div style="max-width:520px;margin:0 auto;background:#fff;min-height:100vh;box-shadow:0 10px 40px rgba(0,0,0,.06);overflow:hidden">
  ${videoHtml}
  ${brandBand}
  ${personBlock}
  <div style="padding:6px 24px 28px">
    ${contactHtml}
    ${aboutHtml}
    ${facilitiesHtml}
    ${socialSection}
    ${fieldSection}
    ${galleryHtml}
    ${hoursHtml}
    ${feeHtml}
    ${signHtml}
    ${verifyHtml}
    <div style="margin-top:20px;text-align:center;font-size:12px;color:#6b7280;border-top:1px solid #f3f3f5;padding-top:16px">Signed digital identity · link is expiring &amp; time-limited</div>
  </div>
</div>
</body></html>`;
}
