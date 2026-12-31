'use client';

import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { INPUT, LABEL, SELECT, SELECT_ARROW } from '@/components/admin-kit/AdminKit';
import type { FileCategory } from '@/lib/hooks/useFiles';
import type { TipTheme } from '@/lib/hooks/useAppContent';
import {
  type CardAction, DEFAULT_TIP_STYLE, IMAGE_POSITION_LABELS, LAYOUT_LABELS, TIP_IMAGE_POSITIONS, TIP_LAYOUTS, TIP_LIMITS, type TipCard, type TipStyle,
} from '@/lib/tips';
import TipPictureField from './TipPictureField';
import TipStyleFields from './TipStyleFields';

function Counted({ label, value, max, placeholder, lines, onChange }: { label: string; value: string; max: number; placeholder: string; lines?: number; onChange: (value: string) => void }) {
  const Field = lines ? 'textarea' : 'input';
  return (
    <label className="block">
      <span className="flex justify-between"><span className={LABEL}>{label}</span><span aria-hidden className="text-[11px] text-gray-500">{value.length}/{max}</span></span>
      <Field value={value} maxLength={max} rows={lines} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={INPUT} />
    </label>
  );
}

/** Small samples to choose a look from. */
function LookButton({ label, selected, style, onClick }: { label: string; selected: boolean; style: TipStyle | null; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={selected} onClick={onClick} className={`relative overflow-hidden border-2 text-left ${selected ? 'border-[#3e8914] ring-2 ring-[#3e8914]/30' : 'border-gray-200 hover:border-gray-400'}`}>
      <span className="flex h-11 items-center justify-center gap-1.5 text-sm font-extrabold" style={style ? { background: `linear-gradient(135deg, ${style.from}, ${style.to})`, color: style.text } : { background: '#f1f5f9', color: '#475569' }}>
        Aa {style && <span className="h-3 w-3 rounded-full" style={{ background: style.accent }} />}
      </span>
      <span className="block truncate px-2 py-1 text-xs font-semibold text-gray-700">{label}</span>
      {selected && <span className="absolute top-1 right-1 rounded-full bg-[#3e8914] p-0.5 text-white"><Check className="h-3 w-3" /></span>}
    </button>
  );
}

/**
 * Every setting of one card, for customer tips and partner banners alike. The
 * button's "opens" fields differ per app, so the caller draws them.
 */
export default function TipCardFields({ card, onChange, themes, defaultLook, defaultStyle, firstAction, renderAction, pictures, preview }: {
  card: TipCard;
  onChange: (change: Partial<TipCard>) => void;
  themes: TipTheme[];
  /** What a card without a theme is called, and its colours (null = drawn by the app itself). */
  defaultLook: string;
  defaultStyle: TipStyle | null;
  firstAction: CardAction;
  renderAction: (action: CardAction, onChange: (action: CardAction) => void) => ReactNode;
  pictures: { entityType: string; category: FileCategory; fullAddress?: boolean };
  /** The card as it is now, next to the looks to choose from. */
  preview: ReactNode;
}) {
  const theme = themes.find((t) => t._id === card.themeId);
  const { button } = card;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_2fr]">
        <Counted label="Small label" value={card.tag} max={TIP_LIMITS.tag} placeholder="e.g. AC care" onChange={(tag) => onChange({ tag })} />
        <Counted label="Heading" value={card.title} max={TIP_LIMITS.title} placeholder="e.g. Clean the AC filter every month" onChange={(title) => onChange({ title })} />
      </div>
      <Counted label="Text" value={card.body} max={TIP_LIMITS.body} lines={2} placeholder="One or two short sentences" onChange={(body) => onChange({ body })} />

      <TipPictureField value={card.image} onChange={(image) => onChange({ image })} {...pictures} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="block"><span className={LABEL}>Card shape</span>
          <select value={card.layout} onChange={(e) => onChange({ layout: e.target.value as TipCard['layout'] })} className={SELECT} style={{ backgroundImage: SELECT_ARROW }}>{TIP_LAYOUTS.map((l) => <option key={l} value={l}>{LAYOUT_LABELS[l]}</option>)}</select>
        </label>
        <label className="block"><span className={LABEL}>Place of the picture</span>
          <select value={card.imagePosition} disabled={!card.image} onChange={(e) => onChange({ imagePosition: e.target.value as TipCard['imagePosition'] })} className={SELECT} style={{ backgroundImage: SELECT_ARROW }}>{TIP_IMAGE_POSITIONS.map((p) => <option key={p} value={p}>{IMAGE_POSITION_LABELS[p]}</option>)}</select>
          {!card.image && <span className="mt-1 block text-[11px] text-gray-500">Upload a picture first.</span>}
        </label>
      </div>

      <div className="border-2 border-gray-200 p-3">
        <label className="flex items-center gap-2 text-sm font-bold text-[#233D4D]">
          <input type="checkbox" checked={button !== null} onChange={(e) => onChange({ button: e.target.checked ? { text: '', action: firstAction } : null })} className="h-4 w-4 accent-[#3e8914]" /> Show a button
        </label>
        {button && (
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Counted label="Text on the button" value={button.text} max={TIP_LIMITS.button} placeholder="e.g. See AC services" onChange={(text) => onChange({ button: { ...button, text } })} />
            <div>{renderAction(button.action, (action) => onChange({ button: { ...button, action } }))}</div>
          </div>
        )}
      </div>

      <div>
        <span className={LABEL}>Look</span>
        <div className="mb-3 max-w-[358px]">{preview}</div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <LookButton label={defaultLook} selected={!card.themeId && !card.style} style={defaultStyle} onClick={() => onChange({ themeId: null, style: null })} />
          {themes.map((t) => <LookButton key={t._id} label={t.name} selected={t._id === card.themeId} style={t.style} onClick={() => onChange({ themeId: t._id, style: null })} />)}
          <LookButton label="Own colours" selected={card.style !== null} style={card.style} onClick={() => { if (!card.style) onChange({ themeId: null, style: theme?.style ?? defaultStyle ?? DEFAULT_TIP_STYLE }); }} />
        </div>
        {card.style && <div className="mt-3 border-2 border-gray-200 p-3"><TipStyleFields style={card.style} onChange={(style) => onChange({ style, themeId: null })} /></div>}
      </div>
    </div>
  );
}

