import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { apiClient, type ApiErrorEnvelope, type ApiSuccessEnvelope } from '../api/client';
import type { TipCard, TipStyle } from '../tips';

// Customer App → App Tips and the editable texts of both apps (backend
// src/modules/app-content). The pages show their own messages.

type ApiError = AxiosError<ApiErrorEnvelope>;
const quiet = { skipGlobalToast: true };
const TIPS = '/customer-app/tips';
const THEMES = '/customer-app/tip-themes';

export interface TipSettings { mode: 'FEATURED' | 'TIPS' | 'BOTH'; order: 'FEATURED_FIRST' | 'TIPS_FIRST'; title: string; autoplay: boolean }
export interface AppTip extends TipCard {
  _id: string;
  tabs: string[];
  active: boolean;
  startsAt: string | null;
  endsAt: string | null;
  state: 'LIVE' | 'OFF' | 'SCHEDULED' | 'ENDED';
  /** The colours customers get. */
  finishedStyle: TipStyle;
}
export type AppTipInput = Partial<Omit<AppTip, '_id' | 'state' | 'finishedStyle'>>;
export interface TipTheme { _id: string; name: string; style: TipStyle; usedBy: number }
export type TextApp = 'customer' | 'vendor';
export interface AppText { key: string; screen: string; label: string; builtIn: string; maxLength: number; kind: 'line' | 'lines' | 'list'; value: string | null }

const read = async <T,>(url: string) => (await apiClient.get<ApiSuccessEnvelope<T>>(url, quiet)).data.data;

export const useTipSettings = () => useQuery({ queryKey: ['tip-settings'], queryFn: () => read<TipSettings>(`${TIPS}/settings`) });
export const useTips = () => useQuery({ queryKey: ['tips'], queryFn: () => read<AppTip[]>(TIPS) });
export const useTipThemes = () => useQuery({ queryKey: ['tip-themes'], queryFn: () => read<TipTheme[]>(THEMES) });
export const useAppTexts = (app: TextApp) => useQuery({ queryKey: ['app-texts', app], queryFn: async () => (await read<{ texts: AppText[] }>(`/app-content/texts?app=${app}`)).texts });

export function useSaveTipSettings() {
  const queryClient = useQueryClient();
  return useMutation<TipSettings, ApiError, Partial<TipSettings>>({
    mutationFn: async (input) => (await apiClient.put<ApiSuccessEnvelope<TipSettings>>(`${TIPS}/settings`, input, quiet)).data.data,
    onSuccess: (saved) => queryClient.setQueryData(['tip-settings'], saved),
  });
}

/** A tip changes how often its theme is used, so both lists load again. */
function useRefresh() {
  const queryClient = useQueryClient();
  return () => Promise.all([queryClient.invalidateQueries({ queryKey: ['tips'] }), queryClient.invalidateQueries({ queryKey: ['tip-themes'] })]);
}

export function useSaveTip() {
  const refresh = useRefresh();
  return useMutation<AppTip, ApiError, AppTipInput & { id?: string }>({
    mutationFn: async ({ id, ...input }) => (id
      ? await apiClient.patch<ApiSuccessEnvelope<AppTip>>(`${TIPS}/${id}`, input, quiet)
      : await apiClient.post<ApiSuccessEnvelope<AppTip>>(TIPS, input, quiet)).data.data,
    onSuccess: refresh,
  });
}

export function useDeleteTip() {
  const refresh = useRefresh();
  return useMutation<void, ApiError, string>({ mutationFn: async (id) => { await apiClient.delete(`${TIPS}/${id}`, quiet); }, onSuccess: refresh });
}

export function useReorderTips() {
  const queryClient = useQueryClient();
  return useMutation<AppTip[], ApiError, string[]>({
    mutationFn: async (ids) => (await apiClient.post<ApiSuccessEnvelope<AppTip[]>>(`${TIPS}/reorder`, { ids }, quiet)).data.data,
    // Show the new order at once; the answer, or a reload after an error, puts it right.
    onMutate: (ids) => { queryClient.setQueryData<AppTip[]>(['tips'], (tips) => tips && [...tips].sort((a, b) => ids.indexOf(a._id) - ids.indexOf(b._id))); },
    onSuccess: (saved) => queryClient.setQueryData(['tips'], saved),
    onError: () => queryClient.invalidateQueries({ queryKey: ['tips'] }),
  });
}

export function useSaveTipTheme() {
  const refresh = useRefresh();
  return useMutation<TipTheme, ApiError, { id?: string; name: string; style: TipStyle }>({
    mutationFn: async ({ id, ...input }) => (id
      ? await apiClient.patch<ApiSuccessEnvelope<TipTheme>>(`${THEMES}/${id}`, input, quiet)
      : await apiClient.post<ApiSuccessEnvelope<TipTheme>>(THEMES, input, quiet)).data.data,
    onSuccess: refresh,
  });
}

export function useDeleteTipTheme() {
  const refresh = useRefresh();
  return useMutation<void, ApiError, string>({ mutationFn: async (id) => { await apiClient.delete(`${THEMES}/${id}`, quiet); }, onSuccess: refresh });
}

export function useSaveAppTexts(app: TextApp) {
  const queryClient = useQueryClient();
  return useMutation<AppText[], ApiError, Record<string, string | null>>({
    mutationFn: async (texts) => (await apiClient.put<ApiSuccessEnvelope<{ texts: AppText[] }>>(`/app-content/texts?app=${app}`, { texts }, quiet)).data.data.texts,
    onSuccess: (saved) => queryClient.setQueryData(['app-texts', app], saved),
  });
}
