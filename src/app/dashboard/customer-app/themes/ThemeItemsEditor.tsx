'use client';

import { useRef, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';

import { MAX_THEME_ITEMS, ThemeItem, THEME_ITEM_MOTIONS, THEME_ITEM_SIZES, THEME_ITEM_SPOTS, useStorefrontConfig } from '@/lib/hooks/useStorefront';
import { useUploadFile } from '@/lib/hooks/useFiles';
import { resolveMediaUrl } from '@/lib/registrations/format';

const SPOT_LABELS: Record<ThemeItem['spot'], string> = { stage: 'Row under the offers', header: 'Top, beside the address', corner: 'Corner, above the bottom bar' };
const MOTION_LABELS: Record<ThemeItem['motion'], string> = {
  still: 'No motion', float: 'Float up and down', bounce: 'Bounce', swing: 'Swing', spin: 'Turn around (3D)', pulse: 'Grow and shrink', walk: 'Walk across the screen',
};
const SIZE_LABELS: Record<ThemeItem['size'], string> = { sm: 'Small', md: 'Medium', lg: 'Large' };

const TYPES = ['image/png', 'image/webp', 'image/gif', 'image/jpeg'];
// Customers download these on mobile data, so they stay well under the
// server's own limit.
const MAX_MB = 3;
const SELECT = 'w-full border-2 border-gray-300 bg-white px-2 py-1.5 text-sm focus:border-[#3e8914] focus:outline-none';

// Pictures or GIFs (a festival character, a 3D item…) the admin adds to a
// theme, each with a place, a simple motion and a size.
export default function ThemeItemsEditor({ items, onChange, onError }: {
  items: ThemeItem[]; onChange: (update: (items: ThemeItem[]) => ThemeItem[]) => void; onError: (message: string) => void;
}) {
  const { data: config } = useStorefrontConfig();
  // A new theme has no id yet, so its pictures belong to the storefront.
  const { upload } = useUploadFile('APP_STOREFRONT', config?._id ?? '', { skipGlobalToast: true });
  const [uploading, setUploading] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const room = MAX_THEME_ITEMS - items.length;

  async function addFiles(files: File[]) {
    if (files.length > room) onError(`A theme can have up to ${MAX_THEME_ITEMS} items`);
    for (const file of files.slice(0, room)) {
      if (!TYPES.includes(file.type) || file.size > MAX_MB * 1024 * 1024) {
        onError(`${file.name}: choose a PNG, WebP, GIF or JPG up to ${MAX_MB} MB`);
        continue;
      }
      setUploading((n) => n + 1);
      try {
        const { url } = await upload(file, 'APP_STOREFRONT_IMAGE');
        onChange((current) => [...current, { image: url, spot: 'stage', motion: 'float', size: 'md' }]);
      } catch {
        onError(`${file.name} could not be uploaded`);
      } finally {
        setUploading((n) => n - 1);
      }
    }
  }
  const patch = (index: number, next: Partial<ThemeItem>) => onChange((current) => current.map((item, i) => (i === index ? { ...item, ...next } : item)));

  return (
    <div className="border-2 border-gray-100 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="text-sm font-bold text-gray-800">Characters &amp; items <span className="font-normal text-gray-400">({items.length} of {MAX_THEME_ITEMS})</span></div>
          <p className="mt-1 text-xs text-gray-500">Upload your own picture or GIF, such as an anime character or a 3D item. A PNG, WebP or GIF with a see-through background looks best. Use only artwork you have the rights to.</p>
        </div>
        <input ref={input} type="file" accept={TYPES.join(',')} multiple hidden
          onChange={(e) => { const files = Array.from(e.target.files ?? []); e.target.value = ''; void addFiles(files); }} />
        <button type="button" onClick={() => input.current?.click()} disabled={!config || uploading > 0 || room <= 0}
          className="flex items-center gap-2 border-2 border-[#3e8914] px-3 py-2 text-sm font-semibold text-[#2b6410] hover:bg-[#3e8914]/10 disabled:opacity-50">
          {uploading > 0 ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#3e8914] border-t-transparent" /> : <ImagePlus className="h-4 w-4" />}
          {uploading > 0 ? 'Uploading…' : 'Add photo / GIF'}
        </button>
      </div>
      {items.length > 0 && (
        <div className="mt-3 space-y-2">
          {items.map((item, i) => (
            <div key={i} className="flex flex-wrap items-center gap-3 border-2 border-gray-100 p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={resolveMediaUrl(item.image)} alt={`Item ${i + 1}`} className="h-16 w-16 shrink-0 rounded-md object-contain" style={{ background: 'repeating-conic-gradient(#e5e7eb 0% 25%, #fff 0% 50%) 50% / 12px 12px' }} />
              <div className="grid min-w-60 flex-1 grid-cols-1 gap-2 sm:grid-cols-3">
                <label className="text-xs font-medium text-gray-600">Where
                  <select value={item.spot} onChange={(e) => patch(i, { spot: e.target.value as ThemeItem['spot'] })} className={SELECT}>{THEME_ITEM_SPOTS.map((spot) => <option key={spot} value={spot}>{SPOT_LABELS[spot]}</option>)}</select>
                </label>
                <label className="text-xs font-medium text-gray-600">Motion
                  <select value={item.motion} onChange={(e) => patch(i, { motion: e.target.value as ThemeItem['motion'] })} className={SELECT}>{THEME_ITEM_MOTIONS.map((motion) => <option key={motion} value={motion}>{MOTION_LABELS[motion]}</option>)}</select>
                </label>
                <label className="text-xs font-medium text-gray-600">Size
                  <select value={item.size} onChange={(e) => patch(i, { size: e.target.value as ThemeItem['size'] })} className={SELECT}>{THEME_ITEM_SIZES.map((size) => <option key={size} value={size}>{SIZE_LABELS[size]}</option>)}</select>
                </label>
              </div>
              <button type="button" onClick={() => onChange((current) => current.filter((_, j) => j !== i))} title="Remove item" aria-label={`Remove item ${i + 1}`}
                className="flex h-9.5 w-9.5 items-center justify-center rounded-[8px] border border-red-400/30 bg-red-500/10 text-red-600 hover:bg-red-500/20"><Trash2 className="h-4.5 w-4.5" /></button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
