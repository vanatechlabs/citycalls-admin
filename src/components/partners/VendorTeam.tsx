'use client';

import { useId, useState } from 'react';
import { FileText, Pencil, Plus, Users } from 'lucide-react';
import { ActionButton, INPUT, Panel, Pill, timeAgo } from '@/components/admin-kit/AdminKit';
import { usePermission } from '@/lib/hooks/useAuth';
import { useOnboardingOptions } from '@/lib/hooks/useSkills';
import { useSaveTechnician, useVendorTeam, type VendorTeamMember } from '@/lib/hooks/useVendors';
import { IdentityFields, identityDraft, identityInput, licenceProblem } from './IdentityFields';
import { ValidityPill } from './PaperCards';
import { TechnicianPapers } from './TechnicianPapers';
import { Field, FormFooter, FormSection, PartnerSheet } from './PartnerSheet';
import { PersonPhoto, PhotoField } from './PhotoField';
import { draftOf, labelOf, ProfileFields, profileInput, profileProblem } from './ProfileFields';
import { VendorAppPill } from './VendorAppStatus';

function TechnicianForm({ vendorId, technician, onClose }: { vendorId: string; technician?: VendorTeamMember; onClose: () => void }) {
  const id = useId();
  const save = useSaveTechnician(vendorId);
  const saving = save.isPending;
  const [person, setPerson] = useState({ name: '', mobile: '', email: '' });
  const [active, setActive] = useState(technician?.active ?? true);
  const [photo, setPhoto] = useState<{ fileId?: string; url?: string | null }>({ url: technician?.photoUrl });
  const [profile, setProfile] = useState(() => draftOf(technician?.partnerProfile));

  const [identity, setIdentity] = useState(() => identityDraft(technician?.identity));

  const missing = !technician && person.name.trim().length < 2 ? 'Enter the full name.'
    : !technician && person.mobile.replace(/\D/g, '').length < 10 ? 'Enter the 10-digit mobile number.'
      : profileProblem(profile) ?? licenceProblem(identity);

  const submit = async () => {
    if (missing) return;
    const body = {
      ...(technician ? { active } : { name: person.name.trim(), mobile: person.mobile.trim(), ...(person.email.trim() ? { email: person.email.trim() } : {}) }),
      ...(photo.fileId ? { profilePhotoFileId: photo.fileId } : {}),
      partnerProfile: profileInput(profile),
      identity: identityInput(identity, technician?.identity),
    };
    try {
      await save.mutateAsync({ id: technician?._id, body });
      onClose();
    } catch {
      // The form shows what the server said.
    }
  };

  return (
    <form onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      <FormSection title="Person" hint={technician ? undefined : 'They get a login for the Vendor app with this number and sign in with an OTP.'}>
        {technician && <VendorAppPill status={technician.vendorApp} />}
        <PhotoField entityType="VENDOR_TECHNICIAN_PHOTO" url={photo.url} disabled={saving} onChange={setPhoto} />
        {!technician ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Full name" required htmlFor={`${id}-name`}><input id={`${id}-name`} className={INPUT} maxLength={80} value={person.name} disabled={saving} onChange={(e) => setPerson({ ...person, name: e.target.value })} /></Field>
            <Field label="Mobile number" required htmlFor={`${id}-mobile`}><input id={`${id}-mobile`} type="tel" inputMode="tel" maxLength={16} className={INPUT} value={person.mobile} disabled={saving} onChange={(e) => setPerson({ ...person, mobile: e.target.value })} /></Field>
            <Field label="Email" htmlFor={`${id}-email`}><input id={`${id}-email`} type="email" maxLength={120} className={INPUT} value={person.email} disabled={saving} onChange={(e) => setPerson({ ...person, email: e.target.value })} /></Field>
          </div>
        ) : (
          <label className="flex cursor-pointer items-start gap-2 text-sm font-semibold text-[#334155]">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#3e8914]" checked={active} disabled={saving} onChange={(e) => setActive(e.target.checked)} />
            <span>Switched on<span className="block text-xs font-medium text-gray-500">Off means: no new jobs, and signed out of the Vendor app.</span></span>
          </label>
        )}
      </FormSection>
      <ProfileFields value={profile} onChange={setProfile} papers="VENDOR_DOCUMENT" disabled={saving} />
      <FormSection title="ID proof" hint="Kept private. Of the Aadhaar only the last 4 digits are stored: upload a copy with the first 8 covered.">
        <IdentityFields category="VENDOR_DOCUMENT" value={identity} onChange={setIdentity} saved={technician?.identity} disabled={saving} />
      </FormSection>
      <FormFooter error={save.error} missing={missing} saving={saving} label={technician ? 'Save changes' : 'Add technician'} onCancel={onClose} />
    </form>
  );
}

export function VendorTeam({ vendorId, companyName }: { vendorId: string; companyName: string }) {
  const canEdit = usePermission('vendors', 'edit');
  const team = useVendorTeam(vendorId);
  const { data: options } = useOnboardingOptions();
  const [open, setOpen] = useState<VendorTeamMember | 'NEW' | null>(null);
  const [papersOf, setPapersOf] = useState<string | null>(null);
  const shown = team.data?.find((t) => t._id === papersOf);
  return (
    <Panel title="Technicians" icon={<Users className="h-5 w-5" />} tone="navy"
      actions={canEdit && <ActionButton size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => setOpen('NEW')}>Add technician</ActionButton>}>
      {team.isLoading && <p className="text-sm text-gray-500">Loading…</p>}
      {team.isError && <p className="text-sm font-semibold text-red-600">Could not load the team.</p>}
      {team.data?.length === 0 && <p className="text-sm text-gray-500">No technicians yet. The owner can add them in the Vendor app too.</p>}
      <ul className="divide-y divide-gray-100">
        {team.data?.map((t) => {
          const skills = t.partnerProfile?.skillKeys.map((k) => labelOf(options?.skills, k)) ?? t.skills;
          return (
            <li key={t._id} className="flex flex-wrap items-start justify-between gap-3 py-3">
              <div className="flex min-w-0 items-start gap-3">
                <PersonPhoto url={t.photoUrl} name={t.userId?.name} />
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-[#4B1426]">{t.userId?.name ?? 'Login removed'}{!t.active && <Pill>Switched off</Pill>}</p>
                  <p className="text-xs text-gray-500">{t.userId?.mobile}{skills.length ? ` · ${skills.join(', ')}` : ''}</p>
                  <p className="text-[11px] text-gray-400">{t.userId?.lastLoginAt ? `Signed in ${timeAgo(t.userId.lastLoginAt)}` : 'Not signed in yet'}</p>
                  {t.drivingLicence && <ValidityPill what="Licence" validity={t.drivingLicence.status} until={t.drivingLicence.expiresAt} />}
                </div>
              </div>
              <div className="flex flex-wrap items-start gap-2">
                <VendorAppPill status={t.vendorApp} />
                {canEdit && <ActionButton size="sm" tone="outline" icon={<FileText className="h-3.5 w-3.5" />} onClick={() => setPapersOf(t._id)}>Papers</ActionButton>}
                {canEdit && <ActionButton size="sm" tone="outline" icon={<Pencil className="h-3.5 w-3.5" />} onClick={() => setOpen(t)}>Edit</ActionButton>}
              </div>
            </li>
          );
        })}
      </ul>
      <PartnerSheet open={!!open} onClose={() => setOpen(null)} title={open === 'NEW' ? 'Add technician' : `Edit ${open?.userId?.name ?? 'technician'}`} description={companyName}>
        {open && <TechnicianForm vendorId={vendorId} technician={open === 'NEW' ? undefined : open} onClose={() => setOpen(null)} />}
      </PartnerSheet>
      <PartnerSheet open={!!shown} onClose={() => setPapersOf(null)} title={`Papers of ${shown?.userId?.name ?? 'technician'}`} description={companyName}>
        {shown && <div className="p-4 sm:p-6"><TechnicianPapers vendorId={vendorId} technician={shown} /></div>}
      </PartnerSheet>
    </Panel>
  );
}
