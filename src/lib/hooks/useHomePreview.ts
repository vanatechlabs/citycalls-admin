import { useMemo } from 'react';
import { brandLooks } from '@/lib/storefrontBrands';
import { useAppTexts } from './useAppContent';
import { useAppCategories, useStorefrontConfig, useStoreThemes } from './useStorefront';

/** What the saved home page shows, for ThemePhonePreview: the same category cards as in the app. */
export function useHomePreview() {
  const { data: config } = useStorefrontConfig();
  const { data: themes } = useStoreThemes();
  const { data: texts } = useAppTexts('customer');
  const { data: categories } = useAppCategories();
  return useMemo(() => ({
    categories: categories?.filter((row) => row.active && row.visible && row.services > 0),
    categoryLayout: config?.categoryLayout ?? undefined,
    brands: brandLooks(themes, texts),
    categoriesFirst: config?.allTabCategories ?? true,
  }), [categories, config, themes, texts]);
}
