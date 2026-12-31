'use client';

import { useRef, useState, type ChangeEvent } from 'react';
import { FileText, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import { PAPER_UPLOAD_TYPES, useUploadPaper, type PaperCategory } from '@/lib/hooks/useOnboarding';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import { ActionButton } from '@/components/admin-kit/AdminKit';
import { PaperThumb, PaperViewer } from './PaperViewer';

const MAX_MB = 10;

/** Says what is wrong with a picked paper, or null when it is fine. */
function paperProblem(file: File): string | null {
  if (!PAPER_UPLOAD_TYPES.includes(file.type)) return 'Use a JPG, PNG or PDF file.';
  return file.size > MAX_MB * 1024 * 1024 ? `The file is larger than ${MAX_MB} MB.` : null;
}

/** Opens a private paper on top of the page. */
export function ViewPaper({ fileId, name, className = '' }: { fileId: string; name: string; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`inline-flex min-w-0 items-center gap-1.5 text-sm font-semibold text-[#2563eb] hover:underline ${className}`}>
        <FileText className="h-4 w-4 shrink-0" /><span className="truncate">{name}</span>
      </button>
      {open && <PaperViewer papers={[{ fileId, name }]} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Picks a file, sends it to private storage and hands its id over. Every paper of the panel goes through here. */
export function UploadPaper({ label, name, category, folder, onUploaded, disabled }: { label: string; name: string; category: PaperCategory; /** A record that exists already; otherwise the form that saves the id moves it there. */ folder?: { entityType: string; entityId: string }; onUploaded: (fileId: string) => unknown; disabled?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const upload = useUploadPaper();
  const [busy, setBusy] = useState(false);

  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const problem = paperProblem(file);
    if (problem) { toast.error(problem); return; }
    setBusy(true);
    try {
      await onUploaded((await upload.mutateAsync({ file, category, ...folder }))._id);
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Upload failed. Try again.'));
    } finally { setBusy(false); }
  };

  return (
    <>
      <ActionButton size="sm" tone="outline" aria-label={`${label}: ${name}`} icon={<Upload className="h-3.5 w-3.5" />} loading={busy} disabled={disabled} onClick={() => input.current?.click()}>{busy ? 'Uploading…' : label}</ActionButton>
      <input ref={input} type="file" accept={PAPER_UPLOAD_TYPES.join(',')} aria-label={name} className="hidden" onChange={(e) => void pick(e)} />
    </>
  );
}

/** One paper in a form: add it, look at it, replace it. */
export function PaperField({ label, fileId, onChange, onRemove, category, disabled }: { label: string; fileId?: string | null; onChange: (fileId: string) => void; onRemove?: () => void; category: PaperCategory; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-2">
      {fileId && <PaperThumb paper={{ fileId, name: label }} className="h-12 w-16" onOpen={() => setOpen(true)} />}
      <UploadPaper label={fileId ? 'Replace' : `Add ${label}`} name={label} category={category} disabled={disabled} onUploaded={onChange} />
      {fileId && onRemove && <ActionButton size="sm" tone="outline" aria-label={`Take away ${label}`} icon={<X className="h-3.5 w-3.5" />} disabled={disabled} onClick={onRemove} />}
      {open && fileId && <PaperViewer papers={[{ fileId, name: label }]} onClose={() => setOpen(false)} />}
    </div>
  );
}
