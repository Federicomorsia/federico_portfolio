/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/slices/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      // Due dimensioni di testo fluide per tutto il sito: crescono in modo continuo
      // con la larghezza dello schermo invece che a scalini.
      fontSize: {
        // ~27px su telefono (390px), ~35px su tablet, ~48px su desktop (1440px), ~58px a 1920px, max 60px
        display: ['clamp(1.5rem, 1.2rem + 2vw, 3.75rem)', { lineHeight: '1.2', letterSpacing: '-0.015em' }],
        // ~14px su telefono, 16px su desktop
        small: ['clamp(0.875rem, 0.82rem + 0.25vw, 1rem)', { lineHeight: '1.4' }],
      },
      fontFamily: {
        sans: ['var(--font-diatype)', 'system-ui', 'sans-serif'],
      },
      colors: {
        primary: 'var(--color-primary)',
        secondary: '#FFFFFF',
        accent: 'var(--color-accent)',
        background: 'var(--color-background)',
      },
    },
  },
  plugins: [],
};