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
    base: 'newyear', name: 'New Year', header: ['#0D0B2E', '#2B1260'], eyebrow: 'Happy New Year {year}', effects: ['fireworks', 'confetti', 'stars'], festive: true, window: [[12, 29], [1, 2]],
    colors: { onHeader: '#FFFFFF', accent: '#F7C948', onAccent: '#1A1033', surface: '#241552', onSurface: '#FFFFFF', tag: '#F7C948', onTag: '#1A1033', panel: '#F4F0FF', panelBorder: '#E3B341', panelTitle: '#2B1260', page: '#FFFFFF', pinnedBar: '#F6F3FF' },
  },
  {
    base: 'sankranti', name: 'Makar Sankranti & Lohri', header: ['#0E7AC4', '#0A5C99'], eyebrow: 'Happy Makar Sankranti', effects: ['kites'], festive: true, window: [[1, 13], [1, 16]],
    colors: { onHeader: '#FFFFFF', accent: '#FFC83D', onAccent: '#0A3F6B', surface: '#0F6BAA', onSurface: '#FFFFFF', tag: '#E8452C', onTag: '#FFFFFF', panel: '#EAF6FF', panelBorder: '#FFC83D', panelTitle: '#0A4A80', page: '#FFFFFF', pinnedBar: '#F1F8FF' },
  },
  {
    base: 'republicday', name: 'Republic Day', header: ['#0B2F6B', '#0A2458'], eyebrow: 'Happy Republic Day', effects: ['tricolor', 'sparkles'], festive: true, window: [[1, 23], [1, 27]],
    colors: { onHeader: '#FFFFFF', accent: '#FF9933', onAccent: '#0B2F6B', surface: '#123B80', onSurface: '#FFFFFF', tag: '#138808', onTag: '#FFFFFF', panel: '#FFF6EC', panelBorder: '#FF9933', panelTitle: '#0B2F6B', page: '#FFFFFF', pinnedBar: '#FFF8F0' },
  },
  {
    base: 'holi', name: 'Holi', header: ['#7A1FA2', '#C2185B'], eyebrow: 'Happy Holi', effects: ['gulal', 'confetti'], festive: true,
    colors: { onHeader: '#FFFFFF', accent: '#FFE14D', onAccent: '#4A0F5E', surface: '#8E2A9E', onSurface: '#FFFFFF', tag: '#00A86B', onTag: '#FFFFFF', panel: '#FFF0F7', panelBorder: '#E040A0', panelTitle: '#7A1FA2', page: '#FFFFFF', pinnedBar: '#FFF3FA' },
  },
  {
    base: 'eid', name: 'Eid', header: ['#0B3D2E', '#0F5A41'], eyebrow: 'Eid Mubarak', effects: ['crescent', 'lanterns', 'stars'], festive: true,
    colors: { onHeader: '#FFFFFF', accent: '#E9C46A', onAccent: '#0B3D2E', surface: '#12543F', onSurface: '#FFFFFF', tag: '#E9C46A', onTag: '#0B3D2E', panel: '#EEF7F1', panelBorder: '#C9A44C', panelTitle: '#0B3D2E', page: '#FFFFFF', pinnedBar: '#F2F9F5' },
  },
  {
    base: 'independenceday', name: 'Independence Day', header: ['#0B2F6B', '#0A2458'], eyebrow: 'Happy Independence Day', effects: ['tricolor', 'kites'], festive: true, window: [[8, 12], [8, 16]],
    colors: { onHeader: '#FFFFFF', accent: '#FF9933', onAccent: '#0B2F6B', surface: '#123B80', onSurface: '#FFFFFF', tag: '#138808', onTag: '#FFFFFF', panel: '#FFF6EC', panelBorder: '#FF9933', panelTitle: '#0B2F6B', page: '#FFFFFF', pinnedBar: '#FFF8F0' },
  },
  {
    base: 'rakhi', name: 'Raksha Bandhan', header: ['#C2185B', '#E65100'], eyebrow: 'Happy Raksha Bandhan', effects: ['hearts', 'sparkles'], festive: true,
    colors: { onHeader: '#FFFFFF', accent: '#FFD54F', onAccent: '#5A0B2A', surface: '#A3154D', onSurface: '#FFFFFF', tag: '#FFD54F', onTag: '#5A0B2A', panel: '#FFF1F5', panelBorder: '#F06292', panelTitle: '#8E1047', page: '#FFFFFF', pinnedBar: '#FFF5F8' },
  },
  {
    base: 'janmashtami', name: 'Janmashtami', header: ['#0B2C5F', '#0E5E7A'], eyebrow: 'Happy Janmashtami', effects: ['stars', 'garland'], festive: true,
    colors: { onHeader: '#FFFFFF', accent: '#F2C14E', onAccent: '#0B2C5F', surface: '#12406E', onSurface: '#FFFFFF', tag: '#2BB673', onTag: '#FFFFFF', panel: '#EEF6FB', panelBorder: '#2A9D8F', panelTitle: '#0B2C5F', page: '#FFFFFF', pinnedBar: '#F2F8FC' },
  },
  {
    base: 'ganesh', name: 'Ganesh Chaturthi', header: ['#B3261E', '#E8590C'], eyebrow: 'Ganpati Bappa Morya', effects: ['petals', 'garland'], festive: true,
    colors: { onHeader: '#FFFFFF', accent: '#FFD23F', onAccent: '#5C1008', surface: '#9C2018', onSurface: '#FFFFFF', tag: '#FFD23F', onTag: '#5C1008', panel: '#FFF4E6', panelBorder: '#F08C00', panelTitle: '#9C2018', page: '#FFFFFF', pinnedBar: '#FFF7EC' },
  },
  {
    base: 'onam', name: 'Onam', header: ['#1B5E20', '#2E7D32'], eyebrow: 'Happy Onam', effects: ['petals', 'garland'], festive: true,
    colors: { onHeader: '#FFFFFF', accent: '#FFC107', onAccent: '#1B3A10', surface: '#256C2A', onSurface: '#FFFFFF', tag: '#FF8F00', onTag: '#FFFFFF', panel: '#FFFBEA', panelBorder: '#F9A825', panelTitle: '#1B5E20', page: '#FFFFFF', pinnedBar: '#FFFCEF' },
  },
  {
    base: 'navratri', name: 'Navratri & Dussehra', header: ['#6A1B9A', '#AD1457'], eyebrow: 'Happy Navratri', effects: ['garland', 'sparkles'], festive: true,
    colors: { onHeader: '#FFFFFF', accent: '#FFB300', onAccent: '#3E0A4F', surface: '#7B1FA2', onSurface: '#FFFFFF', tag: '#FFB300', onTag: '#3E0A4F', panel: '#FCF0FA', panelBorder: '#D81B60', panelTitle: '#6A1B9A', page: '#FFFFFF', pinnedBar: '#FDF4FB' },
  },
  {
    base: 'diwali', name: 'Diwali', header: ['#4A0D02', '#2E0701'], eyebrow: 'Happy Diwali', effects: ['fireworks', 'fairyLights', 'diyas'], festive: true,
    colors: { onHeader: '#FFFFFF', accent: '#FFB72B', onAccent: '#3A0A00', surface: '#5E1505', onSurface: '#FFFFFF', tag: '#FFB72B', onTag: '#3A0A00', panel: '#FFF4E0', panelBorder: '#E39B1B', panelTitle: '#5E1505', page: '#FFFFFF', pinnedBar: '#FFF6E8' },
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

// Festivals whose date moves every year (lunar calendar / moon sighting).
// Dates from Drik Panchang and the 2027 holiday lists — Eid can shift a day
// with the moon, so the admin checks before scheduling. Add the next year's
// rows here when they are announced; fixed festivals (Christmas, New Year,
// Sankranti, Republic & Independence Day) repeat on their own via `window`.
export interface FestivalDate {
  base: string;
  name: string;
  eyebrow?: string;
  /** Local dates, inclusive: the theme runs from start 00:00 to end 23:59. */
  start: string;
  end: string;
  /** The day itself, shown in the calendar. */
  day: string;
  moon?: boolean;
}

export const LUNAR_FESTIVALS: FestivalDate[] = [
  { base: 'eid', name: 'Eid ul-Fitr', eyebrow: 'Eid Mubarak', day: '2027-03-10', start: '2027-03-08', end: '2027-03-12', moon: true },
  { base: 'holi', name: 'Holi', eyebrow: 'Happy Holi', day: '2027-03-22', start: '2027-03-19', end: '2027-03-23' },
  { base: 'eid', name: 'Bakrid (Eid al-Adha)', eyebrow: 'Eid al-Adha Mubarak', day: '2027-05-17', start: '2027-05-15', end: '2027-05-18', moon: true },
  { base: 'rakhi', name: 'Raksha Bandhan', day: '2027-08-17', start: '2027-08-16', end: '2027-08-18' },
  { base: 'janmashtami', name: 'Janmashtami', day: '2027-08-25', start: '2027-08-23', end: '2027-08-26' },
  { base: 'ganesh', name: 'Ganesh Chaturthi', day: '2027-09-04', start: '2027-09-02', end: '2027-09-08' },
  { base: 'onam', name: 'Onam', day: '2027-09-12', start: '2027-09-09', end: '2027-09-13' },
  { base: 'navratri', name: 'Navratri', eyebrow: 'Happy Navratri', day: '2027-09-30', start: '2027-09-29', end: '2027-10-08' },
  { base: 'navratri', name: 'Dussehra', eyebrow: 'Happy Dussehra', day: '2027-10-09', start: '2027-10-09', end: '2027-10-10' },
  { base: 'diwali', name: 'Diwali', eyebrow: 'Happy Diwali', day: '2027-10-29', start: '2027-10-26', end: '2027-11-01' },
];

export interface UpcomingFestival {
  preset: ThemePreset;
  name: string;
  eyebrow?: string;
  start: Date;
  end: Date;
  day: Date;
  moon: boolean;
}

function localDay(iso: string, endOfDay = false) {
  const [y, m, d] = iso.split('-').map(Number);
  return endOfDay ? new Date(y, m - 1, d, 23, 59) : new Date(y, m - 1, d, 0, 0);
}

/** Every festival from today for the next ~13 months, soonest first. */
export function upcomingFestivals(today = new Date()): UpcomingFestival[] {
  const horizon = new Date(today.getFullYear() + 1, today.getMonth() + 1, today.getDate());
  const list: UpcomingFestival[] = [];
  for (const preset of THEME_PRESETS) {
    if (!preset.window) continue;
    const [[sm, sd]] = preset.window;
    for (const year of [today.getFullYear(), today.getFullYear() + 1]) {
      const window = nextWindow(preset, new Date(year, sm - 1, sd - 1));
      if (!window || window.end <= today || window.start > horizon) continue;
      if (list.some((f) => f.preset.base === preset.base && f.start.getTime() === window.start.getTime())) continue;
      list.push({ preset, name: preset.name, eyebrow: preset.eyebrow, start: window.start, end: window.end, day: window.start, moon: false });
    }
  }
  for (const row of LUNAR_FESTIVALS) {
    const end = localDay(row.end, true);
    const start = localDay(row.start);
    if (end <= today || start > horizon) continue;
    list.push({ preset: presetFor(row.base), name: row.name, eyebrow: row.eyebrow ?? presetFor(row.base).eyebrow, start, end, day: localDay(row.day), moon: Boolean(row.moon) });
  }
  return list.sort((a, b) => a.start.getTime() - b.start.getTime());
}

export const EFFECT_LABELS: Record<StoreEffect, string> = {
  snow: 'Snowfall',
  stars: 'Twinkling stars',
  fairyLights: 'Fairy lights',
  confetti: 'Confetti',
  tricolor: 'Tricolour band',
  sparkles: 'Golden sparkles',
  petals: 'Flower petals',
  kites: 'Kites (patang)',
  crescent: 'Crescent moon',
  fireworks: 'Fireworks',
  diyas: 'Diyas',
  balloons: 'Balloons',
  hearts: 'Hearts',
  lanterns: 'Lanterns',
  gulal: 'Gulal colours',
  garland: 'Marigold toran',
};

// Where each effect shows, for the picker's hover text.
export const EFFECT_HINTS: Record<StoreEffect, string> = {
  snow: 'Falling snow over the header — Christmas',
  stars: 'Twinkling white stars — night festivals',
  fairyLights: 'A strip of blinking bulbs under the header',
  confetti: 'Falling paper confetti — New Year, Holi, sales',
  tricolor: 'Waving saffron-white-green strip with the chakra',
  sparkles: 'Golden twinkles in the accent colour',
  petals: 'Marigold and rose petals drifting down',
  kites: 'Patangs gliding across — Sankranti, 15 August',
  crescent: 'Glowing crescent moon and star — Eid',
  fireworks: 'Bursting fireworks — New Year, Diwali',
  diyas: 'A row of flickering diyas under the header',
  balloons: 'Balloons floating up — anniversaries, sales',
  hearts: 'Little hearts rising — Rakhi, Valentine\'s',
  lanterns: 'Glowing lanterns swinging from the top',
  gulal: 'Soft bursts of Holi colour',
  garland: 'A marigold toran with mango leaves under the header',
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
