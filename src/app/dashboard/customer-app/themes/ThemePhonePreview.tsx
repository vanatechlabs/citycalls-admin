'use client';

import type { StoreEffect, ThemeColors } from '@/lib/hooks/useStorefront';

// A small, faithful sketch of the customer app storefront so the admin sees
// what a theme will look like before it goes live.
interface Props {
  header: string[];
  colors: ThemeColors;
  eyebrow?: string;
  effects: StoreEffect[];
  headline?: string;
}

function greeting(text?: string) {
  if (!text) return '';
  const now = new Date();
  return text.replace('{year}', String(now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear()));
}

// Deterministic positions so the preview does not jump on every keystroke.
const DOTS = Array.from({ length: 26 }, (_, i) => ({ left: (i * 37) % 100, top: (i * 53) % 100, size: 2 + (i % 3) }));
const CONFETTI = ['#F7C948', '#FF5C8A', '#5CD3FF', '#8BD450', '#B983FF'];
const BULBS = ['#FF4D4D', '#FFD84D', '#4DFF88', '#4DB8FF', '#FF8AE0'];

export default function ThemePhonePreview({ header, colors, eyebrow, effects, headline = 'Experts at your door' }: Props) {
  const gradient = header.length > 1 ? `linear-gradient(180deg, ${header.join(', ')})` : header[0] ?? '#0B0B0B';
  const has = (effect: StoreEffect) => effects.includes(effect);
  return (
    <div className="mx-auto w-[260px] rounded-[34px] border-[6px] border-[#111] bg-[#111] shadow-2xl">
      <div className="relative h-[520px] overflow-hidden rounded-[28px]" style={{ background: colors.page }}>
        {/* Header */}
        <div className="relative overflow-hidden px-4 pb-4 pt-3" style={{ background: gradient, color: colors.onHeader }}>
          {(has('snow') || has('stars') || has('sparkles')) && DOTS.map((dot, i) => (
            <span
              key={i}
              className="pointer-events-none absolute rounded-full"
              style={{
                left: `${dot.left}%`, top: `${dot.top}%`, width: dot.size, height: dot.size,
                background: has('sparkles') && i % 2 ? '#F4C553' : '#FFFFFF',
                opacity: has('snow') ? 0.85 : 0.6,
              }}
            />
          ))}
          {has('confetti') && DOTS.slice(0, 16).map((dot, i) => (
            <span key={`c${i}`} className="pointer-events-none absolute" style={{ left: `${dot.left}%`, top: `${(dot.top * 0.8) % 100}%`, width: 5, height: 3, background: CONFETTI[i % CONFETTI.length], transform: `rotate(${i * 29}deg)` }} />
          ))}
          <div className="flex items-center justify-between text-[9px] font-semibold opacity-80">
            <span>9:41</span><span>●●● ▮</span>
          </div>
          {eyebrow && <div className="relative mt-2 text-[10px] font-bold uppercase tracking-[0.14em]" style={{ color: colors.accent }}>{greeting(eyebrow)}</div>}
          <div className="relative mt-1 text-[19px] font-extrabold leading-tight">{headline}</div>
          <div className="relative mt-1.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold" style={{ background: colors.tag, color: colors.onTag }}>
            ✓ Verified pros
          </div>
          <div className="relative mt-2 text-[10px] opacity-85">Home · Sector 62, Noida ▾</div>
          <div className="relative mt-3 flex h-8 items-center gap-2 rounded-xl bg-white px-3 text-[10px] text-gray-500 shadow">
            <span>🔍</span> Search for &quot;AC service&quot;
          </div>
          <div className="relative mt-3 flex gap-1.5 text-[10px] font-bold">
            {['All', 'ClapPro', 'HiGlow', 'AC'].map((tab, i) => (
              <span key={tab} className="rounded-full px-2.5 py-1" style={i === 0 ? { background: colors.accent, color: colors.onAccent } : { background: colors.surface, color: colors.onSurface }}>{tab}</span>
            ))}
          </div>
          {has('fairyLights') && (
            <div className="absolute inset-x-0 top-0 flex justify-between px-2">
              {Array.from({ length: 12 }, (_, i) => <span key={i} className="mt-[3px] h-[6px] w-[6px] rounded-full shadow" style={{ background: BULBS[i % BULBS.length], boxShadow: `0 0 6px ${BULBS[i % BULBS.length]}` }} />)}
            </div>
          )}
        </div>
        {has('tricolor') && (
          <div className="flex h-[10px]">
            <div className="flex-1 bg-[#FF9933]" /><div className="flex flex-1 items-center justify-center bg-white"><span className="h-[7px] w-[7px] rounded-full border border-[#0B2F6B]" /></div><div className="flex-1 bg-[#138808]" />
          </div>
        )}

        {/* Panel */}
        <div className="mx-3 mt-3 rounded-2xl border-2 p-2.5" style={{ background: colors.panel, borderColor: colors.panelBorder }}>
          <div className="text-[12px] font-extrabold" style={{ color: colors.panelTitle }}>Handpicked for you</div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {[['AC Service', '₹499', '₹699'], ['Deep Cleaning', '₹1,199', '₹1,499']].map(([name, price, mrp]) => (
              <div key={name} className="rounded-xl bg-white p-2 shadow-sm">
                <div className="h-12 rounded-lg bg-gradient-to-br from-gray-100 to-gray-200" />
                <div className="mt-1.5 text-[10px] font-bold text-gray-900">{name}</div>
                <div className="mt-0.5 flex items-center gap-1 text-[9px]">
                  <span className="rounded bg-[#FFE45C] px-1 font-extrabold text-gray-900">{price}</span>
                  <span className="text-gray-400 line-through">{mrp}</span>
                </div>
                <div className="mt-1.5 rounded-md py-1 text-center text-[9px] font-extrabold" style={{ background: colors.accent, color: colors.onAccent }}>BOOK</div>
              </div>
            ))}
          </div>
        </div>

        {/* Page */}
        <div className="mx-3 mt-3 text-[12px] font-extrabold text-gray-900">Top picks</div>
        <div className="mx-3 mt-2 flex gap-2">
          {['Cleaning', 'Pest', 'Salon', 'Plumber'].map((name) => (
            <div key={name} className="flex flex-1 flex-col items-center gap-1">
              <div className="h-10 w-10 rounded-xl" style={{ background: colors.panel, border: `1px solid ${colors.panelBorder}` }} />
              <span className="text-[8px] font-semibold text-gray-700">{name}</span>
            </div>
          ))}
        </div>
        <div className="absolute inset-x-3 bottom-3 flex h-11 items-center justify-around rounded-full bg-white text-[9px] font-bold text-gray-600 shadow-lg">
          <span style={{ color: colors.accent === '#FFFFFF' ? '#111' : undefined }}>Home</span><span>Bookings</span><span>Categories</span><span>Profile</span>
        </div>
      </div>
    </div>
  );
}
