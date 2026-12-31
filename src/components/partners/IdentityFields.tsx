'use client';

import { INPUT } from '@/components/admin-kit/AdminKit';
import type { PaperCategory, PartnerIdentity, PartnerIdentityInput } from '@/lib/hooks/useOnboarding';
import { ValidityPill } from './PaperCards';
import { PaperField } from './PaperField';
import { Field } from './PartnerSheet';

type FileField = 'panFileId' | 'aadhaarFileId' | 'aadhaarBackFileId' | 'photoFileId' | 'gstFileId' | 'bankFileId' | 'licenceFileId' | 'licenceBackFileId';
export type IdentityDraft = { pan: string; aadhaarLast4: string; licence: string; licenceUntil: string } & Record<FileField, string>;

export const identityDraft = (saved?: PartnerIdentity | null): IdentityDraft => ({
  pan: saved?.panMasked ?? '', aadhaarLast4: saved?.aadhaarLast4 ?? '', licence: saved?.drivingLicence?.numberMasked ?? '', licenceUntil: saved?.drivingLicence?.expiresAt ?? '',
  panFileId: saved?.panFileId ?? '', aadhaarFileId: saved?.aadhaarFileId ?? '', aadhaarBackFileId: saved?.aadhaarBackFileId ?? '',
  photoFileId: saved?.photoFileId ?? '', gstFileId: saved?.gstFileId ?? '', bankFileId: saved?.bankFileId ?? '',
  licenceFileId: saved?.drivingLicence?.fileId ?? '', licenceBackFileId: saved?.drivingLicence?.backFileId ?? '',
});

/** Number, last day and picture belong together; leaving all of them empty is fine. */
export function licenceProblem(d: IdentityDraft): string | null {
  if (!d.licence.trim() && !d.licenceUntil && !d.licenceFileId && !d.licenceBackFileId) return null;
  return !d.licence.trim() ? 'Enter the number on the driving licence, or leave the licence empty.'
    : !d.licenceUntil ? 'Enter until when the driving licence is valid.'
      : !d.licenceFileId ? 'Add a photo or PDF of the driving licence.' : null;
}

/** Only what was filled in. A masked number going back unchanged means "same as before", null takes a back side away. */
export function identityInput(d: IdentityDraft, saved?: PartnerIdentity | null): PartnerIdentityInput | undefined {
  const back = (now: string, before?: string | null) => now || (before ? null : undefined);
  const [aadhaarBack, licenceBack] = [back(d.aadhaarBackFileId, saved?.aadhaarBackFileId), back(d.licenceBackFileId, saved?.drivingLicence?.backFileId)];
  const input: PartnerIdentityInput = {
    ...(d.pan.trim() ? { panNumber: d.pan.trim() } : {}),
    ...(d.aadhaarLast4 ? { aadhaarLast4: d.aadhaarLast4 } : {}),
    ...Object.fromEntries((['panFileId', 'aadhaarFileId', 'photoFileId', 'gstFileId', 'bankFileId'] as const).filter((k) => d[k]).map((k) => [k, d[k]])),
    ...(aadhaarBack !== undefined ? { aadhaarBackFileId: aadhaarBack } : {}),
    ...(d.licence.trim() ? { drivingLicence: { number: d.licence.trim(), expiresAt: d.licenceUntil, fileId: d.licenceFileId, ...(licenceBack !== undefined ? { backFileId: licenceBack } : {}) } } : {}),
  };
  return Object.keys(input).length ? input : undefined;
}

/** `company`: a vendor. Its PAN number has its own place in the form, and it has a GST certificate, a bank proof and the owner's photo. */
export function IdentityFields({ value, onChange, saved, category = 'EMPLOYEE_DOCUMENT', company, disabled }: { value: IdentityDraft; onChange: (next: IdentityDraft) => void; saved?: PartnerIdentity | null; category?: PaperCategory; company?: boolean; disabled?: boolean }) {
  const set = (patch: Partial<IdentityDraft>) => onChange({ ...value, ...patch });
  const paper = (key: FileField, label: string, removable = false) => (
    <PaperField label={label} fileId={value[key]} category={category} disabled={disabled} onChange={(id) => set({ [key]: id })} onRemove={removable ? () => set({ [key]: '' }) : undefined} />
  );
  const licence = saved?.drivingLicence;
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <div className="space-y-2">
        {company ? <p className="text-xs font-bold text-gray-600">PAN card</p>
          : <Field label="PAN" htmlFor="id-pan"><input id="id-pan" autoComplete="off" maxLength={10} className={`${INPUT} font-mono`} value={value.pan} disabled={disabled} placeholder="ABCDE1234F" onChange={(e) => set({ pan: e.target.value.toUpperCase() })} /></Field>}
        {paper('panFileId', 'PAN card')}
      </div>
      <div className="space-y-2">
        <Field label="Aadhaar, last 4 digits" htmlFor="id-aadhaar"><input id="id-aadhaar" inputMode="numeric" autoComplete="off" maxLength={4} className={`${INPUT} font-mono`} value={value.aadhaarLast4} disabled={disabled} placeholder="1234" onChange={(e) => set({ aadhaarLast4: e.target.value.replace(/\D/g, '') })} /></Field>
        {paper('aadhaarFileId', 'Aadhaar front')}
        {paper('aadhaarBackFileId', 'Aadhaar back', true)}
      </div>
      {company && (
        <>
          <div className="space-y-2"><p className="text-xs font-bold text-gray-600">Photo of the owner</p>{paper('photoFileId', 'photo')}</div>
          <div className="space-y-2"><p className="text-xs font-bold text-gray-600">GST certificate and bank proof</p>{paper('gstFileId', 'GST certificate')}{paper('bankFileId', 'bank proof')}</div>
        </>
      )}
      <fieldset className="space-y-3 border-2 border-gray-200 p-3 sm:col-span-2">
        <legend className="px-1 text-xs font-bold text-gray-600">Driving licence <span className="font-medium">(only if they drive)</span></legend>
        {licence && <ValidityPill validity={licence.status} until={licence.expiresAt} />}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Licence number" htmlFor="id-licence" hint={licence ? 'Hidden for safety. Type the full number to change it.' : undefined}><input id="id-licence" autoComplete="off" maxLength={20} className={`${INPUT} font-mono`} value={value.licence} disabled={disabled} placeholder="MH12 20110012345" onChange={(e) => set({ licence: e.target.value.toUpperCase() })} /></Field>
          <Field label="Valid until" htmlFor="id-licence-until"><input id="id-licence-until" type="date" className={INPUT} value={value.licenceUntil} disabled={disabled} onChange={(e) => set({ licenceUntil: e.target.value })} /></Field>
          {paper('licenceFileId', 'licence front')}
          {paper('licenceBackFileId', 'licence back', true)}
        </div>
      </fieldset>
    </div>
  );
}
