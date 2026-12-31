'use client';

import { useRef, useState, type ChangeEvent } from 'react';
import { Camera, User } from 'lucide-react';
import { toast } from 'sonner';
import { resolveFileUrl, useUploadFile, type UploadedFile } from '@/lib/hooks/useFiles';
import { newDraftId } from '@/lib/hooks/useOnboarding';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import { ActionButton } from '@/components/admin-kit/AdminKit';

const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** The server gives "/uploads/…" for photos kept there and a full address for the rest. */
export const photoSrc = (url: string) => (url.startsWith('/') ? resolveFileUrl({ provider: 'LOCAL', url } as UploadedFile) : url);

export function PersonPhoto({ url, name, size = 36 }: { url?: string | null; name?: string; size?: number }) {
  const [broken, setBroken] = useState<string | null>(null);
  const box = { width: size, height: size };
  if (!url || broken === url) {
    return <span style={box} className="flex shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-400"><User style={{ width: size / 2, height: size / 2 }} /></span>;
  }
  // eslint-disable-next-line @next/next/no-img-element -- comes from our own API, whose address differs per setup
  return <img src={photoSrc(url)} alt={name ?? ''} style={box} onError={() => setBroken(url)} className="shrink-0 rounded-full object-cover" />;
}

type PhotoEntity = 'EMPLOYEE_PHOTO' | 'VENDOR_TECHNICIAN_PHOTO';

/** Picks a portrait and hands its id and address over. */
export function UploadPhoto({ entityType, label, onUploaded, disabled }: { entityType: PhotoEntity; label: string; onUploaded: (photo: { fileId: string; url: string }) => unknown; disabled?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [draftId] = useState(newDraftId);
  const { upload, isPending } = useUploadFile(entityType, draftId, { skipGlobalToast: true });

  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!TYPES.includes(file.type)) { toast.error('Use a JPG, PNG or WebP photo.'); return; }
    if (file.size > 5 * 1024 * 1024) { toast.error('The photo is larger than 5 MB.'); return; }
    try {
      const saved = await upload(file, 'PROFILE_IMAGE');
      await onUploaded({ fileId: saved._id, url: saved.url });
    } catch (err) {
      toast.error(apiErrorMessage(err, 'The photo could not be uploaded.'));
    }
  };

  return (
    <>
      <ActionButton size="sm" tone="outline" icon={<Camera className="h-3.5 w-3.5" />} loading={isPending} disabled={disabled} onClick={() => input.current?.click()}>{isPending ? 'Uploading…' : label}</ActionButton>
      <input ref={input} type="file" accept={TYPES.join(',')} aria-label="Photo" className="hidden" onChange={(e) => void pick(e)} />
    </>
  );
}

/** The portrait customers see on their booking. */
export function PhotoField({ entityType, url, onChange, disabled }: { entityType: PhotoEntity; url?: string | null; onChange: (photo: { fileId: string; url: string }) => void; disabled?: boolean }) {
  return (
    <div className="flex items-center gap-4">
      <PersonPhoto url={url} size={64} />
      <div>
        <UploadPhoto entityType={entityType} label={url ? 'Change photo' : 'Add photo'} disabled={disabled} onUploaded={onChange} />
        <p className="mt-1 text-[11px] text-gray-500">Customers see it when this person is on their job.</p>
      </div>
    </div>
  );
}
