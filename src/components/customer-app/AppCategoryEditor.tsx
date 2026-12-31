'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Eye, EyeOff, ImagePlus, LayoutGrid } from 'lucide-react';
import { apiClient, type ApiSuccessEnvelope } from '@/lib/api/client';
import { type UploadedFile, useUploadFile } from '@/lib/hooks/useFiles';
import type { AppCategory, StoreActionType } from '@/lib/hooks/useStorefront';
import { resolveMediaUrl } from '@/lib/registrations/format';
import { brandOf, BRANDS } from '@/lib/storefrontBrands';
import type { CategoryLayout } from '@/lib/storefrontHomeText';

const FIELD = 'w-full px-2 py-1.5 border-2 border-gray-300 focus:outline-none focus:border-[#3e8914] transition-colors text-sm';
const WHY: Record<NonNullable<AppCategory['notShown']>, string> = {
  SWITCHED_OFF: 'Archived in Masters', HIDDEN: 'Hidden', NO_SERVICES: 'No services in it yet',
};
const PICTURES = ['image/jpeg', 'image/png', 'image/webp'];

/** The app's live category list: order, look and what a tap does. The categories themselves live in Masters. */
export default function AppCategoryEditor({ rows, onChange, layout, onLayout, onAllTab, onAllTabChange, actions, icons, onError }: {
  rows: AppCategory[];
  /** Gets the change, not the result: a picture can finish uploading after more edits. */
  onChange: (update: (rows: AppCategory[]) => AppCategory[]) => void;
  layout: CategoryLayout;
  onLayout: (layout: CategoryLayout) => void;
  onAllTab: boolean;
  onAllTabChange: (on: boolean) => void;
  actions: { type: StoreActionType; label: string; hint?: string }[];
  icons: string[];
  onError: (message: string) => void;
}) {
  const queryClient = useQueryClient();
  const { upload } = useUploadFile('MASTER', '', { skipGlobalToast: true });
  const [uploading, setUploading] = useState<string | null>(null);

  const patch = (id: string, next: Partial<AppCategory>) => onChange((all) => all.map((row) => (row.id === id ? { ...row, ...next } : row)));
  function move(index: number, by: number) {
    onChange((all) => {
      const next = [...all];
      const [moved] = next.splice(index, 1);
      next.splice(index + by, 0, moved);
      return next;
    });
  }

  async function changePicture(row: AppCategory, file: File) {
    if (!PICTURES.includes(file.type) || file.size > 10 * 1024 * 1024) { onError('Choose a JPG, PNG or WebP picture up to 10 MB'); return; }
    setUploading(row.id);
    try {
      const saved = await upload(file, 'CATALOG_IMAGE', row.id);
      patch(row.id, { image: saved.url });
      void queryClient.invalidateQueries({ queryKey: ['storefront-categories'] });
      // The newest picture wins everywhere; the ones it replaced only take up space.
      const { data } = await apiClient.get<ApiSuccessEnvelope<UploadedFile[]>>('/files', { params: { entityType: 'MASTER', entityId: row.id }, skipGlobalToast: true });
      const old = data.data.filter((picture) => picture.category === 'CATALOG_IMAGE' && picture._id !== saved._id);
      await Promise.all(old.map((picture) => apiClient.delete(`/files/${picture._id}`, { skipGlobalToast: true }).catch(() => undefined)));
      void queryClient.invalidateQueries({ queryKey: ['files', 'MASTER', row.id] });
    } catch {
      onError(`Could not change the picture of ${row.label}`);
    } finally {
      setUploading(null);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-[#233D4D]"><LayoutGrid className="h-4 w-4" /> Categories in the app</div>
        <p className="mt-1 text-sm text-gray-500">The same list as <Link href="/dashboard/masters?type=SERVICE_CATEGORY" className="font-semibold text-[#3e8914] hover:underline">Masters → Service Category</Link>: add, rename or archive one there and the app follows.</p>
      </div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-gray-800">
        <label className="flex items-center gap-2">In a row
          <select value={layout.columns} onChange={(e) => onLayout({ ...layout, columns: Number(e.target.value) as CategoryLayout['columns'] })} className="border-2 border-gray-300 px-2 py-1">{[2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}</select>
        </label>
        <label className="flex items-center gap-2">Picture shape
          <select value={layout.style} onChange={(e) => onLayout({ ...layout, style: e.target.value as CategoryLayout['style'] })} className="border-2 border-gray-300 px-2 py-1"><option value="card">Rounded square</option><option value="circle">Circle</option></select>
        </label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={onAllTab} onChange={(e) => onAllTabChange(e.target.checked)} className="h-4 w-4 accent-[#3e8914]" /> Show this list on the All tab too, instead of the app&apos;s fixed tiles</label>
      </div>
      {rows.length === 0 && <p className="border-2 border-dashed border-gray-200 p-6 text-center text-sm text-gray-500">No service categories yet. Add the first one in Masters.</p>}
      <ul className="divide-y-2 divide-gray-100 border-2 border-gray-200">
        {rows.map((row, i) => {
          const brand = brandOf(row.label);
          const action = actions.find((a) => a.type === row.action?.type);
          const why = !row.active ? 'SWITCHED_OFF' : !row.visible ? 'HIDDEN' : !row.services ? 'NO_SERVICES' : null;
          return (
            <li key={row.id} className={`flex flex-wrap items-center gap-3 p-3 ${why ? 'bg-gray-50' : ''}`}>
              <div className="flex flex-col">
                <button type="button" aria-label={`Move ${row.label} up`} disabled={i === 0} onClick={() => move(i, -1)} className="p-0.5 disabled:opacity-25"><ArrowUp className="h-4 w-4" /></button>
                <button type="button" aria-label={`Move ${row.label} down`} disabled={i === rows.length - 1} onClick={() => move(i, 1)} className="p-0.5 disabled:opacity-25"><ArrowDown className="h-4 w-4" /></button>
              </div>
              <label title={brand ? 'Change the photo of the big card (upright looks best)' : 'Change the picture (square looks best)'} className="relative flex h-16 w-16 shrink-0 cursor-pointer items-center justify-center overflow-hidden border-2 border-dashed border-gray-300 bg-white focus-within:border-[#3e8914]">
                {row.image && !row.image.startsWith('assets/')
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={resolveMediaUrl(row.image)} alt="" className="h-full w-full object-cover" />
                  // eslint-disable-next-line @next/next/no-img-element
                  : brand ? <img src={BRANDS[brand].photo} alt="" className="h-full w-full object-cover" style={{ objectPosition: BRANDS[brand].focus }} />
                    : <span className="flex flex-col items-center text-[10px] text-gray-400"><ImagePlus className="h-5 w-5" />Picture</span>}
                {uploading === row.id && <span className="absolute inset-0 flex items-center justify-center bg-white/70"><span className="h-5 w-5 animate-spin rounded-full border-2 border-[#3e8914] border-t-transparent" /></span>}
                <input type="file" accept={PICTURES.join(',')} aria-label={`Picture of ${row.label}`} disabled={uploading !== null} className="sr-only" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void changePicture(row, file); }} />
              </label>
              <div className="min-w-36 flex-1">
                <div className="text-sm font-bold text-gray-900">{row.label}</div>
                <div className="text-xs text-gray-500">{row.services} service{row.services === 1 ? '' : 's'}</div>
                {why && <span className="mt-1 inline-block rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800">Not in the app: {WHY[why]}</span>}
              </div>
              {brand ? (
                <p className="w-67 text-xs text-gray-500"><b className="text-gray-800">{BRANDS[brand].label}: big photo card on top.</b> Its line of text is under <Link href="/dashboard/customer-app/tips?view=texts" className="font-semibold text-[#3e8914] hover:underline">App Tips → Texts</Link>.</p>
              ) : <>
              <label className="w-32"><span className="block text-[11px] text-gray-500">Size</span>
                <select value={row.layout} onChange={(e) => patch(row.id, { layout: e.target.value as AppCategory['layout'] })} className={FIELD}><option value="card">Normal</option><option value="wide">Full row</option></select>
              </label>
              <label className="w-32"><span className="block text-[11px] text-gray-500">Icon <span className="text-gray-400">(no picture)</span></span>
                <select value={row.icon ?? ''} onChange={(e) => patch(row.id, { icon: e.target.value || null })} className={FIELD}>
                  <option value="">By its name</option>
                  {row.icon && !icons.includes(row.icon) && <option value={row.icon}>{row.icon}</option>}
                  {icons.map((icon) => <option key={icon} value={icon}>{icon}</option>)}
                </select>
              </label>
              </>}
              <div className="w-64"><span className="block text-[11px] text-gray-500">When tapped</span>
                <div className="flex gap-1">
                  <select aria-label={`When ${row.label} is tapped`} value={row.action?.type ?? ''} onChange={(e) => patch(row.id, { action: e.target.value ? { type: e.target.value as StoreActionType } : null })} className={FIELD}>
                    <option value="">Open this category</option>
                    {actions.filter((a) => a.type !== 'none' && a.type !== 'browse').map((a) => <option key={a.type} value={a.type}>{a.label}</option>)}
                  </select>
                  {action?.hint && <input value={row.action?.value ?? ''} placeholder={action.hint} aria-label={action.hint} onChange={(e) => patch(row.id, { action: { type: action.type, value: e.target.value } })} className={FIELD} />}
                </div>
              </div>
              <button type="button" aria-pressed={row.visible} onClick={() => patch(row.id, { visible: !row.visible })} className={`flex w-24 items-center justify-center gap-1.5 border-2 py-1.5 text-sm font-semibold ${row.visible ? 'border-[#3e8914] text-[#3e8914]' : 'border-gray-300 text-gray-500'}`}>
                {row.visible ? <><Eye className="h-4 w-4" /> Shown</> : <><EyeOff className="h-4 w-4" /> Hidden</>}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
