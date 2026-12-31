'use client';

import { useDeferredValue, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, CheckCircle2, ExternalLink, FileQuestion, MapPin, Phone, UserPlus, Users, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { chip } from '@/components/partners/AreaFields';
import { PAPER_NAME, PaperCards, ValidityPill, type PaperChange } from '@/components/partners/PaperCards';
import { ViewPaper } from '@/components/partners/PaperField';
import { Field, FormSection, PartnerSheet } from '@/components/partners/PartnerSheet';
import { ProfileView } from '@/components/partners/ProfileFields';
import { usePermission } from '@/lib/hooks/useAuth';
import { apiErrorMessages } from '@/lib/hooks/useOnboarding';
import { useBranches, useSubBranches, useTeams } from '@/lib/hooks/useOrganization';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import {
  useAddSignupPaper, useReviewSignup, useVendorSignup, useVendorSignups,
  type DocumentsState, type PartnerType, type SignupDocumentKind, type SignupReview, type SignupStatus, type VendorSignupDetail,
} from '@/lib/hooks/useVendorApp';
import {
  ActionButton, AdminPage, FilterChips, INPUT, NavyPanel, Pagination, Pill, SearchBox, SELECT, SELECT_ARROW, TableState, THEAD_ROW, Th, timeAgo, type PillTone,
} from '@/components/admin-kit/AdminKit';

// Everyone who applied in the Vendor app: companies and people who want to
// work as an employee. Approving makes the vendor or the employee, and their login.

type StatusFilter = SignupStatus | 'ALL';
type TypeFilter = PartnerType | 'ALL';
const STATUS: Record<SignupStatus, { label: string; tone: PillTone }> = {
  PENDING: { label: 'Waiting', tone: 'amber' }, APPROVED: { label: 'Approved', tone: 'green' }, REJECTED: { label: 'Rejected', tone: 'red' },
};
const DOCS: Record<Exclude<DocumentsState, 'NONE'>, { label: string; tone: PillTone }> = {
  ASKED: { label: 'Waiting for documents', tone: 'blue' }, RECEIVED: { label: 'New documents came', tone: 'purple' },
};
const KIND: Record<SignupDocumentKind, string> = { ...PAPER_NAME, OTHER: 'Document' };
/** What the office usually asks for, in the words the applicant reads. */
const ASK_FOR: Record<PartnerType, string[]> = {
  VENDOR: ['PAN card', 'GST certificate', 'Cancelled cheque', 'Aadhaar (first 8 digits hidden)', 'Driving licence', 'Skill certificate'],
  EMPLOYEE: ['PAN card', 'Aadhaar (first 8 digits hidden)', 'Driving licence', 'Your photo', 'Skill certificate', 'Address proof'],
};

type Mode = 'approve' | 'request-documents' | 'reject';

function Decide({ s, onDone }: { s: VendorSignupDetail; onDone: () => void }) {
  const review = useReviewSignup(s._id);
  const mayAddEmployees = usePermission('employees', 'create');
  const { data: branches } = useBranches({ active: true });
  const [mode, setMode] = useState<Mode>('approve');
  const [note, setNote] = useState('');
  const [commission, setCommission] = useState('');
  const [place, setPlace] = useState({ branchId: '', subBranchId: '', teamId: '' });
  const [role, setRole] = useState<'TECHNICIAN' | 'EMPLOYEE'>('TECHNICIAN');
  const [asked, setAsked] = useState<string[]>([]);
  const [other, setOther] = useState('');
  const { data: subBranches } = useSubBranches(place.branchId || undefined);
  const { data: teams } = useTeams();
  const busy = review.isPending;
  const employee = s.partnerType === 'EMPLOYEE';
  const documents = [...asked, ...(other.trim().length > 1 ? [other.trim()] : [])];
  const rate = commission.trim() === '' ? undefined : Number(commission);

  const missing = mode === 'approve'
    ? s.existingLogin?.blocksApproval ? `${s.mobile} already belongs to ${s.existingLogin.name}. Change that login's number first, then approve.`
      : employee && !mayAddEmployees ? 'You need the right to add employees to approve this one.'
        : employee && !place.branchId ? 'Pick the branch they will work in.'
          : rate !== undefined && (!Number.isFinite(rate) || rate < 0 || rate > 100) ? 'Commission is between 0 and 100%.' : null
    : mode === 'reject' ? (note.trim().length < 3 ? 'Write why, so the applicant knows.' : null)
      : documents.length === 0 ? 'Pick at least one document.' : null;

  const submit = async () => {
    if (missing) return;
    const words = note.trim();
    const input: SignupReview = mode === 'reject' ? { action: 'reject', body: { note: words } }
      : mode === 'request-documents' ? { action: 'request-documents', body: { note: words, documents } }
        : {
          action: 'approve',
          body: {
            ...(words ? { note: words } : {}),
            ...(employee ? { branchId: place.branchId, role, ...(place.subBranchId ? { subBranchId: place.subBranchId } : {}), ...(place.teamId ? { teamId: place.teamId } : {}) } : rate !== undefined ? { commissionRate: rate } : {}),
          },
        };
    try {
      toast.success(await review.mutateAsync(input));
      onDone();
    } catch {
      // Shown next to the button.
    }
  };
  const pick = (next: Mode) => { setMode(next); review.reset(); };
  const label = { approve: employee ? 'Approve as employee' : 'Approve as vendor', 'request-documents': 'Ask for documents', reject: 'Reject' }[mode];

  return (
    <FormSection title="Your decision">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Decision">
        {([['approve', 'Approve'], ['request-documents', 'Ask for documents'], ['reject', 'Reject']] as const).map(([value, text]) => (
          <button key={value} type="button" aria-pressed={mode === value} disabled={busy} onClick={() => pick(value)} className={chip(mode === value)}>{text}</button>
        ))}
      </div>

      {mode === 'approve' && !employee && (
        <Field label="Commission (%)" htmlFor="review-rate" hint="Leave empty to set it later on the vendor's page."><input id="review-rate" type="number" min={0} max={100} step="0.01" className={`${INPUT} max-w-40`} value={commission} disabled={busy} onChange={(e) => setCommission(e.target.value)} /></Field>
      )}
      {mode === 'approve' && employee && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Branch" required htmlFor="review-branch">
            <select id="review-branch" className={SELECT} style={{ backgroundImage: SELECT_ARROW }} value={place.branchId} disabled={busy} onChange={(e) => setPlace({ branchId: e.target.value, subBranchId: '', teamId: '' })}>
              <option value="">Pick a branch</option>
              {(branches ?? []).map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
            </select>
          </Field>
          <Field label="Sub-branch" htmlFor="review-sub">
            <select id="review-sub" className={SELECT} style={{ backgroundImage: SELECT_ARROW }} value={place.subBranchId} disabled={busy || !place.branchId} onChange={(e) => setPlace({ ...place, subBranchId: e.target.value })}>
              <option value="">None</option>
              {place.branchId && (subBranches ?? []).filter((b) => b.active).map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
            </select>
          </Field>
          <Field label="Team" htmlFor="review-team">
            <select id="review-team" className={SELECT} style={{ backgroundImage: SELECT_ARROW }} value={place.teamId} disabled={busy || !place.branchId} onChange={(e) => setPlace({ ...place, teamId: e.target.value })}>
              <option value="">None</option>
              {(teams ?? []).filter((t) => t.active && t.branchId === place.branchId).map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}
            </select>
          </Field>
          <Field label="Role" htmlFor="review-role">
            <select id="review-role" className={SELECT} style={{ backgroundImage: SELECT_ARROW }} value={role} disabled={busy} onChange={(e) => setRole(e.target.value as typeof role)}>
              <option value="TECHNICIAN">Technician</option>
              <option value="EMPLOYEE">Employee</option>
            </select>
          </Field>
        </div>
      )}
      {mode === 'request-documents' && (
        <Field label="Which documents" hint="They get a message and send them from the Vendor app.">
          <div className="mb-2 flex flex-wrap gap-1.5">
            {ASK_FOR[s.partnerType].map((d) => <button key={d} type="button" aria-pressed={asked.includes(d)} disabled={busy} onClick={() => setAsked(asked.includes(d) ? asked.filter((x) => x !== d) : [...asked, d])} className={chip(asked.includes(d))}>{d}</button>)}
          </div>
          <input aria-label="Another document" className={INPUT} maxLength={80} value={other} disabled={busy} placeholder="Something else" onChange={(e) => setOther(e.target.value)} />
        </Field>
      )}
      <Field label={mode === 'reject' ? 'Reason' : 'Note'} required={mode === 'reject'} htmlFor="review-note" hint={mode === 'approve' ? 'Only the office sees it.' : 'The applicant reads this.'}>
        <textarea id="review-note" rows={2} maxLength={300} className={INPUT} value={note} disabled={busy} onChange={(e) => setNote(e.target.value)} />
      </Field>

      {review.isError && <ul role="alert" className="border-l-4 border-red-600 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{apiErrorMessages(review.error, 'Could not save. Try again.').map((m) => <li key={m}>{m}</li>)}</ul>}
      {missing && <p className="text-xs font-semibold text-gray-500">{missing}</p>}
      <ActionButton className="w-full" tone={mode === 'reject' ? 'red' : mode === 'approve' ? 'green' : 'navy'} loading={busy} disabled={!!missing}
        icon={mode === 'reject' ? <XCircle className="h-4 w-4" /> : mode === 'approve' ? <CheckCircle2 className="h-4 w-4" /> : <FileQuestion className="h-4 w-4" />} onClick={() => void submit()}>{busy ? 'Saving…' : label}</ActionButton>
      {mode === 'approve' && <p className="text-[11px] text-gray-500">They can sign in to the Vendor app with an OTP on {s.mobile} right after this.</p>}
    </FormSection>
  );
}

const Fact = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div><dt className="text-[11px] font-bold text-gray-500">{label}</dt><dd className="text-sm font-semibold wrap-break-word text-[#334155]">{children || '—'}</dd></div>
);

function Review({ id, onDone }: { id: string; onDone: () => void }) {
  const detail = useVendorSignup(id);
  const add = useAddSignupPaper(id);
  if (detail.isError) return <p className="p-6 text-sm font-semibold text-red-600">{apiErrorMessage(detail.error, 'Could not open this request.')}</p>;
  const s = detail.data;
  if (!s) return <p className="p-6 text-sm text-gray-500">Loading…</p>;
  const employee = s.partnerType === 'EMPLOYEE';
  const asked = s.documentsRequest;
  const named = new Set(s.papers.flatMap((p) => [p.front, p.back]).concat(s.replacedPapers.map((r) => r.fileId)));
  const others = s.documents.filter((d) => !named.has(d.fileId));
  const addPaper = ({ paper, side, fileId, licence }: PaperChange) => add.mutateAsync({
    documents: [{ kind: paper.kind, fileId, ...(paper.twoSided ? { side } : {}), ...(paper.name ? { name: paper.name } : {}) }], ...(licence ? { drivingLicence: licence } : {}),
  });
  return (
    <>
      <FormSection title={employee ? 'Wants to work as an employee' : 'Wants to join with a company'}>
        <div className="flex flex-wrap gap-1">
          <Pill tone={STATUS[s.status].tone}>{STATUS[s.status].label}</Pill>
          {s.documentsState !== 'NONE' && s.status === 'PENDING' && <Pill tone={DOCS[s.documentsState].tone}>{DOCS[s.documentsState].label}</Pill>}
          <Pill>Applied {timeAgo(s.createdAt)}</Pill>
        </div>
        {s.existingLogin && (
          <p className={`flex items-start gap-2 border-l-4 px-3 py-2 text-xs font-semibold ${s.existingLogin.blocksApproval ? 'border-red-600 bg-red-50 text-red-700' : 'border-blue-500 bg-blue-50 text-blue-800'}`}>
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            {s.existingLogin.blocksApproval ? `This number already belongs to ${s.existingLogin.name} (${s.existingLogin.role.replace(/_/g, ' ').toLowerCase()}).` : `${s.existingLogin.name} already uses the customer app with this number. After approval the same number works in both apps.`}
          </p>
        )}
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {!employee && <Fact label="Company">{s.companyName}</Fact>}
          <Fact label="Name">{s.contactName}</Fact>
          <Fact label="Mobile"><a href={`tel:${s.mobile}`} className="inline-flex items-center gap-1 text-[#2563eb] hover:underline"><Phone className="h-3.5 w-3.5" />{s.mobile}</a></Fact>
          <Fact label="Email">{s.email && <a href={`mailto:${s.email}`} className="text-[#2563eb] hover:underline">{s.email}</a>}</Fact>
          <Fact label="Address">{[s.exactAddress, s.city, s.district !== s.city ? s.district : '', s.state, s.pincode].filter(Boolean).join(', ')}</Fact>
          {!employee && <Fact label="People in the team">{s.teamSize}</Fact>}
          {!employee && <Fact label="GST">{s.gst}</Fact>}
          <Fact label="PAN">{s.identity.panMasked}</Fact>
          <Fact label="Aadhaar">{s.identity.aadhaarLast4 && `ends with ${s.identity.aadhaarLast4}`}</Fact>
          <Fact label="Driving licence">{s.identity.drivingLicence && <span className="flex flex-wrap items-center gap-2">{s.identity.drivingLicence.numberMasked}<ValidityPill validity={s.identity.drivingLicence.status} until={s.identity.drivingLicence.expiresAt} /></span>}</Fact>
          <Fact label="Application number">{s.applicationNo}</Fact>
        </dl>
        {s.note && <p className="border-l-4 border-[#DE802B] bg-[#DE802B]/5 px-3 py-2 text-sm text-gray-700">“{s.note}”</p>}
      </FormSection>

      <FormSection title="Work and areas">
        {s.partnerProfile ? <ProfileView profile={s.partnerProfile} /> : (
          <dl className="space-y-2"><Fact label="Skills, as they typed them">{s.skills.join(', ')}</Fact><Fact label="Works in">{s.pinCodes.join(', ')}</Fact></dl>
        )}
      </FormSection>

      <FormSection title="Documents" hint="Every document you open is written down with your name.">
        {asked && (
          <p className="text-xs text-gray-600"><strong>Asked {timeAgo(asked.at)}:</strong> {asked.documents.join(', ')}{asked.note ? `. ${asked.note}` : ''}{asked.receivedAt ? ` · Answered ${timeAgo(asked.receivedAt)}` : ' · No answer yet'}</p>
        )}
        <PaperCards papers={s.papers} replaced={s.replacedPapers} category={employee ? 'EMPLOYEE_DOCUMENT' : 'VENDOR_DOCUMENT'} save={s.status === 'PENDING' ? addPaper : undefined} />
        {others.length > 0 && (
          <div>
            <p className="mb-1 text-xs font-bold text-gray-600">Other documents</p>
            <ul className="divide-y divide-gray-100 border-2 border-gray-100">
              {others.map((d) => (
                <li key={d.fileId} className="px-3 py-2">{d.available ? <ViewPaper fileId={d.fileId} name={d.name || KIND[d.kind]} /> : <span className="text-sm text-gray-500">{d.name || KIND[d.kind]} (no longer on the server)</span>}</li>
              ))}
            </ul>
          </div>
        )}
      </FormSection>

      {s.status === 'PENDING' ? <Decide s={s} onDone={onDone} /> : (
        <FormSection title={STATUS[s.status].label}>
          <p className="text-sm text-gray-600">By {s.reviewedBy?.name ?? 'the office'} {timeAgo(s.reviewedAt)}.{s.reviewNote ? ` Note: ${s.reviewNote}` : ''}</p>
          {s.vendorId && <Link href={`/dashboard/vendors/${s.vendorId}`} className="inline-flex items-center gap-1 text-sm font-bold text-[#2563eb] hover:underline">Open the vendor<ExternalLink className="h-3.5 w-3.5" /></Link>}
          {s.employeeId && <Link href="/dashboard/employees" className="inline-flex items-center gap-1 text-sm font-bold text-[#2563eb] hover:underline">Open Employees<ExternalLink className="h-3.5 w-3.5" /></Link>}
        </FormSection>
      )}
    </>
  );
}

export default function PartnerRequestsPage() {
  const [status, setStatus] = useState<StatusFilter>('PENDING');
  const [type, setType] = useState<TypeFilter>('ALL');
  const [search, setSearch] = useState('');
  const q = useDeferredValue(search.trim());
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);
  const list = useVendorSignups({ page, ...(status === 'ALL' ? {} : { status }), ...(type === 'ALL' ? {} : { partnerType: type }), ...(q ? { q } : {}) });
  const items = list.data?.items ?? [];
  const meta = list.data?.meta;
  const opened = items.find((s) => s._id === openId);
  const reset = () => setPage(1);

  return (
    <AdminPage title="Partner Requests" subtitle="Companies and people who applied in the Vendor app. Approving one makes the vendor or the employee, with a login.">
      <NavyPanel
        title="Requests" icon={<UserPlus className="h-5 w-5" />}
        actions={<SearchBox value={search} onChange={(v) => { setSearch(v); reset(); }} placeholder="Name, mobile, city or number" className="w-64" />}
        footer={meta && <Pagination page={page} totalPages={meta.totalPages} total={meta.total} pageSize={20} onPage={setPage} />}
      >
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b-2 border-gray-100 px-4 py-3">
          <FilterChips<StatusFilter> value={status} onChange={(v) => { setStatus(v); reset(); }} options={[
            { value: 'PENDING', label: 'Waiting', count: meta?.pending }, { value: 'APPROVED', label: 'Approved' }, { value: 'REJECTED', label: 'Rejected' }, { value: 'ALL', label: 'All' },
          ]} />
          <FilterChips<TypeFilter> value={type} onChange={(v) => { setType(v); reset(); }} options={[
            { value: 'ALL', label: 'Everyone' }, { value: 'VENDOR', label: 'Companies', count: meta?.pendingVendors }, { value: 'EMPLOYEE', label: 'Employees', count: meta?.pendingEmployees },
          ]} />
        </div>
        <div className={`overflow-x-auto ${list.isPlaceholderData ? 'opacity-60' : ''}`}>
          <table className="w-full border-collapse text-left">
            <thead><tr className={THEAD_ROW}><Th>Applicant</Th><Th className="hidden sm:table-cell">Applied as</Th><Th className="hidden md:table-cell">Area</Th><Th className="hidden lg:table-cell">Work</Th><Th className="hidden md:table-cell">Applied</Th><Th>Status</Th></tr></thead>
            <tbody className="divide-y divide-gray-100">
              <TableState colSpan={6} loading={list.isLoading} error={list.isError} empty={!list.isLoading && !list.isError && items.length === 0}
                emptyText={status === 'PENDING' && !q ? 'Nobody is waiting. New requests from the Vendor app appear here.' : 'Nothing matches these filters.'} errorText={apiErrorMessage(list.error, 'Could not load the requests.')} />
              {items.map((s) => {
                const pins = s.partnerProfile?.preferredPincodes.length ? s.partnerProfile.preferredPincodes : s.pinCodes;
                return (
                  <tr key={s._id} onClick={() => setOpenId(s._id)} className="cursor-pointer align-top hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <button type="button" className="text-left font-semibold text-[#4B1426] hover:underline" onClick={(e) => { e.stopPropagation(); setOpenId(s._id); }}>{s.companyName ?? s.contactName}</button>
                      <p className="text-xs text-gray-500">{s.companyName ? `${s.contactName} · ` : ''}{s.mobile}</p>
                    </td>
                    <td className="hidden px-4 py-3 sm:table-cell"><Pill tone={s.partnerType === 'EMPLOYEE' ? 'blue' : 'purple'}>{s.partnerType === 'EMPLOYEE' ? 'Employee' : 'Company'}</Pill>{s.teamSize && <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-gray-500"><Users className="h-3 w-3" />{s.teamSize} people</p>}</td>
                    <td className="hidden px-4 py-3 text-xs text-gray-600 md:table-cell"><p className="inline-flex items-center gap-1 font-semibold"><MapPin className="h-3 w-3" />{s.city}</p><p>{pins.slice(0, 3).join(', ')}{pins.length > 3 ? ` +${pins.length - 3}` : ''}</p></td>
                    <td className="hidden px-4 py-3 text-xs text-gray-600 lg:table-cell">{s.skills.slice(0, 2).join(', ')}{s.skills.length > 2 ? ` +${s.skills.length - 2}` : ''}<p className="text-gray-400">{s.documentsCount} document{s.documentsCount === 1 ? '' : 's'}</p></td>
                    <td className="hidden px-4 py-3 text-xs text-gray-500 md:table-cell">{timeAgo(s.createdAt)}</td>
                    <td className="px-4 py-3"><div className="flex flex-col items-start gap-1"><Pill tone={STATUS[s.status].tone}>{STATUS[s.status].label}</Pill>{s.status === 'PENDING' && s.documentsState !== 'NONE' && <Pill tone={DOCS[s.documentsState].tone}>{DOCS[s.documentsState].label}</Pill>}</div></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </NavyPanel>
      <PartnerSheet open={!!openId} onClose={() => setOpenId(null)} title={opened?.companyName ?? opened?.contactName ?? 'Request'}>
        {openId && <Review key={openId} id={openId} onDone={() => setOpenId(null)} />}
      </PartnerSheet>
    </AdminPage>
  );
}
