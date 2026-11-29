import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          yellow: 'var(--brand-yellow)',
          'yellow-hover': 'var(--brand-yellow-hover)',
          'yellow-soft': 'var(--brand-yellow-soft)',
          black: 'var(--brand-black)',
          charcoal: 'var(--brand-charcoal)',
          white: 'var(--brand-white)',
        },
        surface: {
          canvas: 'var(--surface-canvas)',
          card: 'var(--surface-card)',
          elevated: 'var(--surface-elevated)',
          muted: 'var(--surface-muted)',
          sidebar: 'var(--surface-sidebar)',
        },
        ink: {
          primary: 'var(--ink-primary)',
          secondary: 'var(--ink-secondary)',
          muted: 'var(--ink-muted)',
          inverse: 'var(--ink-inverse)',
        },
        border: {
          subtle: 'var(--border-subtle)',
          strong: 'var(--border-strong)',
        },
        status: {
          success: 'var(--status-success)',
          'success-bg': 'var(--status-success-bg)',
          warning: 'var(--status-warning)',
          'warning-bg': 'var(--status-warning-bg)',
          danger: 'var(--status-danger)',
          'danger-bg': 'var(--status-danger-bg)',
          info: 'var(--status-info)',
          'info-bg': 'var(--status-info-bg)',
        },
      },
      fontFamily: {
        sans: ['var(--font-primary)'],
        heading: ['var(--font-heading)'],
        mono: ['var(--font-mono)'],
      },
      borderRadius: {
        card: '0.625rem',
        control: '0.5rem',
      },
      boxShadow: {
        card: '0 1px 2px 0 rgb(16 17 19 / 0.04), 0 1px 1px -1px rgb(16 17 19 / 0.03)',
        elevated: '0 14px 30px -8px rgb(16 17 19 / 0.16), 0 4px 10px -4px rgb(16 17 19 / 0.08)',
      },
    },
  },
  plugins: [],
};

export default config;

