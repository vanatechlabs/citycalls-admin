'use client';

import { useId, useState } from 'react';
import { INPUT, SELECT, SELECT_ARROW } from '@/components/admin-kit/AdminKit';
import { usePermission } from '@/lib/hooks/useAuth';
import { useSaveVendor, type VendorDetail, type VendorInput } from '@/lib/hooks/useVendors';
import { IdentityFields, identityDraft, identityInput, licenceProblem } from './IdentityFields';
import { Field, FormFooter, FormSection } from './PartnerSheet';
import { draftOf, ProfileFields, profileInput, profileProblem } from './ProfileFields';

// One form for a vendor company: who they are, the owner's login for the
// Vendor app, the work they do and the money details.

const tenDigits = (mobile: string) => mobile.replace(/\D/g, '').length >= 10;

/** A profile from before pincodes lived in it starts with the company's older list. */
function startProfile(vendor?: VendorDetail) {
  const draft = draftOf(vendor?.partnerProfile);
  return draft.preferredPincodes.length ? draft : { ...draft, preferredPincodes: vendor?.serviceAreas?.pinCodes ?? [] };
}

export function VendorForm({ vendor, onClose, onSaved }: { vendor?: VendorDetail; onClose: () => void; onSaved?: (vendorId: string) => void }) {
  const id = useId();
  const save = useSaveVendor();
  const saving = save.isPending;
  const approvesBank = usePermission('vendors', 'approveBank');
  const first = vendor?.contactPersons?.[0];

  const [company, setCompany] = useState({ name: vendor?.companyName ?? '', contact: first?.name ?? '', mobile: first?.mobile ?? '', email: first?.email ?? '', gst: vendor?.gst ?? '', pan: vendor?.pan ?? '' });
  const [ownerLogin, setOwnerLogin] = useState(true);
  const [active, setActive] = useState(vendor?.active ?? true);
  const [commission, setCommission] = useState({ model: vendor?.commissionModel ?? 'FIXED', rate: String(vendor?.commissionRate ?? '') });
  const savedBank = { accountNumber: vendor?.bankDetails?.accountNumber ?? '', ifsc: vendor?.bankDetails?.ifsc ?? '', accountHolderName: vendor?.bankDetails?.accountHolderName ?? '' };
  const [bank, setBank] = useState(savedBank);
  const [agreement, setAgreement] = useState({ url: vendor?.agreement?.url ?? '', expiryDate: vendor?.agreement?.expiryDate?.slice(0, 10) ?? '' });
  const [profile, setProfile] = useState(() => startProfile(vendor));
  const [identity, setIdentity] = useState(() => ({ ...identityDraft(vendor?.identity), pan: '' }));
  const set = (patch: Partial<typeof company>) => setCompany((now) => ({ ...now, ...patch }));

  const makesLogin = !vendor && ownerLogin;
  const bankChanged = (Object.keys(bank) as (keyof typeof bank)[]).some((k) => bank[k].trim() !== savedBank[k]);
  const rate = Number(commission.rate || 0);
  const missing = company.name.trim().length < 2 ? 'Enter the company name.'
    : company.contact.trim().length < 2 ? 'Enter the owner’s name.'
      : makesLogin && !tenDigits(company.mobile) ? 'Enter the owner’s 10-digit mobile number.'
        : !company.mobile.trim() ? 'Enter a mobile number.'
          : !Number.isFinite(rate) || rate < 0 || rate > 100 ? 'Commission is between 0 and 100%.'
            : bankChanged && Object.values(bank).some((v) => !v.trim()) ? 'For the bank account, fill in the number, IFSC and account holder.'
              : !!agreement.url.trim() !== !!agreement.expiryDate ? 'For the agreement, fill in the link and the expiry date.'
                : profileProblem(profile) ?? licenceProblem(identity);

  const submit = async () => {
    if (missing) return;
    const contact = { name: company.contact.trim(), mobile: company.mobile.trim(), ...(company.email.trim() ? { email: company.email.trim() } : {}) };
    const body: VendorInput = {
      companyName: company.name.trim(),
      // The other contacts and the first one's consents stay as they are.
      contactPersons: [{ ...first, ...contact }, ...(vendor?.contactPersons?.slice(1) ?? [])],
      ...(makesLogin ? { ownerLogin: contact } : {}),
      gst: company.gst.trim(),
      ...(company.pan.trim() ? { pan: company.pan.trim() } : {}),
      commissionModel: commission.model,
      ...(commission.rate.trim() ? { commissionRate: rate } : {}),
      ...(bankChanged ? { bankDetails: { accountNumber: bank.accountNumber.trim(), ifsc: bank.ifsc.trim(), accountHolderName: bank.accountHolderName.trim() } } : {}),
      ...(agreement.url.trim() ? { agreement: { url: agreement.url.trim(), expiryDate: agreement.expiryDate } } : {}),
      ...(vendor ? { active } : {}),
      partnerProfile: profileInput(profile),
      identity: identityInput(identity, vendor?.identity),
    };
    try {
      const saved = await save.mutateAsync({ id: vendor?._id, body });
      onClose();
      onSaved?.(saved._id);
    } catch {
      // The form shows what the server said.
    }
  };

  return (
    <form onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      <FormSection title="Company">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Company name" required htmlFor={`${id}-company`} className="sm:col-span-2"><input id={`${id}-company`} className={INPUT} maxLength={120} value={company.name} disabled={saving} onChange={(e) => set({ name: e.target.value })} /></Field>
          <Field label="Owner or contact person" required htmlFor={`${id}-contact`}><input id={`${id}-contact`} className={INPUT} maxLength={80} value={company.contact} disabled={saving} onChange={(e) => set({ contact: e.target.value })} /></Field>
          <Field label="Mobile number" required htmlFor={`${id}-mobile`}><input id={`${id}-mobile`} type="tel" inputMode="tel" maxLength={16} className={INPUT} value={company.mobile} disabled={saving} onChange={(e) => set({ mobile: e.target.value })} /></Field>
          <Field label="Email" htmlFor={`${id}-email`}><input id={`${id}-email`} type="email" maxLength={120} className={INPUT} value={company.email} disabled={saving} onChange={(e) => set({ email: e.target.value })} /></Field>
        </div>
        {!vendor ? (
          <label className="flex cursor-pointer items-start gap-2 text-sm font-semibold text-[#334155]">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#3e8914]" checked={ownerLogin} disabled={saving} onChange={(e) => setOwnerLogin(e.target.checked)} />
            <span>Make the owner&apos;s login for the Vendor app<span className="block text-xs font-medium text-gray-500">They sign in with an OTP on this mobile number.</span></span>
          </label>
        ) : (
          <label className="flex cursor-pointer items-start gap-2 text-sm font-semibold text-[#334155]">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#3e8914]" checked={active} disabled={saving} onChange={(e) => setActive(e.target.checked)} />
            <span>Switched on<span className="block text-xs font-medium text-gray-500">Off means: no new jobs, and the whole company is signed out of the Vendor app.</span></span>
          </label>
        )}
      </FormSection>

      <ProfileFields value={profile} onChange={setProfile} papers="VENDOR_DOCUMENT" disabled={saving} />

      <FormSection title="Tax and commission">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="GST number" htmlFor={`${id}-gst`}><input id={`${id}-gst`} maxLength={15} className={`${INPUT} font-mono`} value={company.gst} disabled={saving} onChange={(e) => set({ gst: e.target.value.toUpperCase() })} /></Field>
          <Field label="PAN" htmlFor={`${id}-pan`}><input id={`${id}-pan`} maxLength={10} autoComplete="off" className={`${INPUT} font-mono`} value={company.pan} disabled={saving} placeholder="ABCDE1234F" onChange={(e) => set({ pan: e.target.value.toUpperCase() })} /></Field>
          <Field label="Commission" htmlFor={`${id}-model`} hint={commission.model === 'SERVICE_WISE' ? 'Set the rate of each service on the vendor’s page.' : 'What CityCalls keeps of each job.'}>
            <select id={`${id}-model`} className={SELECT} style={{ backgroundImage: SELECT_ARROW }} value={commission.model} disabled={saving} onChange={(e) => setCommission({ ...commission, model: e.target.value as 'FIXED' | 'SERVICE_WISE' })}>
              <option value="FIXED">One rate for every job</option>
              <option value="SERVICE_WISE">A rate for each service</option>
            </select>
          </Field>
          {commission.model === 'FIXED' && <Field label="Rate (%)" htmlFor={`${id}-rate`}><input id={`${id}-rate`} type="number" min={0} max={100} step="0.01" className={INPUT} value={commission.rate} disabled={saving} onChange={(e) => setCommission({ ...commission, rate: e.target.value })} /></Field>}
        </div>
      </FormSection>

      <FormSection title="Documents" hint="Photos or PDFs, kept private. Of the Aadhaar only the last 4 digits are stored: upload a copy with the first 8 covered.">
        <IdentityFields company category="VENDOR_DOCUMENT" value={identity} onChange={setIdentity} saved={vendor?.identity} disabled={saving} />
      </FormSection>

      <FormSection title="Bank account" hint={approvesBank ? 'A new account is used right after you save.' : 'A new account is used only after someone from finance approves it.'}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Account number" htmlFor={`${id}-account`} hint={savedBank.accountNumber ? 'Hidden for safety. Type the full number to change it.' : undefined}><input id={`${id}-account`} inputMode="numeric" autoComplete="off" maxLength={24} className={`${INPUT} font-mono`} value={bank.accountNumber} disabled={saving} onChange={(e) => setBank({ ...bank, accountNumber: e.target.value })} /></Field>
          <Field label="IFSC" htmlFor={`${id}-ifsc`}><input id={`${id}-ifsc`} autoComplete="off" maxLength={11} className={`${INPUT} font-mono`} value={bank.ifsc} disabled={saving} placeholder="ABCD0123456" onChange={(e) => setBank({ ...bank, ifsc: e.target.value.toUpperCase() })} /></Field>
          <Field label="Account holder" htmlFor={`${id}-holder`} className="sm:col-span-2"><input id={`${id}-holder`} autoComplete="off" maxLength={120} className={INPUT} value={bank.accountHolderName} disabled={saving} onChange={(e) => setBank({ ...bank, accountHolderName: e.target.value })} /></Field>
        </div>
      </FormSection>

      <FormSection title="Agreement">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Link to the agreement" htmlFor={`${id}-url`}><input id={`${id}-url`} type="url" className={INPUT} value={agreement.url} disabled={saving} placeholder="https://" onChange={(e) => setAgreement({ ...agreement, url: e.target.value })} /></Field>
          <Field label="Valid until" htmlFor={`${id}-until`}><input id={`${id}-until`} type="date" className={INPUT} value={agreement.expiryDate} disabled={saving} onChange={(e) => setAgreement({ ...agreement, expiryDate: e.target.value })} /></Field>
        </div>
      </FormSection>

      <FormFooter error={save.error} missing={missing} saving={saving} label={vendor ? 'Save changes' : 'Add vendor'} onCancel={onClose} />
    </form>
  );
}
