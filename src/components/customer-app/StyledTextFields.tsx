'use client';

import { AlignCenter, AlignLeft, AlignRight } from 'lucide-react';
import { FONT_LABELS, HOME_FONTS, type StyledText, TEXT_ALIGNS, TEXT_WEIGHTS, type TextWeight, WEIGHT_LABELS } from '@/lib/storefrontHomeText';

const FIELD = 'w-full px-3 py-2 border-2 border-gray-300 focus:outline-none focus:border-[#3e8914] transition-colors text-sm shadow-sm';
const LABEL = 'block text-xs font-medium text-gray-700 mb-1';
const ALIGN_ICON = { left: AlignLeft, center: AlignCenter, right: AlignRight } as const;
const ALIGN_LABEL = { left: 'Left', center: 'Centre', right: 'Right' } as const;

function NumberField({ label, value, min, max, step = 1, onChange }: { label: string; value: number; min: number; max: number; step?: number; onChange: (value: number) => void }) {
  return (
    <label className="block">
      <span className={LABEL}>{label} <span className="text-gray-400">({value})</span></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-[#3e8914]" />
    </label>
  );
}

/** A colour, or none. `alpha` adds a see-through slider (#RRGGBBAA). */
function ColorField({ label, value, noneLabel, start, alpha, onChange }: { label: string; value: string | null; noneLabel: string; start: string; alpha?: boolean; onChange: (value: string | null) => void }) {
  const solid = (value ?? start).slice(0, 7);
  const opacity = value?.length === 9 ? Math.round((parseInt(value.slice(7), 16) / 255) * 100) : 100;
  const withAlpha = (hex: string, percent: number) => (percent >= 100 ? hex : `${hex}${Math.round((percent / 100) * 255).toString(16).padStart(2, '0')}`).toUpperCase();
  return (
    <div>
      <span className={LABEL}>{label}</span>
      <div className="flex flex-wrap items-center gap-2 border-2 border-gray-300 px-2 py-1 text-sm shadow-sm">
        <label className="flex items-center gap-1.5"><input type="checkbox" checked={value === null} onChange={(e) => onChange(e.target.checked ? null : start)} className="accent-[#3e8914]" /> {noneLabel}</label>
        {value !== null && (
          <>
            <input type="color" aria-label={label} value={solid} onChange={(e) => onChange(withAlpha(e.target.value, opacity))} className="h-7 w-9 cursor-pointer border-0 bg-transparent p-0" />
            <span className="text-xs text-gray-500">{solid.toUpperCase()}</span>
            {alpha && <input type="range" min={10} max={100} step={5} value={opacity} aria-label={`${label} strength`} title={`${opacity}% solid`} onChange={(e) => onChange(withAlpha(solid, Number(e.target.value)))} className="w-20 accent-[#3e8914]" />}
          </>
        )}
      </div>
    </div>
  );
}

/** Every setting of one styled line of app text. */
export default function StyledTextFields({ title, line, maxLength, placeholder, onChange }: {
  title: string;
  line: StyledText;
  maxLength: number;
  placeholder: string;
  onChange: (next: Partial<StyledText>) => void;
}) {
  return (
    <fieldset className="border-2 border-gray-200 p-4">
      <legend className="px-1">
        <label className="flex items-center gap-2 text-sm font-bold text-[#233D4D]">
          <input type="checkbox" checked={line.visible} onChange={(e) => onChange({ visible: e.target.checked })} className="h-4 w-4 accent-[#3e8914]" /> {title}
        </label>
      </legend>
      <div className={line.visible ? 'space-y-3' : 'space-y-3 opacity-50'}>
        <div>
          <span className="flex justify-between text-xs font-medium text-gray-700"><span>Text</span><span className="text-gray-400">{line.text.length}/{maxLength}</span></span>
          <input value={line.text} maxLength={maxLength} placeholder={placeholder} aria-label={`${title}: text`} onChange={(e) => onChange({ text: e.target.value })} className={`${FIELD} mt-1`} />
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <label className="block"><span className={LABEL}>Font</span>
            <select value={line.font} onChange={(e) => onChange({ font: e.target.value as StyledText['font'] })} className={FIELD}>{HOME_FONTS.map((font) => <option key={font} value={font}>{FONT_LABELS[font]}</option>)}</select>
          </label>
          <label className="block"><span className={LABEL}>Thickness</span>
            <select value={line.weight} onChange={(e) => onChange({ weight: Number(e.target.value) as TextWeight })} className={FIELD}>{TEXT_WEIGHTS.map((weight) => <option key={weight} value={weight}>{WEIGHT_LABELS[weight]}</option>)}</select>
          </label>
          <NumberField label="Size" min={10} max={40} value={line.size} onChange={(size) => onChange({ size })} />
          <div>
            <span className={LABEL}>Position</span>
            <div className="flex">
              {TEXT_ALIGNS.map((align) => {
                const Icon = ALIGN_ICON[align];
                return <button key={align} type="button" title={ALIGN_LABEL[align]} aria-label={ALIGN_LABEL[align]} aria-pressed={line.align === align} onClick={() => onChange({ align })} className={`-ml-0.5 flex-1 border-2 py-2 first:ml-0 ${line.align === align ? 'relative border-[#3e8914] bg-[#f0fdf4] text-[#3e8914]' : 'border-gray-300 text-gray-500'}`}><Icon className="mx-auto h-4 w-4" /></button>;
              })}
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          <ColorField label="Text colour" value={line.color} noneLabel="Follow the theme" start="#FFFFFF" onChange={(color) => onChange({ color })} />
          <ColorField label="Background" value={line.background} noneLabel="None" start="#000000" alpha onChange={(background) => onChange(background && !line.background && !line.paddingH && !line.paddingV ? { background, paddingH: 10, paddingV: 4 } : { background })} />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <NumberField label="Space left and right" min={0} max={32} value={line.paddingH} onChange={(paddingH) => onChange({ paddingH })} />
          <NumberField label="Space above and below" min={0} max={32} value={line.paddingV} onChange={(paddingV) => onChange({ paddingV })} />
          <NumberField label="Space between letters" min={-1} max={4} step={0.1} value={line.letterSpacing} onChange={(letterSpacing) => onChange({ letterSpacing })} />
        </div>
      </div>
    </fieldset>
  );
}
