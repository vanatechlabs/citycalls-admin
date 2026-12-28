import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { apiClient, ApiSuccessEnvelope, ApiErrorEnvelope } from '../api/client';

// Admin Section → Settings → Sidebar Effects (backend config/admin-effects):
// the sidebar's snow, the "Happy New Year" banner, rockets and sky shots — each
// on or off, how often the rockets and sky shots go up (seconds), and whether
// the New Year's ones show only in the New Year's days (20 Dec – 10 Jan, IST).
export interface AdminEffects {
  snow: boolean;
  // A snowball thrown at the sidebar now and then (it splats and slides down).
  snowballs: boolean;
  newYear: boolean;
  rockets: boolean;
  skyshots: boolean;
  snowballEverySec: number;
  rocketEverySec: number;
  skyshotEverySec: number;
  onlyNewYearDays: boolean;
}

export const ADMIN_EFFECTS_DEFAULTS: AdminEffects = {
  snow: true,
  snowballs: true,
  newYear: true,
  rockets: true,
  skyshots: true,
  snowballEverySec: 5,
  rocketEverySec: 7,
  skyshotEverySec: 7,
  onlyNewYearDays: true,
};

export const EFFECT_SECONDS = { min: 2, max: 120 } as const;

/** The New Year's days (IST): 20 Dec – 10 Jan — and the year being welcomed */
export function newYear(now = Date.now()) {
  const ist = new Date(now + 5.5 * 3600_000);
  const month = ist.getUTCMonth();
  const day = ist.getUTCDate();
  const on = (month === 11 && day >= 20) || (month === 0 && day <= 10);
  return { on, year: month === 11 ? ist.getUTCFullYear() + 1 : ist.getUTCFullYear() };
}

/** Whether the New Year's ones (banner, rockets, sky shots) show now */
export const newYearShows = (fx: AdminEffects) => !fx.onlyNewYearDays || newYear().on;

const KEY = ['admin-effects'];

// Every admin's sidebar: refreshed now and then, so a change shows for all.
export function useSidebarEffects() {
  return useQuery({
    queryKey: KEY,
    queryFn: async () => {
      const res = await apiClient.get<ApiSuccessEnvelope<AdminEffects & { updatedBy?: { name: string }; updatedAt?: string }>>('/admin-effects', { skipGlobalToast: true });
      return res.data.data;
    },
    staleTime: 60 * 1000,
    refetchInterval: 5 * 60 * 1000,
    retry: false,
  });
}

export function useUpdateSidebarEffects() {
  const queryClient = useQueryClient();
  return useMutation<AdminEffects, AxiosError<ApiErrorEnvelope>, AdminEffects>({
    mutationFn: async (input) => (await apiClient.put<ApiSuccessEnvelope<AdminEffects>>('/admin-effects', input, { skipGlobalToast: true })).data.data,
    // This admin's sidebar changes at once.
    onSuccess: (saved) => queryClient.setQueryData(KEY, saved),
  });
}
