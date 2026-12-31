'use client';

import { useState } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, Images, Pencil, Plus, Trash2 } from 'lucide-react';
import { ActionButton, EmptyNote, INPUT, LABEL, Panel, SELECT, SELECT_ARROW } from '@/components/admin-kit/AdminKit';
import type { TipTheme } from '@/lib/hooks/useAppContent';
import type { VendorAppBanner } from '@/lib/hooks/useVendorApp';
import { bannerCard, bannerFromCard, PARTNER_ACTIONS } from '@/lib/partnerBanners';
import { resolveMediaUrl } from '@/lib/registrations/format';
import type { CardAction, TipCard } from '@/lib/tips';
import TipCardFields from './TipCardFields';
import TipCardView from './TipCardView';

const MAX_BANNERS = 8;

function PartnerActionFields({ action, onChange }: { action: CardAction; onChange: (action: CardAction) => void }) {
  return (
    <div className="space-y-2">
      <label className="block"><span className={LABEL}>The button opens</span>
        <select value={action.type} onChange={(e) => onChange({ type: e.target.value })} className={SELECT} style={{ backgroundImage: SELECT_ARROW }}>{PARTNER_ACTIONS.map((a) => <option key={a.type} value={a.type}>{a.label}</option>)}</select>
      </label>
      {action.type === 'url' && <input aria-label="Web link" value={action.value ?? ''} maxLength={300} placeholder="https://…" onChange={(e) => onChange({ type: 'url', value: e.target.value })} className={INPUT} />}
    </div>
  );
}

/** The app's own look for a banner without a theme: the photo under a dark fade. */
function PhotoLook({ card }: { card: TipCard }) {
  return (
    <div className="relative min-h-32 overflow-hidden rounded-[18px] bg-[#060D08] shadow-md">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {card.image && <img src={resolveMediaUrl(card.image)} alt="" className="absolute inset-0 h-full w-full object-cover object-right" />}
      <div className="absolute inset-0 bg-linear-to-r from-[#060D08]/95 via-[#060D08]/70 to-[#060D08]/5" />
      <div className="relative flex min-h-32 max-w-[68%] flex-col items-start justify-center px-4 py-3">
        {card.tag.trim() && <span className="mb-2 rounded-md bg-[#A3E635]/15 px-2 py-0.5 text-[9px] font-extrabold tracking-wider text-[#A3E635] uppercase">{card.tag}</span>}
        <p className="line-clamp-2 text-[15px] leading-tight font-extrabold text-white">{card.title.trim() || 'Heading'}</p>
        {card.body.trim() && <p className="mt-1 line-clamp-2 text-[11px] text-white/75">{card.body}</p>}
        {card.button && <span className="mt-2 rounded-full bg-[#A3E635] px-3 py-1 text-[11px] font-bold text-[#060D08]">{card.button.text.trim() || 'Button'}</span>}
      </div>
    </div>
  );
}

/** The banners on the partner app's home screen, made like the customer app's tips. */
export default function PartnerBanners({ banners, themes, onChange, className }: { banners: VendorAppBanner[]; themes: TipTheme[]; onChange: (banners: VendorAppBanner[]) => void; className?: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const edit = (i: number, change: Partial<VendorAppBanner>) => onChange(banners.map((b, j) => (j === i ? { ...b, ...change } : b)));
  function move(i: number, to: number) {
    const next = [...banners];
    [next[i], next[to]] = [next[to], next[i]];
    if (open === i) setOpen(to); else if (open === to) setOpen(i);
    onChange(next);
  }
  function remove(i: number) {
    setOpen(null);
    onChange(banners.filter((_, j) => j !== i));
  }

  return (
    <Panel className={className} title={`Home banners (${banners.length}/${MAX_BANNERS})`} icon={<Images className="h-5 w-5" />} tone="orange" bodyClassName="p-4 sm:p-6"
      actions={<ActionButton size="sm" tone="navy" icon={<Plus className="h-3.5 w-3.5" />} disabled={banners.length >= MAX_BANNERS} onClick={() => { setOpen(banners.length); onChange([...banners, { tag: 'Tip', title: '', body: '', active: true }]); }}>Add banner</ActionButton>}>
      {banners.length === 0 ? (
        <EmptyNote icon={<Images className="h-5 w-5" />} title="No banners" text="The app shows its built-in tips until you add your own." />
      ) : (
        <ul className="space-y-3">
          {banners.map((banner, i) => {
            const card = bannerCard(banner);
            const style = card.style ?? themes.find((theme) => theme._id === card.themeId)?.style;
            const shown = style ? <TipCardView card={card} style={style} /> : <PhotoLook card={card} />;
            return (
              <li key={banner._id ?? `new-${i}`} className={`border-2 p-3 sm:p-4 ${banner.active ? 'border-gray-200' : 'border-dashed border-gray-300 bg-gray-50'}`}>
                <div className="mb-3 flex flex-wrap items-center gap-1">
                  <p className="mr-auto text-sm font-bold text-[#233D4D]">Banner {i + 1}{!banner.active && <span className="ml-2 text-xs font-semibold text-gray-500">hidden</span>}</p>
                  <ActionButton size="sm" tone="outline" icon={<Pencil className="h-3.5 w-3.5" />} aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>{open === i ? 'Close' : 'Change'}</ActionButton>
                  <ActionButton size="sm" tone="outline" aria-label={`Move banner ${i + 1} up`} disabled={i === 0} onClick={() => move(i, i - 1)} icon={<ArrowUp className="h-3.5 w-3.5" />} />
                  <ActionButton size="sm" tone="outline" aria-label={`Move banner ${i + 1} down`} disabled={i === banners.length - 1} onClick={() => move(i, i + 1)} icon={<ArrowDown className="h-3.5 w-3.5" />} />
                  <ActionButton size="sm" tone="outline" aria-label={`${banner.active ? 'Hide' : 'Show'} banner ${i + 1}`} onClick={() => edit(i, { active: !banner.active })} icon={banner.active ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />} />
                  <ActionButton size="sm" tone="ghostRed" aria-label={`Remove banner ${i + 1}`} onClick={() => remove(i)} icon={<Trash2 className="h-3.5 w-3.5" />} />
                </div>
                {open !== i && <div className="max-w-[358px]">{shown}</div>}
                {open === i && (
                  <div className="border-t-2 border-gray-100 pt-4">
                    <TipCardFields card={card} onChange={(change) => edit(i, bannerFromCard(banner, { ...card, ...change }))} themes={themes} preview={shown} defaultLook="Photo, dark" defaultStyle={null}
                      firstAction={{ type: 'jobs' }} renderAction={(action, onAction) => <PartnerActionFields action={action} onChange={onAction} />}
                      pictures={{ entityType: 'VENDOR_APP_BANNER', category: 'MARKETING_MEDIA', fullAddress: true }} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
