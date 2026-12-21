'use client';

import type { StoreEffect, ThemeColors } from '@/lib/hooks/useStorefront';

// A small, faithful sketch of the customer app storefront so the admin sees
// what a theme will look like before it goes live. Effects are drawn as still
// shapes here; the app animates them (customer-mobile festive_effects.dart).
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
const PETALS = ['#FF8F00', '#FFC107', '#F4511E', '#EC407A', '#FFE082'];
const KITES = ['#E8452C', '#FFC83D', '#7C4DFF', '#00BFA5', '#FF4081'];
const BURSTS = [
  { left: 22, top: 22, color: '#FFD54F' },
  { left: 72, top: 14, color: '#FF5252' },
  { left: 55, top: 42, color: '#40C4FF' },
];
const BALLOONS = ['#FF5252', '#FFD740', '#40C4FF', '#69F0AE', '#E040FB'];
const LANTERNS = ['#FFB300', '#E53935', '#FF7043', '#FDD835', '#D81B60'];
const GULAL = ['#FF4081', '#FFEB3B', '#00E676', '#40C4FF', '#E040FB'];

export default function ThemePhonePreview({ header, colors, eyebrow, effects, headline = 'Experts at your door' }: Props) {
  const gradient = header.length > 1 ? `linear-gradient(180deg, ${header.join(', ')})` : header[0] ?? '#0B0B0B';
  const has = (effect: StoreEffect) => effects.includes(effect);
  return (
    <div className="mx-auto w-65 rounded-[34px] border-[6px] border-[#111] bg-[#111] shadow-2xl">
      <div className="relative h-130 overflow-hidden rounded-[28px]" style={{ background: colors.page }}>
        {/* Header */}
        <div className="relative overflow-hidden px-4 pb-4 pt-3" style={{ background: gradient, color: colors.onHeader }}>
          {has('gulal') && GULAL.map((color, i) => (
            <span key={`g${i}`} className="pointer-events-none absolute rounded-full blur-md"
              style={{ left: `${(i * 23 + 6) % 90}%`, top: `${(i * 41 + 10) % 80}%`, width: 34, height: 34, background: color, opacity: 0.45 }} />
          ))}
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
          {has('petals') && DOTS.slice(4, 20).map((dot, i) => (
            <span key={`p${i}`} className="pointer-events-none absolute rounded-[60%_0_60%_0]"
              style={{ left: `${(dot.left + 7) % 100}%`, top: `${(dot.top + 11) % 100}%`, width: 6, height: 6, background: PETALS[i % PETALS.length], transform: `rotate(${i * 47}deg)`, opacity: 0.9 }} />
          ))}
          {has('kites') && KITES.slice(0, 4).map((color, i) => (
            <span key={`k${i}`} className="pointer-events-none absolute"
              style={{ left: `${12 + i * 22}%`, top: `${10 + ((i * 17) % 40)}%`, width: 11, height: 11, background: color, transform: 'rotate(45deg)', boxShadow: '0 0 0 1px rgba(255,255,255,0.4) inset' }} />
          ))}
          {has('fireworks') && BURSTS.map((burst, b) => Array.from({ length: 10 }, (_, i) => {
            const a = (i / 10) * Math.PI * 2;
            return (
              <span key={`f${b}-${i}`} className="pointer-events-none absolute rounded-full"
                style={{ left: `calc(${burst.left}% + ${Math.cos(a) * 13}px)`, top: `calc(${burst.top}% + ${Math.sin(a) * 13}px)`, width: 3, height: 3, background: burst.color, boxShadow: `0 0 4px ${burst.color}` }} />
            );
          }))}
          {has('balloons') && BALLOONS.slice(0, 4).map((color, i) => (
            <span key={`b${i}`} className="pointer-events-none absolute rounded-[50%_50%_50%_50%/45%_45%_55%_55%]"
              style={{ left: `${8 + i * 25}%`, top: `${30 + ((i * 23) % 45)}%`, width: 12, height: 15, background: color, opacity: 0.9 }} />
          ))}
          {has('hearts') && DOTS.slice(2, 12).map((dot, i) => (
            <span key={`h${i}`} className="pointer-events-none absolute text-[11px] leading-none"
              style={{ left: `${dot.left}%`, top: `${(dot.top + 20) % 100}%`, color: i % 3 ? '#FF4081' : '#FFFFFF', opacity: 0.85 }}>♥</span>
          ))}
          {has('lanterns') && LANTERNS.map((color, i) => (
            <span key={`l${i}`} className="pointer-events-none absolute top-0 flex flex-col items-center" style={{ left: `${6 + i * 21}%` }}>
              <span className="w-px bg-white/50" style={{ height: 6 + ((i * 7) % 16) }} />
              <span className="rounded-[45%] border-y-2 border-[#F4C553]" style={{ width: 10, height: 13, background: color, boxShadow: `0 0 8px ${color}` }} />
            </span>
          ))}
          {has('crescent') && (
            <span className="pointer-events-none absolute right-6 top-8 h-5 w-5 rounded-full" style={{ boxShadow: '5px -3px 0 0 #FFE9A8', filter: 'drop-shadow(0 0 6px rgba(255,233,168,0.6))' }} />
          )}
          <div className="flex items-center justify-between text-[9px] font-semibold opacity-80">
            <span>9:41</span><span>●●● ▮</span>
          </div>
          {eyebrow && <div className="relative mt-2 text-[10px] font-bold uppercase tracking-[0.14em]" style={{ color: colors.accent }}>{greeting(eyebrow)}</div>}
          <div className="relative mt-1 text-[19px] font-extrabold leading-tight">{headline}</div>
          <div className="relative mt-2 text-[10px] opacity-85">Home · Sector 62, Noida ▾</div>
          <div className="relative mt-3 flex h-8 items-center gap-2 rounded-xl bg-white px-3 text-[10px] text-gray-500 shadow">
            <span>🔍</span> Search for &quot;AC service&quot;
          </div>
          <div className="relative mt-3 flex gap-1.5 text-[10px] font-bold">
            {['All', 'ClapPro', 'HiGlow', 'AC'].map((tab, i) => (
              <span key={tab} className="rounded-full px-2.5 py-1" style={i === 0 ? { background: colors.accent, color: colors.onAccent } : { background: colors.surface, color: colors.onSurface }}>{tab}</span>
            ))}
          </div>
          {/* Strip effects sit under the header blocks, as in the app. */}
          {has('fairyLights') && (
            <div className="relative mt-3 flex justify-between px-1">
              {Array.from({ length: 12 }, (_, i) => <span key={i} className="h-1.5 w-1.5 rounded-full" style={{ background: BULBS[i % BULBS.length], boxShadow: `0 0 6px ${BULBS[i % BULBS.length]}`, marginTop: Math.abs(5.5 - i) % 4 }} />)}
            </div>
          )}
          {has('garland') && (
            <div className="relative mt-3 flex justify-between">
              {Array.from({ length: 22 }, (_, i) => <span key={i} className="h-1.75 w-1.75 rounded-full" style={{ background: i % 3 === 1 ? '#FFC107' : '#FF8F00', marginTop: Math.round(Math.sin((i / 21) * Math.PI * 3) ** 2 * 6) }} />)}
            </div>
          )}
          {has('diyas') && (
            <div className="relative mt-3 flex justify-around">
              {Array.from({ length: 6 }, (_, i) => (
                <span key={i} className="flex flex-col items-center">
                  <span className="h-2 w-1.25 rounded-[50%_50%_50%_50%/60%_60%_40%_40%] bg-[#FFA000]" style={{ boxShadow: '0 0 6px #FFB300' }} />
                  <span className="h-1.5 w-3.5 rounded-b-full bg-[#C0561E]" style={{ borderTop: '1px solid #F4B942' }} />
                </span>
              ))}
            </div>
          )}
        </div>
        {has('tricolor') && (
          <div className="flex h-2.5">
            <div className="flex-1 bg-[#FF9933]" /><div className="flex flex-1 items-center justify-center bg-white"><span className="h-1.75 w-1.75 rounded-full border border-[#0B2F6B]" /></div><div className="flex-1 bg-[#138808]" />
          </div>
        )}

        {/* Panel */}
        <div className="mx-3 mt-3 rounded-2xl border-2 p-2.5" style={{ background: colors.panel, borderColor: colors.panelBorder }}>
          <div className="text-[12px] font-extrabold" style={{ color: colors.panelTitle }}>Handpicked for you</div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {[['AC Service', '₹499', '₹699'], ['Deep Cleaning', '₹1,199', '₹1,499']].map(([name, price, mrp]) => (
              <div key={name} className="rounded-xl bg-white p-2 shadow-sm">
                <div className="h-12 rounded-lg bg-linear-to-br from-gray-100 to-gray-200" />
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
