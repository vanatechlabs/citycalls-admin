'use client';

import { X } from 'lucide-react';

// Every building block the customer app can draw, what it looks like and what
// the admin fills in. Field lists match what each section reads in
// customer-mobile lib/storefront/widgets/*_sections.dart.

export type ItemField = 'image' | 'eyebrow' | 'title' | 'subtitle' | 'badge' | 'cta' | 'icon' | 'color' | 'action';
export type SectionSetting = 'bannerPath' | 'keywords' | 'badge' | 'panel' | 'limit' | 'brand';

export interface SectionKind {
  type: string;
  label: string;
  description: string;
  group: 'Top of page' | 'Services' | 'Promotions' | 'Other';
  hasTitle: boolean;
  items?: { fields: ItemField[]; hint: string; suggested: number };
  settings?: SectionSetting[];
}

export const SECTION_KINDS: SectionKind[] = [
  { type: 'hero', label: 'Hero banner carousel', group: 'Top of page', hasTitle: false, description: 'Big auto-sliding banner right under the header.',
    items: { fields: ['image', 'eyebrow', 'title', 'subtitle', 'cta', 'icon', 'action'], hint: 'Photos from the chosen banner page are shown first; these cards are used when that page is empty.', suggested: 3 },
    settings: ['bannerPath'] },
  { type: 'promoChips', label: 'Trust chips', group: 'Top of page', hasTitle: false, description: 'Small scrolling pills with an icon — "Verified experts", "No hidden fees"…',
    items: { fields: ['icon', 'title'], hint: 'Keep each chip to 3–5 words.', suggested: 3 } },
  { type: 'offerTiles', label: 'Offer tiles (bento)', group: 'Top of page', hasTitle: false, description: 'One tall tile and four small tiles on the header colour.',
    items: { fields: ['image', 'eyebrow', 'badge', 'title', 'subtitle', 'action'], hint: 'Card 1 is the tall tile; the next 4 are small. Badge {price} shows the cheapest price of the linked category.', suggested: 5 } },
  { type: 'spotlight', label: 'Spotlight card', group: 'Promotions', hasTitle: false, description: 'One wide call-to-action card — great for a festival or a launch.',
    items: { fields: ['eyebrow', 'title', 'subtitle', 'cta', 'color', 'action'], hint: 'Uses only the first card.', suggested: 1 } },
  { type: 'serviceRail', label: 'Service rail', group: 'Services', hasTitle: true, description: 'Sideways-scrolling service cards with price and Book button.',
    settings: ['keywords', 'badge', 'panel', 'limit'] },
  { type: 'topPicks', label: 'Top picks', group: 'Services', hasTitle: true, description: 'Category tiles with a photo collage and "+12 more".', settings: ['limit'] },
  { type: 'serviceGrid', label: 'Service grid', group: 'Services', hasTitle: true, description: 'Every service of one category, two per row, loads more as you scroll.', settings: ['keywords'] },
  { type: 'categoryGrid', label: 'All categories grid', group: 'Services', hasTitle: true, description: 'Every category as round icons, four per row.' },
  { type: 'recentlyViewed', label: 'Continue browsing', group: 'Services', hasTitle: true, description: 'Services this customer opened lately (hidden for new customers).' },
  { type: 'featured', label: 'Featured cards', group: 'Promotions', hasTitle: true, description: 'Tall photo cards in a row — "Featured this week".',
    items: { fields: ['image', 'title', 'badge', 'action'], hint: 'Portrait photos look best.', suggested: 4 } },
  { type: 'stores', label: 'Stores in spotlight', group: 'Promotions', hasTitle: true, description: 'Pastel tiles with an icon or photo — a quick menu of stores.',
    items: { fields: ['title', 'icon', 'image', 'color', 'action'], hint: 'Pick a light background colour per tile.', suggested: 8 } },
  { type: 'adCarousel', label: 'Ad carousel', group: 'Promotions', hasTitle: false, description: 'Wide coloured promo cards with photo and button.',
    items: { fields: ['image', 'title', 'subtitle', 'cta', 'color', 'action'], hint: 'Card colour fills the left side behind the text.', suggested: 3 } },
  { type: 'offers', label: 'Offers strip', group: 'Promotions', hasTitle: true, description: 'Coupon-style cards — bank offers, first-booking discounts.',
    items: { fields: ['icon', 'title', 'subtitle', 'color', 'action'], hint: 'Put the code or saving in the title.', suggested: 3 } },
  { type: 'footer', label: 'Footer sign-off', group: 'Other', hasTitle: false, description: 'Big faded line at the end of the page.', settings: ['brand'] },
];

export const sectionKind = (type: string) => SECTION_KINDS.find((kind) => kind.type === type);

/** Icon names the app understands (lib/storefront/store_icons.dart). */
export const ICON_OPTIONS = [
  'verified', 'price', 'live', 'warranty', 'clock', 'gift', 'offer', 'star', 'support', 'home', 'bookings',
  'clappro', 'higlow', 'spa', 'ac', 'appliance', 'clean', 'pest', 'electric', 'plumb', 'paint', 'fridge', 'wash', 'tv', 'ro', 'geyser', 'chimney',
];

const g = 'bg-[#cbd5e1]';
const a = 'bg-[#3e8914]';

/** A tiny sketch of how the section looks in the app. */
export function SectionThumb({ type, className = '' }: { type: string; className?: string }) {
  const box = `relative h-16 w-24 shrink-0 overflow-hidden rounded-md border border-gray-200 bg-gray-50 p-1.5 ${className}`;
  switch (type) {
    case 'hero':
      return <div className={box}><div className="flex h-full items-end rounded bg-[#233D4D] p-1"><div className="space-y-0.5"><div className="h-1 w-8 rounded bg-white/70" /><div className="h-1.5 w-10 rounded bg-white" /><div className={`mt-1 h-1.5 w-6 rounded ${a}`} /></div></div></div>;
    case 'promoChips':
      return <div className={`${box} flex items-center gap-1`}>{[0, 1, 2].map((i) => <div key={i} className="h-3 w-8 shrink-0 rounded-full border border-gray-300 bg-white" />)}</div>;
    case 'offerTiles':
      return <div className={`${box} flex gap-1 bg-[#233D4D]`}><div className="w-7 rounded bg-white/80" /><div className="grid flex-1 grid-cols-2 gap-1">{[0, 1, 2, 3].map((i) => <div key={i} className="rounded bg-white/60" />)}</div></div>;
    case 'spotlight':
      return <div className={`${box} flex items-center`}><div className="flex h-9 w-full items-center justify-between rounded bg-[#b91c1c] px-1.5"><div className="space-y-0.5"><div className="h-1 w-6 rounded bg-white/70" /><div className="h-1.5 w-10 rounded bg-white" /></div><div className="h-2.5 w-4 rounded bg-white" /></div></div>;
    case 'serviceRail':
      return <div className={`${box} flex gap-1`}>{[0, 1, 2].map((i) => <div key={i} className="flex w-6 shrink-0 flex-col gap-0.5"><div className={`h-6 rounded ${g}`} /><div className="h-1 rounded bg-gray-400" /><div className={`h-1.5 w-4 rounded ${a}`} /></div>)}</div>;
    case 'topPicks':
      return <div className={`${box} grid grid-cols-3 gap-1`}>{[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className={`rounded ${g}`} />)}</div>;
    case 'serviceGrid':
      return <div className={`${box} grid grid-cols-2 gap-1`}>{[0, 1, 2, 3].map((i) => <div key={i} className="flex gap-0.5 rounded bg-white p-0.5"><div className={`w-3 rounded ${g}`} /><div className="flex-1 space-y-0.5"><div className="h-1 rounded bg-gray-400" /><div className={`h-1 w-3 rounded ${a}`} /></div></div>)}</div>;
    case 'categoryGrid':
      return <div className={`${box} grid grid-cols-4 gap-1`}>{Array.from({ length: 8 }, (_, i) => <div key={i} className={`mx-auto h-4 w-4 rounded-full ${g}`} />)}</div>;
    case 'recentlyViewed':
      return <div className={`${box} flex gap-1`}>{[0, 1, 2].map((i) => <div key={i} className="flex w-7 shrink-0 flex-col gap-0.5"><div className={`h-7 rounded-full ${g}`} /><div className="h-1 rounded bg-gray-400" /></div>)}</div>;
    case 'featured':
      return <div className={`${box} flex gap-1`}>{[0, 1, 2].map((i) => <div key={i} className="flex w-6 shrink-0 flex-col justify-end rounded border border-gray-300 bg-white p-0.5"><div className={`mb-auto h-7 rounded ${g}`} /><div className="h-1 rounded bg-gray-500" /></div>)}</div>;
    case 'stores':
      return <div className={`${box} grid grid-cols-4 gap-1`}>{['#FFF1C7', '#DCEBFF', '#E3F5E1', '#F1E6FA', '#FFE9DC', '#E0F4F4', '#FCE4EC', '#F1EBD8'].map((c) => <div key={c} className="rounded" style={{ background: c }} />)}</div>;
    case 'adCarousel':
      return <div className={`${box} flex gap-1`}><div className="flex w-16 shrink-0 overflow-hidden rounded"><div className="w-1/2 bg-[#2563EB] p-0.5"><div className="h-1 rounded bg-white" /></div><div className={`w-1/2 ${g}`} /></div><div className="w-4 rounded bg-[#16A34A]" /></div>;
    case 'offers':
      return <div className={`${box} flex items-center gap-1`}>{['#DCFCE7', '#DBEAFE'].map((c) => <div key={c} className="h-8 w-10 shrink-0 rounded border border-dashed border-gray-400 p-0.5" style={{ background: c }}><div className="h-1 w-5 rounded bg-gray-600" /></div>)}</div>;
    case 'footer':
      return <div className={`${box} flex items-end`}><div className="space-y-1"><div className="h-2.5 w-14 rounded bg-gray-300" /><div className="h-2.5 w-10 rounded bg-gray-300" /></div></div>;
    default:
      return <div className={box} />;
  }
}

/** Pick a section to add, with a sketch and a one-line description of each. */
export function SectionGallery({ onPick, onClose }: { onPick: (type: string) => void; onClose: () => void }) {
  const groups = ['Top of page', 'Services', 'Promotions', 'Other'] as const;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto bg-white p-5 shadow-2xl" onClick={(event) => event.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between border-b-2 border-black pb-2">
          <div>
            <h2 className="text-lg font-bold text-[#233D4D]">Add a section</h2>
            <p className="text-sm text-gray-500">Pick a building block. It is added at the bottom; move it up or down afterwards.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close"><X className="h-5 w-5" /></button>
        </div>
        {groups.map((group) => (
          <div key={group} className="mb-5">
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-gray-500">{group}</h3>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {SECTION_KINDS.filter((kind) => kind.group === group).map((kind) => (
                <button key={kind.type} type="button" onClick={() => onPick(kind.type)}
                  className="flex items-center gap-3 border-2 border-gray-200 p-3 text-left transition hover:border-[#3e8914] hover:bg-[#f0fdf4]">
                  <SectionThumb type={kind.type} />
                  <span>
                    <span className="block text-sm font-bold text-gray-900">{kind.label}</span>
                    <span className="block text-xs text-gray-500">{kind.description}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
