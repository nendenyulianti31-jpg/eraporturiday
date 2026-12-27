/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#18191B', muted: '#697586', line: '#DFE3E8', canvas: '#E8EBEE',
        brand: { 50: '#E6EFF8', 100: '#D8E6F3', 200: '#B9CBE0', 300: '#93ACC9', 400: '#6F8DB1', 500: '#436996', 600: '#436996', 700: '#0F295E' },
        accent: { 50: '#FFF3EF', 100: '#FCE0D8', 500: '#E0654A', 600: '#C65340', 700: '#A94334' }
      },
      boxShadow: {
        soft: '0 2px 10px rgba(15, 41, 94, 0.045)',
        card: '0 1px 3px rgba(24, 25, 27, 0.035)',
        menu: '0 10px 28px rgba(15, 41, 94, 0.15)'
      },
      borderRadius: { DEFAULT:'10px', sm:'10px', md:'12px', lg:'14px', xl:'18px', '2xl':'22px', '3xl':'28px' }
    }
  },
  plugins: []
};