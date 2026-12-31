'use client';

import { RotateCcw, TriangleAlert, Type } from 'lucide-react';
import { hardToReadOn, HOME_TEXT_PLACES, type HomeText, MAX_HEADLINE, MAX_SUPPORTING, PLACE_LABELS, type ThemeLookColors } from '@/lib/storefrontHomeText';
import StyledTextFields from './StyledTextFields';

/**
 * The words at the top of the app's home page. `themes` are the looks
 * customers will see it on, for the "hard to read" warning.
 */
export default function HomeTextEditor({ value, saved, themes, onChange, onReset }: {
  value: HomeText;
  /** False while the app still shows its own line. */
  saved: boolean;
  themes: ThemeLookColors[];
  onChange: (next: HomeText) => void;
  onReset: () => void;
}) {
  const warnings = ([['headline', value.headline], ['supporting text', value.supporting]] as const)
    .map(([name, line]) => ({ name, on: hardToReadOn(line, value.placement, themes) }))
    .filter((warning) => warning.on.length > 0);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-[#233D4D]"><Type className="h-4 w-4" /> Home text</div>
          <p className="mt-1 text-sm text-gray-500">{saved ? 'Your own words and style.' : 'The app shows its built-in line. Change anything here to use your own.'}</p>
        </div>
        <button type="button" onClick={onReset} disabled={!saved} className="flex items-center gap-2 border-2 border-gray-300 px-3 py-2 text-sm font-semibold text-gray-700 hover:border-gray-400 disabled:opacity-40">
          <RotateCcw className="h-4 w-4" /> Reset to the app&apos;s own
        </button>
      </div>
      <StyledTextFields title="Headline" line={value.headline} maxLength={MAX_HEADLINE} placeholder="Experts at your door" onChange={(next) => onChange({ ...value, headline: { ...value.headline, ...next } })} />
      <StyledTextFields title="Supporting text" line={value.supporting} maxLength={MAX_SUPPORTING} placeholder="e.g., Trusted professionals, same-day visits" onChange={(next) => onChange({ ...value, supporting: { ...value.supporting, ...next } })} />
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-gray-800">
        <span className="text-xs font-medium text-gray-700">Where it shows</span>
        {HOME_TEXT_PLACES.map((place) => (
          <label key={place} className="flex items-center gap-2"><input type="radio" name="home-text-place" checked={value.placement === place} onChange={() => onChange({ ...value, placement: place })} className="accent-[#3e8914]" /> {PLACE_LABELS[place]}</label>
        ))}
      </div>
      {warnings.map((warning) => (
        <p key={warning.name} role="status" className="flex items-start gap-2 border-l-4 border-amber-500 bg-amber-50 p-3 text-sm text-amber-900">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>The {warning.name} is hard to read on {warning.on.map((theme) => theme.name).join(', ')}. Pick a colour that stands out more, add a background, or choose “Follow the theme”.</span>
        </p>
      ))}
      {!value.headline.visible && <p className="text-xs text-gray-500">Phones with an older version of the app keep showing the headline; they can’t hide it.</p>}
    </div>
  );
}
