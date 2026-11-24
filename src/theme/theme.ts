import { createContext, useContext } from 'react';

export type ThemeName = 'light' | 'dark';

/** Resolved colour values for canvas-based charts (Chart.js cannot read CSS variables directly). */
export interface Palette {
  paper: string;
  surface: string;
  surface2: string;
  line: string;
  lineStrong: string;
  ink: string;
  body: string;
  muted: string;
  accent: string;
  accentSoft: string;
  pos: string;
  posSoft: string;
  neg: string;
  negSoft: string;
  warn: string;
  series2: string;
  series3: string;
  neutral: string;
  qual: string;
  grid: string;
  font: string;
}

const DEFAULT_FONT =
  "'Inter', 'Segoe UI Variable Text', 'Segoe UI', system-ui, -apple-system, 'Helvetica Neue', Arial, sans-serif";

export const LIGHT_PALETTE: Palette = {
  paper: '#f7f6ef',
  surface: '#ffffff',
  surface2: '#f1f4ef',
  line: '#e1e8e3',
  lineStrong: '#c6d4d1',
  ink: '#102c3a',
  body: '#35505a',
  muted: '#647a82',
  accent: '#08766a',
  accentSoft: '#e1f1e7',
  pos: '#08766a',
  posSoft: '#e1f1e7',
  neg: '#b23a2b',
  negSoft: '#f8e7e2',
  warn: '#9a6408',
  series2: '#2f5d7c',
  series3: '#c27a12',
  neutral: '#b5c2c0',
  qual: '#6aa58e',
  grid: 'rgba(16, 44, 58, 0.08)',
  font: DEFAULT_FONT,
};

export const DARK_PALETTE: Palette = {
  paper: '#0b222d',
  surface: '#102c39',
  surface2: '#143645',
  line: '#1d4251',
  lineStrong: '#2b5667',
  ink: '#ebf4f1',
  body: '#c0d3cf',
  muted: '#8aa6a1',
  accent: '#62d2aa',
  accentSoft: 'rgba(98, 210, 170, 0.14)',
  pos: '#62d2aa',
  posSoft: 'rgba(98, 210, 170, 0.14)',
  neg: '#f28b74',
  negSoft: 'rgba(242, 139, 116, 0.14)',
  warn: '#e8b65c',
  series2: '#8fbbdb',
  series3: '#e8b65c',
  neutral: '#46666f',
  qual: '#3f9c80',
  grid: 'rgba(235, 244, 241, 0.08)',
  font: DEFAULT_FONT,
};

export function getPalette(theme: ThemeName): Palette {
  return theme === 'dark' ? DARK_PALETTE : LIGHT_PALETTE;
}

const STORAGE_KEY = 'seoul-story-theme';

export function getInitialTheme(): ThemeName {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    /* storage unavailable */
  }
  return 'light';
}

export function applyTheme(theme: ThemeName) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    /* storage unavailable */
  }
}

/** Mix a CSS colour with transparency (works for #rrggbb and rgba()). */
export function alpha(color: string, a: number): string {
  const c = color.trim();
  if (c.startsWith('#') && c.length === 7) {
    const r = parseInt(c.slice(1, 3), 16);
    const g = parseInt(c.slice(3, 5), 16);
    const b = parseInt(c.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${a})`;
  }
  const m = c.match(/rgba?\(([^)]+)\)/);
  if (m) {
    const [r, g, b] = m[1].split(',').map((s) => s.trim());
    return `rgba(${r}, ${g}, ${b}, ${a})`;
  }
  return c;
}

export interface ThemeContextValue {
  theme: ThemeName;
  palette: Palette;
  toggleTheme: () => void;
}

export const ThemeContext = createContext<ThemeContextValue | null>(null);

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside <ThemeProvider>');
  return ctx;
}
