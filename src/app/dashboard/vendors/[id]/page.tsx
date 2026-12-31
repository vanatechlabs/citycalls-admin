'use client';

import { use, useId, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Ban, Banknote, Building2, FileText, KeyRound, Pencil, Star, TrendingUp, Undo2, Wrench } from 'lucide-react';
import { ActionButton, AdminPage, INPUT, Panel, Pill, StatBox, timeAgo } from '@/components/admin-kit/AdminKit';
import { askReason } from '@/components/partners/confirmAction';
import { Field, FormFooter, FormSection, PartnerSheet } from '@/components/partners/PartnerSheet';
import { ProfileView } from '@/components/partners/ProfileFields';
import { RevealPan } from '@/components/partners/RevealPan';
import { VendorAppPill } from '@/components/partners/VendorAppStatus';
import { VendorForm } from '@/components/partners/VendorForm';
import { VendorPapers } from '@/components/partners/VendorPapers';
import { VendorTeam } from '@/components/partners/VendorTeam';
import { RevealAccount } from '@/components/payouts/RevealAccount';
import { ServiceCommissionEditor } from '@/components/vendors/ServiceCommissionEditor';
import { VendorMoney } from '@/components/vendors/VendorMoney';
import { usePermission } from '@/lib/hooks/useAuth';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import { useSaveVendor, useSetVendorBlacklist, useVendor, useVendorPerformance, type VendorDetail } from '@/lib/hooks/useVendors';

function Line({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="grid grid-cols-1 gap-x-3 py-1.5 text-sm sm:grid-cols-[150px_1fr]"><dt className="text-gray-500">{label}</dt><dd className="min-w-0 font-semibold wrap-break-word text-[#334155]">{children}</dd></div>;
}

function OwnerLoginForm({ vendor, onClose }: { vendor: VendorDetail; onClose: () => void }) {
  const id = useId();
  const save = useSaveVendor();
  const first = vendor.contactPersons?.[0];
  const [owner, setOwner] = useState({ name: first?.name ?? '', mobile: first?.mobile ?? '', email: first?.email ?? '' });
  const missing = owner.name.trim().length < 2 ? 'Enter the owner’s name.' : owner.mobile.replace(/\D/g, '').length < 10 ? 'Enter the 10-digit mobile number.' : null;
  const submit = async () => {
    if (missing) return;
    try {
      await save.mutateAsync({ id: vendor._id, body: { ownerLogin: { name: owner.name.trim(), mobile: owner.mobile.trim(), ...(owner.email.trim() ? { email: owner.email.trim() } : {}) } } });
      onClose();
    } catch {
      // The form shows what the server said.
    }
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      <FormSection title="Owner" hint="They sign in to the Vendor app with an OTP on this number, see all jobs of the company and manage its technicians.">
        <Field label="Full name" required htmlFor={`${id}-name`}><input id={`${id}-name`} className={INPUT} maxLength={80} value={owner.name} disabled={save.isPending} onChange={(e) => setOwner({ ...owner, name: e.target.value })} /></Field>
        <Field label="Mobile number" required htmlFor={`${id}-mobile`}><input id={`${id}-mobile`} type="tel" inputMode="tel" maxLength={16} className={INPUT} value={owner.mobile} disabled={save.isPending} onChange={(e) => setOwner({ ...owner, mobile: e.target.value })} /></Field>
        <Field label="Email" htmlFor={`${id}-email`}><input id={`${id}-email`} type="email" maxLength={120} className={INPUT} value={owner.email} disabled={save.isPending} onChange={(e) => setOwner({ ...owner, email: e.target.value })} /></Field>
      </FormSection>
      <FormFooter error={save.error} missing={missing} saving={save.isPending} label="Make the login" onCancel={onClose} />
    </form>
  );
}

function Performance({ vendorId }: { vendorId: string }) {
  const { data, isLoading } = useVendorPerformance();
  const p = data?.find((row) => row.vendorId === vendorId);
  return (
    <Panel title="Performance" icon={<TrendingUp className="h-5 w-5" />} tone="navy">
      {!p ? <p className="text-sm text-gray-500">{isLoading ? 'Loading…' : 'No jobs yet.'}</p> : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <StatBox label="Jobs given" value={p.total} />
          <StatBox label="Completed" value={p.completed} tone="green" />
          <StatBox label="Open now" value={p.active} tone="orange" />
          <StatBox label="Turned down" value={p.declined} tone="red" />
          <StatBox label="Done in 30 days" value={p.completedLast30} tone="blue" />
          <StatBox label={p.ratingCount ? `Rating (${p.ratingCount})` : 'Rating'} value={p.rating === null ? '—' : <span className="inline-flex items-center gap-1">{p.rating.toFixed(1)}<Star className="h-4 w-4 fill-current" /></span>} tone="purple" />
        </div>
      )}
    </Panel>
  );
}

export default function VendorDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: vendor, isError, error } = useVendor(id);
  const setBlacklist = useSetVendorBlacklist();
  const canEdit = usePermission('vendors', 'edit');
  const seesMoney = usePermission('vendors', 'viewFinancial');
  const [open, setOpen] = useState<'EDIT' | 'OWNER' | null>(null);

  if (isError) return <div className="p-8 text-center font-semibold text-red-600">{apiErrorMessage(error, 'Could not open this vendor.')}</div>;
  if (!vendor) return <div className="p-8 text-center text-gray-500">Loading…</div>;

  const toggleBlacklist = async () => {
    if (vendor.blacklisted) { setBlacklist.mutate({ id, blacklisted: false }); return; }
    const reason = await askReason({ title: `Blacklist ${vendor.companyName}?`, text: 'They get no new jobs until you take them off the list.', placeholder: 'Why?', confirm: 'Blacklist' });
    if (reason) setBlacklist.mutate({ id, blacklisted: true, blacklistReason: reason });
  };
  const contact = vendor.contactPersons?.[0];
  const until = vendor.agreement?.expiryDate ? new Date(vendor.agreement.expiryDate) : null;

  return (
    <AdminPage
      title={vendor.companyName}
      subtitle={[contact?.name, contact?.mobile].filter(Boolean).join(' · ') || 'No contact person yet'}
      actions={
        <>
          <Link href="/dashboard/vendors" className="inline-flex h-9 items-center gap-1 px-2 text-sm font-bold text-[#334155] hover:underline"><ArrowLeft className="h-4 w-4" />All vendors</Link>
          <Pill tone={vendor.blacklisted ? 'red' : vendor.active ? 'green' : 'gray'}>{vendor.blacklisted ? 'Blacklisted' : vendor.active ? 'Switched on' : 'Switched off'}</Pill>
          {canEdit && (
            <>
              <ActionButton tone={vendor.blacklisted ? 'outline' : 'ghostRed'} icon={vendor.blacklisted ? <Undo2 className="h-4 w-4" /> : <Ban className="h-4 w-4" />} loading={setBlacklist.isPending} onClick={() => void toggleBlacklist()}>{vendor.blacklisted ? 'Take off the blacklist' : 'Blacklist'}</ActionButton>
              <ActionButton icon={<Pencil className="h-4 w-4" />} onClick={() => setOpen('EDIT')}>Edit</ActionButton>
            </>
          )}
        </>
      }
    >
      {vendor.blacklisted && vendor.blacklistReason && <p className="mb-6 border-l-4 border-red-600 bg-red-50 px-4 py-3 text-sm text-red-800"><strong>Blacklisted because:</strong> {vendor.blacklistReason}</p>}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title="Vendor app logins" icon={<KeyRound className="h-5 w-5" />} tone="navy"
          actions={canEdit && <ActionButton size="sm" tone="outline" onClick={() => setOpen('OWNER')}>Add owner login</ActionButton>}>
          {vendor.logins.length === 0 ? <p className="border-l-4 border-amber-500 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-800">Nobody can sign in for this company yet. Add the owner&apos;s login.</p> : (
            <ul className="divide-y divide-gray-100">
              {vendor.logins.map((l) => (
                <li key={l._id} className="flex flex-wrap items-start justify-between gap-2 py-2.5">
                  <div>
                    <p className="text-sm font-bold text-[#4B1426]">{l.name}</p>
                    <p className="text-xs text-gray-500">{l.mobile} · {l.role === 'VENDOR_OWNER' ? 'Owner' : 'Manager'} · {l.lastLoginAt ? `signed in ${timeAgo(l.lastLoginAt)}` : 'not signed in yet'}</p>
                  </div>
                  <VendorAppPill status={l.vendorApp} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Performance vendorId={id} />
        <Panel title="Work and areas" icon={<Wrench className="h-5 w-5" />} tone="navy"><ProfileView profile={vendor.partnerProfile} /></Panel>
        <Panel title="Company and money" icon={<Building2 className="h-5 w-5" />} tone="navy">
          <dl className="divide-y divide-gray-100">
            <Line label="GST">{vendor.gst || '—'}</Line>
            <Line label="PAN">{vendor.pan ? <RevealPan vendorId={id} masked={vendor.pan} /> : '—'}</Line>
            <Line label="Commission">{vendor.commissionModel === 'FIXED' ? `${vendor.commissionRate ?? 0}% of every job` : 'A rate for each service, below'}</Line>
            <Line label="Bank account">{vendor.bankDetails?.accountNumber ? <><RevealAccount id={id} masked={vendor.bankDetails.accountNumber} /><p className="text-xs text-gray-500">{vendor.bankDetails.ifsc} · {vendor.bankDetails.accountHolderName}</p></> : '—'}</Line>
            <Line label="Agreement">{vendor.agreement?.url ? <><a href={vendor.agreement.url} target="_blank" rel="noreferrer" className="text-[#2563eb] hover:underline">Open the agreement</a>{until && <span className={`block text-xs ${until < new Date() ? 'text-red-600' : 'text-gray-500'}`}>{until < new Date() ? 'Expired on' : 'Valid until'} {until.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>}</> : '—'}</Line>
          </dl>
          {vendor.bankChangePending && <p className="mt-3 flex items-start gap-2 border-l-4 border-amber-500 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-800"><Banknote className="mt-0.5 h-4 w-4 shrink-0" /><span>New bank details wait for approval. <Link href="/dashboard/vendor-app/payouts" className="underline">Open Payouts</Link></span></p>}
          {vendor.commissionModel === 'SERVICE_WISE' && <div className="mt-4"><ServiceCommissionEditor key={vendor._id + JSON.stringify(vendor.serviceCommissionRates)} vendor={vendor} /></div>}
        </Panel>
        <VendorTeam vendorId={id} companyName={vendor.companyName} />
        {canEdit && <Panel title="Documents" className="lg:col-span-2" icon={<FileText className="h-5 w-5" />} tone="navy" actions={<Link href="/dashboard/vendor-app/kyc" className="text-sm font-bold text-[#2563eb] hover:underline">Check KYC</Link>}><VendorPapers vendorId={id} profile={vendor.partnerProfile} /></Panel>}
      </div>
      {seesMoney && <div className="mt-6"><VendorMoney vendorId={id} /></div>}

      <PartnerSheet open={open === 'EDIT'} onClose={() => setOpen(null)} title={`Edit ${vendor.companyName}`}><VendorForm vendor={vendor} onClose={() => setOpen(null)} /></PartnerSheet>
      <PartnerSheet open={open === 'OWNER'} onClose={() => setOpen(null)} title="Add owner login" description={vendor.companyName}><OwnerLoginForm vendor={vendor} onClose={() => setOpen(null)} /></PartnerSheet>
    </AdminPage>
  );
}
