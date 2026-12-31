'use client';

import type { CSSProperties } from 'react';
import { ChevronRight } from 'lucide-react';
import { resolveMediaUrl } from '@/lib/registrations/format';
import { buttonTextColor, patternImage, type TipCard, type TipStyle } from '@/lib/tips';

type Shown = Pick<TipCard, 'tag' | 'title' | 'body' | 'image' | 'imagePosition' | 'layout' | 'button'>;

const SHADOW: Record<TipStyle['finish'], string> = {
  flat: 'none',
  glass: 'inset 0 0 0 1px rgba(255,255,255,.35), 0 4px 14px rgba(0,0,0,.12)',
  raised: 'inset 0 -3px 0 rgba(0,0,0,.18), 0 8px 18px rgba(0,0,0,.25)',
};

/** One tip card, drawn at the size it has on a 390 px wide phone. */
export default function TipCardView({ card, style }: { card: Shown; style: TipStyle }) {
  const tall = card.layout === 'tall';
  const picture = card.image ? resolveMediaUrl(card.image) : null;
  const behind = picture && card.imagePosition === 'background';
  const beside = picture && !behind && card.imagePosition !== 'top';
  const gradient = `linear-gradient(135deg, ${style.from}, ${style.to})`;
  const box: CSSProperties = { width: tall ? 172 : '100%', minHeight: tall ? 220 : 132, background: gradient, color: style.text, boxShadow: SHADOW[style.finish] };
  const image = (className: string) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={picture!} alt="" className={`object-cover ${className}`} />
  );
  return (
    <div className="relative shrink-0 overflow-hidden rounded-[18px] whitespace-normal" style={box}>
      {behind && image('absolute inset-0 h-full w-full')}
      {/* Keeps the words readable on any photo. */}
      {behind && <div className="absolute inset-0 opacity-75" style={{ background: gradient }} />}
      {style.pattern !== 'none' && <div className="absolute inset-0 opacity-[0.16]" style={{ backgroundImage: patternImage(style) }} />}
      {style.finish === 'glass' && <div className="absolute inset-x-0 top-0 h-1/2 bg-linear-to-b from-white/25 to-transparent" />}
      <div className={`relative flex min-h-[inherit] ${beside && !tall ? (card.imagePosition === 'left' ? 'flex-row-reverse' : 'flex-row') : 'flex-col'}`}>
        {picture && !behind && (!beside || tall) && image('h-24 w-full')}
        <div className="flex min-w-0 flex-1 flex-col items-start justify-center gap-1.5 p-3.5">
          {card.tag.trim() && <span className="max-w-full truncate rounded-full border px-2 py-0.5 text-[10px] font-extrabold tracking-wide uppercase" style={{ color: style.accent, borderColor: style.accent }}>{card.tag}</span>}
          <span className="line-clamp-2 text-[16px] leading-tight font-extrabold wrap-anywhere">{card.title.trim() || 'Heading'}</span>
          {card.body.trim() && <span className={`text-[12px] leading-snug opacity-90 wrap-anywhere ${tall ? 'line-clamp-4' : 'line-clamp-3'}`}>{card.body}</span>}
          {card.button && (
            <span className="mt-1 inline-flex max-w-full items-center gap-0.5 rounded-full px-3 py-1.5 text-[12px] font-bold" style={{ background: style.accent, color: buttonTextColor(style) }}>
              <span className="truncate">{card.button.text.trim() || 'Button'}</span><ChevronRight className="h-3.5 w-3.5 shrink-0" />
            </span>
          )}
        </div>
        {beside && !tall && <div className="relative w-[38%] shrink-0 self-stretch">{image('absolute inset-0 h-full w-full')}</div>}
      </div>
    </div>
  );
}
