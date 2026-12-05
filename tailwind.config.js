import theme from './src/config/theme.json' with { type: 'json' };

/** All colour tokens come from src/config/theme.json (single source of truth). */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: theme.colors,
      fontFamily: { sans: theme.fonts.sans.split(','), display: theme.fonts.display.split(',') },
    },
  },
  plugins: [],
};
