'use client';

import { Globe, Headset, Layers, PhoneIncoming, Smartphone, type LucideIcon } from 'lucide-react';

export type Channel = 'WEBSITE' | 'MOBILE_APP' | 'CRM';

// Same colours as the Source column: Website teal-blue, Mobile App magenta, Office orange.
const CHANNELS: { value: Channel; label: string; icon: LucideIcon; dot: string }[] = [
  { value: 'WEBSITE', label: 'Website', icon: Globe, dot: 'bg-[#0e7490]' },
  { value: 'MOBILE_APP', label: 'Mobile App', icon: Smartphone, dot: 'bg-[#a21caf]' },
  { value: 'CRM', label: 'Office', icon: Headset, dot: 'bg-[#c2410c]' },
];

export const channelLabel = (value: Channel | '') => CHANNELS.find((c) => c.value === value)?.label;
export const isChannel = (value: string | null): value is Channel => CHANNELS.some((c) => c.value === value);

/**
 * "Call From" on the dark bar of All Customer List and All Bookings: how the
 * customer reached us (Website, Mobile App or the Office), with counts, as one
 * segmented control beside the brand tabs.
 */
export function ChannelFilter({ value, onChange, counts }: {
  value: Channel | '';
  onChange: (next: Channel | '') => void;
  counts?: Partial<Record<'ALL' | Channel, number>>;
}) {
  const badge = (n: number | undefined, on: boolean) =>
    n === undefined ? null : (
      <span className={`min-w-[18px] rounded-full px-1.5 py-px text-center text-[9.5px] font-extrabold leading-[14px] ${on ? 'bg-[#13240a] text-white' : 'bg-white/15 text-slate-100'}`}>
        {n.toLocaleString('en-IN')}
      </span>
    );
  const button = (key: string, label: string, icon: LucideIcon, dot: string, on: boolean, n: number | undefined, next: Channel | '') => {
    const Icon = icon;
    return (
      <button
        key={key}
        type="button"
        onClick={() => onChange(next)}
        aria-pressed={on}
        className={`flex h-full items-center gap-1.5 rounded-[3px] px-2.5 text-[11px] font-bold transition-all ${
          on ? 'bg-white text-[#13240a] shadow-sm' : 'text-slate-200 hover:bg-white/10 hover:text-white'
        }`}
      >
        <span className={`grid h-4 w-4 place-items-center rounded-full text-white ${dot}`}><Icon className="h-2.5 w-2.5" strokeWidth={2.5} /></span>
        {label}
        {badge(n, on)}
      </button>
    );
  };
  return (
    <div role="group" aria-label="Call from" className="flex h-8 items-center gap-0.5 rounded-[4px] border border-white/15 bg-black/25 p-0.5">
      <span className="flex h-full items-center gap-1 rounded-[3px] bg-white/10 px-2 text-[10px] font-extrabold uppercase tracking-wider text-[#c5e88a]">
        <PhoneIncoming className="h-3 w-3" /> Call From
      </span>
      {button('all', 'All', Layers, 'bg-[#3e8914]', value === '', counts?.ALL, '')}
      {CHANNELS.map((c) => button(c.value, c.label, c.icon, c.dot, value === c.value, counts?.[c.value], value === c.value ? '' : c.value))}
    </div>
  );
}
