'use client';

import { useState } from 'react';

import { useBeautyMode } from '@/lib/hooks/useBeautyMode';
import type { AdminEffects } from '@/lib/hooks/useSidebarEffects';
import SidebarSnow, { NewYearBanner } from '@/components/layout/SidebarSnow';

// Settings → Sidebar Effects: the sidebar in small, as it will look (as in the
// Moksha admin) — the same logo, banner, snow and fireworks with the numbers as
// they are on the page now (before saving), in the dark (Black theme) or white
// sidebar, buttons that send the rockets or sky shots up at once, and what each
// word means.

const WORDS: { icon: string; word: string; text: string }[] = [
  { icon: '🚀', word: 'Rocket', text: 'One firework: rises from the foot of the menu on a zig-zag and bursts high into sparks.' },
  { icon: '💥', word: 'Burst size', text: "How many sparks in a rocket's burst — 100% a full bloom, 20% a small pop." },
  { icon: '🎆', word: 'Sky shot', text: 'A cake firing small shells one after another, fanned left to right.' },
  { icon: '✨', word: 'Shells', text: 'The small shots in one sky shot — each rises a little and bursts small.' },
  { icon: '⛄', word: 'Snowball', text: 'Thrown at the sidebar from a side — it splats, slides down and melts.' },
];

export function SidebarEffectsPreview({ effects }: { effects: AdminEffects }) {
  const { theme } = useBeautyMode();
  const [dark, setDark] = useState(theme === 'black');
  const [fire, setFire] = useState({ rocket: 0, skyshot: 0 });
  // (the preview plays them whatever the date; the sidebar keeps to "Only in the New Year's days")
  const fx = { ...effects, onlyNewYearDays: false };
  const nothing = !fx.snow && !fx.snowballs && !fx.rockets && !fx.skyshots;
  const btn = 'flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md border text-[11px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-40';

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[12px] font-semibold text-gray-800">Live preview</p>
          <p className="text-[10.5px] text-gray-500">The sidebar in small — it changes as you change the numbers. Save to show it to everyone.</p>
        </div>
        <div role="group" aria-label="Preview sidebar" className="flex shrink-0 rounded-full bg-gray-100 p-0.5 text-[10px] font-semibold">
          {[['Dark', true], ['White', false]].map(([label, value]) => (
            <button
              key={String(label)}
              type="button"
              aria-pressed={dark === value}
              onClick={() => setDark(value as boolean)}
              className={`rounded-full px-2 py-0.5 transition ${dark === value ? 'bg-white text-gray-800 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* the sidebar, small */}
      <div
        className={`relative mx-auto h-[460px] w-[240px] overflow-hidden rounded-[14px] shadow-[0_16px_36px_-18px_rgba(3,10,12,0.75)] ring-1 ${
          dark ? 'bg-[#030a0c] ring-black/10' : 'bg-white ring-[#8cc63f]/50'
        }`}
      >
        <SidebarSnow effects={fx} fire={fire} light={!dark} />
        <div className={`relative z-10 flex h-12 items-center px-4 ${dark ? 'border-b border-white/10 bg-gradient-to-r from-[#030a0c] to-[#6ebe26]/10' : 'border-b border-[#3e8914]/30 bg-gradient-to-r from-white to-[#3e8914]/5'}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={dark ? '/logo.png' : '/logo-dark.png'} alt="" className="h-6 w-auto" />
        </div>
        <div className="relative z-10 flex justify-center pt-1 pb-1.5 empty:hidden">
          <NewYearBanner effects={fx} />
        </div>
        {/* (the menu, faint) */}
        <div className="relative z-10 space-y-[11px] px-4 pt-2">
          {[72, 58, 84, 64, 50, 76, 60].map((w, i) => (
            <div key={i} className="flex items-center gap-[9px]">
              <span className={`h-[13px] w-[13px] rounded-[4px] ${dark ? 'bg-white/15' : 'bg-[#3e8914]/15'}`} />
              <span className={`h-[7px] rounded-full ${dark ? 'bg-white/[0.13]' : 'bg-black/[0.08]'}`} style={{ width: `${w}%` }} />
            </div>
          ))}
        </div>
        <div className={`absolute inset-x-[10px] bottom-[10px] z-10 grid h-[44px] place-items-center rounded-[10px] text-[10px] font-semibold ring-1 ${dark ? 'bg-white/[0.08] text-white/55 ring-white/10' : 'bg-red-50 text-red-500/80 ring-red-100'}`}>
          Logout
        </div>
        {nothing && (
          <div className={`absolute inset-x-0 top-[46%] z-20 text-center text-[11px] font-semibold ${dark ? 'text-white/70' : 'text-gray-500'}`}>Everything is off</div>
        )}
      </div>

      <div className="mx-auto flex w-[240px] gap-2">
        <button
          type="button"
          disabled={!fx.rockets}
          onClick={() => setFire((f) => ({ ...f, rocket: f.rocket + 1 }))}
          className={`${btn} border-[#bfdbfe] bg-[#eff6ff] text-[#1d4ed8] hover:bg-[#dbeafe]`}
        >
          🚀 Rockets now
        </button>
        <button
          type="button"
          disabled={!fx.skyshots}
          onClick={() => setFire((f) => ({ ...f, skyshot: f.skyshot + 1 }))}
          className={`${btn} border-[#fed7aa] bg-[#fff7ed] text-[#c2410c] hover:bg-[#ffedd5]`}
        >
          🎆 Sky shots now
        </button>
      </div>

      {/* what the words mean */}
      <ul className="space-y-1.5 rounded-lg border border-gray-200 bg-gray-50 p-2.5">
        {WORDS.map((w) => (
          <li key={w.word} className="flex gap-[7px] text-[10.5px] leading-snug text-gray-600">
            <span className="shrink-0">{w.icon}</span>
            <span>
              <b className="text-gray-800">{w.word}:</b> {w.text}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
