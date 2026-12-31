'use client';

import { useRef, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { ActionButton, LABEL } from '@/components/admin-kit/AdminKit';
import { newDraftId } from '@/lib/draftId';
import { type FileCategory, resolveFileUrl, useUploadFile } from '@/lib/hooks/useFiles';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import { resolveMediaUrl } from '@/lib/registrations/format';

const TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_MB = 2;

/** Upload, change or remove the picture of a card. */
export default function TipPictureField({ value, onChange, entityType, category, fullAddress = false }: {
  value: string | null;
  onChange: (url: string | null) => void;
  entityType: string;
  category: FileCategory;
  /** The partner app only opens complete https:// addresses. */
  fullAddress?: boolean;
}) {
  // Files belong to a record; a card that isn't saved yet has none.
  const [draftId] = useState(newDraftId);
  const upload = useUploadFile(entityType, draftId, { skipGlobalToast: true });
  const input = useRef<HTMLInputElement>(null);

  async function pick(file: File) {
    if (!TYPES.includes(file.type)) { toast.error('Choose a JPG, PNG or WebP picture.'); return; }
    if (file.size > MAX_MB * 1024 * 1024) { toast.error(`Keep the picture under ${MAX_MB} MB so it loads fast on phones.`); return; }
    try {
      const saved = await upload.upload(file, category);
      onChange(fullAddress ? resolveFileUrl(saved) : saved.url);
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Could not upload the picture. Try again.'));
    }
  }

  return (
    <div>
      <span className={LABEL}>Picture (optional)</span>
      <div className="flex flex-wrap items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {value && <img src={resolveMediaUrl(value)} alt="Picture of the card" className="h-14 w-20 border-2 border-gray-200 object-cover" />}
        <ActionButton size="sm" tone="navy" icon={<ImagePlus className="h-3.5 w-3.5" />} loading={upload.isPending} onClick={() => input.current?.click()}>{upload.isPending ? 'Uploading…' : value ? 'Change picture' : 'Upload picture'}</ActionButton>
        {value && <ActionButton size="sm" tone="ghostRed" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => onChange(null)}>Remove</ActionButton>}
        <input ref={input} type="file" accept={TYPES.join(',')} hidden aria-label="Picture file" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void pick(file); }} />
      </div>
      <p className="mt-1 text-[11px] text-gray-500">JPG, PNG or WebP, up to {MAX_MB} MB. About 1000 × 500 for a wide card.</p>
    </div>
  );
}
