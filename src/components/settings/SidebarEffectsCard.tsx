'use client';

import { useState } from 'react';
import type { AxiosError } from 'axios';
import { PartyPopper, RotateCcw, Save } from 'lucide-react';
import Swal from 'sweetalert2';

import type { ApiErrorEnvelope } from '@/lib/api/client';
import { usePermission } from '@/lib/hooks/useAuth';
import {
  ADMIN_EFFECTS_DEFAULTS, AdminEffects, EFFECT_LIMITS, EffectNumber, effectNumber, effectsOf, newYear, useSidebarEffects, useUpdateSidebarEffects,
} from '@/lib/hooks/useSidebarEffects';
import { SidebarEffectsPreview } from './SidebarEffectsPreview';

// Settings → Sidebar Effects (as in the Moksha admin): the admin sidebar's
// snow, snowballs, the "Happy New Year" banner, rockets and sky shots — each
// its own card with a switch, how many at a time, how often and how big, and
// what it does now in words; a live preview beside them. Saved here, every
// admin's sidebar changes at once.

function errorMessage(error: unknown) {
  const envelope = (error as AxiosError<ApiErrorEnvelope>)?.response?.data;
  return envelope?.errors?.[0]?.message || envelope?.message || 'Could not save the effects.';
}

// One effect's card: its switch in the corner, its numbers, what it does now
function EffectCard({ title, hint, on, onToggle, summary, disabled, children }: {
  title: string;
  hint: string;
  on: boolean;
  onToggle: (on: boolean) => void;
  summary: string;
  disabled: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={`flex flex-col rounded-lg border p-3 transition ${on ? 'border-[#3e8914]/35 bg-[#3e8914]/[0.04]' : 'border-gray-200 bg-gray-50'}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[12.5px] font-semibold text-gray-800">{title}</p>
          <p className="text-[10.5px] text-gray-500">{hint}</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label={`${title} ${on ? 'on' : 'off'}`}
          disabled={disabled}
          onClick={() => onToggle(!on)}
          className={`relative h-[22px] w-[40px] shrink-0 rounded-full transition disabled:opacity-50 ${on ? 'bg-[#3e8914]' : 'bg-gray-300'}`}
        >
          <span className={`absolute top-[3px] h-4 w-4 rounded-full bg-white shadow transition-all ${on ? 'left-[21px]' : 'left-[3px]'}`} />
        </button>
      </div>
      <div className={`mb-3 mt-3 grid gap-2 ${on ? '' : 'opacity-50'}`}>{children}</div>
      <p className={`mt-auto rounded-md px-2 py-1.5 text-[10.5px] font-semibold ${on ? 'bg-[#3e8914]/10 text-[#2f6b0f]' : 'bg-gray-100 text-gray-500'}`}>{summary}</p>
    </div>
  );
}

// A number: typed freely (or − / +), put within its limits when left
function EffectNumberField({ name, label, unit, off, typed, onChange }: {
  name: EffectNumber;
  label: string;
  unit: string;
  off: boolean;
  typed: number;
  onChange: (v: number) => void;
}) {
  const [min, max] = EFFECT_LIMITS[name];
  const value = Number.isNaN(typed) ? '' : typed;
  const current = effectNumber(name, typed);
  const step = (by: number) => onChange(Math.min(max, Math.max(min, current + by)));
  const btn = 'grid h-[34px] w-[34px] shrink-0 place-items-center border border-gray-300 bg-white text-[15px] font-bold text-gray-700 transition hover:bg-[#3e8914]/10 disabled:opacity-40';
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
      <div className="min-w-0">
        <p className="truncate text-[11px] font-semibold text-gray-800">{label}</p>
        <p className="text-[9.5px] text-gray-500">
          Default {ADMIN_EFFECTS_DEFAULTS[name]}
          {unit === '%' ? '%' : unit ? ` ${unit}` : ''} · {min} to {max}
        </p>
      </div>
      <div className="flex items-center">
        <button type="button" className={`${btn} rounded-l-md`} disabled={off || current <= min} onClick={() => step(-1)} aria-label={`Less: ${label}`}>−</button>
        <input
          type="number"
          min={min}
          max={max}
          value={value}
          disabled={off}
          onChange={(e) => onChange(e.target.value === '' ? Number.NaN : Number(e.target.value))}
          onBlur={() => onChange(current)}
          aria-label={label}
          className="h-[34px] w-14 border-y border-gray-300 bg-white text-center text-[13px] font-semibold text-gray-800 [appearance:textfield] focus:outline-none focus:ring-2 focus:ring-[#3e8914]/30 disabled:bg-gray-100 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        <button type="button" className={`${btn} rounded-r-md`} disabled={off || current >= max} onClick={() => step(1)} aria-label={`More: ${label}`}>+</button>
      </div>
    </div>
  );
}

function EffectsForm({ saved }: { saved: AdminEffects }) {
  // (numbers as typed — maybe empty while typing; `fx` is them within their limits)
  const [form, setForm] = useState<AdminEffects>(saved);
  const update = useUpdateSidebarEffects();
  const canEdit = usePermission('config', 'manageSettings');
  const fx = effectsOf(form);
  const dirty = JSON.stringify(fx) !== JSON.stringify(saved);
  const set = (patch: Partial<AdminEffects>) => setForm((prev) => ({ ...prev, ...patch }));

  const save = () => {
    update.mutate(fx, {
      onSuccess: () => void Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Sidebar effects saved', timer: 2200, showConfirmButton: false }),
      onError: (err) => void Swal.fire({ icon: 'error', title: 'Not saved', text: errorMessage(err), confirmButtonColor: '#3e8914' }),
    });
  };

  const number = (key: EffectNumber, label: string, unit: string, off: boolean) => (
    <EffectNumberField key={key} name={key} label={label} unit={unit} off={off || !canEdit} typed={form[key]} onChange={(v) => set({ [key]: v })} />
  );
  const toggle = (key: 'newYear' | 'onlyNewYearDays', label: string, hint: string) => (
    <label key={key} className={`flex cursor-pointer items-start gap-2 rounded-md border px-3 py-2 transition-colors ${fx[key] ? 'border-[#3e8914]/40 bg-[#3e8914]/5' : 'border-gray-200 bg-gray-50'}`}>
      <input type="checkbox" checked={fx[key]} disabled={!canEdit} onChange={(e) => set({ [key]: e.target.checked })} className="mt-[2px] h-4 w-4 accent-[#3e8914]" />
      <span>
        <span className="block text-[12px] font-semibold text-gray-800">{label}</span>
        <span className="block text-[10.5px] text-gray-500">{hint}</span>
      </span>
    </label>
  );
  const fewest = Math.max(1, fx.skyshotShells - 3);
  const shells = fewest === fx.skyshotShells ? `${fx.skyshotShells}` : `${fewest}–${fx.skyshotShells}`;
  const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

  return (
    <div className="grid grid-cols-1 gap-4 p-4 xl:grid-cols-[minmax(0,1fr)_270px]">
      <div className="min-w-0 space-y-3">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {toggle('newYear', 'Happy New Year banner', 'Gold, shimmering, under the logo')}
          {toggle('onlyNewYearDays', "Only in the New Year's days", 'Banner, rockets and sky shots from 20 Dec to 10 Jan; off: always')}
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <EffectCard
            title="Snowfall"
            hint="Snow falling softly behind the menu"
            on={fx.snow}
            disabled={!canEdit}
            onToggle={(on) => set({ snow: on })}
            summary={fx.snow ? `${fx.snowCount} snowflakes falling all the time` : 'No snow'}
          >
            {number('snowCount', 'Snowflakes', 'flakes', !fx.snow)}
          </EffectCard>
          <EffectCard
            title="Snowballs"
            hint="Thrown at the sidebar now and then — splat!"
            on={fx.snowballs}
            disabled={!canEdit}
            onToggle={(on) => set({ snowballs: on })}
            summary={fx.snowballs ? `A snowball every ${fx.snowballEverySec} s` : 'No snowballs'}
          >
            {number('snowballEverySec', 'Every (seconds)', 's', !fx.snowballs)}
          </EffectCard>
          <EffectCard
            title="Rockets"
            hint="Rising on a zig-zag path and bursting"
            on={fx.rockets}
            disabled={!canEdit}
            onToggle={(on) => set({ rockets: on })}
            summary={fx.rockets ? `${plural(fx.rocketCount, 'rocket')} every ${fx.rocketEverySec} s · bursts at ${fx.rocketBurstPct}%` : 'No rockets'}
          >
            {number('rocketCount', 'Rockets each time', '', !fx.rockets)}
            {number('rocketEverySec', 'Every (seconds)', 's', !fx.rockets)}
            {number('rocketBurstPct', 'Burst size (%)', '%', !fx.rockets)}
          </EffectCard>
          <EffectCard
            title="Sky shots"
            hint="A cake of small shells fired in a fan"
            on={fx.skyshots}
            disabled={!canEdit}
            onToggle={(on) => set({ skyshots: on })}
            summary={fx.skyshots ? `${plural(fx.skyshotCount, 'sky shot')} every ${fx.skyshotEverySec} s · ${shells} shells each` : 'No sky shots'}
          >
            {number('skyshotCount', 'Sky shots each time', '', !fx.skyshots)}
            {number('skyshotEverySec', 'Every (seconds)', 's', !fx.skyshots)}
            {number('skyshotShells', 'Shells in each', '', !fx.skyshots)}
          </EffectCard>
        </div>
        {canEdit && (
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={!dirty || update.isPending}
              onClick={() => setForm(saved)}
              className="flex items-center gap-1.5 rounded-md bg-gray-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-gray-600 disabled:opacity-50"
            >
              <RotateCcw className="h-3 w-3" /> Undo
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
      {/* the sidebar in small, playing them as set */}
      <div className="self-start xl:sticky xl:top-3">
        <SidebarEffectsPreview effects={fx} />
      </div>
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
          The admin sidebar&apos;s snow, snowballs, the Happy New Year banner, rockets and sky shots — each on or off, how many at a time, how often and how big. Saved here, every admin&apos;s sidebar changes at once. New Year&apos;s days are{' '}
          <span className="font-bold text-[#a3e635]">{on ? 'on now' : 'not on now'}</span>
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
