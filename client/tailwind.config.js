/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: '#10B981', deep: '#047857', mint: '#6EE7B7' },
        ink: { DEFAULT: '#071B16', card: '#102820', line: '#1b4034' },
      },
      fontFamily: { sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'] },
      boxShadow: { glow: '0 0 30px -5px rgba(16,185,129,0.45)' },
      keyframes: {
        rise: { from: { opacity: 0, transform: 'translateY(12px)' }, to: { opacity: 1, transform: 'none' } },
        blink: { '0%,80%,100%': { opacity: 0.2 }, '40%': { opacity: 1 } },
      },
      animation: { rise: 'rise .5s ease both', blink: 'blink 1.2s infinite' },
    },
  },
  plugins: [],
};
