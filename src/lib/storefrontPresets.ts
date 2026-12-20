import type { StoreEffect, ThemeColors } from './hooks/useStorefront';

// Mirrors the customer app's built-in looks (customer-mobile
// lib/storefront/store_theme.dart). A new admin theme starts from one, and the
// app falls back to its base for anything the admin leaves out.
export interface ThemePreset {
  base: string;
  name: string;
  header: string[];
  colors: ThemeColors;
  eyebrow?: string;
  effects: StoreEffect[];
  festive: boolean;
  /** Next yearly window [month, day] → [month, day]; lunar festivals have none. */
  window?: [[number, number], [number, number]];
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    base: 'classic', name: 'CityCalls Classic', header: ['#0B0B0B', '#121212'], effects: [], festive: false,
    colors: { onHeader: '#FFFFFF', accent: '#8BD450', onAccent: '#0F172A', surface: '#1A1A1A', onSurface: '#FFFFFF', tag: '#8BD450', onTag: '#0F172A', panel: '#F2F9EA', panelBorder: '#8BD450', panelTitle: '#0F172A', page: '#FFFFFF', pinnedBar: '#FFFFFF' },
  },
  {
    base: 'clappro', name: 'ClapPro Amber', header: ['#FCC423', '#FFD24D'], effects: [], festive: false,
    colors: { onHeader: '#111827', accent: '#FCC423', onAccent: '#111827', surface: '#FFF1C7', onSurface: '#111827', tag: '#111827', onTag: '#FCC423', panel: '#FFF7E0', panelBorder: '#F0B400', panelTitle: '#3B2A00', page: '#FFFDF7', pinnedBar: '#FFF8E6' },
  },
  {
    base: 'higlow', name: 'HiGlow Gold', header: ['#0E1A0E', '#152415'], effects: [], festive: false,
    colors: { onHeader: '#F2EDE8', accent: '#D4AF37', onAccent: '#0E1A0E', surface: '#1C301C', onSurface: '#F2EDE8', tag: '#D4AF37', onTag: '#0E1A0E', panel: '#F7F1E1', panelBorder: '#D4AF37', panelTitle: '#1E2B12', page: '#FCFAF4', pinnedBar: '#FBF7EC' },
  },
  {
    base: 'christmas', name: 'Christmas', header: ['#9E1018', '#7C0A11'], eyebrow: 'Merry Christmas', effects: ['snow', 'fairyLights', 'stars'], festive: true, window: [[12, 18], [12, 26]],
    colors: { onHeader: '#FFFFFF', accent: '#F4C553', onAccent: '#4A0A0D', surface: '#6B0A10', onSurface: '#FFFFFF', tag: '#1F7A34', onTag: '#FFFFFF', panel: '#FBEFD7', panelBorder: '#C9962E', panelTitle: '#6B0A10', page: '#FFFFFF', pinnedBar: '#FBF3E4' },
  },
  {
    base: 'newyear', name: 'New Year', header: ['#0D0B2E', '#2B1260'], eyebrow: 'Happy New Year {year}', effects: ['confetti', 'stars'], festive: true, window: [[12, 29], [1, 2]],
    colors: { onHeader: '#FFFFFF', accent: '#F7C948', onAccent: '#1A1033', surface: '#241552', onSurface: '#FFFFFF', tag: '#F7C948', onTag: '#1A1033', panel: '#F4F0FF', panelBorder: '#E3B341', panelTitle: '#2B1260', page: '#FFFFFF', pinnedBar: '#F6F3FF' },
  },
  {
    base: 'republicday', name: 'Republic Day', header: ['#0B2F6B', '#0A2458'], eyebrow: 'Happy Republic Day', effects: ['tricolor', 'sparkles'], festive: true, window: [[1, 23], [1, 27]],
    colors: { onHeader: '#FFFFFF', accent: '#FF9933', onAccent: '#0B2F6B', surface: '#123B80', onSurface: '#FFFFFF', tag: '#138808', onTag: '#FFFFFF', panel: '#FFF6EC', panelBorder: '#FF9933', panelTitle: '#0B2F6B', page: '#FFFFFF', pinnedBar: '#FFF8F0' },
  },
  {
    base: 'independenceday', name: 'Independence Day', header: ['#0B2F6B', '#0A2458'], eyebrow: 'Happy Independence Day', effects: ['tricolor', 'sparkles'], festive: true, window: [[8, 12], [8, 16]],
    colors: { onHeader: '#FFFFFF', accent: '#FF9933', onAccent: '#0B2F6B', surface: '#123B80', onSurface: '#FFFFFF', tag: '#138808', onTag: '#FFFFFF', panel: '#FFF6EC', panelBorder: '#FF9933', panelTitle: '#0B2F6B', page: '#FFFFFF', pinnedBar: '#FFF8F0' },
  },
  {
    base: 'diwali', name: 'Diwali', header: ['#4A0D02', '#2E0701'], eyebrow: 'Happy Diwali', effects: ['sparkles', 'fairyLights'], festive: true,
    colors: { onHeader: '#FFFFFF', accent: '#FFB72B', onAccent: '#3A0A00', surface: '#5E1505', onSurface: '#FFFFFF', tag: '#FFB72B', onTag: '#3A0A00', panel: '#FFF4E0', panelBorder: '#E39B1B', panelTitle: '#5E1505', page: '#FFFFFF', pinnedBar: '#FFF6E8' },
  },
  {
    base: 'holi', name: 'Holi', header: ['#7A1FA2', '#C2185B'], eyebrow: 'Happy Holi', effects: ['confetti'], festive: true,
    colors: { onHeader: '#FFFFFF', accent: '#FFE14D', onAccent: '#4A0F5E', surface: '#8E2A9E', onSurface: '#FFFFFF', tag: '#00A86B', onTag: '#FFFFFF', panel: '#FFF0F7', panelBorder: '#E040A0', panelTitle: '#7A1FA2', page: '#FFFFFF', pinnedBar: '#FFF3FA' },
  },
];

export function presetFor(base: string) {
  return THEME_PRESETS.find((preset) => preset.base === base) ?? THEME_PRESETS[0];
}

/** The next time a yearly window starts (from today), as local Date objects. */
export function nextWindow(preset: ThemePreset, today = new Date()): { start: Date; end: Date } | null {
  if (!preset.window) return null;
  const [[sm, sd], [em, ed]] = preset.window;
  for (const year of [today.getFullYear(), today.getFullYear() + 1]) {
    const start = new Date(year, sm - 1, sd, 0, 0);
    const end = new Date(em < sm ? year + 1 : year, em - 1, ed, 23, 59);
    if (end > today) return { start, end };
  }
  return null;
}

export const EFFECT_LABELS: Record<StoreEffect, string> = {
  snow: 'Snowfall',
  stars: 'Twinkling stars',
  fairyLights: 'Fairy lights',
  confetti: 'Confetti',
  tricolor: 'Tricolour band',
  sparkles: 'Golden sparkles',
};

export const COLOR_LABELS: Record<keyof ThemeColors, string> = {
  onHeader: 'Header text',
  accent: 'Accent (buttons)',
  onAccent: 'Text on accent',
  surface: 'Header cards',
  onSurface: 'Text on header cards',
  tag: 'Tags & badges',
  onTag: 'Text on tags',
  panel: 'Panel background',
  panelBorder: 'Panel border',
  panelTitle: 'Panel title',
  page: 'Page background',
  pinnedBar: 'Search bar (scrolled)',
};
