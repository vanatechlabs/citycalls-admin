'use client';

import { useState } from 'react';
import type { AxiosError } from 'axios';
import { PartyPopper, Save } from 'lucide-react';
import Swal from 'sweetalert2';

import type { ApiErrorEnvelope } from '@/lib/api/client';
import { usePermission } from '@/lib/hooks/useAuth';
import {
  ADMIN_EFFECTS_DEFAULTS, AdminEffects, EFFECT_SECONDS, newYear, useSidebarEffects, useUpdateSidebarEffects,
} from '@/lib/hooks/useSidebarEffects';

// Settings → Sidebar Effects (as in the Moksha admin): the admin sidebar's
// snow, the "Happy New Year" banner, rockets and sky shots — each on or off,
// how often the rockets and sky shots go up, and whether the New Year's ones
// show only in the New Year's days. Saved here, every admin's sidebar changes.

function errorMessage(error: unknown) {
  const envelope = (error as AxiosError<ApiErrorEnvelope>)?.response?.data;
  return envelope?.errors?.[0]?.message || envelope?.message || 'Could not save the effects.';
}

type Toggle = 'snow' | 'snowballs' | 'newYear' | 'rockets' | 'skyshots' | 'onlyNewYearDays';
const TOGGLES: { key: Toggle; label: string; hint: string }[] = [
  { key: 'snow', label: 'Snowfall', hint: 'Snow falling softly behind the menu' },
  { key: 'snowballs', label: 'Snowballs', hint: 'Thrown at the sidebar now and then — splat!' },
  { key: 'newYear', label: 'Happy New Year banner', hint: 'Gold, shimmering, under the logo' },
  { key: 'rockets', label: 'Rockets', hint: 'Rising on a zig-zag path and bursting' },
  { key: 'skyshots', label: 'Sky shots', hint: 'A cake of 6–9 small shells fired in a fan' },
  { key: 'onlyNewYearDays', label: "Only in the New Year's days", hint: 'Banner, rockets and sky shots from 20 Dec to 10 Jan; off: always' },
];

const clampSeconds = (v: number, fallback: number) => (Number.isFinite(v) && v > 0 ? Math.min(EFFECT_SECONDS.max, Math.max(EFFECT_SECONDS.min, Math.round(v))) : fallback);

function EffectsForm({ saved }: { saved: AdminEffects }) {
  const [fx, setFx] = useState<AdminEffects>(saved);
  const update = useUpdateSidebarEffects();
  const canEdit = usePermission('config', 'manageSettings');
  const dirty = JSON.stringify(fx) !== JSON.stringify(saved);
  const set = (patch: Partial<AdminEffects>) => setFx((prev) => ({ ...prev, ...patch }));

  const save = () => {
    const body: AdminEffects = {
      ...fx,
      snowballEverySec: clampSeconds(fx.snowballEverySec, ADMIN_EFFECTS_DEFAULTS.snowballEverySec),
      rocketEverySec: clampSeconds(fx.rocketEverySec, ADMIN_EFFECTS_DEFAULTS.rocketEverySec),
      skyshotEverySec: clampSeconds(fx.skyshotEverySec, ADMIN_EFFECTS_DEFAULTS.skyshotEverySec),
    };
    update.mutate(body, {
      onSuccess: () => void Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Sidebar effects saved', timer: 2200, showConfirmButton: false }),
      onError: (err) => void Swal.fire({ icon: 'error', title: 'Not saved', text: errorMessage(err), confirmButtonColor: '#3e8914' }),
    });
  };

  const seconds = (key: 'snowballEverySec' | 'rocketEverySec' | 'skyshotEverySec', label: string, enabled: boolean) => (
    <label className="block">
      <span className="mb-1 block text-[9px] font-bold uppercase tracking-widest text-gray-500">{label}</span>
      <input
        type="number"
        min={EFFECT_SECONDS.min}
        max={EFFECT_SECONDS.max}
        value={fx[key]}
        disabled={!enabled || !canEdit}
        onChange={(e) => set({ [key]: Number(e.target.value) })}
        className="w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-xs font-semibold outline-none focus:border-[#3e8914] disabled:bg-gray-100 disabled:text-gray-400"
      />
      <span className="mt-0.5 block text-[9.5px] text-gray-400">Default {ADMIN_EFFECTS_DEFAULTS[key]} s · {EFFECT_SECONDS.min} to {EFFECT_SECONDS.max}</span>
    </label>
  );

  return (
    <div className="space-y-3 p-4">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {TOGGLES.map(({ key, label, hint }) => (
          <label key={key} className={`flex cursor-pointer items-start gap-2 rounded-md border px-3 py-2 transition-colors ${fx[key] ? 'border-[#3e8914]/40 bg-[#3e8914]/5' : 'border-gray-200 bg-gray-50'} ${key === 'onlyNewYearDays' ? 'sm:col-span-2' : ''}`}>
            <input type="checkbox" checked={fx[key]} disabled={!canEdit} onChange={(e) => set({ [key]: e.target.checked })} className="mt-[2px] h-4 w-4 accent-[#3e8914]" />
            <span>
              <span className="block text-[12px] font-semibold text-gray-800">{label}</span>
              <span className="block text-[10.5px] text-gray-500">{hint}</span>
            </span>
          </label>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-3">
        {seconds('snowballEverySec', 'A snowball every (seconds)', fx.snowballs)}
        {seconds('rocketEverySec', 'A rocket every (seconds)', fx.rockets)}
        {seconds('skyshotEverySec', 'A sky shot every (seconds)', fx.skyshots)}
      </div>
      {canEdit && (
        <div className="flex justify-end gap-2">
          <button
            type="button"
            disabled={!dirty || update.isPending}
            onClick={() => setFx(saved)}
            className="rounded-md bg-gray-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-gray-600 disabled:opacity-50"
          >
            Undo
          </button>
          <button
            type="button"
            disabled={!dirty || update.isPending}
            onClick={save}
            className="flex items-center gap-1.5 rounded-md bg-[#4B1426] px-4 py-1.5 text-xs font-bold text-white shadow-[0_5px_12px_rgba(75,20,38,0.25)] hover:bg-[#3a0f1d] disabled:opacity-50"
          >
            {update.isPending ? <div className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" /> : <Save className="h-3 w-3" />}
            Save Effects
          </button>
        </div>
      )}
    </div>
  );
}

export function SidebarEffectsCard() {
  const { data, isLoading, isError } = useSidebarEffects();
  const { on } = newYear();
  return (
    <div className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
      <div className="border-b bg-[#233D4D] px-4 py-2.5">
        <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-white">
          <PartyPopper className="h-3.5 w-3.5" /> Sidebar Effects
        </h2>
        <p className="mt-0.5 text-[9px] font-medium uppercase text-slate-200">
          Snow · Snowballs · Happy New Year · Rockets · Sky shots — New Year&apos;s days are <span className="font-bold text-[#a3e635]">{on ? 'on now' : 'not on now'}</span>
        </p>
      </div>
      {isLoading ? (
        <div className="p-6 text-center text-xs text-gray-400">Loading…</div>
      ) : isError || !data ? (
        <div className="p-6 text-center text-xs font-bold text-red-600">Could not load the effects.</div>
      ) : (
        // keyed by the saved values: a save (or another admin's) resets the form
        <EffectsForm key={JSON.stringify(data)} saved={data} />
      )}
    </div>
  );
}
