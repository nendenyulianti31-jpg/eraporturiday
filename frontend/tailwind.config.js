/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#263244', muted: '#667085', line: '#e5eaf1', canvas: '#f7f9ff',
        brand: { 50: '#eff4ff', 100: '#dce7ff', 200: '#bfd0fb', 300: '#8eaaF0', 400: '#7396ee', 500: '#5b83eb', 600: '#2a5ce6', 700: '#214bc4' }
      },
      boxShadow: {
        soft: '0 4px 16px rgba(42, 92, 230, 0.06)',
        card: '0 1px 3px rgba(28, 31, 36, 0.045)',
        menu: '0 12px 32px rgba(42, 72, 145, 0.12)'
      },
      borderRadius: { DEFAULT:'8px', sm:'8px', md:'10px', lg:'12px', xl:'14px', '2xl':'16px', '3xl':'20px' }
    }
  },
  plugins: []
};