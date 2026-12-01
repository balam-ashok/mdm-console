/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // DataInfa brand: deep teal + amber accent
        brand: {
          50: '#eefbf9', 100: '#d5f4ef', 200: '#ade8df', 300: '#77d5c9', 400: '#42baae',
          500: '#259e93', 600: '#1b7f78', 700: '#196662', 800: '#18524f', 900: '#174543', 950: '#072827',
        },
        accent: { 400: '#fbbf24', 500: '#f59e0b', 600: '#d97706' },
      },
      fontFamily: {
        sans: ['"IBM Plex Sans"', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
};
