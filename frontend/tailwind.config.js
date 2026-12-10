/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#172033',
        muted: '#687386',
        line: '#e7ebf1',
        canvas: '#f5f7fb',
        brand: { 50: '#eef5ff', 100: '#dceaff', 500: '#3478f6', 600: '#2165e8', 700: '#1b52c0' }
      },
      boxShadow: {
        soft: '0 12px 36px rgba(26, 40, 70, 0.07)',
        card: '0 8px 24px rgba(26, 40, 70, 0.045)',
        menu: '0 18px 54px rgba(28, 42, 66, 0.12)'
      },
      borderRadius: { '2xl': '1.15rem' }
    }
  },
  plugins: []
};
