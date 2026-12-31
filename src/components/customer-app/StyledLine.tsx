'use client';

import { useLayoutEffect, useRef } from 'react';
import type { StyledText } from '@/lib/storefrontHomeText';
import { PREVIEW_FONT } from './previewFonts';

const SIDE = { left: 'flex-start', center: 'center', right: 'flex-end' } as const;

/**
 * One styled line as the app draws it: `lines` 1 shrinks to fit the width,
 * 2 wraps once and then ends in dots. The background hugs the text.
 */
export default function StyledLine({ line, lines = 1, className = '' }: { line: StyledText; lines?: 1 | 2; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (!box.current || !text.current) return;
    const el = text.current;
    const width = box.current.clientWidth;
    const fit = () => { el.style.transform = lines === 1 && el.offsetWidth > width ? `scale(${width / el.offsetWidth})` : ''; };
    fit();
    // A font that arrives later has other widths.
    let gone = false;
    void document.fonts?.ready.then(() => { if (!gone) fit(); });
    return () => { gone = true; };
  }, [line, lines]);

  if (!line.visible || !line.text) return null;
  return (
    <div ref={box} className={`flex min-w-0 ${className}`} style={{ justifyContent: SIDE[line.align] }}>
      <span ref={text} className={lines === 1 ? 'shrink-0 whitespace-nowrap' : 'line-clamp-2 min-w-0 wrap-break-word'}
        style={{
          fontFamily: PREVIEW_FONT[line.font], fontSize: line.size, fontWeight: line.weight, letterSpacing: line.letterSpacing, lineHeight: 1.15,
          color: line.color ?? 'inherit', textAlign: line.align, transformOrigin: `${line.align} center`,
          ...(line.background ? { background: line.background, borderRadius: 8 } : {}),
          padding: `${line.paddingV}px ${line.paddingH}px`,
        }}>
        {line.text}
      </span>
    </div>
  );
}
