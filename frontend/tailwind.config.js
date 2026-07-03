/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // PVO SiteGuard security-ops palette
        ink: {
          950: '#0a0e17',
          900: '#0f1522',
          850: '#141c2e',
          800: '#1a2438',
          700: '#243149',
          600: '#334361',
        },
        brand: {
          400: '#38bdf8',
          500: '#0ea5e9',
          600: '#0284c7',
        },
        status: {
          online: '#22c55e',
          offline: '#ef4444',
          unknown: '#eab308',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
};
