/**
 * Public V-Card page design catalog — 100 parametrized designs (t1–t100).
 *
 * Mirrors the edumid_vdp_templates.html prototype's `gen()` system: ONE engine
 * + 100 parameter objects. Each design is a unique combination of palette ×
 * pattern × photo/logo shape × heading font × card radius × band layout, so
 * every design restyles the WHOLE public page (brand band, detail cards,
 * accents) while the school's V-Card `tpl` selects which one the page renders.
 *
 * Pure (no DB / no DI) so it can be unit-tested; `buildVcardPage()` resolves
 * the design via `getVcardDesign(profile.tpl)` and falls back to the school's
 * own brand color when no design is selected (white-label default).
 */

/** A design palette (from the prototype's 25 THEMES). */
export interface VcardPalette {
  brand: string;
  dark: string;
  light: string;
  gold: string;
  surface: string;
  mode?: string;
}

/** One parametrized page design. */
export interface VcardDesign {
  id: string;
  name: string;
  pal: VcardPalette;
  pat1: string;   // pattern key
  shape: string;  // logo/photo shape key
  font: string;   // heading font key
  rad: number;    // card radius (px)
  layout: string; // band layout: center | left | split
}

/** The resolved theme the page renders with. */
export interface PageTheme {
  accent: string;
  accentDark: string;
  accentText: string; // readable accent for text/links/chips on the card bg
  onAccent: string;   // text color ON the accent (verify button)
  gold: string;
  pageBg: string;
  cardBg: string;
  onText: string;
  subText: string;
  mutedText: string;
  line: string;
  chipBg: string;
  dark: boolean;
  font: string;
  rad: number;
  pattern: string; // band background pattern layer(s)
  shape: string;
  layout: string;
}

/** Relative luminance (0..1) of a #rrggbb hex color. */
function lum(hex: string): number {
  const n = parseInt(hex.replace('#', ''), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

/** The prototype's 25 THEMES (brand/dark/light/gold/surface, optional dark mode). */
export const PAL: VcardPalette[] = [
  { brand: '#00696e', dark: '#004d51', light: '#e0f2f3', gold: '#e0a82e', surface: '#eef1f6' },
  { brand: '#1565c0', dark: '#0d47a1', light: '#e3f0fd', gold: '#42a5f5', surface: '#f0f4fa' },
  { brand: '#2e7d32', dark: '#1b5e20', light: '#e0f0e1', gold: '#8bc34a', surface: '#f0f6f0' },
  { brand: '#6d28d9', dark: '#4c1d95', light: '#ede4ff', gold: '#fbbf24', surface: '#f6f2fc' },
  { brand: '#dd2476', dark: '#9c1450', light: '#ffe4ef', gold: '#ffd86b', surface: '#fdf2f7' },
  { brand: '#7a2e2e', dark: '#5c1a1a', light: '#f7e7e7', gold: '#c9a227', surface: '#f8f4ef' },
  { brand: '#0f766e', dark: '#0b544d', light: '#d8eeeb', gold: '#0f766e', surface: '#f2f7f6' },
  { brand: '#e8447f', dark: '#b8305f', light: '#ffe4ef', gold: '#ffb347', surface: '#fdf3f7' },
  { brand: '#22d3ee', dark: '#0e7490', light: '#0c2a33', gold: '#ff4ecd', surface: '#0a1016', mode: 'dark' },
  { brand: '#0d2b45', dark: '#081c2e', light: '#0f3348', gold: '#4a90d9', surface: '#0a1a28', mode: 'dark' },
  { brand: '#5c1a1a', dark: '#3d1010', light: '#f0dcd2', gold: '#c9a227', surface: '#f7f1eb' },
  { brand: '#37474f', dark: '#263238', light: '#eceff1', gold: '#78909c', surface: '#f2f4f5' },
  { brand: '#f57c00', dark: '#e65100', light: '#fff3e0', gold: '#ffb300', surface: '#fdf6ee' },
  { brand: '#283593', dark: '#1a237e', light: '#e8eaf6', gold: '#ffc107', surface: '#f2f3fa' },
  { brand: '#00838f', dark: '#006064', light: '#e0f7fa', gold: '#26c6da', surface: '#eff8f9' },
  { brand: '#ad1457', dark: '#880e4f', light: '#fce4ec', gold: '#f06292', surface: '#fbf1f5' },
  { brand: '#33691e', dark: '#1b5e20', light: '#e8f0e0', gold: '#9ccc65', surface: '#f3f7ef' },
  { brand: '#4527a0', dark: '#311b92', light: '#ede7f6', gold: '#b388ff', surface: '#f5f2fb' },
  { brand: '#00897b', dark: '#00695c', light: '#e0f2f1', gold: '#4db6ac', surface: '#f0f7f6' },
  { brand: '#c62828', dark: '#b71c1c', light: '#ffebee', gold: '#ef5350', surface: '#faf2f2' },
  { brand: '#f9a825', dark: '#f57f17', light: '#fff8e1', gold: '#ff6f00', surface: '#fdfaf1' },
  { brand: '#1a237e', dark: '#0d1642', light: '#e8eaf6', gold: '#7986cb', surface: '#f1f2fa' },
  { brand: '#004d40', dark: '#00332a', light: '#e0f2f1', gold: '#ffb300', surface: '#eef6f4' },
  { brand: '#880e4f', dark: '#560027', light: '#fce4ec', gold: '#ff4081', surface: '#faf1f5' },
  { brand: '#263238', dark: '#102027', light: '#eceff1', gold: '#26c6da', surface: '#0d1418', mode: 'dark' },
];

/** Pattern keys (the prototype's PATS). */
export const PATS = ['dots', 'grid', 'stripe', 'ring', 'confetti', 'diag', 'cross', 'wave', 'tri', 'glitter'];

/** Pattern → CSS background layer(s) (image + position/size), white texture. */
const PATTERN_CSS: Record<string, string> = {
  dots: 'radial-gradient(rgba(255,255,255,.32) 1.5px,transparent 1.6px) 0 0/16px 16px',
  grid: 'linear-gradient(rgba(255,255,255,.30) 1px,transparent 1px) 0 0/22px 22px,linear-gradient(90deg,rgba(255,255,255,.30) 1px,transparent 1px) 0 0/22px 22px',
  stripe: 'repeating-linear-gradient(45deg,rgba(255,255,255,.28) 0 2px,transparent 2px 14px)',
  ring: 'repeating-radial-gradient(circle at 80% 10%,rgba(255,255,255,.28) 0 1px,transparent 1px 18px)',
  confetti: 'radial-gradient(rgba(255,255,255,.30) 2px,transparent 2.1px) 0 0/26px 26px,radial-gradient(rgba(255,255,255,.30) 2px,transparent 2.1px) 13px 13px/34px 34px',
  diag: 'linear-gradient(135deg,rgba(255,255,255,.28) 25%,transparent 25%,transparent 50%,rgba(255,255,255,.28) 50%,rgba(255,255,255,.28) 75%,transparent 75%) 0 0/20px 20px',
  cross: 'linear-gradient(rgba(255,255,255,.28) 2px,transparent 2px) 0 0/28px 28px,linear-gradient(90deg,rgba(255,255,255,.28) 2px,transparent 2px) 0 0/28px 28px',
  wave: 'radial-gradient(circle at 50% 120%,transparent 60%,rgba(255,255,255,.28) 61%,transparent 62%) 0 0/40px 30px,radial-gradient(circle at 0 120%,rgba(255,255,255,.28) 1px,transparent 1.5px) 0 0/40px 30px',
  tri: 'linear-gradient(135deg,rgba(255,255,255,.28) 1px,transparent 1px) 0 0/18px 18px,linear-gradient(45deg,rgba(255,255,255,.28) 1px,transparent 1px) 0 0/18px 18px',
  glitter: 'radial-gradient(circle,rgba(255,255,255,.28) 1px,transparent 1.4px) 0 0/19px 19px,radial-gradient(circle,rgba(255,255,255,.28) 1px,transparent 1.4px) 7px 9px/31px 31px,radial-gradient(circle,rgba(255,255,255,.28) 1px,transparent 1.4px) 15px 3px/43px 43px',
};

/** Shape keys (the prototype's SHAPES). */
export const SHAPES = ['circle', 'rounded', 'squircle', 'arch', 'hex', 'diamond', 'leaf', 'shield', 'square'];

/** Shape → mask CSS (border-radius / clip-path) for the logo + photo. */
const SHAPE_CSS: Record<string, string> = {
  circle: 'border-radius:50%',
  rounded: 'border-radius:18px',
  squircle: 'border-radius:30%',
  arch: 'border-radius:80px 80px 10px 10px',
  hex: 'clip-path:polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%)',
  diamond: 'clip-path:polygon(50% 0,100% 50%,50% 100%,0 50%)',
  leaf: 'border-radius:60% 40% 60% 40%/60% 60% 40% 40%',
  shield: 'clip-path:polygon(50% 0,100% 15%,100% 70%,50% 100%,0 70%,0 15%)',
  square: 'border-radius:0',
};

/** Heading fonts (the prototype's FONTS sans/serif/display). */
export const FONT_KEYS = ['sans', 'serif', 'display', 'sans'];
const FONTS: Record<string, string> = {
  sans: "'Segoe UI',Roboto,system-ui,sans-serif",
  serif: "Georgia,'Times New Roman',serif",
  display: "'Trebuchet MS','Segoe UI',sans-serif",
};

/** Card radii (the prototype's [20,16,24,12,10]). */
export const RADS = [20, 16, 24, 12, 10];

/** Band layout keys. */
export const LAYOUTS = ['center', 'left', 'split'];

/** Shape mask style for an element of `size` px. */
export function shapeStyle(shape: string): string {
  return SHAPE_CSS[shape] || SHAPE_CSS.rounded;
}

/** Pattern background layer(s) to prepend to the band gradient. */
export function patternLayer(pat: string): string {
  return PATTERN_CSS[pat] || PATTERN_CSS.dots;
}

/** Heading font family. */
export function fontFamily(font: string): string {
  return FONTS[font] || FONTS.sans;
}

/** Generate the 100 designs (one engine — every combo unique for i<100). */
function gen(): VcardDesign[] {
  const out: VcardDesign[] = [];
  for (let i = 0; i < 100; i++) {
    const pal = PAL[i % PAL.length];
    const pat1 = PATS[i % PATS.length];
    const shape = SHAPES[i % SHAPES.length];
    const font = FONT_KEYS[i % FONT_KEYS.length];
    const rad = RADS[i % RADS.length];
    const layout = LAYOUTS[i % LAYOUTS.length];
    out.push({
      id: 't' + (i + 1),
      name: `${pat1[0].toUpperCase()}${pat1.slice(1)} · ${shape}`,
      pal, pat1, shape, font, rad, layout,
    });
  }
  return out;
}

/** The full 100-design catalog (t1–t100). */
export const VCARD_DESIGNS: VcardDesign[] = gen();

/** Resolve a design by its `tpl` id (t1–t100); null when absent/unknown. */
export function getVcardDesign(id: string): VcardDesign | null {
  if (!id) return null;
  for (const d of VCARD_DESIGNS) if (d.id === id) return d;
  return null;
}

/**
 * Resolve the page theme: the school's selected `tpl` design, or (when no
 * design is selected) a school-brand fallback built from the school's own
 * color. White-label: the school's brand owns the page unless a design is
 * chosen.
 */
export function themeFor(tplId: string, brandHex: string): PageTheme {
  const d = getVcardDesign(tplId);
  if (d) {
    const dark = d.pal.mode === 'dark';
    const accent = d.pal.brand;
    return {
      accent,
      accentDark: d.pal.dark,
      // In dark mode a dark brand is unreadable as text on the dark card, so
      // the interactive accent becomes the palette's bright gold (or the brand
      // itself when it is already bright, e.g. the cyan themes).
      accentText: dark && lum(accent) < 0.4 ? d.pal.gold : accent,
      onAccent: lum(accent) > 0.6 ? '#0f1a21' : '#ffffff',
      gold: d.pal.gold,
      pageBg: d.pal.surface,
      cardBg: dark ? '#0f1a21' : '#ffffff',
      onText: dark ? '#e8f6f8' : '#111827',
      subText: dark ? '#c3d3d8' : '#4b5563',
      mutedText: dark ? '#93a8b0' : '#6b7280',
      line: dark ? '#1f3340' : '#f0f0f3',
      chipBg: dark ? '#16242d' : '#f9fafb',
      dark,
      font: fontFamily(d.font),
      rad: d.rad,
      pattern: patternLayer(d.pat1),
      shape: d.shape,
      layout: d.layout,
    };
  }
  // School-brand fallback (no design selected).
  const b = /^#?[0-9a-fA-F]{6}$/.test(brandHex.trim()) ? `#${brandHex.trim().replace(/^#/, '')}` : '#00696e';
  const darken = (hex: string, f: number): string => {
    const h = hex.replace('#', '');
    const n = parseInt(h, 16);
    return `#${((Math.round(((n >> 16) & 255) * f) << 16) | (Math.round(((n >> 8) & 255) * f) << 8) | Math.round((n & 255) * f)).toString(16).padStart(6, '0')}`;
  };
  return {
    accent: b,
    accentDark: darken(b, 0.72),
    accentText: b,
    onAccent: lum(b) > 0.6 ? '#111827' : '#ffffff',
    gold: b,
    pageBg: '#eef1f6',
    cardBg: '#ffffff',
    onText: '#111827',
    subText: '#4b5563',
    mutedText: '#6b7280',
    line: '#f0f0f3',
    chipBg: '#f9fafb',
    dark: false,
    font: FONTS.sans,
    rad: 20,
    pattern: patternLayer('dots'),
    shape: 'rounded',
    layout: 'center',
  };
}
