'use client';

import { memo, useMemo, type CSSProperties, type ReactNode } from 'react';
import {
  BadgeCheck, BatteryFull, Bell, ChevronRight, Clock, Headphones, House, LayoutGrid, Mic, ReceiptText, Search, Signal,
  Snowflake, Tag, UserRound, Wifi, Wrench,
} from 'lucide-react';

import type { StoreEffect, ThemeColors, ThemeItem, ThemeItemSpot } from '@/lib/hooks/useStorefront';
import { resolveMediaUrl } from '@/lib/registrations/format';
import { BUILT_IN_HEADLINE, type CategoryLayout, DEFAULT_CATEGORY_LAYOUT, type HomeText, type HomeTextPlace } from '@/lib/storefrontHomeText';
import { gradeFilter, sceneYear, type ThemeGraphics, withGraphicsDefaults } from '@/lib/themeScene/graphics';
import AppCategoryGrid, { type CategoryTile } from '@/components/customer-app/AppCategoryGrid';
import type { BrandLooks } from '@/lib/storefrontBrands';
import StyledLine from '@/components/customer-app/StyledLine';
import ThemeScene3D from '@/components/theme-scene/ThemeScene3D';
import css from './ThemePhonePreview.module.css';

// The customer app's home page as the admin's theme will make it look: same
// sizes, order and motions as the app (customer-mobile lib/storefront), drawn
// at a real phone's width and scaled down. The page inside scrolls.
interface Props {
  header: string[];
  colors: ThemeColors;
  eyebrow?: string;
  effects: StoreEffect[];
  items?: ThemeItem[];
  /** The preset the theme starts from; picks its 3D scene. */
  base?: string;
  graphics?: ThemeGraphics;
  /** When the theme ends: a New Year scene shows the year that starts then. */
  endsAt?: string;
  /** The styled words at the top; without them the app's own line shows. */
  homeText?: HomeText;
  /** The live category list; without it a few sample tiles show. */
  categories?: CategoryTile[];
  categoryLayout?: CategoryLayout;
  /** Colours and words of the ClapPro and HiGlow cards in that list. */
  brands?: BrandLooks;
  /** The list stands in place of the five fixed tiles, as on the app's All tab. */
  categoriesFirst?: boolean;
  /** Drawn where the app has "Featured this week", under the seasonal panel. */
  children?: ReactNode;
}

const SCREEN = { width: 390, height: 844 };
const FRAME = 7;
const PHONE_WIDTH = 260;
const SCALE = (PHONE_WIDTH - FRAME * 2) / SCREEN.width;

function greeting(text?: string) {
  if (!text) return '';
  const now = new Date();
  return text.replace('{year}', String(now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear()));
}

// Fixed positions, so the decorations don't jump on every keystroke.
const DOTS = Array.from({ length: 30 }, (_, i) => ({ left: (i * 37 + 5) % 100, top: (i * 53) % 100, size: 3 + (i % 4), time: 6 + (i % 5) * 1.6, delay: -((i * 1.7) % 12) }));
const CONFETTI = ['#F7C948', '#FF5C8A', '#5CD3FF', '#8BD450', '#B983FF'];
const BULBS = ['#FF4D4D', '#FFD84D', '#4DFF88', '#4DB8FF', '#FF8AE0'];
const PETALS = ['#FF8F00', '#FFC107', '#F4511E', '#EC407A', '#FFE082'];
const KITES = ['#E8452C', '#FFC83D', '#7C4DFF', '#00BFA5'];
const BURSTS = [
  { left: 20, top: 16, color: '#FFD54F' },
  { left: 74, top: 10, color: '#FF5252' },
  { left: 54, top: 38, color: '#40C4FF' },
];
const BALLOONS = ['#FF5252', '#FFD740', '#40C4FF', '#69F0AE', '#E040FB'];
const LANTERNS = ['#FFB300', '#E53935', '#FF7043', '#FDD835', '#D81B60'];
const GULAL = ['#FF4081', '#FFEB3B', '#00E676', '#40C4FF', '#E040FB'];
const TILES = [
  { title: 'AC Service', price: '₹299', photo: 'ac' },
  { title: 'Beauty at Home', chip: 'HiGlow', photo: 'salon' },
  { title: 'Appliance Repair', price: '₹249', photo: 'appliance' },
  { title: 'Home Cleaning', price: '₹449', photo: 'kitchen' },
];
const SERVICES = [
  { name: 'AC Service (Split / Window)', price: '₹499', mrp: '₹799', off: 38, photo: 'ac' },
  { name: 'Chimney Deep Cleaning', price: '₹999', mrp: '₹1,499', off: 33, photo: 'kitchen' },
  { name: 'Haircut & Styling', price: '₹399', mrp: '₹599', off: 33, photo: 'salon' },
];
const NAV = [
  { label: 'Home', icon: House },
  { label: 'Bookings', icon: ReceiptText },
  { label: 'Categories', icon: LayoutGrid },
  { label: 'Profile', icon: UserRound },
];
const photo = (name: string): CSSProperties => ({ backgroundImage: `url(/app-preview/${name}.webp)`, backgroundSize: 'cover', backgroundPosition: 'center' });

function ThemePhonePreview({ header, colors, eyebrow, effects, items = [], base = 'classic', graphics: saved, endsAt, homeText, categories, categoryLayout = DEFAULT_CATEGORY_LAYOUT, brands, categoriesFirst = false, children }: Props) {
  const top = header[0] ?? '#0B0B0B';
  const bottom = header[header.length - 1] ?? top;
  const liveList = categoriesFirst && categories?.length ? categories : null;
  const has = (effect: StoreEffect) => effects.includes(effect);
  const graphics = useMemo(() => withGraphicsDefaults(saved), [saved]);
  const graded: CSSProperties = { filter: gradeFilter(graphics) };
  const scene = graphics.enabled && <ThemeScene3D graphics={graphics} base={base} header={header} accent={colors.accent} tag={colors.tag} year={endsAt ? sceneYear(new Date(endsAt)) : undefined} className="h-42" />;

  const words = (place: HomeTextPlace, className: string) => homeText?.placement === place && (homeText.headline.visible || homeText.supporting.visible) && (
    <div className={`relative space-y-1 ${className}`}>
      <StyledLine line={homeText.headline} />
      <StyledLine line={homeText.supporting} lines={2} />
    </div>
  );

  return (
    <div className="relative mx-auto" style={{ width: PHONE_WIDTH }} role="img" aria-label="Preview of the app's home page">
      <span className={css.key} style={{ left: -2, top: 96, height: 26 }} />
      <span className={css.key} style={{ left: -2, top: 136, height: 42 }} />
      <span className={css.key} style={{ right: -2, top: 118, height: 58, transform: 'scaleX(-1)' }} />
      <div className={css.phone}>
        <div className="relative overflow-hidden rounded-[33px] bg-black" style={{ height: SCREEN.height * SCALE }}>
          <div className="absolute left-0 top-0 origin-top-left" style={{ ...SCREEN, transform: `scale(${SCALE})`, background: colors.page, fontFamily: 'Roboto, "Segoe UI", system-ui, sans-serif' }}>
            <StatusBar background={top} color={colors.onHeader} />

            <div data-phone-page className={`${css.scroll} absolute inset-x-0 bottom-0 top-9`} style={{ paddingBottom: 90 }}>
              {/* Greeting, headline and address */}
              <div className="relative overflow-hidden" style={{ background: top, color: colors.onHeader }}>
                <Decorations has={has} accent={colors.accent} height={110} />
                <Items items={items} spot="header" />
                <div className="relative flex items-start gap-2 pb-2.5 pl-4 pr-3 pt-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="text-[13.5px] font-extrabold" style={{ color: eyebrow ? colors.accent : colors.onHeader }}>{greeting(eyebrow) || 'CityCalls'}</div>
                    {homeText
                      ? words('aboveSearch', 'mt-0.5')
                      : <div className="mt-0.5 truncate text-[25px] font-black leading-[1.15] tracking-[-0.6px]">{BUILT_IN_HEADLINE}</div>}
                    <div className="mt-1.5 truncate text-[13.5px] font-semibold"><b className="font-black">HOME</b> - Block L, 3rd floor, Gurugram ▾</div>
                  </div>
                  <span className="relative flex h-10.5 w-10.5 items-center justify-center rounded-full" style={{ background: 'color-mix(in srgb, currentColor 12%, transparent)' }}>
                    <Bell className="h-5 w-5" /><span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-[#EF4444]" />
                  </span>
                  <span className="flex h-10.5 w-10.5 items-center justify-center rounded-full border-2 bg-[#14532D] text-[17px] font-bold text-white" style={{ borderColor: colors.onHeader }}>A</span>
                </div>
              </div>

              {/* Search and tabs stay at the top while the page scrolls */}
              <div className="sticky top-0 z-10 px-4 pt-1.5" style={{ background: top, color: colors.onHeader }}>
                <div className="flex h-12.5 items-center gap-2.5 rounded-[14px] bg-white px-3.5 text-[14.5px] font-medium text-[#6B6B6B]">
                  <Search className="h-5.5 w-5.5 text-[#1F1F1F]" /><span className="flex-1">Search &quot;AC repair&quot;</span>
                  <span className="h-6 w-px bg-[#E5E5E5]" /><Mic className="h-5 w-5 text-[#1F1F1F]" />
                </div>
                <div className="-mx-4 mt-2 flex overflow-hidden px-1.5">
                  <TabItem label="All" selected><LayoutGrid className="h-6 w-6" fill="currentColor" /></TabItem>
                  <TabItem label="House help" badge="NEW"><Logo name="ClapPro" /></TabItem>
                  <TabItem label="Beauty & salon"><Logo name="HiGlow" /></TabItem>
                  <TabItem label="AC Service"><Snowflake className="h-6 w-6" /></TabItem>
                  <TabItem label="Appliances"><Wrench className="h-6 w-6" /></TabItem>
                </div>
              </div>

              {/* Header zone: banner, chips, offer tiles, then the strips */}
              <div className="relative overflow-hidden pt-1.5" style={{ background: `linear-gradient(180deg, ${top}, ${bottom})`, color: colors.onHeader }}>
                {words('belowSearch', 'px-4 pb-2.5 pt-1')}
                {graphics.place === 'top' && scene}
                <div className="relative mx-4 h-42 overflow-hidden rounded-[18px] border" style={{ ...photo('hero'), ...graded, borderColor: colors.accent }}>
                  <div className="absolute inset-0" style={{ background: `linear-gradient(90deg, ${colors.surface} 32%, color-mix(in srgb, ${colors.surface} 55%, transparent) 55%, transparent 78%)` }} />
                  <div className="relative p-4" style={{ color: colors.onSurface }}>
                    <span className="rounded-full border px-2.5 py-0.5 text-[9.5px] font-bold tracking-wide" style={{ borderColor: colors.accent, color: colors.accent }}>TRUSTED PROFESSIONALS</span>
                    <div className="mt-2.5 text-[20px] font-black leading-[1.15]">AC Service<br /><span style={{ color: colors.accent }}>&amp; Repair</span></div>
                    <span className="mt-3 inline-flex items-center gap-1 rounded-full px-3.5 py-2 text-[12px] font-bold" style={{ background: colors.accent, color: colors.onAccent }}>Book a Service <ChevronRight className="h-3.5 w-3.5" /></span>
                  </div>
                </div>
                <div className="mt-2.5 flex justify-center gap-1.5">{[0, 1, 2, 3].map((i) => <span key={i} className="h-1.5 rounded-full" style={{ width: i ? 6 : 18, background: i ? 'color-mix(in srgb, currentColor 35%, transparent)' : colors.accent }} />)}</div>
                {words('belowBanner', 'px-4 pt-3')}

                <div className="mt-2.5 flex gap-2.5 overflow-hidden whitespace-nowrap pl-4">
                  {[[BadgeCheck, 'Verified experts at your door'], [Tag, 'Upfront, transparent pricing']].map(([Icon, label]) => {
                    const ChipIcon = Icon as typeof Tag;
                    return (
                      <span key={label as string} className="flex h-9.5 items-center gap-2 rounded-full border pl-1.5 pr-3 text-[12.5px] font-bold" style={{ background: colors.surface, color: colors.onSurface, borderColor: `color-mix(in srgb, ${colors.accent} 45%, transparent)` }}>
                        <span className="flex h-6.5 w-6.5 items-center justify-center rounded-full" style={{ background: colors.accent, color: colors.onAccent }}><ChipIcon className="h-3.5 w-3.5" /></span>{label as string}
                      </span>
                    );
                  })}
                </div>

                {liveList ? <div className="mt-3.5"><AppCategoryGrid categories={liveList} layout={categoryLayout} onTheme={colors} brands={brands} /></div> : (
                <div className="mt-3.5 grid grid-cols-3 grid-rows-2 gap-2.5 px-4" style={{ ...graded, color: colors.onSurface }}>
                  <div className="relative row-span-2 overflow-hidden rounded-2xl p-2.5" style={{ background: colors.surface }}>
                    <div className="text-[16px] font-extrabold leading-tight">House help<br />by the hour</div>
                    <div className="mt-1 text-[11.5px] font-semibold opacity-75">Cleaning · cooking · chores</div>
                    <span className="mt-2 inline-block rounded-md px-1.5 py-0.5 text-[10.5px] font-bold" style={{ background: colors.tag, color: colors.onTag }}>ClapPro</span>
                    <div className="absolute inset-x-0 bottom-0 h-38" style={photo('help')}><div className="h-full" style={{ background: `linear-gradient(180deg, ${colors.surface}, transparent 40%)` }} /></div>
                  </div>
                  {TILES.map((tile) => (
                    <div key={tile.title} className="relative h-35 overflow-hidden rounded-2xl px-2 py-2.5" style={{ background: colors.surface }}>
                      <div className="whitespace-nowrap text-[12px] font-extrabold leading-tight tracking-[-0.3px]">{tile.title}</div>
                      {tile.price
                        ? <div className="mt-1 text-[11px] font-semibold"><span className="opacity-75">From </span><b className="text-[13px]" style={{ color: colors.accent }}>{tile.price}</b></div>
                        : <span className="mt-1 inline-block rounded-md px-1.5 py-0.5 text-[10px] font-bold" style={{ background: colors.tag, color: colors.onTag }}>{tile.chip}</span>}
                      <div className="absolute inset-x-0 bottom-0 h-21" style={photo(tile.photo)}><div className="h-full" style={{ background: `linear-gradient(180deg, ${colors.surface}, transparent 45%)` }} /></div>
                    </div>
                  ))}
                </div>
                )}

                <Strips has={has} />
                {graphics.place === 'stage' && scene}
                <Items items={items} spot="stage" />
                <div className="h-4.5" />
              </div>

              {/* Seasonal panel */}
              <div className="mx-2.5 -mt-px rounded-[20px] border-2 pb-3.5 pt-3" style={{ background: colors.panel, borderColor: colors.panelBorder }}>
                <div className="text-center text-[21px] font-black tracking-[-0.4px]" style={{ color: colors.panelTitle }}>The season&apos;s best</div>
                <div className="mt-3 flex gap-2.5 overflow-hidden pl-3">
                  {SERVICES.map((service) => (
                    <div key={service.name} className="w-29.5 shrink-0">
                      <div className="relative h-29.5 rounded-xl border border-[#E8E8E8]" style={photo(service.photo)}>
                        <span className="absolute left-0 top-0 rounded-br-lg rounded-tl-[11px] bg-[#2563EB] px-1.5 py-0.5 text-center text-[9px] font-black leading-[1.05] text-white">{service.off}%<br />OFF</span>
                        <span className="absolute -bottom-3 right-1.5 rounded-lg border border-[#0C831F] bg-white px-3.5 py-1.5 text-[12.5px] font-extrabold leading-none text-[#0C831F]">BOOK</span>
                      </div>
                      <div className="mt-4.5 flex items-center gap-1.5"><b className="rounded bg-[#FFE45C] px-1 text-[15px] font-extrabold leading-tight text-[#1F1F1F]">{service.price}</b><s className="text-[11px] text-[#6B7280]">{service.mrp}</s></div>
                      <div className="mt-1 text-[12.5px] font-semibold leading-tight text-[#1F1F1F]">{service.name}</div>
                      <span className="mt-1.5 inline-flex items-center gap-1 rounded bg-[#F3F4F6] px-1.5 py-0.5 text-[9.5px] font-semibold text-[#3A3A3A]"><Clock className="h-2.5 w-2.5" /> 60 min</span>
                    </div>
                  ))}
                </div>
              </div>

              {children}

              {!liveList && <div className="px-4 pt-5 text-[19px] font-black text-[#1F1F1F]">Shop by category</div>}
              {liveList ? <div className="pb-6" /> : categories ? <div className="pb-6 pt-3"><AppCategoryGrid categories={categories} layout={categoryLayout} brands={brands} /></div> : (
                <div className="mt-3 grid grid-cols-4 gap-2.5 px-4 pb-6">
                  {[['AC Service', 'ac'], ['Salon', 'salon'], ['Kitchen', 'kitchen'], ['Appliances', 'appliance']].map(([label, image]) => (
                    <div key={label} className="text-center text-[11.5px] font-semibold text-[#3A3A3A]"><div className="mb-1.5 h-20 rounded-2xl" style={photo(image)} />{label}</div>
                  ))}
                </div>
              )}
            </div>

            <div className="absolute inset-x-0" style={{ bottom: 82 }}><Items items={items} spot="corner" /></div>
            <BottomBar />
          </div>
        </div>
      </div>
    </div>
  );
}

export default memo(ThemePhonePreview);

function StatusBar({ background, color }: { background: string; color: string }) {
  return (
    <div className="relative z-20 flex h-9 items-center justify-between px-6 text-[13px] font-semibold" style={{ background, color }}>
      <span>9:41</span>
      <span className="absolute left-1/2 top-2.5 h-4.5 w-4.5 -translate-x-1/2 rounded-full bg-black ring-1 ring-white/10"><span className="absolute left-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#1e2a44]" /></span>
      <span className="flex items-center gap-1.5"><Signal className="h-3.5 w-3.5" strokeWidth={3} /><Wifi className="h-3.5 w-3.5" strokeWidth={3} /><BatteryFull className="h-4.5 w-4.5" /></span>
    </div>
  );
}

function TabItem({ label, selected, badge, children }: { label: string; selected?: boolean; badge?: string; children: ReactNode }) {
  return (
    <div className="flex shrink-0 flex-col items-center px-3 pt-2.5" style={{ opacity: selected ? 1 : 0.88 }}>
      <span className="relative flex h-6 items-center">
        {children}
        {badge && <span className="absolute -right-3.5 -top-2 rounded-lg bg-[#E23744] px-1.5 py-0.5 text-[8.5px] font-extrabold leading-none text-white">{badge}</span>}
      </span>
      <span className={`mt-1.5 whitespace-nowrap text-[12px] ${selected ? 'font-extrabold' : 'font-semibold'}`}>{label}</span>
      <span className="mt-1.5 h-[3.5px] rounded-t" style={{ width: 34, background: selected ? 'currentColor' : 'transparent' }} />
    </div>
  );
}

// The approved brand signs: black on mustard, white on coke brown.
function Logo({ name }: { name: 'ClapPro' | 'HiGlow' }) {
  const clap = name === 'ClapPro';
  return (
    <span className="flex h-6 items-center rounded-[7px] border px-2 text-[13px] leading-none" style={{ background: clap ? '#FFB000' : '#3B2F25', color: clap ? '#000' : '#FFF', borderColor: clap ? 'rgba(0,0,0,.22)' : 'rgba(255,255,255,.22)', fontFamily: clap ? 'Arial, sans-serif' : '"Tw Cen MT", "Century Gothic", Futura, sans-serif' }}>{name}</span>
  );
}

function BottomBar() {
  return (
    <div className="absolute inset-x-0 bottom-0 z-20 rounded-t-[22px] bg-white px-1.5 shadow-[0_-4px_18px_rgba(0,0,0,0.08)]">
      <div className="flex h-15.5">
        {NAV.map(({ label, icon: Icon }, i) => (
          <span key={label} className={`relative flex flex-1 flex-col items-center justify-center gap-1 text-[11px] ${i ? 'font-semibold text-[#8A94A6]' : 'font-extrabold text-[#0B0B0B]'}`}>
            {i === 0 && <span className="absolute top-0 h-0.75 w-5.5 rounded-full bg-[#0B0B0B]" />}
            <Icon className="h-5.5 w-5.5" strokeWidth={i ? 2 : 2.6} />{label}
          </span>
        ))}
        <span className="flex flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-extrabold text-[#0B0B0B]">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0B0B0B]"><Headphones className="h-4 w-4 text-[#8BD450]" /></span>Help
        </span>
      </div>
      <div className="mx-auto mb-1.5 h-1 w-30 rounded-full bg-[#0B0B0B]/80" />
    </div>
  );
}

// Effects drawn over the greeting block, as in the app.
function Decorations({ has, accent, height }: { has: (effect: StoreEffect) => boolean; accent: string; height: number }) {
  const falling = (time: number, delay: number): CSSProperties => ({ '--drop': `${height + 20}px`, top: 0, animationDuration: `${time}s`, animationDelay: `${delay}s` }) as CSSProperties;
  const twinkling = (i: number): CSSProperties => ({ animationDuration: `${2 + (i % 4) * 0.6}s`, animationDelay: `${-i * 0.4}s` });
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      {has('gulal') && GULAL.map((color, i) => (
        <span key={`g${i}`} className={`${css.drift} absolute rounded-full blur-lg`} style={{ left: `${(i * 23 + 6) % 90}%`, top: `${(i * 41 + 5) % 70}%`, width: 56, height: 56, background: color, opacity: 0.45, animationDelay: `${-i * 1.3}s` }} />
      ))}
      {has('snow') && DOTS.map((dot, i) => <span key={`s${i}`} className={`${css.fall} absolute rounded-full bg-white`} style={{ left: `${dot.left}%`, width: dot.size, height: dot.size, opacity: 0.85, ...falling(dot.time, dot.delay) }} />)}
      {has('confetti') && DOTS.slice(0, 22).map((dot, i) => <span key={`c${i}`} className={`${css.fall} absolute`} style={{ left: `${(dot.left + 9) % 100}%`, width: 8, height: 4, background: CONFETTI[i % CONFETTI.length], ...falling(dot.time * 0.8, dot.delay) }} />)}
      {has('petals') && DOTS.slice(4, 22).map((dot, i) => <span key={`p${i}`} className={`${css.fall} absolute rounded-[60%_0_60%_0]`} style={{ left: `${(dot.left + 4) % 100}%`, width: 10, height: 10, background: PETALS[i % PETALS.length], ...falling(dot.time, dot.delay) }} />)}
      {has('stars') && DOTS.slice(0, 14).map((dot, i) => <span key={`t${i}`} className={`${css.twinkle} absolute rounded-full bg-white shadow-[0_0_6px_#fff]`} style={{ left: `${(dot.left + 14) % 100}%`, top: `${dot.top}%`, width: 3.5, height: 3.5, ...twinkling(i) }} />)}
      {has('sparkles') && DOTS.slice(6, 24).map((dot, i) => <span key={`k${i}`} className={`${css.twinkle} absolute text-[13px] leading-none`} style={{ left: `${dot.left}%`, top: `${dot.top}%`, color: i % 3 ? accent : '#FFFFFF', ...twinkling(i) }}>✦</span>)}
      {has('kites') && KITES.map((color, i) => (
        <span key={`i${i}`} className={`${css.drift} absolute`} style={{ left: `${10 + i * 24}%`, top: `${8 + ((i * 29) % 60)}%`, animationDelay: `${-i * 1.9}s` }}>
          <span className="block h-4.5 w-4.5 rotate-45 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.45)]" style={{ background: `linear-gradient(135deg, ${color} 50%, color-mix(in srgb, ${color} 65%, white) 50%)` }} />
          <span className="ml-2 block h-5 w-px rotate-12 bg-white/50" />
        </span>
      ))}
      {has('fireworks') && BURSTS.map((burst, b) => (
        <span key={`f${b}`} className={`${css.burst} absolute h-0 w-0`} style={{ left: `${burst.left}%`, top: `${burst.top + 14}%`, animationDuration: '2.3s', animationDelay: `${-b * 0.8}s` }}>
          {Array.from({ length: 12 }, (_, i) => <span key={i} className="absolute h-1 w-1 rounded-full" style={{ left: Math.round(Math.cos((i / 6) * Math.PI) * 24), top: Math.round(Math.sin((i / 6) * Math.PI) * 24), background: burst.color, boxShadow: `0 0 6px ${burst.color}` }} />)}
        </span>
      ))}
      {has('balloons') && BALLOONS.map((color, i) => <span key={`b${i}`} className={`${css.rise} absolute rounded-[50%_50%_50%_50%/45%_45%_55%_55%]`} style={{ left: `${6 + i * 20}%`, width: 17, height: 21, background: `radial-gradient(circle at 32% 28%, #fff8, ${color} 45%)`, ...falling(8 + (i % 3) * 2, -i * 2.3) }} />)}
      {has('hearts') && DOTS.slice(2, 16).map((dot, i) => <span key={`h${i}`} className={`${css.rise} absolute text-[15px] leading-none`} style={{ left: `${dot.left}%`, color: i % 3 ? '#FF4081' : '#FFFFFF', ...falling(dot.time, dot.delay) }}>♥</span>)}
      {has('lanterns') && LANTERNS.map((color, i) => (
        <span key={`l${i}`} className={`${css.sway} absolute top-0 flex flex-col items-center`} style={{ left: `${6 + i * 20}%`, animationDelay: `${-i * 0.7}s` }}>
          <span className="w-px bg-white/50" style={{ height: 8 + ((i * 11) % 26) }} />
          <span className="h-5 w-4 rounded-[45%] border-y-2 border-[#F4C553]" style={{ background: color, boxShadow: `0 0 12px ${color}` }} />
        </span>
      ))}
      {has('crescent') && <span className="absolute right-32 top-4 h-8 w-8 rounded-full" style={{ boxShadow: '8px -4px 0 0 #FFE9A8', filter: 'drop-shadow(0 0 8px rgba(255,233,168,0.6))' }} />}
    </div>
  );
}

// Effects that get a strip of their own under the offer tiles, as in the app.
function Strips({ has }: { has: (effect: StoreEffect) => boolean }) {
  return (
    <>
      {has('fairyLights') && (
        <div className="relative mt-3.5 h-6">
          <svg viewBox="0 0 390 20" className="absolute inset-x-0 top-0 h-5 w-full" fill="none" aria-hidden><path d="M0 2 Q 48 18 97 4 T 195 4 T 292 4 T 390 4" stroke="currentColor" strokeOpacity="0.4" /></svg>
          {Array.from({ length: 15 }, (_, i) => <span key={i} className={`${css.twinkle} absolute h-2.5 w-2 rounded-full`} style={{ left: `${2 + i * 6.8}%`, top: 6 + Math.round(Math.abs(Math.sin(i * 0.78)) * 8), background: BULBS[i % BULBS.length], boxShadow: `0 0 9px ${BULBS[i % BULBS.length]}`, animationDuration: '1.4s', animationDelay: `${-(i % 5) * 0.28}s` }} />)}
        </div>
      )}
      {has('garland') && (
        <div className="mt-2.5 flex h-8 justify-between">
          {Array.from({ length: 30 }, (_, i) => <span key={i} className="h-3.5 w-3.5 rounded-full" style={{ background: i % 3 === 1 ? 'radial-gradient(#FFE082, #FFC107)' : 'radial-gradient(#FFB74D, #FF8F00)', marginTop: Math.round(Math.sin((i / 29) * Math.PI * 4) ** 2 * 14) }} />)}
        </div>
      )}
      {has('tricolor') && (
        <div className="mt-3.5 flex h-7">
          <span className="flex-1 bg-[#FF9933]" /><span className="flex flex-1 items-center justify-center bg-white"><span className="h-5 w-5 rounded-full border-2 border-dotted border-[#0B2F6B]" /></span><span className="flex-1 bg-[#138808]" />
        </div>
      )}
      {has('diyas') && (
        <div className="mt-3 flex justify-around px-3">
          {Array.from({ length: 6 }, (_, i) => (
            <span key={i} className="flex flex-col items-center">
              <span className={`${css.flicker} h-4 w-2.5 rounded-[50%_50%_50%_50%/65%_65%_35%_35%] bg-linear-to-t from-[#FF6F00] to-[#FFE082]`} style={{ boxShadow: '0 0 12px 2px #FFB300', animationDelay: `${-i * 0.35}s` }} />
              <span className="h-3 w-7 rounded-b-full border-t-2 border-[#F4B942] bg-[#B5501C]" />
            </span>
          ))}
        </div>
      )}
    </>
  );
}

// Heights match the app: small, medium, large at each spot.
const ITEM_HEIGHTS: Record<ThemeItemSpot, Record<ThemeItem['size'], number>> = {
  stage: { sm: 56, md: 84, lg: 120 },
  header: { sm: 32, md: 42, lg: 54 },
  corner: { sm: 56, md: 80, lg: 112 },
};
const MOTION_CLASS: Record<ThemeItem['motion'], string> = { still: '', float: css.float, bounce: css.bounce, swing: css.swing, spin: css.spin, pulse: css.pulse, walk: css.waddle };

function Items({ items, spot }: { items: ThemeItem[]; spot: ThemeItemSpot }) {
  const here = items.filter((item) => item.spot === spot);
  if (here.length === 0) return null;
  const walkers = here.filter((item) => item.motion === 'walk');
  const standing = here.filter((item) => item.motion !== 'walk');
  const height = Math.max(...here.map((item) => ITEM_HEIGHTS[spot][item.size])) * 1.14 + (spot === 'stage' ? 10 : 0);
  const picture = (item: ThemeItem, key: number) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img key={key} src={resolveMediaUrl(item.image)} alt="" className={`min-w-0 object-contain object-bottom ${MOTION_CLASS[item.motion]}`} style={{ height: ITEM_HEIGHTS[spot][item.size], animationDelay: `${-key * 0.45}s` }} />
  );
  return (
    <div className={`pointer-events-none overflow-hidden ${spot === 'header' ? 'absolute inset-x-0 bottom-1' : 'relative'}`} style={{ height }}>
      {walkers.map((item, i) => <div key={`w${i}`} className={css.walk} style={{ animationDelay: `${(-14 * i) / walkers.length}s` }}>{picture(item, i)}</div>)}
      <div className={`flex h-full items-end px-3.5 ${spot === 'stage' ? 'justify-evenly' : 'justify-end'}`}>{standing.map(picture)}</div>
    </div>
  );
}
