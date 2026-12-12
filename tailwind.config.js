/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Text"',
          '"Segoe UI"',
          'Roboto',
          'sans-serif',
        ],
        mono: [
          '"SF Mono"',
          '"JetBrains Mono"',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Monaco',
          'Consolas',
          'monospace',
        ],
      },
      colors: {
        canvas: {
          light: '#F7F7F5',
          dark: '#121110',
        },
        surface: {
          light: '#FFFFFF',
          dark: '#181715',
        },
        borderline: {
          light: '#E6E5E0',
          dark: '#2A2927',
        },
        brand: {
          orange: '#D9621F',
          'orange-hover': '#C25418',
          emerald: '#0F766E',
          'emerald-hover': '#0D625B',
        },
      },
    },
  },
  plugins: [],
};
