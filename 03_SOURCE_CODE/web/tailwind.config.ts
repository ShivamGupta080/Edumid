import type { Config } from 'tailwindcss';

/**
 * EdumID Material You (M3) token palette. Colors resolve to CSS custom
 * properties defined in src/app/globals.css — the approved prototype tokens
 * (--primary #4F5BD5, --surface #FBF8FF, --on-surface #1A1B21). Fidelity rule:
 * every console/portal derives from these; never hardcode a hex in JSX.
 */
const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        primary: 'var(--primary)',
        'on-primary': 'var(--on-primary)',
        'primary-container': 'var(--primary-container)',
        'on-primary-container': 'var(--on-primary-container)',
        secondary: 'var(--secondary)',
        surface: 'var(--surface)',
        'surface-container': 'var(--surface-container)',
        'surface-container-high': 'var(--surface-container-high)',
        'on-surface': 'var(--on-surface)',
        'on-surface-variant': 'var(--on-surface-variant)',
        outline: 'var(--outline)',
        'outline-variant': 'var(--outline-variant)',
        success: 'var(--success)',
        'on-success': 'var(--on-success)',
        warning: 'var(--warning)',
        'on-warning': 'var(--on-warning)',
        danger: 'var(--error)',
        'on-danger': 'var(--on-error)',
      },
      boxShadow: {
        'elev-1': 'var(--elev-1)',
        'elev-2': 'var(--elev-2)',
      },
    },
  },
  plugins: [],
};
export default config;
