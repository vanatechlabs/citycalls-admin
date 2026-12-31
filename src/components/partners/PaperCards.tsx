'use client';

import { useState } from 'react';
import { CheckCircle2, History, RotateCcw, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { ActionButton, INPUT, Pill, timeAgo, type PillTone } from '@/components/admin-kit/AdminKit';
import {
  apiErrorMessages,
  type PaperCategory, type PaperItem, type PaperKind, type PaperState, type PartnerIdentityInput, type PartnerPaper, type PartnerProfile, type PartnerProfileInput, type ReplacedPaper, type Validity,
} from '@/lib/hooks/useOnboarding';
import { UploadPaper } from './PaperField';
import { PaperThumb, PaperViewer, type ShownPaper } from './PaperViewer';
import { photoSrc, UploadPhoto } from './PhotoField';

// Every paper of a partner, the same on all pages: what is there with a small
// preview, what is missing with an add button, and the office's check.

export const PAPER_NAME: Record<PaperKind, string> = { PHOTO: 'Photo', AADHAAR: 'Aadhaar', PAN: 'PAN card', DRIVING_LICENCE: 'Driving licence', GST: 'GST certificate', BANK: 'Bank proof', CERTIFICATE: 'Certificate' };
const STATE: Record<PaperState, { label: string; tone: PillTone }> = {
  NOT_ADDED: { label: 'Not added yet', tone: 'gray' }, ADDED: { label: 'Added', tone: 'green' }, PENDING: { label: 'To check', tone: 'amber' }, VERIFIED: { label: 'Verified', tone: 'green' }, REJECTED: { label: 'Rejected', tone: 'red' },
};
const day = (date: string) => new Date(`${date.slice(0, 10)}T12:00:00+05:30`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });

/** VALID, EXPIRING (30 days) or EXPIRED, with the date. */
export function ValidityPill({ validity, until, what = '' }: { validity: Validity; until: string; what?: string }) {
  const text = { VALID: 'valid until', EXPIRING: 'expires on', EXPIRED: 'expired on' }[validity];
  const label = `${what ? `${what} ` : ''}${text} ${day(until)}`;
  return <Pill tone={{ VALID: 'green', EXPIRING: 'amber', EXPIRED: 'red' }[validity] as PillTone}>{label[0].toUpperCase() + label.slice(1)}</Pill>;
}

export interface PaperChange { paper: PartnerPaper; side: 'FRONT' | 'BACK'; fileId: string; licence?: { number: string; expiresAt: string } }
export interface PaperReview { item: PaperItem; status: 'PENDING' | 'VERIFIED' | 'REJECTED'; note?: string }

/** The change as the record's own form would send it. `company`: a vendor, whose owner's photo is a private paper. */
export function changeBody({ paper, side, fileId, licence }: PaperChange, { profile, company }: { profile?: PartnerProfile; company?: boolean } = {}): { identity?: PartnerIdentityInput; partnerProfile?: PartnerProfileInput; profilePhotoFileId?: string } {
  const back = side === 'BACK';
  switch (paper.kind) {
    case 'PHOTO': return company ? { identity: { photoFileId: fileId } } : { profilePhotoFileId: fileId };
    case 'AADHAAR': return { identity: back ? { aadhaarBackFileId: fileId } : { aadhaarFileId: fileId } };
    case 'PAN': return { identity: { panFileId: fileId } };
    case 'DRIVING_LICENCE': return { identity: { drivingLicence: { ...licence, ...(back ? { backFileId: fileId } : { fileId }) } } };
    case 'GST': return { identity: { gstFileId: fileId } };
    case 'BANK': return { identity: { bankFileId: fileId } };
    case 'CERTIFICATE': return { partnerProfile: { certificates: (profile?.certificates ?? []).map((c) => (c._id === paper.certificateId ? { ...c, fileId, status: 'PENDING' as const, note: undefined } : c)) } };
  }
}

interface CardProps {
  paper: PartnerPaper;
  category: PaperCategory;
  photoEntity?: 'EMPLOYEE_PHOTO' | 'VENDOR_TECHNICIAN_PHOTO';
  number?: React.ReactNode;
  save?: (change: PaperChange) => Promise<unknown>;
  review?: (review: PaperReview) => Promise<unknown>;
  open: (key: string) => void;
}

function Card({ paper, category, photoEntity, number, save, review, open }: CardProps) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<PaperReview['status'] | null>(null);
  const [licence, setLicence] = useState({ number: '', expiresAt: '' });
  const name = paper.name ?? PAPER_NAME[paper.kind];
  const newLicence = paper.kind === 'DRIVING_LICENCE' && !paper.number;
  const publicPhoto = paper.kind === 'PHOTO' && !!photoEntity;

  const add = async (side: 'FRONT' | 'BACK', fileId: string) => {
    try {
      await save!({ paper, side, fileId, ...(newLicence ? { licence } : {}) });
      setLicence({ number: '', expiresAt: '' });
    } catch (err) { toast.error(apiErrorMessages(err, 'Could not save the document.').join(' ')); }
  };
  const check = async (status: PaperReview['status']) => {
    if (status === 'REJECTED' && note.trim().length < 3) { toast.error('Write what is wrong so the partner can fix it.'); return; }
    setBusy(status);
    try {
      await review!({ item: paper.item!, status, note: note.trim() || undefined });
      setNote('');
    } catch (err) { toast.error(apiErrorMessages(err, 'Could not save.').join(' ')); } finally { setBusy(null); }
  };

  const slot = (side: 'FRONT' | 'BACK') => {
    const fileId = side === 'FRONT' ? paper.front : paper.back;
    const src = side === 'FRONT' && !fileId && paper.photoUrl ? photoSrc(paper.photoUrl) : null;
    const title = paper.twoSided ? `${name}, ${side === 'FRONT' ? 'front' : 'back'}` : name;
    const there = !!(fileId || src);
    return (
      <div key={side} className="min-w-0 space-y-1.5">
        {paper.twoSided && <p className="text-[11px] font-bold text-gray-500">{side === 'FRONT' ? 'Front' : 'Back'}</p>}
        {there ? <PaperThumb paper={{ fileId, src, name: title }} onOpen={() => open(fileId ?? src!)} />
          : <p className="flex h-20 w-28 items-center justify-center border-2 border-dashed border-gray-300 text-[11px] font-semibold text-gray-500">Not added yet</p>}
        {save && (publicPhoto
          ? <UploadPhoto entityType={photoEntity!} label={there ? 'Replace' : 'Add'} onUploaded={(photo) => add(side, photo.fileId)} />
          : <UploadPaper label={there ? 'Replace' : 'Add'} name={title} category={category} disabled={newLicence && (!licence.number.trim() || !licence.expiresAt || side === 'BACK')} onUploaded={(id) => add(side, id)} />)}
      </div>
    );
  };

  return (
    <li className={`space-y-3 border-2 p-3 ${paper.status === 'VERIFIED' ? 'border-[#a5d6a7] bg-[#e8f5e9]/40' : paper.status === 'REJECTED' ? 'border-[#fca5a5] bg-[#fee2e2]/40' : 'border-gray-200 bg-white'}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="min-w-0 text-sm font-bold wrap-break-word text-[#233D4D]">{name}</p>
        <Pill tone={STATE[paper.status].tone}>{STATE[paper.status].label}</Pill>
      </div>
      {(paper.number || paper.validity) && (
        <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[#334155]">
          {number ?? (paper.number && <span className={paper.kind === 'AADHAAR' ? '' : 'font-mono'}>{paper.kind === 'AADHAAR' ? `Ends with ${paper.number}` : paper.number}</span>)}
          {paper.validity && paper.expiresAt && <ValidityPill validity={paper.validity} until={paper.expiresAt} />}
        </div>
      )}
      {newLicence && save && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <input aria-label="Licence number" autoComplete="off" maxLength={20} placeholder="Licence number" className={`${INPUT} py-1.5 font-mono text-xs`} value={licence.number} onChange={(e) => setLicence({ ...licence, number: e.target.value.toUpperCase() })} />
          <input aria-label="Licence valid until" title="Valid until" type="date" className={`${INPUT} py-1.5 text-xs`} value={licence.expiresAt} onChange={(e) => setLicence({ ...licence, expiresAt: e.target.value })} />
          <p className="text-[11px] text-gray-500 sm:col-span-2">Only for people who drive. Fill in the number and the last valid day, then add the picture.</p>
        </div>
      )}
      <div className="flex flex-wrap gap-4">{slot('FRONT')}{paper.twoSided && slot('BACK')}</div>
      {paper.note && <p className="text-xs text-gray-600">Note: {paper.note}</p>}
      {review && paper.item && paper.status !== 'NOT_ADDED' && (
        <div className="space-y-2">
          <input aria-label={`Note about ${name}`} className={`${INPUT} py-1.5 text-xs`} maxLength={300} value={note} disabled={!!busy} placeholder="Note (needed to reject)" onChange={(e) => setNote(e.target.value)} />
          <div className="flex flex-wrap gap-1.5">
            {paper.status !== 'VERIFIED' && <ActionButton size="sm" tone="green" icon={<CheckCircle2 className="h-3.5 w-3.5" />} loading={busy === 'VERIFIED'} disabled={!!busy} onClick={() => void check('VERIFIED')}>Verify</ActionButton>}
            {paper.status !== 'REJECTED' && <ActionButton size="sm" tone="ghostRed" icon={<XCircle className="h-3.5 w-3.5" />} loading={busy === 'REJECTED'} disabled={!!busy} onClick={() => void check('REJECTED')}>Reject</ActionButton>}
            {paper.status !== 'PENDING' && <ActionButton size="sm" tone="outline" icon={<RotateCcw className="h-3.5 w-3.5" />} loading={busy === 'PENDING'} disabled={!!busy} onClick={() => void check('PENDING')}>Reset</ActionButton>}
          </div>
        </div>
      )}
    </li>
  );
}

export function PaperCards({ papers, category, photoEntity, save, review, mayReview, numberOf, replaced = [] }: {
  papers: PartnerPaper[];
  category: PaperCategory;
  /** Set for employees and technicians, whose photo customers see. */
  photoEntity?: CardProps['photoEntity'];
  /** Missing = look only. */
  save?: CardProps['save'];
  review?: CardProps['review'];
  mayReview?: (item: PaperItem) => boolean;
  /** Something better than the masked number, e.g. with a "show" button. */
  numberOf?: (paper: PartnerPaper) => React.ReactNode;
  replaced?: ReplacedPaper[];
}) {
  const [shown, setShown] = useState<{ papers: ShownPaper[]; start: number } | null>(null);
  const all = papers.flatMap((p): (ShownPaper & { key: string })[] => {
    const name = p.name ?? PAPER_NAME[p.kind];
    const src = !p.front && p.photoUrl ? photoSrc(p.photoUrl) : null;
    return [
      ...(p.front || src ? [{ key: p.front ?? src!, fileId: p.front, src, name: p.twoSided ? `${name}, front` : name }] : []),
      ...(p.back ? [{ key: p.back, fileId: p.back, name: `${name}, back` }] : []),
    ];
  });
  const old: ShownPaper[] = replaced.map((r) => ({ fileId: r.fileId, name: `${REPLACED_NAME[r.paper]}${r.side === 'BACK' ? ', back' : ''} (replaced ${timeAgo(r.at)})` }));
  return (
    <div className="space-y-3">
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {papers.map((p) => (
          <Card key={p.certificateId ?? p.kind} paper={p} category={category} photoEntity={photoEntity} number={numberOf?.(p)} save={save}
            review={p.item && (mayReview?.(p.item) ?? true) ? review : undefined}
            open={(key) => setShown({ papers: all, start: Math.max(0, all.findIndex((o) => o.key === key)) })} />
        ))}
      </ul>
      {old.length > 0 && (
        <div className="text-xs text-gray-600">
          <p className="mb-1 flex items-center gap-1.5 font-bold"><History className="h-3.5 w-3.5" />Replaced documents</p>
          <ul className="flex flex-wrap gap-x-4 gap-y-1">{old.map((o, i) => <li key={o.fileId}><button type="button" className="font-semibold text-[#2563eb] hover:underline" onClick={() => setShown({ papers: old, start: i })}>{o.name}</button></li>)}</ul>
        </div>
      )}
      {shown && <PaperViewer papers={shown.papers} start={shown.start} onClose={() => setShown(null)} />}
    </div>
  );
}
const REPLACED_NAME: Record<ReplacedPaper['paper'], string> = { pan: 'PAN card', aadhaar: 'Aadhaar', drivingLicence: 'Driving licence', photo: 'Photo', gst: 'GST certificate', bank: 'Bank proof' };
