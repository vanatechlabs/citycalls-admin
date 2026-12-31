import type { StoreEffect, ThemeColors } from './hooks/useStorefront';
import type { GraphicsHint } from './themeScene/graphics';

// Mirrors the customer app's built-in looks (customer-mobile
// lib/storefront/store_theme.dart). A new admin theme starts from one, and the
// app falls back to its base for anything the admin leaves out. Older apps
// don't know the newest looks; the server fills those in for them (backend
// storefront/themeBases.ts, keep in step).
export interface ThemePreset {
  base: string;
  /** Set for looks that are not built into the app (MORE_FESTIVAL_PRESETS). */
  id?: string;
  /** What its themes' keys start with, when not the base: the automatic pushes know the festival by it. */
  keyedAs?: string;
  /** Before it had a base of its own, its themes stood on another one, with keys starting like this. */
  wasKeyed?: string;
  name: string;
  header: string[];
  colors: ThemeColors;
  eyebrow?: string;
  effects: StoreEffect[];
  festive: boolean;
  /** Next yearly window [month, day] → [month, day]; lunar festivals have none. */
  window?: [[number, number], [number, number]];
  /** The festival's own day [month, day] inside that window. */
  on?: [number, number];
  /** Scene and celebration picked for the 3D look; it still starts switched off. */
  graphics?: GraphicsHint;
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
    base: 'christmas', name: 'Christmas', header: ['#9E1018', '#7C0A11'], eyebrow: 'Merry Christmas', effects: ['snow', 'fairyLights', 'stars'], festive: true, window: [[12, 18], [12, 26]], on: [12, 25],
    colors: { onHeader: '#FFFFFF', accent: '#F4C553', onAccent: '#4A0A0D', surface: '#6B0A10', onSurface: '#FFFFFF', tag: '#1F7A34', onTag: '#FFFFFF', panel: '#FBEFD7', panelBorder: '#C9962E', panelTitle: '#6B0A10', page: '#FFFFFF', pinnedBar: '#FBF3E4' },
  },
  {
    base: 'newyear', name: 'New Year', header: ['#0D0B2E', '#2B1260'], eyebrow: 'Happy New Year {year}', effects: ['fireworks', 'confetti', 'stars'], festive: true, window: [[12, 29], [1, 2]], on: [1, 1],
    colors: { onHeader: '#FFFFFF', accent: '#F7C948', onAccent: '#1A1033', surface: '#241552', onSurface: '#FFFFFF', tag: '#F7C948', onTag: '#1A1033', panel: '#F4F0FF', panelBorder: '#E3B341', panelTitle: '#2B1260', page: '#FFFFFF', pinnedBar: '#F6F3FF' },
  },
  {
    base: 'sankranti', name: 'Makar Sankranti & Lohri', header: ['#0A64A3', '#084A7A'], eyebrow: 'Happy Makar Sankranti', effects: ['kites'], festive: true, window: [[1, 13], [1, 16]], on: [1, 14],
    colors: { onHeader: '#FFFFFF', accent: '#FFC83D', onAccent: '#0A3F6B', surface: '#0D5890', onSurface: '#FFFFFF', tag: '#D0371F', onTag: '#FFFFFF', panel: '#EAF6FF', panelBorder: '#FFC83D', panelTitle: '#0A4A80', page: '#FFFFFF', pinnedBar: '#F1F8FF' },
  },
  {
    base: 'republicday', name: 'Republic Day', header: ['#0B2F6B', '#0A2458'], eyebrow: 'Happy Republic Day', effects: ['tricolor', 'sparkles'], festive: true, window: [[1, 23], [1, 27]], on: [1, 26],
    colors: { onHeader: '#FFFFFF', accent: '#FF9933', onAccent: '#0B2F6B', surface: '#123B80', onSurface: '#FFFFFF', tag: '#138808', onTag: '#FFFFFF', panel: '#FFF6EC', panelBorder: '#FF9933', panelTitle: '#0B2F6B', page: '#FFFFFF', pinnedBar: '#FFF8F0' },
  },
  {
    base: 'shivratri', wasKeyed: 'mahashivratri', name: 'Maha Shivratri', header: ['#10264F', '#0B1733'], eyebrow: 'Happy Maha Shivratri', effects: ['stars', 'sparkles'], festive: true, graphics: { material: 'silver', look: 'cool' },
    colors: { onHeader: '#FFFFFF', accent: '#9CC9F5', onAccent: '#0B1733', surface: '#1B3566', onSurface: '#FFFFFF', tag: '#F2A33A', onTag: '#2A1600', panel: '#EEF4FC', panelBorder: '#7FA8DB', panelTitle: '#10264F', page: '#FFFFFF', pinnedBar: '#F3F7FD' },
  },
  {
    base: 'holi', name: 'Holi', header: ['#7A1FA2', '#C2185B'], eyebrow: 'Happy Holi', effects: ['gulal', 'confetti'], festive: true,
    colors: { onHeader: '#FFFFFF', accent: '#FFE14D', onAccent: '#4A0F5E', surface: '#8E2A9E', onSurface: '#FFFFFF', tag: '#007F52', onTag: '#FFFFFF', panel: '#FFF0F7', panelBorder: '#E040A0', panelTitle: '#7A1FA2', page: '#FFFFFF', pinnedBar: '#FFF3FA' },
  },
  {
    base: 'ramnavami', name: 'Ram Navami', header: ['#B03A0A', '#7A2208'], eyebrow: 'Happy Ram Navami', effects: ['petals', 'garland'], festive: true, graphics: { look: 'warm' },
    colors: { onHeader: '#FFFFFF', accent: '#FFD43B', onAccent: '#4A1503', surface: '#8F2E0B', onSurface: '#FFFFFF', tag: '#2F7D32', onTag: '#FFFFFF', panel: '#FFF6E5', panelBorder: '#F59F00', panelTitle: '#7A2208', page: '#FFFFFF', pinnedBar: '#FFF9EE' },
  },
  {
    base: 'eid', name: 'Eid', header: ['#0B3D2E', '#0F5A41'], eyebrow: 'Eid Mubarak', effects: ['crescent', 'lanterns', 'stars'], festive: true,
    colors: { onHeader: '#FFFFFF', accent: '#E9C46A', onAccent: '#0B3D2E', surface: '#12543F', onSurface: '#FFFFFF', tag: '#E9C46A', onTag: '#0B3D2E', panel: '#EEF7F1', panelBorder: '#C9A44C', panelTitle: '#0B3D2E', page: '#FFFFFF', pinnedBar: '#F2F9F5' },
  },
  {
    base: 'independenceday', name: 'Independence Day', header: ['#0B2F6B', '#0A2458'], eyebrow: 'Happy Independence Day', effects: ['tricolor', 'kites'], festive: true, window: [[8, 12], [8, 16]], on: [8, 15],
    colors: { onHeader: '#FFFFFF', accent: '#FF9933', onAccent: '#0B2F6B', surface: '#123B80', onSurface: '#FFFFFF', tag: '#138808', onTag: '#FFFFFF', panel: '#FFF6EC', panelBorder: '#FF9933', panelTitle: '#0B2F6B', page: '#FFFFFF', pinnedBar: '#FFF8F0' },
  },
  {
    base: 'rakhi', name: 'Raksha Bandhan', header: ['#B5144F', '#CF4A00'], eyebrow: 'Happy Raksha Bandhan', effects: ['hearts', 'sparkles'], festive: true,
    colors: { onHeader: '#FFFFFF', accent: '#FFD54F', onAccent: '#5A0B2A', surface: '#A3154D', onSurface: '#FFFFFF', tag: '#FFD54F', onTag: '#5A0B2A', panel: '#FFF1F5', panelBorder: '#F06292', panelTitle: '#8E1047', page: '#FFFFFF', pinnedBar: '#FFF5F8' },
  },
  {
    base: 'janmashtami', name: 'Janmashtami', header: ['#0B2C5F', '#0E5E7A'], eyebrow: 'Happy Janmashtami', effects: ['stars', 'garland'], festive: true,
    colors: { onHeader: '#FFFFFF', accent: '#F2C14E', onAccent: '#0B2C5F', surface: '#12406E', onSurface: '#FFFFFF', tag: '#2BB673', onTag: '#0B2C5F', panel: '#EEF6FB', panelBorder: '#2A9D8F', panelTitle: '#0B2C5F', page: '#FFFFFF', pinnedBar: '#F2F8FC' },
  },
  {
    base: 'ganesh', name: 'Ganesh Chaturthi', header: ['#B3261E', '#C94A06'], eyebrow: 'Ganpati Bappa Morya', effects: ['petals', 'garland'], festive: true,
    colors: { onHeader: '#FFFFFF', accent: '#FFD23F', onAccent: '#5C1008', surface: '#9C2018', onSurface: '#FFFFFF', tag: '#FFD23F', onTag: '#5C1008', panel: '#FFF4E6', panelBorder: '#F08C00', panelTitle: '#9C2018', page: '#FFFFFF', pinnedBar: '#FFF7EC' },
  },
  {
    base: 'onam', name: 'Onam', header: ['#1B5E20', '#2E7D32'], eyebrow: 'Happy Onam', effects: ['petals', 'garland'], festive: true,
    colors: { onHeader: '#FFFFFF', accent: '#FFC107', onAccent: '#1B3A10', surface: '#256C2A', onSurface: '#FFFFFF', tag: '#FF8F00', onTag: '#1B3A10', panel: '#FFFBEA', panelBorder: '#F9A825', panelTitle: '#1B5E20', page: '#FFFFFF', pinnedBar: '#FFFCEF' },
  },
  {
    base: 'navratri', name: 'Navratri', header: ['#6A1B9A', '#AD1457'], eyebrow: 'Happy Navratri', effects: ['garland', 'sparkles'], festive: true,
    colors: { onHeader: '#FFFFFF', accent: '#FFB300', onAccent: '#3E0A4F', surface: '#7B1FA2', onSurface: '#FFFFFF', tag: '#FFB300', onTag: '#3E0A4F', panel: '#FCF0FA', panelBorder: '#D81B60', panelTitle: '#6A1B9A', page: '#FFFFFF', pinnedBar: '#FDF4FB' },
  },
  {
    base: 'dussehra', wasKeyed: 'dussehra', name: 'Dussehra', header: ['#1F1147', '#7C2D12'], eyebrow: 'Happy Dussehra', effects: ['fireworks', 'sparkles'], festive: true,
    colors: { onHeader: '#FFFFFF', accent: '#FFB020', onAccent: '#2A0F05', surface: '#4A1D3A', onSurface: '#FFFFFF', tag: '#C92A2A', onTag: '#FFFFFF', panel: '#FFF3E8', panelBorder: '#E8590C', panelTitle: '#5A1A12', page: '#FFFFFF', pinnedBar: '#FFF7F0' },
  },
  {
    base: 'karwachauth', wasKeyed: 'karwachauth', name: 'Karwa Chauth', header: ['#2A0B3D', '#6B0F3A'], eyebrow: 'Happy Karwa Chauth', effects: ['stars', 'hearts'], festive: true, graphics: { look: 'royal' },
    colors: { onHeader: '#FFFFFF', accent: '#F7C65B', onAccent: '#3A0A24', surface: '#4A0E3C', onSurface: '#FFFFFF', tag: '#D01745', onTag: '#FFFFFF', panel: '#FDF1F6', panelBorder: '#D98BA6', panelTitle: '#6B0F3A', page: '#FFFFFF', pinnedBar: '#FEF5F9' },
  },
  {
    base: 'diwali', name: 'Diwali', header: ['#4A0D02', '#2E0701'], eyebrow: 'Happy Diwali', effects: ['fireworks', 'fairyLights', 'diyas'], festive: true,
    colors: { onHeader: '#FFFFFF', accent: '#FFB72B', onAccent: '#3A0A00', surface: '#5E1505', onSurface: '#FFFFFF', tag: '#FFB72B', onTag: '#3A0A00', panel: '#FFF4E0', panelBorder: '#E39B1B', panelTitle: '#5E1505', page: '#FFFFFF', pinnedBar: '#FFF6E8' },
  },
  {
    base: 'chhath', wasKeyed: 'chhath', name: 'Chhath Puja', header: ['#3B1B5A', '#B4461B'], eyebrow: 'Happy Chhath Puja', effects: ['diyas', 'sparkles'], festive: true, graphics: { look: 'warm' },
    colors: { onHeader: '#FFFFFF', accent: '#FFC04A', onAccent: '#3B1405', surface: '#5A2350', onSurface: '#FFFFFF', tag: '#FFC04A', onTag: '#3B1405', panel: '#FFF4EA', panelBorder: '#EE9A4D', panelTitle: '#7A2E12', page: '#FFFFFF', pinnedBar: '#FFF7F0' },
  },
  {
    base: 'gurunanak', keyedAs: 'gurpurab', wasKeyed: 'gurpurab', name: 'Guru Nanak Jayanti', header: ['#0C2A5B', '#123F73'], eyebrow: 'Happy Gurpurab', effects: ['stars', 'fairyLights'], festive: true, graphics: { look: 'warm' },
    colors: { onHeader: '#FFFFFF', accent: '#F4B83F', onAccent: '#0C2A5B', surface: '#17477F', onSurface: '#FFFFFF', tag: '#F28C1B', onTag: '#2A1400', panel: '#EFF5FC', panelBorder: '#E0A93A', panelTitle: '#0C2A5B', page: '#FFFFFF', pinnedBar: '#F3F8FD' },
  },
];

// Festivals the app has no built-in look for. They stand on the everyday
// "classic" base with every colour set here: phones already installed know that
// base, and the automatic festival pushes don't take them for another festival.
export const MORE_FESTIVAL_PRESETS: ThemePreset[] = [
  {
    id: 'lohri', base: 'classic', name: 'Lohri', header: ['#5A1A06', '#2B0B02'], eyebrow: 'Happy Lohri', effects: ['sparkles', 'garland'], festive: true, graphics: { scene: 'bonfire', celebration: 'sparkles', look: 'warm' },
    colors: { onHeader: '#FFFFFF', accent: '#FFB02E', onAccent: '#3A1000', surface: '#74270C', onSurface: '#FFFFFF', tag: '#C8401A', onTag: '#FFFFFF', panel: '#FFF3E3', panelBorder: '#E8912D', panelTitle: '#5A1A06', page: '#FFFFFF', pinnedBar: '#FFF7EE' },
  },
  {
    id: 'pongal', base: 'classic', name: 'Pongal', header: ['#0B6E4F', '#084C3A'], eyebrow: 'Happy Pongal', effects: ['petals', 'garland'], festive: true, graphics: { scene: 'pongal', celebration: 'petals', material: 'brass' },
    colors: { onHeader: '#FFFFFF', accent: '#FFC83D', onAccent: '#0A3A2B', surface: '#0E7F5C', onSurface: '#FFFFFF', tag: '#C8401A', onTag: '#FFFFFF', panel: '#F0FAF5', panelBorder: '#FFC83D', panelTitle: '#084C3A', page: '#FFFFFF', pinnedBar: '#F4FBF8' },
  },
  {
    id: 'baisakhi', base: 'classic', name: 'Baisakhi', header: ['#B5500B', '#8A3606'], eyebrow: 'Happy Baisakhi', effects: ['garland', 'confetti'], festive: true, graphics: { scene: 'dhol', celebration: 'confetti', look: 'warm' },
    colors: { onHeader: '#FFFFFF', accent: '#FFD54A', onAccent: '#4A2000', surface: '#9C430A', onSurface: '#FFFFFF', tag: '#2E7D32', onTag: '#FFFFFF', panel: '#FFF8E3', panelBorder: '#F0B429', panelTitle: '#8A3606', page: '#FFFFFF', pinnedBar: '#FFFAEC' },
  },
  {
    id: 'durgapuja', base: 'classic', name: 'Durga Puja', header: ['#8E0E1E', '#5C0712'], eyebrow: 'Happy Durga Puja', effects: ['petals', 'garland'], festive: true, graphics: { scene: 'dhunuchi', celebration: 'petals', material: 'brass' },
    colors: { onHeader: '#FFFFFF', accent: '#FFC845', onAccent: '#4A0610', surface: '#7A0C1A', onSurface: '#FFFFFF', tag: '#FFFFFF', onTag: '#8E0E1E', panel: '#FFF5F0', panelBorder: '#D9A441', panelTitle: '#8E0E1E', page: '#FFFFFF', pinnedBar: '#FFF7F3' },
  },
  {
    id: 'bhaidooj', base: 'classic', name: 'Bhai Dooj', header: ['#8C2A14', '#B5440F'], eyebrow: 'Happy Bhai Dooj', effects: ['sparkles', 'petals'], festive: true, graphics: { scene: 'thali', celebration: 'petals' },
    colors: { onHeader: '#FFFFFF', accent: '#FFD54F', onAccent: '#5A1A08', surface: '#7A2411', onSurface: '#FFFFFF', tag: '#FFD54F', onTag: '#5A1A08', panel: '#FFF4EC', panelBorder: '#F0965A', panelTitle: '#8C2A14', page: '#FFFFFF', pinnedBar: '#FFF7F1' },
  },
];

export function presetFor(base: string) {
  return THEME_PRESETS.find((preset) => preset.base === base) ?? THEME_PRESETS[0];
}

const INDIA = 330 * 60000;
/** A moment by the clock in India, wherever the admin's computer is. */
export function indiaTime(year: number, month: number, day: number, hour = 0, minute = 0) {
  return new Date(Date.UTC(year, month - 1, day, hour, minute) - INDIA);
}
export function indiaYear(date = new Date()) {
  return new Date(date.getTime() + INDIA).getUTCFullYear();
}

/** The next time a yearly window starts (from today), in India time. */
export function nextWindow(preset: ThemePreset, today = new Date()): { start: Date; end: Date } | null {
  if (!preset.window) return null;
  const [[sm, sd], [em, ed]] = preset.window;
  for (const year of [indiaYear(today), indiaYear(today) + 1]) {
    const start = indiaTime(year, sm, sd);
    const end = indiaTime(em < sm ? year + 1 : year, em, ed, 23, 59);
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
  /** Dates in India, inclusive: the theme runs from start 00:00 to end 23:59. */
  start: string;
  end: string;
  /** The day itself, shown in the calendar. */
  day: string;
  moon?: boolean;
  /** Its look, when it is one of MORE_FESTIVAL_PRESETS. */
  look?: string;
  /** A 3D scene of its own, when it shares its base with another festival. */
  graphics?: GraphicsHint;
}

export const LUNAR_FESTIVALS: FestivalDate[] = [
  { base: 'shivratri', name: 'Maha Shivratri', day: '2027-03-06', start: '2027-03-05', end: '2027-03-07' },
  { base: 'eid', name: 'Eid ul-Fitr', eyebrow: 'Eid Mubarak', day: '2027-03-10', start: '2027-03-08', end: '2027-03-12', moon: true },
  { base: 'holi', name: 'Holi', eyebrow: 'Happy Holi', day: '2027-03-22', start: '2027-03-19', end: '2027-03-23' },
  { base: 'ramnavami', name: 'Ram Navami', day: '2027-04-15', start: '2027-04-13', end: '2027-04-15' },
  { base: 'eid', name: 'Bakrid (Eid al-Adha)', eyebrow: 'Eid al-Adha Mubarak', day: '2027-05-17', start: '2027-05-15', end: '2027-05-18', moon: true, graphics: { scene: 'crescent' } },
  { base: 'rakhi', name: 'Raksha Bandhan', day: '2027-08-17', start: '2027-08-16', end: '2027-08-18' },
  { base: 'janmashtami', name: 'Janmashtami', day: '2027-08-25', start: '2027-08-23', end: '2027-08-26' },
  { base: 'ganesh', name: 'Ganesh Chaturthi', day: '2027-09-04', start: '2027-09-02', end: '2027-09-08' },
  { base: 'onam', name: 'Onam', day: '2027-09-12', start: '2027-09-09', end: '2027-09-13' },
  { base: 'navratri', name: 'Navratri', eyebrow: 'Happy Navratri', day: '2027-09-30', start: '2027-09-29', end: '2027-10-08' },
  { base: 'dussehra', name: 'Dussehra', day: '2027-10-09', start: '2027-10-09', end: '2027-10-10' },
  { base: 'karwachauth', name: 'Karwa Chauth', day: '2027-10-18', start: '2027-10-16', end: '2027-10-18' },
  { base: 'diwali', name: 'Diwali', eyebrow: 'Happy Diwali', day: '2027-10-29', start: '2027-10-26', end: '2027-11-01' },
  { base: 'chhath', name: 'Chhath Puja', day: '2027-11-04', start: '2027-11-02', end: '2027-11-05' },
  { base: 'gurunanak', name: 'Guru Nanak Jayanti', day: '2027-11-14', start: '2027-11-12', end: '2027-11-14' },
];

export interface UpcomingFestival {
  preset: ThemePreset;
  name: string;
  eyebrow?: string;
  start: Date;
  end: Date;
  day: Date;
  moon: boolean;
  graphics?: GraphicsHint;
}

function indiaDay(iso: string, endOfDay = false) {
  const [y, m, d] = iso.split('-').map(Number);
  return endOfDay ? indiaTime(y, m, d, 23, 59) : indiaTime(y, m, d);
}

/** Every festival from today for the next ~13 months, soonest first. */
export function upcomingFestivals(today = new Date()): UpcomingFestival[] {
  const horizon = new Date(today.getTime() + 396 * 86400000);
  const list: UpcomingFestival[] = [];
  for (const preset of THEME_PRESETS) {
    if (!preset.window) continue;
    const [[sm, sd]] = preset.window;
    for (const year of [indiaYear(today), indiaYear(today) + 1]) {
      const window = nextWindow(preset, indiaTime(year, sm, sd - 1));
      if (!window || window.end <= today || window.start > horizon) continue;
      if (list.some((f) => f.preset.base === preset.base && f.start.getTime() === window.start.getTime())) continue;
      list.push({ preset, name: preset.name, eyebrow: preset.eyebrow, start: window.start, end: window.end, day: preset.on ? indiaTime(indiaYear(window.end), ...preset.on) : window.start, moon: false });
    }
  }
  for (const row of LUNAR_FESTIVALS) {
    const end = indiaDay(row.end, true);
    const start = indiaDay(row.start);
    if (end <= today || start > horizon) continue;
    const preset = MORE_FESTIVAL_PRESETS.find((more) => more.id === row.look) ?? presetFor(row.base);
    list.push({ preset, name: row.name, eyebrow: row.eyebrow ?? preset.eyebrow, start, end, day: indiaDay(row.day), moon: Boolean(row.moon), graphics: row.graphics });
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
