import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { apiClient, ApiErrorEnvelope, ApiSuccessEnvelope } from '../api/client';
import type { CategoryLayout, HomeText } from '../storefrontHomeText';
import type { SceneClip } from '../themeScene/clip';
import type { ThemeGraphics } from '../themeScene/graphics';

const BASE = '/customer-app/storefront';

// The customer app storefront: themes (everyday + scheduled festivals) and the
// layout document (tabs, sections, search hints, checkout rules). The app
// reads both from /public/customer-app/storefront.

export const STORE_EFFECTS = [
  'snow', 'stars', 'fairyLights', 'confetti', 'tricolor', 'sparkles',
  'petals', 'kites', 'crescent', 'fireworks', 'diyas', 'balloons', 'hearts', 'lanterns', 'gulal', 'garland',
] as const;
export type StoreEffect = (typeof STORE_EFFECTS)[number];

// A picture or GIF the admin adds to a theme (backend storefront.model.ts).
export const THEME_ITEM_SPOTS = ['stage', 'header', 'corner'] as const;
export const THEME_ITEM_MOTIONS = ['still', 'float', 'bounce', 'swing', 'spin', 'pulse', 'walk'] as const;
export const THEME_ITEM_SIZES = ['sm', 'md', 'lg'] as const;
export const MAX_THEME_ITEMS = 8;
export type ThemeItemSpot = (typeof THEME_ITEM_SPOTS)[number];
export interface ThemeItem {
  image: string;
  spot: ThemeItemSpot;
  motion: (typeof THEME_ITEM_MOTIONS)[number];
  size: (typeof THEME_ITEM_SIZES)[number];
}

export const THEME_COLOR_KEYS = [
  'onHeader', 'accent', 'onAccent', 'surface', 'onSurface', 'tag', 'onTag',
  'panel', 'panelBorder', 'panelTitle', 'page', 'pinnedBar',
] as const;
export type ThemeColorKey = (typeof THEME_COLOR_KEYS)[number];
export type ThemeColors = Record<ThemeColorKey, string>;

export type ThemeStatus = 'live' | 'scheduled' | 'ended' | 'inactive';

export interface StoreThemeDoc {
  _id: string;
  key: string;
  name: string;
  base: string;
  header: string[];
  colors: Partial<ThemeColors>;
  eyebrow?: string;
  effects: StoreEffect[];
  items?: ThemeItem[];
  graphics?: ThemeGraphics;
  /** The 3D look filmed for phones; made again when the look changes. */
  graphicsClip?: SceneClip;
  festive: boolean;
  isDefault: boolean;
  active: boolean;
  startsAt?: string;
  endsAt?: string;
  priority: number;
  status: ThemeStatus;
  createdAt: string;
  updatedAt: string;
}

export interface StoreThemeInput {
  key?: string;
  name?: string;
  base?: string;
  header?: string[];
  colors?: Partial<ThemeColors>;
  eyebrow?: string;
  effects?: StoreEffect[];
  items?: ThemeItem[];
  graphics?: ThemeGraphics;
  /** The 3D look filmed for phones; made again when the look changes. */
  graphicsClip?: SceneClip;
  festive?: boolean;
  isDefault?: boolean;
  active?: boolean;
  startsAt?: string | null;
  endsAt?: string | null;
  priority?: number;
}

export type StoreActionType = 'none' | 'tab' | 'category' | 'service' | 'browse' | 'search' | 'bookings' | 'support' | 'url';
export interface StoreItem {
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  badge?: string;
  cta?: string;
  image?: string;
  icon?: string;
  color?: string;
  action?: { type: StoreActionType; value?: string };
}
export interface StoreSection {
  type: string;
  title?: string;
  subtitle?: string;
  items?: StoreItem[];
  themedTitles?: Record<string, string>;
  onlyThemes?: string[];
  props?: Record<string, string | number | boolean>;
}
export interface StoreTab {
  id: string;
  label: string;
  icon?: string;
  kind: 'all' | 'brand' | 'category';
  themeId?: string;
  headline?: string;
  chip?: string;
  badge?: string;
  keywords?: string[];
  categoryId?: string;
  hidden?: boolean;
  sections: StoreSection[];
}
export interface StorefrontConfig {
  _id: string;
  version: number;
  tabs: StoreTab[];
  searchHints: string[];
  navBubble?: StoreItem;
  autoCategoryTabs: boolean;
  checkout: { onlinePayment: boolean; payAfterService: boolean };
  /** The styled words at the top of the home page; none = the app's own line. */
  homeText?: HomeText | null;
  categoryLayout?: CategoryLayout | null;
  /** The All tab shows the live category list instead of the app's fixed tiles. */
  allTabCategories?: boolean;
  updatedAt: string;
}
export type StorefrontConfigInput = Partial<Omit<StorefrontConfig, '_id' | 'updatedAt' | 'navBubble'>> & { version: number; navBubble?: StoreItem | null };

/** A service category as the app shows it. Added and named in Masters. */
export interface AppCategory {
  id: string;
  key: string;
  label: string;
  image: string | null;
  icon: string | null;
  order: number;
  visible: boolean;
  layout: 'card' | 'wide';
  /** null = tapping it opens the category. */
  action: { type: StoreActionType; value?: string } | null;
  active: boolean;
  services: number;
  /** Why customers don't see it; null = they do. */
  notShown: 'SWITCHED_OFF' | 'HIDDEN' | 'NO_SERVICES' | null;
}
export type AppCategoryInput = Pick<AppCategory, 'id' | 'visible' | 'icon' | 'layout' | 'action'>;

export function useStoreThemes() {
  return useQuery({
    queryKey: ['storefront-themes'],
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<StoreThemeDoc[]>>(`${BASE}/themes`, { skipGlobalToast: true })).data.data,
  });
}

export function useSaveStoreTheme() {
  const queryClient = useQueryClient();
  return useMutation<StoreThemeDoc, AxiosError<ApiErrorEnvelope>, StoreThemeInput & { id?: string }>({
    mutationFn: async ({ id, ...input }) => {
      const res = id
        ? await apiClient.patch<ApiSuccessEnvelope<StoreThemeDoc>>(`${BASE}/themes/${id}`, input, { skipGlobalToast: true })
        : await apiClient.post<ApiSuccessEnvelope<StoreThemeDoc>>(`${BASE}/themes`, input, { skipGlobalToast: true });
      return res.data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['storefront-themes'] }),
  });
}

export function useDeleteStoreTheme() {
  const queryClient = useQueryClient();
  return useMutation<void, AxiosError<ApiErrorEnvelope>, string>({
    mutationFn: async (id) => { await apiClient.delete(`${BASE}/themes/${id}`, { skipGlobalToast: true }); },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['storefront-themes'] }),
  });
}

export function useStorefrontConfig() {
  return useQuery({
    queryKey: ['storefront-config'],
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<StorefrontConfig>>(`${BASE}/config`, { skipGlobalToast: true })).data.data,
  });
}

export function useSaveStorefrontConfig() {
  const queryClient = useQueryClient();
  return useMutation<StorefrontConfig, AxiosError<ApiErrorEnvelope>, StorefrontConfigInput>({
    mutationFn: async (input) => (await apiClient.put<ApiSuccessEnvelope<StorefrontConfig>>(`${BASE}/config`, input, { skipGlobalToast: true })).data.data,
    onSuccess: (saved) => queryClient.setQueryData(['storefront-config'], saved),
  });
}

export function useAppCategories() {
  return useQuery({
    queryKey: ['storefront-categories'],
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<AppCategory[]>>(`${BASE}/categories`, { skipGlobalToast: true })).data.data,
  });
}

/** Saves the order (as given) and how each category looks. */
export function useSaveAppCategories() {
  const queryClient = useQueryClient();
  return useMutation<AppCategory[], AxiosError<ApiErrorEnvelope>, AppCategoryInput[]>({
    mutationFn: async (categories) => (await apiClient.put<ApiSuccessEnvelope<AppCategory[]>>(`${BASE}/categories`, { categories }, { skipGlobalToast: true })).data.data,
    onSuccess: (saved) => {
      queryClient.setQueryData(['storefront-categories'], saved);
      void queryClient.invalidateQueries({ queryKey: ['masters'] });
    },
  });
}

/** The server's message, or a field error, for a toast. */
export function apiErrorMessage(error: unknown, fallback: string) {
  const data = (error as AxiosError<ApiErrorEnvelope>)?.response?.data as { message?: string; errors?: { message?: string }[] } | undefined;
  return data?.errors?.[0]?.message || data?.message || fallback;
}
