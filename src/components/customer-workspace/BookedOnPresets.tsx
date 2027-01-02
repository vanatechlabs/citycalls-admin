'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { CalendarDays, Check, ChevronDown, X } from 'lucide-react';

// All Bookings' header: bookings made Today / Yesterday / This Week / This
// Month, or between two days (Custom). One small button with a menu, so the
// heading stays on one line. Writes the list's own "from" / "to" (the Booked
// filter below follows it).
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const short = (day: string) => new Date(`${day}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });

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
  const active = PRESETS.find((p) => { const [f, t] = presetRange(p.value); return f === from && t === to; });
  const custom = !active && !!(from || to);
  const [open, setOpen] = useState(false);
  const [showCustom, setShowCustom] = useState(custom);
  const box = useRef<HTMLDivElement>(null);

  // Click outside or Esc closes the menu.
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, [open]);

  const set = (nextFrom: string, nextTo: string) => {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of [['from', nextFrom], ['to', nextTo]] as const) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    next.delete('page');
    router.replace(`${pathname}${next.toString() ? `?${next}` : ''}`, { scroll: false });
  };
  const choose = (range: [string, string]) => { setShowCustom(false); setOpen(false); set(...range); };

  const label = active?.label ?? (custom ? `${from ? short(from) : '…'} – ${to ? short(to) : '…'}` : 'All');
  const item = (on: boolean) =>
    `flex w-full items-center justify-between gap-3 rounded-[5px] px-2.5 py-1.5 text-left text-[12px] font-semibold transition-colors ${on ? 'bg-[#eef6e8] text-[#2f6b0f]' : 'text-slate-700 hover:bg-slate-100'}`;

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`flex h-[34px] items-center gap-1.5 whitespace-nowrap rounded-[6px] border px-2.5 text-xs font-bold shadow-xs transition-colors ${from || to ? 'border-[#2f6b0f] bg-[#eef6e8] text-[#2f6b0f]' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`}
      >
        <CalendarDays className="h-3.5 w-3.5 text-[#2f6b0f]" />
        <span className="text-[10.5px] uppercase tracking-wide text-[#2f6b0f]">Booked:</span> {label}
        <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {(from || to) && !open && (
        <button type="button" onClick={() => choose(['', ''])} aria-label="Clear booked dates" title="Clear" className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#2f6b0f] text-white shadow hover:bg-[#1f3d17]">
          <X className="h-2.5 w-2.5" />
        </button>
      )}
      {open && (
        <div role="menu" className="absolute right-0 top-[calc(100%+4px)] z-40 w-56 rounded-[8px] border border-slate-200 bg-white p-1.5 shadow-lg">
          <button type="button" role="menuitemradio" aria-checked={!from && !to} onClick={() => choose(['', ''])} className={item(!from && !to && !showCustom)}>
            All {!from && !to && !showCustom && <Check className="h-3.5 w-3.5" />}
          </button>
          {PRESETS.map((p) => {
            const on = active?.value === p.value && !showCustom;
            return (
              <button key={p.value} type="button" role="menuitemradio" aria-checked={on} onClick={() => choose(presetRange(p.value))} className={item(on)}>
                {p.label} {on && <Check className="h-3.5 w-3.5" />}
              </button>
            );
          })}
          <button type="button" role="menuitemradio" aria-checked={showCustom || custom} onClick={() => setShowCustom(true)} className={item(showCustom || custom)}>
            Custom {(showCustom || custom) && <Check className="h-3.5 w-3.5" />}
          </button>
          {(showCustom || custom) && (
            <div className={`mt-1 space-y-1.5 rounded-[6px] border p-2 ${!from || !to || from <= to ? 'border-slate-200' : 'border-red-400'}`}>
              <label className="flex items-center justify-between gap-2 text-[10.5px] font-bold uppercase text-slate-500">
                From
                <input type="date" value={from} max={to || undefined} onChange={(e) => set(e.target.value, to)} className="w-32 rounded-[4px] border border-slate-300 px-1.5 py-1 text-[11.5px] font-semibold normal-case text-gray-800 outline-none focus:border-[#2f6b0f]" />
              </label>
              <label className="flex items-center justify-between gap-2 text-[10.5px] font-bold uppercase text-slate-500">
                To
                <input type="date" value={to} min={from || undefined} onChange={(e) => set(from, e.target.value)} className="w-32 rounded-[4px] border border-slate-300 px-1.5 py-1 text-[11.5px] font-semibold normal-case text-gray-800 outline-none focus:border-[#2f6b0f]" />
              </label>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
