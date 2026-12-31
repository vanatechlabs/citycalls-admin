// The words at the top of the customer app's home page, as the admin styled
// them. Mirrors the server's rules (backend storefront/homeText.ts).

export const HOME_FONTS = ['default', 'poppins', 'playfair', 'baloo', 'jakarta'] as const;
export type HomeFont = (typeof HOME_FONTS)[number];
export const FONT_LABELS: Record<HomeFont, string> = {
  default: 'App font', poppins: 'Poppins', playfair: 'Playfair Display', baloo: 'Baloo 2', jakarta: 'Plus Jakarta Sans',
};
export const TEXT_WEIGHTS = [400, 500, 600, 700, 800] as const;
export type TextWeight = (typeof TEXT_WEIGHTS)[number];
export const WEIGHT_LABELS: Record<TextWeight, string> = { 400: 'Normal', 500: 'Medium', 600: 'Semi-bold', 700: 'Bold', 800: 'Extra bold' };
export const TEXT_ALIGNS = ['left', 'center', 'right'] as const;
export const HOME_TEXT_PLACES = ['aboveSearch', 'belowSearch', 'belowBanner'] as const;
export type HomeTextPlace = (typeof HOME_TEXT_PLACES)[number];
export const PLACE_LABELS: Record<HomeTextPlace, string> = {
  aboveSearch: 'Above the search bar', belowSearch: 'Below the search bar', belowBanner: 'Below the banner',
};
export const MAX_HEADLINE = 60;
export const MAX_SUPPORTING = 120;

export interface StyledText {
  visible: boolean;
  text: string;
  font: HomeFont;
  size: number;
  weight: TextWeight;
  /** null = the theme's own header text colour. */
  color: string | null;
  align: (typeof TEXT_ALIGNS)[number];
  /** #RRGGBB or #RRGGBBAA; null = none. */
  background: string | null;
  paddingV: number;
  paddingH: number;
  letterSpacing: number;
}
export interface HomeText {
  headline: StyledText;
  supporting: StyledText;
  placement: HomeTextPlace;
}
export interface CategoryLayout {
  columns: 2 | 3 | 4;
  style: 'card' | 'circle';
}
export const DEFAULT_CATEGORY_LAYOUT: CategoryLayout = { columns: 4, style: 'card' };

export const BUILT_IN_HEADLINE = 'Experts at your door';
const PLAIN = { font: 'default', color: null, align: 'left', background: null, paddingV: 0, paddingH: 0 } as const;

/** What the app shows when nothing was saved; the starting point of the editor. */
export function builtInHomeText(headline = BUILT_IN_HEADLINE): HomeText {
  return {
    headline: { ...PLAIN, visible: true, text: headline, size: 25, weight: 800, letterSpacing: -0.6 },
    supporting: { ...PLAIN, visible: false, text: '', size: 14, weight: 500, letterSpacing: 0 },
    placement: 'aboveSearch',
  };
}

type Rgb = [number, number, number];
const channels = (hex: string): Rgb => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)) as Rgb;
/** `top` painted over an opaque colour. */
function over(top: string, under: string): string {
  const alpha = top.length === 9 ? parseInt(top.slice(7, 9), 16) / 255 : 1;
  const below = channels(under);
  return `#${channels(top).map((value, i) => Math.round(value * alpha + below[i] * (1 - alpha)).toString(16).padStart(2, '0')).join('')}`;
}
function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((value) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** WCAG contrast of two opaque colours, 1 (the same) to 21 (black on white). */
export function contrastRatio(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

export interface ThemeLookColors { name: string; header: string[]; onHeader: string }

/** The header colour a line stands on: the header fades from its first colour to its last. */
export function colorsBehind(placement: HomeTextPlace, header: string[]): string[] {
  const top = header[0] ?? '#0B0B0B';
  const bottom = header[header.length - 1] ?? top;
  return placement === 'aboveSearch' ? [top] : placement === 'belowBanner' ? [bottom, top] : [top];
}

/**
 * The themes on which this line is hard to read. Large text (24px, or 19px
 * bold) needs 3:1, smaller text 4.5:1.
 */
export function hardToReadOn(line: StyledText, placement: HomeTextPlace, themes: ThemeLookColors[]): ThemeLookColors[] {
  if (!line.visible || (line.color === null && line.background === null)) return [];
  const needed = line.size >= 24 || (line.size >= 19 && line.weight >= 700) ? 3 : 4.5;
  return themes.filter((theme) => colorsBehind(placement, theme.header).some((behind) => {
    const solid = behind.slice(0, 7);
    const back = line.background ? over(line.background, solid) : solid;
    return contrastRatio((line.color ?? theme.onHeader).slice(0, 7), back) < needed;
  }));
}

/** What the server would refuse, in words; null when it can be saved. */
export function homeTextProblem(text: HomeText): string | null {
  for (const [name, line] of [['headline', text.headline], ['supporting text', text.supporting]] as const) {
    if (line.visible && !line.text.trim()) return `Write the ${name}, or switch it off`;
    if (/[<>]/.test(line.text)) return `The ${name} can’t contain < or >`;
  }
  return null;
}
