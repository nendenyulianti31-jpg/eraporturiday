/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#1c1f24', muted: '#66707a', line: '#e3e5e3', canvas: '#f7f7f5',
        brand: { 50: '#eef2f7', 100: '#dce5f0', 500: '#244a78', 600: '#14325c', 700: '#102849' }
      },
      boxShadow: {
        soft: '0 4px 16px rgba(20, 50, 92, 0.045)',
        card: '0 1px 3px rgba(28, 31, 36, 0.045)',
        menu: '0 12px 32px rgba(20, 35, 55, 0.12)'
      },
      borderRadius: { DEFAULT:'8px', sm:'8px', md:'8px', lg:'8px', xl:'8px', '2xl':'8px', '3xl':'8px' }
    }
  },
  plugins: []
};