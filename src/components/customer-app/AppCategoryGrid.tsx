'use client';

import type { CSSProperties } from 'react';
import {
  AirVent, ArrowRight, Bath, Bug, Droplets, Flame, Hammer, HandHelping, Headphones, House, PaintRoller, Plug, Refrigerator, Scissors, ShowerHead, Sparkles,
  Tv, WashingMachine, Wrench, type LucideIcon,
} from 'lucide-react';
import type { AppCategory } from '@/lib/hooks/useStorefront';
import { resolveMediaUrl } from '@/lib/registrations/format';
import { type BrandId, type BrandLook, type BrandLooks, brandLooks, brandOf, BRANDS } from '@/lib/storefrontBrands';
import type { CategoryLayout } from '@/lib/storefrontHomeText';

export type CategoryTile = Pick<AppCategory, 'id' | 'label' | 'image' | 'icon' | 'layout'>;

// The app picks an icon by the words in the icon key or the category's name
// (customer-mobile store_icons.dart); these are the nearest ones here.
const ICONS: [RegExp, LucideIcon][] = [
  [/(^|[^a-z])ac|air condition/, AirVent], [/(^|[^a-z])(wash|laundry)/, WashingMachine], [/(^|[^a-z])(fridge|refrigerator)/, Refrigerator],
  [/(^|[^a-z])(tv|television)/, Tv], [/(^|[^a-z])(ro|purifier|water)/, Droplets], [/chimney/, Flame], [/geyser|heater/, Bath], [/electric/, Plug],
  [/plumb/, ShowerHead], [/clean/, Sparkles], [/paint/, PaintRoller], [/carpent|wood/, Hammer], [/pest/, Bug],
  [/salon|beauty|bliss|spa|higlow/, Scissors], [/help|maid|clappro/, HandHelping], [/support/, Headphones], [/home/, House],
];
const TINTS = ['#2563EB', '#16A34A', '#9333EA', '#EA580C', '#0891B2', '#DB2777', '#0F766E', '#CA8A04'];

/** The app's own colour for a name (store_icons.dart storeTint). */
const tintOf = (name: string) => TINTS[[...Array(name.length).keys()].reduce((h, i) => (h * 31 + name.charCodeAt(i)) % 0x80000000, 0) % TINTS.length];

interface Props {
  categories: CategoryTile[];
  layout: CategoryLayout;
  /** On the coloured top part of the page the names take the theme's own colours. */
  onTheme?: { surface: string; onSurface: string; onHeader: string };
  /** The brands' colours and words; without them the app's own. */
  brands?: BrandLooks;
}

/** The category list as the app draws it, at the app's own sizes (390 px wide). */
export default function AppCategoryGrid({ categories: all, layout, onTheme, brands = brandLooks() }: Props) {
  const circle = layout.style === 'circle';
  // Each brand's first category is its big card on top; the rest follow below.
  const brandCards = new Map<BrandId, CategoryTile>();
  const categories: CategoryTile[] = [];
  for (const category of all) {
    const brand = brandOf(category.label);
    if (!brand) categories.push(category);
    else if (!brandCards.has(brand)) brandCards.set(brand, category);
  }
  // Three cards fill the row instead of leaving a gap at the end.
  const columns = categories.filter((category) => category.layout !== 'wide').length === 3 ? Math.min(3, layout.columns) : layout.columns;
  return (
    <div className="space-y-3.5">
    {brandCards.size > 0 && (
      <div className="flex gap-2.5 px-4">
        {[...brandCards].map(([brand, category]) => <BrandCard key={brand} brand={brand} look={brands[brand]} image={category.image} />)}
      </div>
    )}
    <div className="grid gap-x-2.5 gap-y-3.5 px-4" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
      {categories.map((category) => {
        const wide = category.layout === 'wide';
        const words = (category.icon || category.label).toLowerCase();
        const Icon = ICONS.find(([pattern]) => pattern.test(words))?.[1] ?? Wrench;
        const tint = tintOf(category.label);
        const picture = (
          <div className={`flex shrink-0 items-center justify-center overflow-hidden ${wide ? 'h-20 w-28' : 'aspect-square w-full'} ${wide ? 'rounded-xl' : circle ? 'rounded-full' : 'rounded-2xl'}`} style={{ background: `color-mix(in srgb, ${tint} 14%, white)`, color: tint }}>
            {category.image && !category.image.startsWith('assets/')
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={resolveMediaUrl(category.image)} alt="" className="h-full w-full object-cover" />
              : <Icon className="h-8 w-8" />}
          </div>
        );
        return wide ? (
          <div key={category.id} className="col-span-full flex items-center gap-3 rounded-2xl p-2 text-[14px] font-bold" style={{ background: onTheme?.surface ?? '#F6F7F9', color: onTheme?.onSurface ?? '#1F1F1F' }}>{picture}<span className="line-clamp-2">{category.label}</span></div>
        ) : (
          <div key={category.id} className="text-center text-[11.5px] font-semibold leading-tight" style={{ color: onTheme?.onHeader ?? '#3A3A3A' }}><div className={`mb-1.5 ${circle ? 'px-1' : ''}`}>{picture}</div><span className="line-clamp-2">{category.label}</span></div>
        );
      })}
    </div>
    </div>
  );
}

function BrandCard({ brand, look, image }: { brand: BrandId; look: BrandLook; image: string | null }) {
  const { label, photo, focus, word, wordSize } = BRANDS[brand];
  const own = image && !image.startsWith('assets/') ? resolveMediaUrl(image) : null;
  const wordmark: CSSProperties = { height: 28, aspectRatio: wordSize, background: look.colors.onHeader, mask: `url(${word}) center / contain no-repeat` };
  return (
    <div className="relative h-37.5 min-w-0 flex-1 overflow-hidden rounded-[18px]" style={{ background: look.top, color: look.colors.onHeader }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={own ?? photo} alt="" className="h-full w-full object-cover" style={{ objectPosition: own ? 'center' : focus }} />
      <div className="absolute inset-0" style={{ background: `linear-gradient(180deg, color-mix(in srgb, ${look.top} 0%, transparent) 30%, ${look.top} 76%)` }} />
      <div className="absolute inset-x-3 bottom-2.75">
        <div role="img" aria-label={label} style={wordmark} />
        <div className="mt-0.5 flex items-center gap-1.5">
          <span className="min-w-0 flex-1 truncate text-[11.5px] font-semibold opacity-80">{look.line}</span>
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full" style={{ background: look.colors.tag, color: look.colors.onTag }}><ArrowRight className="h-4 w-4" /></span>
        </div>
      </div>
    </div>
  );
}
