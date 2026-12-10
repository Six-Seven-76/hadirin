/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      colors: {
        navy: {
          DEFAULT: '#173B65',
          50: '#EEF3F9',
          100: '#D8E3F0',
          200: '#B5CBE2',
          300: '#84AAD0',
          400: '#4F84BC',
          500: '#3978C6',
          600: '#275996',
          700: '#1D4678',
          800: '#173B65',
          900: '#102A49',
        },
        surface: {
          light: '#F6F8FB',
          dark: '#0B1220',
        },
      },
    },
  },
  plugins: [],
};
