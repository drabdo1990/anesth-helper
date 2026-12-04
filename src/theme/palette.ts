import colors from 'tailwindcss/colors';

export type Theme = 'dark' | 'light';

export const SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;
export const FAMILIES = ['slate', 'cyan', 'amber', 'emerald', 'red', 'violet', 'sky'] as const;
type Family = (typeof FAMILIES)[number];

// Light-mode shade for each dark-mode shade. Slate mirrors fully so muted text stays readable.
const MIRROR: Record<number, number> = { 50: 950, 100: 900, 200: 800, 300: 700, 400: 600, 500: 500, 600: 400, 700: 300, 800: 200, 900: 100, 950: 50 };
// Accent families keep 400-600 so solid fills (buttons, chips) look the same in both themes.
const ACCENT_MIRROR: Record<number, number> = { ...MIRROR, 400: 400, 600: 600 };

/** Navy-tinted slate ramp (dark theme). Card = 900, border = 800, page = 950, body text = 100, muted = 400. */
export const SLATE_RAMP: Record<number, string> = {
  50: '#F3F7FA', 100: '#E8EFF5', 200: '#D2DEE7', 300: '#B3C4D1', 400: '#93A7B6', 500: '#6B8294',
  600: '#4A6275', 700: '#2F4658', 800: '#233341', 900: '#121E29', 950: '#0A131B',
};

export const CLINICAL = {
  dark: {
    bg: '#0A131B', card: '#121E29', border: '#233341', 'border-light': '#2F4658',
    cyan: '#06b6d4', red: '#ef4444', emerald: '#10b981', amber: '#f59e0b', purple: '#a855f7',
  },
  light: {
    bg: '#EEF3F8', card: '#FFFFFF', border: '#DAE3EB', 'border-light': '#C3D1DC',
    cyan: '#0e7490', red: '#b91c1c', emerald: '#047857', amber: '#92400e', purple: '#7e22ce',
  },
} as const satisfies Record<Theme, Record<string, string>>;

const table = colors as unknown as Record<Family, Record<number, string>>;

export const shadeHex = (family: Family, shade: number, theme: Theme): string => {
  const map = family === 'slate' ? MIRROR : ACCENT_MIRROR;
  const src = family === 'slate' ? SLATE_RAMP : table[family];
  // Tailwind amber-700 (#b45309) is 4.498:1 on #EEF3F8; step light amber-300 to amber-800 (#92400e) for >= 4.5:1.
  if (theme === 'light' && family === 'amber' && shade === 300) return src[800];
  return src[theme === 'dark' ? shade : map[shade]];
};

/** "#rrggbb" to "R G B", the channel form Tailwind's `<alpha-value>` placeholder needs. */
const triple = (hex: string): string => {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).join(' ');
};

export const themeVars = (theme: Theme): Record<string, string> => {
  const vars: Record<string, string> = {};
  for (const f of FAMILIES) for (const s of SHADES) vars[`--c-${f}-${s}`] = triple(shadeHex(f, s, theme));
  for (const [key, hex] of Object.entries(CLINICAL[theme])) vars[`--clinical-${key}`] = triple(hex);
  return vars;
};

export const colorTokens = (): Record<string, Record<string, string>> => {
  const out: Record<string, Record<string, string>> = {};
  for (const f of FAMILIES) {
    out[f] = Object.fromEntries(SHADES.map((s) => [String(s), `rgb(var(--c-${f}-${s}) / <alpha-value>)`]));
  }
  out.clinical = Object.fromEntries(Object.keys(CLINICAL.dark).map((k) => [k, `rgb(var(--clinical-${k}) / <alpha-value>)`]));
  return out;
};
