/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        surface: 'var(--background)',
        'surface-container': 'var(--surface)',
        'surface-container-high': 'var(--surface-elevated)',
        'surface-container-highest': 'var(--surface-highest)',
        'surface-container-lowest': 'var(--surface-inset)',
        primary: 'var(--primary)',
        'primary-container': 'var(--primary-hover)',
        'on-primary': 'var(--primary-foreground)',
        secondary: 'var(--secondary)',
        'secondary-container': 'var(--secondary-hover)',
        tertiary: 'var(--danger)',
        warning: 'var(--warning)',
        'outline-variant': 'var(--border)',
        'outline-strong': 'var(--border-strong)',
        foreground: 'var(--foreground)',
        muted: 'var(--muted-foreground)',
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'sans-serif'],
        body: ['"IBM Plex Sans"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      fontSize: {
        'display-lg': ['1.75rem', { lineHeight: '1.15', letterSpacing: '-0.02em', fontWeight: '700' }],
        'label-md': ['0.75rem', { lineHeight: '1.35', letterSpacing: '0.06em' }],
      },
    },
  },
  plugins: [],
};
