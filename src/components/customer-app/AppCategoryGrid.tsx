'use client';

import {
  AirVent, Bath, Bug, Droplets, Flame, Hammer, HandHelping, Headphones, House, PaintRoller, Plug, Refrigerator, Scissors, ShowerHead, Sparkles,
  Tv, WashingMachine, Wrench, type LucideIcon,
} from 'lucide-react';
import type { AppCategory } from '@/lib/hooks/useStorefront';
import { resolveMediaUrl } from '@/lib/registrations/format';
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

interface Props {
  categories: CategoryTile[];
  layout: CategoryLayout;
  /** On the coloured top part of the page the cards take the theme's own colours. */
  onTheme?: { surface: string; onSurface: string; onHeader: string; accent: string };
}

/** The category list as the app draws it, at the app's own sizes (390 px wide). */
export default function AppCategoryGrid({ categories, layout, onTheme }: Props) {
  const circle = layout.style === 'circle';
  return (
    <div className="grid gap-x-2.5 gap-y-3.5 px-4" style={{ gridTemplateColumns: `repeat(${layout.columns}, minmax(0, 1fr))` }}>
      {categories.map((category, i) => {
        const wide = category.layout === 'wide';
        const words = (category.icon || category.label).toLowerCase();
        const Icon = ICONS.find(([pattern]) => pattern.test(words))?.[1] ?? Wrench;
        const tint = TINTS[i % TINTS.length];
        const picture = (
          <div className={`flex shrink-0 items-center justify-center overflow-hidden ${wide ? 'h-20 w-28' : 'aspect-square w-full'} ${wide ? 'rounded-xl' : circle ? 'rounded-full' : 'rounded-2xl'}`} style={onTheme ? { background: onTheme.surface, color: onTheme.accent } : { background: `${tint}1F`, color: tint }}>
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
  );
}
