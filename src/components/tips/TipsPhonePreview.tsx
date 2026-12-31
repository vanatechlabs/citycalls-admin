'use client';

import { useHomePreview } from '@/lib/hooks/useHomePreview';
import { useEffect, useMemo, useRef } from 'react';
import ThemePhonePreview from '@/app/dashboard/customer-app/themes/ThemePhonePreview';
import type { TipSettings } from '@/lib/hooks/useAppContent';
import { useStorefrontConfig, useStoreThemes } from '@/lib/hooks/useStorefront';
import { resolveMediaUrl } from '@/lib/registrations/format';
import { presetFor } from '@/lib/storefrontPresets';
import type { TipCard, TipStyle } from '@/lib/tips';
import TipCardView from './TipCardView';

// The app's own featured cards, until the office makes some in App Storefront.
const BUILT_IN = { title: 'Featured this week', items: [{ title: 'We are just\na call away', photo: 'hero' }, { title: 'Geyser\nRepair', photo: 'appliance' }, { title: 'Deep\nCleaning', photo: 'kitchen' }, { title: 'TV Repair &\nInstallation', photo: 'ac' }] };

export interface PreviewCard { id: string; card: TipCard; style: TipStyle }

/** The home page with featured cards, tips or both, scrolled to that place. */
export default function TipsPhonePreview({ settings, cards }: { settings: TipSettings; cards: PreviewCard[] }) {
  const home = useHomePreview();
  const { data: themes } = useStoreThemes();
  const { data: config } = useStorefrontConfig();
  const place = useRef<HTMLDivElement>(null);

  // The look customers see today: a running festival, or the everyday theme.
  const look = useMemo(() => {
    const live = (themes ?? []).filter((theme) => theme.status === 'live');
    const theme = live.filter((t) => t.startsAt).sort((a, b) => b.priority - a.priority)[0] ?? live.find((t) => t.isDefault);
    const preset = presetFor(theme?.base ?? 'classic');
    return { header: theme?.header?.length ? theme.header : preset.header, colors: { ...preset.colors, ...theme?.colors }, eyebrow: theme?.eyebrow, effects: theme?.effects ?? [], base: theme?.base ?? 'classic' };
  }, [themes]);

  const saved = config?.tabs.find((tab) => tab.id === 'all')?.sections.find((section) => section.type === 'featured');
  const featuredItems = saved?.items?.length ? saved.items.map((item) => ({ title: item.title ?? '', image: item.image })) : BUILT_IN.items.map((item) => ({ title: item.title, image: `/app-preview/${item.photo}.webp`, own: true }));

  useEffect(() => {
    const page = place.current?.closest<HTMLElement>('[data-phone-page]');
    if (page && place.current) page.scrollTop = place.current.offsetTop - 150;
  }, [settings.mode, settings.order, look]);

  const featured = settings.mode !== 'TIPS' && (
    <section key="featured" className="pt-5">
      <h3 className="px-4 text-[19px] font-black text-[#1F1F1F]">{saved?.title || BUILT_IN.title}</h3>
      <div className="mt-2 flex gap-2.5 overflow-x-auto px-4">
        {featuredItems.map((item, i) => (
          <div key={i} className="relative h-36 w-28 shrink-0 overflow-hidden rounded-[14px] border-2 border-[#3B6FD8] bg-slate-300 bg-cover bg-center"
            style={item.image && !item.image.startsWith('assets/') ? { backgroundImage: `url("${'own' in item ? item.image : resolveMediaUrl(item.image)}")` } : undefined}>
            <div className="absolute inset-0 bg-linear-to-b from-transparent via-transparent to-black/80" />
            <span className="absolute top-0 left-1/2 -translate-x-1/2 rounded-b-md bg-white px-2 py-0.5 text-[9.5px] font-bold text-[#D7263D]">Featured</span>
            <span className="absolute inset-x-2 bottom-2 text-[14px] leading-tight font-extrabold whitespace-pre-line text-white">{item.title}</span>
          </div>
        ))}
      </div>
    </section>
  );
  const tips = settings.mode !== 'FEATURED' && cards.length > 0 && (
    <section key="tips" className="pt-5">
      <h3 className="px-4 text-[19px] font-black text-[#1F1F1F]">{settings.title.trim() || 'Tips for you'}</h3>
      <div className="mt-2 flex items-stretch gap-3 overflow-x-auto px-4 pb-2">
        {cards.map(({ id, card, style }) => <div key={id} className={`flex shrink-0 ${card.layout === 'tall' ? '' : cards.length > 1 ? 'w-82.5' : 'w-89.5'}`}><TipCardView card={card} style={style} /></div>)}
      </div>
    </section>
  );
  return (
    <ThemePhonePreview {...look} {...home}>
      <div ref={place}>{settings.order === 'TIPS_FIRST' ? [tips, featured] : [featured, tips]}</div>
    </ThemePhonePreview>
  );
}
