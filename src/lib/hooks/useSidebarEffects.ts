import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { apiClient, ApiSuccessEnvelope, ApiErrorEnvelope } from '../api/client';

// Admin Section → Settings → Sidebar Effects (backend config/admin-effects):
// the sidebar's snow, snowballs, the "Happy New Year" banner, rockets and sky
// shots — each on or off; how much snow; how many rockets and sky shots go up
// at a time, how often, how big a burst, how many shells; and whether the New
// Year's ones show only in the New Year's days (20 Dec – 10 Jan, IST).
export interface AdminEffects {
  snow: boolean;
  // A snowball thrown at the sidebar now and then (it splats and slides down).
  snowballs: boolean;
  newYear: boolean;
  rockets: boolean;
  skyshots: boolean;
  snowCount: number;
  snowballEverySec: number;
  rocketCount: number;
  rocketEverySec: number;
  // How many sparks in a rocket's burst: 100 a full bloom, 20 a small pop.
  rocketBurstPct: number;
  skyshotCount: number;
  skyshotEverySec: number;
  // Up to this many small shells in a sky shot (as many as three fewer).
  skyshotShells: number;
  onlyNewYearDays: boolean;
}

export const ADMIN_EFFECTS_DEFAULTS: AdminEffects = {
  snow: true,
  snowballs: true,
  newYear: true,
  rockets: true,
  skyshots: true,
  snowCount: 130,
  snowballEverySec: 5,
  rocketCount: 1,
  rocketEverySec: 7,
  rocketBurstPct: 100,
  skyshotCount: 1,
  skyshotEverySec: 7,
  skyshotShells: 9,
  onlyNewYearDays: true,
};

/** [min, max] of each number — the backend keeps to the same (adminEffects.ts) */
export const EFFECT_LIMITS = {
  snowCount: [10, 200],
  snowballEverySec: [2, 120],
  rocketCount: [1, 6],
  rocketEverySec: [2, 120],
  rocketBurstPct: [20, 100],
  skyshotCount: [1, 4],
  skyshotEverySec: [2, 120],
  skyshotShells: [1, 9],
} as const;
export type EffectNumber = keyof typeof EFFECT_LIMITS;

/** A number as typed, kept within its limits (empty or not a number: its default) */
export function effectNumber(key: EffectNumber, v: unknown) {
  const [min, max] = EFFECT_LIMITS[key];
  const n = Math.round(Number(v));
  return v === undefined || v === null || v === '' || Number.isNaN(n) ? ADMIN_EFFECTS_DEFAULTS[key] : Math.min(max, Math.max(min, n));
}

/** The saved effects with any missing one (saved before it existed) at its default */
export function effectsOf(v?: Partial<AdminEffects> | null): AdminEffects {
  const fx = { ...ADMIN_EFFECTS_DEFAULTS };
  for (const key of Object.keys(ADMIN_EFFECTS_DEFAULTS) as (keyof AdminEffects)[]) {
    const value = v?.[key];
    if (key in EFFECT_LIMITS) (fx as Record<string, unknown>)[key] = effectNumber(key as EffectNumber, value);
    else if (typeof value === 'boolean') (fx as Record<string, unknown>)[key] = value;
  }
  return fx;
}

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
      const res = await apiClient.get<ApiSuccessEnvelope<Partial<AdminEffects>>>('/admin-effects', { skipGlobalToast: true });
      return effectsOf(res.data.data);
    },
    staleTime: 60 * 1000,
    refetchInterval: 5 * 60 * 1000,
    retry: false,
  });
}

export function useUpdateSidebarEffects() {
  const queryClient = useQueryClient();
  return useMutation<AdminEffects, AxiosError<ApiErrorEnvelope>, AdminEffects>({
    mutationFn: async (input) => effectsOf((await apiClient.put<ApiSuccessEnvelope<Partial<AdminEffects>>>('/admin-effects', input, { skipGlobalToast: true })).data.data),
    // This admin's sidebar changes at once.
    onSuccess: (saved) => queryClient.setQueryData(KEY, saved),
  });
}
