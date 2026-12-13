/**
 * QR code generation for the public V-Card page — offline-safe, self-contained.
 *
 * Uses the pure-JS `qrcode` package's SYNCHRONOUS `create()` (no async ripple,
 * no external network) to build a QR matrix, then renders it as an inline SVG
 * data URI the page embeds directly — so the page stays a single self-contained
 * HTML document (the YouTube iframe remains the only network resource).
 *
 * Advanced features:
 *  - errorCorrectionLevel 'H' (30%) so a centered school logo does NOT break
 *    scanning (the renderer overlays the logo on the QR, like the reference
 *    vCard-SaaS products);
 *  - configurable quiet-zone margin + brand-colored dark modules (accentDark)
 *    on a white light background for reliable phone scanning;
 *  - synchronous, dependency-free-at-runtime output (a data URI, no <script>).
 */

import QRCode from 'qrcode';

/**
 * Build an SVG data-URI QR for `text`. `dark` colors the modules (use the
 * design's accentDark so it scans and matches the page theme); `light` is the
 * quiet-zone/background (white for reliable scanning). `margin` is the quiet
 * zone in modules.
 */
export function qrSvgUri(
  text: string,
  dark = '#0b1220',
  light = '#ffffff',
  margin = 2,
): string {
  const qr = QRCode.create(String(text), { errorCorrectionLevel: 'H', margin: 0 });
  const n = qr.modules.size;
  const data = qr.modules.data;
  const size = n + margin * 2;
  let rects = '';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (data[r * n + c]) rects += `M${c + margin} ${r + margin}h1v1h-1z`;
    }
  }
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges">` +
    `<rect width="${size}" height="${size}" fill="${light}"/>` +
    `<path d="${rects}" fill="${dark}"/></svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}
