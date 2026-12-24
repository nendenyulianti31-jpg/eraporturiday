/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#1C1F24', muted: '#64748B', line: '#E5E7EB', canvas: '#F7F7F5',
        brand: { 50: '#F2F5F9', 100: '#E5EBF2', 200: '#C8D5E3', 300: '#9FB4CB', 400: '#6D89A8', 500: '#3F6388', 600: '#14325C', 700: '#0F284A' },
        accent: { 50: '#FBF4E5', 100: '#F5E6C3', 500: '#E8A317', 600: '#C88B0B', 700: '#A87308' }
      },
      boxShadow: {
        soft: '0 2px 10px rgba(20, 50, 92, 0.05)',
        card: '0 1px 2px rgba(28, 31, 36, 0.04)',
        menu: '0 10px 28px rgba(20, 50, 92, 0.12)'
      },
      borderRadius: { DEFAULT:'8px', sm:'8px', md:'10px', lg:'12px', xl:'14px', '2xl':'16px', '3xl':'20px' }
    }
  },
  plugins: []
};