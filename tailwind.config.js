import plugin from 'tailwindcss/plugin';
import { colorTokens, themeVars } from './src/theme/palette.ts';

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: colorTokens(),
      fontFamily: {
        mono: ['"Geist Mono Variable"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
        sans: ['"Geist Variable"', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        card: 'var(--card-shadow)',
      },
    },
  },
  plugins: [
    // Dark is the default (and what an element with data-theme="dark" gets, even inside a light page).
    plugin(({ addBase }) => {
      addBase({
        ':root, [data-theme="dark"]': { 'color-scheme': 'dark', ...themeVars('dark') },
        '[data-theme="light"]': { 'color-scheme': 'light', ...themeVars('light') },
      });
    }),
  ],
};
