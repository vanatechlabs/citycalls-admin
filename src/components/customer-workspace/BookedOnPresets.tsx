'use client';

import { useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { CalendarDays, X } from 'lucide-react';

// All Bookings' header: bookings made Today / Yesterday / This Week / This
// Month, or between two days (Custom). Writes the list's own "from" / "to"
// (the Booked filter below follows it).
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function presetRange(preset: Preset): [string, string] {
  const today = new Date();
  const day = (offset: number) => { const d = new Date(today); d.setDate(d.getDate() + offset); return iso(d); };
  switch (preset) {
    case 'TODAY': return [iso(today), iso(today)];
    case 'YESTERDAY': return [day(-1), day(-1)];
    // Week from Monday
    case 'WEEK': return [day(-((today.getDay() + 6) % 7)), iso(today)];
    case 'MONTH': return [iso(new Date(today.getFullYear(), today.getMonth(), 1)), iso(today)];
  }
}

const PRESETS = [
  { value: 'TODAY', label: 'Today' },
  { value: 'YESTERDAY', label: 'Yesterday' },
  { value: 'WEEK', label: 'This Week' },
  { value: 'MONTH', label: 'This Month' },
] as const;
type Preset = (typeof PRESETS)[number]['value'];

export function BookedOnPresets() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';
  const active = PRESETS.find((p) => { const [f, t] = presetRange(p.value); return f === from && t === to; })?.value;
  const custom = !active && !!(from || to);
  const [showCustom, setShowCustom] = useState(custom);

  const set = (nextFrom: string, nextTo: string) => {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of [['from', nextFrom], ['to', nextTo]] as const) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    next.delete('page');
    router.replace(`${pathname}${next.toString() ? `?${next}` : ''}`, { scroll: false });
  };

  const chip = (on: boolean) =>
    `h-7 rounded-[5px] px-2.5 text-[11px] font-bold transition-colors ${on ? 'bg-[#2f6b0f] text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <div role="group" aria-label="Booked on" className="flex items-center gap-0.5 rounded-[7px] border border-slate-300 bg-white p-0.5 shadow-xs">
        <span className="flex items-center gap-1 px-1.5 text-[10.5px] font-bold uppercase tracking-wide text-[#2f6b0f]">
          <CalendarDays className="h-3.5 w-3.5" /> Booked
        </span>
        <button type="button" onClick={() => { setShowCustom(false); set('', ''); }} aria-pressed={!from && !to} className={chip(!from && !to && !showCustom)}>All</button>
        {PRESETS.map((p) => (
          <button key={p.value} type="button" onClick={() => { setShowCustom(false); set(...presetRange(p.value)); }} aria-pressed={active === p.value} className={chip(active === p.value && !showCustom)}>
            {p.label}
          </button>
        ))}
        <button type="button" onClick={() => setShowCustom((v) => !v)} aria-pressed={showCustom || custom} className={chip(showCustom || custom)}>Custom</button>
      </div>
      {(showCustom || custom) && (
        <div className={`flex h-8 items-center gap-1 rounded-[7px] border bg-white px-2 shadow-xs ${!from || !to || from <= to ? 'border-slate-300' : 'border-red-400'}`}>
          <input type="date" value={from} max={to || undefined} onChange={(e) => set(e.target.value, to)} aria-label="Booked from" className="w-27 bg-transparent text-[11px] font-semibold text-gray-800 outline-none" />
          <span className="text-[10px] font-bold text-gray-400">to</span>
          <input type="date" value={to} min={from || undefined} onChange={(e) => set(from, e.target.value)} aria-label="Booked to" className="w-27 bg-transparent text-[11px] font-semibold text-gray-800 outline-none" />
          {(from || to) && (
            <button type="button" onClick={() => set('', '')} aria-label="Clear dates" className="rounded-full p-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700">
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
