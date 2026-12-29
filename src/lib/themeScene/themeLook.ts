import type { StoreThemeDoc } from '../hooks/useStorefront';
import { presetFor } from '../storefrontPresets';
import { sceneYear, type ThemeGraphics } from './graphics';
import type { SceneLook } from './uniforms';

/** A theme's scene: its own colours, or its preset's where it leaves one out. */
export function themeLook(theme: Partial<Pick<StoreThemeDoc, 'base' | 'header' | 'colors'>> & { endsAt?: string | null }, graphics: ThemeGraphics): SceneLook {
  const base = theme.base ?? 'classic';
  const preset = presetFor(base);
  return {
    graphics,
    base,
    header: theme.header?.length ? theme.header : preset.header,
    accent: theme.colors?.accent || preset.colors.accent,
    tag: theme.colors?.tag || preset.colors.tag,
    year: theme.endsAt ? sceneYear(new Date(theme.endsAt)) : undefined,
  };
}
