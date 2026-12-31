'use client';

import { useState } from 'react';
import { TriangleAlert } from 'lucide-react';
import { LABEL, SELECT, SELECT_ARROW } from '@/components/admin-kit/AdminKit';
import { FINISH_LABELS, PATTERN_LABELS, styleWarnings, TIP_FINISHES, TIP_PATTERNS, type TipStyle } from '@/lib/tips';

const COLORS = [['from', 'First colour'], ['to', 'Second colour'], ['text', 'Text'], ['accent', 'Highlight and button']] as const;

/** A colour by picking or by typing its code; half-typed codes wait until they are complete. */
function ColorInput({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const [typed, setTyped] = useState<string | null>(null);
  return (
    <div>
      <span className={LABEL}>{label}</span>
      <div className="flex items-center gap-2 border-2 border-gray-300 bg-white px-2 py-1 focus-within:border-[#3e8914]">
        <input type="color" aria-label={label} value={value} onChange={(e) => { setTyped(null); onChange(e.target.value.toUpperCase()); }} className="h-7 w-9 shrink-0 cursor-pointer border-0 bg-transparent p-0" />
        <input aria-label={`${label}: code`} value={typed ?? value} maxLength={7} spellCheck={false} onBlur={() => setTyped(null)}
          onChange={(e) => { setTyped(e.target.value); if (/^#[0-9a-f]{6}$/i.test(e.target.value)) onChange(e.target.value.toUpperCase()); }}
          className="w-full min-w-0 bg-transparent text-sm font-semibold uppercase outline-none" />
      </div>
    </div>
  );
}

export default function TipStyleFields({ style, onChange }: { style: TipStyle; onChange: (style: TipStyle) => void }) {
  const warnings = styleWarnings(style);
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">
        {COLORS.map(([key, label]) => <ColorInput key={key} label={label} value={style[key]} onChange={(value) => onChange({ ...style, [key]: value })} />)}
      </div>
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
        <label className="block"><span className={LABEL}>Pattern</span>
          <select value={style.pattern} onChange={(e) => onChange({ ...style, pattern: e.target.value as TipStyle['pattern'] })} className={SELECT} style={{ backgroundImage: SELECT_ARROW }}>{TIP_PATTERNS.map((p) => <option key={p} value={p}>{PATTERN_LABELS[p]}</option>)}</select>
        </label>
        <label className="block"><span className={LABEL}>Finish</span>
          <select value={style.finish} onChange={(e) => onChange({ ...style, finish: e.target.value as TipStyle['finish'] })} className={SELECT} style={{ backgroundImage: SELECT_ARROW }}>{TIP_FINISHES.map((f) => <option key={f} value={f}>{FINISH_LABELS[f]}</option>)}</select>
        </label>
      </div>
      {warnings.length > 0 && (
        <ul role="status" className="space-y-1 border-2 border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          {warnings.map((warning) => <li key={warning} className="flex gap-2"><TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />{warning}</li>)}
        </ul>
      )}
    </div>
  );
}
