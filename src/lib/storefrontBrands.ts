import type { StoreThemeDoc, ThemeColors } from '@/lib/hooks/useStorefront';
import { presetFor } from '@/lib/storefrontPresets';

// The two brands of the customer app (customer-mobile store_defaults.dart): a
// category whose name has one of these words is shown as the brand's big card.

export type BrandId = 'clappro' | 'higlow';
export interface BrandLook { top: string; colors: ThemeColors; line: string }
export type BrandLooks = Record<BrandId, BrandLook>;

export const BRANDS: Record<BrandId, { label: string; line: string; photo: string; focus: string; word: string; wordSize: string }> = {
  clappro: { label: 'ClapPro', line: 'House help services', photo: '/app-preview/brand-clappro.webp', focus: '50% 25%', word: '/app-preview/clappro-word.webp', wordSize: '528 / 150' },
  higlow: { label: 'HiGlow', line: 'Beauty & salon at home', photo: '/app-preview/brand-higlow.webp', focus: '60% 30%', word: '/app-preview/higlow-word.webp', wordSize: '456 / 150' },
};

export function brandOf(label: string): BrandId | null {
  if (/higlow|hi glow|salon|saloon|bliss|beauty/i.test(label)) return 'higlow';
  return /clappro|clap pro|help/i.test(label) ? 'clappro' : null;
}

/** How the cards look: the office's brand themes and words, else the app's own. */
export function brandLooks(themes?: StoreThemeDoc[], texts?: { key: string; value: string | null }[]): BrandLooks {
  const look = (id: BrandId): BrandLook => {
    const saved = themes?.find((theme) => theme.key === id && theme.active && !theme.startsAt);
    const preset = presetFor(saved?.base ?? id);
    return {
      top: saved?.header?.[0] ?? preset.header[0],
      colors: { ...preset.colors, ...saved?.colors },
      line: texts?.find((text) => text.key === `categories.${id}Line`)?.value || BRANDS[id].line,
    };
  };
  return { clappro: look('clappro'), higlow: look('higlow') };
}
