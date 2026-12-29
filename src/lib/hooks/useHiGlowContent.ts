import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { apiClient, ApiSuccessEnvelope, ApiErrorEnvelope } from '../api/client';

// Admin → Website Section → HiGlow: every section of the HiGlow website.
// Backend: websites/higlow/content — each section comes with its field spec,
// and the editor renders its form from that spec.

export type FieldSpec = { key: string; label: string; hint?: string } & (
  | { type: 'text'; max?: number; required?: boolean; placeholder?: string }
  | { type: 'textarea'; max?: number; rows?: number; required?: boolean }
  | { type: 'number'; min?: number; max?: number }
  | { type: 'boolean' }
  | { type: 'image' }
  | { type: 'select'; options: { value: string; label: string }[] }
  | { type: 'ref'; source: 'category' | 'service' | 'city'; optional?: boolean }
  | { type: 'strings'; itemLabel: string; max?: number; maxItems?: number }
  | { type: 'list'; itemLabel: string; titleKey?: string; maxItems?: number; fields: FieldSpec[] }
);

export interface SectionSpec {
  key: string;
  label: string;
  group: string;
  description: string;
  fields: FieldSpec[];
}

export type Content = Record<string, unknown>;

export interface HiGlowSection {
  // The section's record id (uploaded images are filed under it).
  id: string;
  key: string;
  spec: SectionSpec;
  content: Content;
  updatedBy?: { name: string };
  updatedAt?: string;
}

const PATH = '/websites/higlow/content';
const sectionKey = (key: string) => ['higlow-content', key];

export function useHiGlowSection(key: string) {
  return useQuery({
    queryKey: sectionKey(key),
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<HiGlowSection>>(`${PATH}/${key}`, { skipGlobalToast: true })).data.data,
    enabled: !!key,
    // The form is keyed by updatedAt; don't swap it under the editor.
    refetchOnWindowFocus: false,
  });
}

export function useSaveHiGlowSection(key: string) {
  const queryClient = useQueryClient();
  return useMutation<HiGlowSection, AxiosError<ApiErrorEnvelope>, Content>({
    mutationFn: async (content) => (await apiClient.put<ApiSuccessEnvelope<HiGlowSection>>(`${PATH}/${key}`, content, { skipGlobalToast: true })).data.data,
    onSuccess: (saved) => {
      queryClient.setQueryData(sectionKey(key), saved);
      // Category / city dropdowns and the HiGlow Call Section menus follow the catalog.
      void queryClient.invalidateQueries({ queryKey: ['higlow-services'] });
    },
  });
}

export interface RefOption {
  value: string;
  label: string;
  // Services: its price and time, as the website shows them ("₹2,499 · 2 hr 30 min").
  meta?: string;
}

// As the HiGlow website writes them (nextsalon data/services.ts).
export const higlowPrice = (rupees: number) => `₹${rupees.toLocaleString('en-IN')}`;
export function higlowDuration(minutes: number) {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} hr ${m} min` : `${h} hr${h > 1 ? 's' : ''}`;
}

// Dropdown options for "ref" fields: categories / services from Services &
// Prices, cities from Location Pages (as saved).
export function useHiGlowRefOptions(enabled: boolean) {
  const catalog = useHiGlowSection(enabled ? 'catalog' : '');
  const locations = useHiGlowSection(enabled ? 'locations' : '');
  type Cat = { slug: string; title: string; services: { slug: string; name: string; price?: number; duration?: number }[] };
  const categories = ((catalog.data?.content.categories ?? []) as Cat[]);
  const cities = ((locations.data?.content.cities ?? []) as { slug: string; name: string }[]);
  return {
    category: categories.map((c) => ({ value: c.slug, label: c.title })),
    service: categories.flatMap((c) =>
      c.services.map((s) => ({
        value: s.slug,
        label: `${s.name} (${c.title})`,
        meta: [s.price ? higlowPrice(s.price) : '', s.duration ? higlowDuration(s.duration) : ''].filter(Boolean).join(' · ') || undefined,
      }))
    ),
    city: cities.map((c) => ({ value: c.slug, label: c.name })),
  } satisfies Record<'category' | 'service' | 'city', RefOption[]>;
}
