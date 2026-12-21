'use client';

import { useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { CheckCircle2, ClipboardCheck, ExternalLink, MapPin, Phone, UserPlus, Users, Wrench, XCircle } from 'lucide-react';
import { useApproveSignup, useRejectSignup, useVendorSignups, type VendorSignup } from '@/lib/hooks/useVendorApp';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import {
  ActionButton, AdminPage, EmptyNote, FilterChips, INPUT, LABEL, NavyPanel, Pagination, Panel, Pill, SearchBox, TableState, THEAD_ROW, Th, timeAgo,
} from '@/components/admin-kit/AdminKit';

// "Become a partner" requests from the vendor app's sign-in screen.
// Approving creates the vendor company and an owner login on their number.

type StatusFilter = 'PENDING' | 'APPROVED' | 'REJECTED' | 'ALL';
const TONE = { PENDING: 'amber', APPROVED: 'green', REJECTED: 'red' } as const;

function Review({ s, onDone }: { s: VendorSignup; onDone: () => void }) {
  const approve = useApproveSignup();
  const reject = useRejectSignup();
  const [commission, setCommission] = useState('');
  const [note, setNote] = useState('');
  const busy = approve.isPending || reject.isPending;

  const doApprove = async () => {
    const rate = commission.trim() === '' ? undefined : Number(commission);
    if (rate !== undefined && (!Number.isFinite(rate) || rate < 0 || rate > 100)) { toast.error('Commission must be between 0 and 100%'); return; }
    try {
      await approve.mutateAsync({ id: s._id, commissionRate: rate, note: note.trim() || undefined });
      toast.success(`${s.companyName} approved. They can sign in with OTP on ${s.mobile}.`);
      onDone();
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not approve this request.'));
    }
  };
  const doReject = async () => {
    if (note.trim().length < 3) { toast.error('Write why it was rejected (at least 3 letters).'); return; }
    try {
      await reject.mutateAsync({ id: s._id, note: note.trim() });
      toast.success('Request rejected');
      onDone();
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not reject this request.'));
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <p className="text-lg font-bold text-[#4B1426]">{s.companyName}</p>
        <p className="text-sm text-gray-600">{s.contactName}</p>
        <div className="mt-1 flex flex-wrap gap-1"><Pill tone={TONE[s.status]}>{s.status}</Pill><Pill>Applied {timeAgo(s.createdAt)}</Pill></div>
      </div>
      <div className="space-y-1.5 text-sm text-[#334155]">
        <p className="flex items-center gap-2"><Phone className="h-4 w-4 text-gray-400" /><a href={`tel:${s.mobile}`} className="font-semibold hover:underline">{s.mobile}</a>{s.email && <span className="text-gray-500">· {s.email}</span>}</p>
        <p className="flex items-center gap-2"><MapPin className="h-4 w-4 text-gray-400" />{s.city}</p>
        {s.teamSize && <p className="flex items-center gap-2"><Users className="h-4 w-4 text-gray-400" />{s.teamSize} people in the team</p>}
      </div>
      <div>
        <p className={LABEL}>PIN codes served</p>
        <div className="flex flex-wrap gap-1">{s.pinCodes.map((p) => <Pill key={p} tone="blue">{p}</Pill>)}</div>
      </div>
      <div>
        <p className={LABEL}>Services</p>
        <div className="flex flex-wrap gap-1">{s.skills.map((k) => <Pill key={k} tone="purple"><Wrench className="h-3 w-3" />{k}</Pill>)}</div>
      </div>
      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="border-2 border-gray-100 bg-gray-50 px-3 py-2"><p className="font-bold text-gray-500 uppercase">GST</p><p className="font-mono font-semibold text-[#233D4D]">{s.gst || '—'}</p></div>
        <div className="border-2 border-gray-100 bg-gray-50 px-3 py-2"><p className="font-bold text-gray-500 uppercase">PAN</p><p className="font-mono font-semibold text-[#233D4D]">{s.pan || '—'}</p></div>
      </div>
      {s.note && <p className="border-l-4 border-[#DE802B] bg-[#DE802B]/5 px-3 py-2 text-sm text-gray-700">“{s.note}”</p>}

      {s.status === 'PENDING' ? (
        <div className="space-y-3 border-t-2 border-gray-100 pt-4">
          <div>
            <label className={LABEL}>Commission (%)</label>
            <input type="number" min={0} max={100} step="0.5" className={INPUT} value={commission} disabled={busy} placeholder="0 — set later in Vendors" onChange={(e) => setCommission(e.target.value)} />
          </div>
          <div>
            <label className={LABEL}>Note (needed to reject)</label>
            <textarea className={`${INPUT} min-h-18`} maxLength={300} value={note} disabled={busy} placeholder="e.g. Called and verified the shop" onChange={(e) => setNote(e.target.value)} />
          </div>
          <div className="flex gap-2">
            <ActionButton className="flex-1" tone="green" icon={<CheckCircle2 className="h-4 w-4" />} loading={approve.isPending} disabled={busy} onClick={() => void doApprove()}>{approve.isPending ? 'Approving…' : 'Approve'}</ActionButton>
            <ActionButton className="flex-1" tone="ghostRed" icon={<XCircle className="h-4 w-4" />} loading={reject.isPending} disabled={busy} onClick={() => void doReject()}>{reject.isPending ? 'Rejecting…' : 'Reject'}</ActionButton>
          </div>
          <p className="text-[11px] text-gray-500">Approving creates the vendor with these PIN codes and services, and an owner login on {s.mobile}. Then check their KYC.</p>
        </div>
      ) : (
        <div className="space-y-2 border-t-2 border-gray-100 pt-4 text-sm">
          <p className="text-gray-600">{s.status === 'APPROVED' ? 'Approved' : 'Rejected'} by <strong>{s.reviewedBy?.name ?? 'office'}</strong> {timeAgo(s.reviewedAt)}.</p>
          {s.reviewNote && <p className="text-gray-600">Note: {s.reviewNote}</p>}
          {s.vendorId && (
            <div className="flex flex-wrap gap-2">
              <Link href={`/dashboard/vendors/${s.vendorId}`} className="inline-flex h-8 items-center gap-1 bg-[#233D4D] px-3 text-xs font-bold text-white hover:bg-[#1a2e3a]">Open vendor<ExternalLink className="h-3 w-3" /></Link>
              <Link href="/dashboard/vendor-app/kyc" className="inline-flex h-8 items-center gap-1 border-2 border-gray-300 px-3 text-xs font-bold text-[#334155] hover:border-[#233D4D]">Check KYC</Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function PartnerRequestsPage() {
  const [status, setStatus] = useState<StatusFilter>('PENDING');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const list = useVendorSignups({ status: status === 'ALL' ? undefined : status, q: search.trim() || undefined, page });
  const items = list.data?.items ?? [];
  const meta = list.data?.meta;
  const selected = items.find((s) => s._id === selectedId) ?? null;

  return (
    <AdminPage title="Partner Requests" subtitle="Businesses that asked to join from the vendor app. Call them, then approve — that creates the vendor and their login.">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <NavyPanel
            title="Requests"
            icon={<UserPlus className="h-5 w-5" />}
            actions={<SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Name, mobile, city…" />}
            footer={meta && <Pagination page={page} totalPages={meta.totalPages} total={meta.total} pageSize={20} onPage={setPage} />}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-gray-100 px-4 py-3">
              <FilterChips<StatusFilter> value={status} onChange={(v) => { setStatus(v); setPage(1); setSelectedId(null); }} options={[
                { value: 'PENDING', label: 'Waiting', count: meta?.pending },
                { value: 'APPROVED', label: 'Approved' },
                { value: 'REJECTED', label: 'Rejected' },
                { value: 'ALL', label: 'All' },
              ]} />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead><tr className={THEAD_ROW}><Th>Business</Th><Th>Contact</Th><Th>Area</Th><Th>Services</Th><Th>Applied</Th><Th>Status</Th></tr></thead>
                <tbody className="divide-y divide-gray-100">
                  <TableState colSpan={6} loading={list.isLoading} error={list.isError} empty={!list.isLoading && !list.isError && items.length === 0}
                    emptyText={status === 'PENDING' ? 'No requests waiting. New ones from the vendor app appear here.' : 'Nothing here.'} errorText={apiErrorMessage(list.error, 'Could not load requests.')} />
                  {!list.isLoading && items.map((s) => (
                    <tr key={s._id} onClick={() => setSelectedId(s._id)} className={`cursor-pointer transition-colors hover:bg-gray-50 ${selectedId === s._id ? 'bg-[#3e8914]/5' : ''}`}>
                      <td className="px-4 py-3"><p className="font-semibold text-[#4B1426]">{s.companyName}</p>{s.teamSize && <p className="text-[11px] text-gray-500">{s.teamSize} people</p>}</td>
                      <td className="px-4 py-3 text-sm"><p className="font-semibold text-[#334155]">{s.contactName}</p><p className="text-[11px] text-gray-500">{s.mobile}</p></td>
                      <td className="px-4 py-3 text-xs text-gray-600"><p className="font-semibold">{s.city}</p><p>{s.pinCodes.slice(0, 3).join(', ')}{s.pinCodes.length > 3 ? ` +${s.pinCodes.length - 3}` : ''}</p></td>
                      <td className="px-4 py-3 text-xs text-gray-600">{s.skills.slice(0, 2).join(', ')}{s.skills.length > 2 ? ` +${s.skills.length - 2}` : ''}</td>
                      <td className="px-4 py-3 text-xs text-gray-500">{timeAgo(s.createdAt)}</td>
                      <td className="px-4 py-3"><Pill tone={TONE[s.status]}>{s.status}</Pill></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </NavyPanel>
        </div>
        <div className="lg:col-span-1">
          <Panel title={selected ? 'Review' : 'Pick a request'} icon={<ClipboardCheck className="h-5 w-5" />} tone="orange">
            {selected ? <Review key={selected._id} s={selected} onDone={() => undefined} /> : <EmptyNote icon={<UserPlus className="h-5 w-5" />} title="Click a request" text="See everything they sent, then approve with a commission or reject with a reason." />}
          </Panel>
        </div>
      </div>
    </AdminPage>
  );
}
