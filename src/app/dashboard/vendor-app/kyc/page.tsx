'use client';

import { useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { Banknote, CheckCircle2, ChevronDown, ExternalLink, RotateCcw, ShieldCheck, XCircle } from 'lucide-react';
import { ValidityPill } from '@/components/partners/PaperCards';
import { TechnicianPapers } from '@/components/partners/TechnicianPapers';
import { VendorPapers } from '@/components/partners/VendorPapers';
import type { PartnerPaper } from '@/lib/hooks/useOnboarding';
import {
  useKycQueue, useSetKyc, useVendorKyc, type KycItem, type KycRow, type KycState, type VendorKycDetail,
} from '@/lib/hooks/useVendorApp';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import {
  ActionButton, AdminPage, EmptyNote, FilterChips, INPUT, NavyPanel, Panel, Pill, SearchBox, StatBox, TableState, THEAD_ROW, Th, timeAgo, type PillTone,
} from '@/components/admin-kit/AdminKit';

// The office checks each vendor's GST, PAN, bank account and agreement
// before money moves. Proof documents stay private (never on public links).

type Filter = 'ACTION' | 'VERIFIED' | 'ALL';
const ITEM_LABEL: Record<KycItem, string> = { gst: 'GST', pan: 'PAN', bank: 'Bank account', agreement: 'Agreement', aadhaar: 'Aadhaar', drivingLicence: 'Driving licence' };
const STATE_TONE: Record<KycState, PillTone> = { MISSING: 'gray', PENDING: 'amber', VERIFIED: 'green', REJECTED: 'red' };
const STATE_LABEL: Record<KycState, string> = { MISSING: 'Not added', PENDING: 'To check', VERIFIED: 'Verified', REJECTED: 'Rejected' };

/** The agreement is a link, not a paper, so it has its own card. */
function AgreementCard({ vendorId, vendor }: { vendorId: string; vendor: VendorKycDetail['vendor'] }) {
  const setKyc = useSetKyc();
  const [note, setNote] = useState('');
  const check = vendor.kyc?.agreement;
  const url = vendor.agreement?.url;
  const state: KycState = !url ? 'MISSING' : check?.status ?? 'PENDING';
  const act = async (status: 'VERIFIED' | 'REJECTED' | 'PENDING') => {
    if (status === 'REJECTED' && note.trim().length < 3) { toast.error('Write what is wrong so the vendor can fix it.'); return; }
    try {
      await setKyc.mutateAsync({ vendorId, item: 'agreement', status, note: note.trim() || undefined });
      setNote('');
    } catch (err) { toast.error(apiErrorMessage(err, 'Could not save.')); }
  };
  const busy = setKyc.isPending;
  return (
    <div className="space-y-2 border-2 border-gray-200 p-3">
      <div className="flex items-center justify-between gap-2"><p className="text-sm font-bold text-[#233D4D]">Agreement</p><Pill tone={STATE_TONE[state]}>{STATE_LABEL[state]}</Pill></div>
      {url ? <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm font-semibold text-[#2563eb] hover:underline">Open agreement<ExternalLink className="h-3 w-3" /></a> : <p className="text-xs text-gray-500">No agreement link yet. Add it with “Edit details”.</p>}
      {check?.note && <p className="text-xs text-gray-600">Note: {check.note}</p>}
      {check?.at && <p className="text-[10px] text-gray-400">{check.by?.name ? `${check.by.name} · ` : ''}{timeAgo(check.at)}</p>}
      {url && (
        <>
          <input aria-label="Note about the agreement" className={`${INPUT} py-1.5 text-xs`} maxLength={300} value={note} disabled={busy} placeholder="Note (needed to reject)" onChange={(e) => setNote(e.target.value)} />
          <div className="flex flex-wrap gap-1.5">
            {state !== 'VERIFIED' && <ActionButton size="sm" tone="green" icon={<CheckCircle2 className="h-3.5 w-3.5" />} disabled={busy} onClick={() => void act('VERIFIED')}>Verify</ActionButton>}
            {state !== 'REJECTED' && <ActionButton size="sm" tone="ghostRed" icon={<XCircle className="h-3.5 w-3.5" />} disabled={busy} onClick={() => void act('REJECTED')}>Reject</ActionButton>}
            {state !== 'PENDING' && <ActionButton size="sm" tone="outline" icon={<RotateCcw className="h-3.5 w-3.5" />} disabled={busy} onClick={() => void act('PENDING')}>Reset</ActionButton>}
          </div>
        </>
      )}
    </div>
  );
}

const openChecks = (papers: PartnerPaper[]) => papers.filter((p) => p.item && (p.status === 'PENDING' || p.status === 'REJECTED')).length;

/** The pictures of a technician are fetched only when someone opens the row. */
function TeamRow({ vendorId, technician }: { vendorId: string; technician: VendorKycDetail['team'][number] }) {
  const [open, setOpen] = useState(false);
  const waiting = openChecks(technician.papers);
  const licence = technician.papers.find((p) => p.kind === 'DRIVING_LICENCE');
  return (
    <li className="border-2 border-gray-200">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-left hover:bg-gray-50">
        <span className="min-w-0"><span className="block text-sm font-bold text-[#4B1426]">{technician.name}</span><span className="text-xs text-gray-500">{technician.mobile}{technician.active ? '' : ' · switched off'}</span></span>
        <span className="flex flex-wrap items-center gap-1.5">
          {licence?.validity && licence.expiresAt && <ValidityPill what="Licence" validity={licence.validity} until={licence.expiresAt} />}
          {waiting > 0 && <Pill tone="amber">{waiting} to check</Pill>}
          <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} />
        </span>
      </button>
      {open && <div className="border-t-2 border-gray-100 p-3"><TechnicianPapers vendorId={vendorId} technician={technician} /></div>}
    </li>
  );
}

function VendorKycPanel({ row }: { row: KycRow }) {
  const detail = useVendorKyc(row._id);
  if (detail.isLoading) return <div className="space-y-3">{Array.from({ length: 4 }, (_, i) => <div key={i} className="h-24 animate-pulse bg-gray-100" />)}</div>;
  if (detail.isError || !detail.data) return <EmptyNote title="Could not load KYC" text={apiErrorMessage(detail.error, 'Try again.')} />;
  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-lg font-bold text-[#4B1426]">{row.companyName}</p>
          <p className="text-xs text-gray-500">{detail.data.vendor.contactPersons?.[0] ? `${detail.data.vendor.contactPersons[0].name} · ${detail.data.vendor.contactPersons[0].mobile}` : 'No contact person'}</p>
        </div>
        <Link href={`/dashboard/vendors/${row._id}`} className="inline-flex h-8 items-center gap-1 border-2 border-gray-300 px-2.5 text-xs font-bold text-[#334155] hover:border-[#233D4D]">Edit details<ExternalLink className="h-3 w-3" /></Link>
      </div>
      <VendorPapers vendorId={row._id} profile={detail.data.vendor.partnerProfile} />
      <AgreementCard vendorId={row._id} vendor={detail.data.vendor} />
      {detail.data.team.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-bold text-gray-600">Technicians ({detail.data.team.length})</p>
          <ul className="space-y-2">{detail.data.team.map((t) => <TeamRow key={t._id} vendorId={row._id} technician={t} />)}</ul>
        </div>
      )}
      <p className="text-[11px] text-gray-500">When a checked GST, PAN, Aadhaar, driving licence, bank account or agreement changes, it goes back to “To check” on its own. Every document you open is written down with your name.</p>
    </div>
  );
}

export default function KycReviewPage() {
  const [filter, setFilter] = useState<Filter>('ACTION');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const queue = useKycQueue(filter, search.trim());
  const items = queue.data?.items ?? [];
  const sm = queue.data?.summary;
  const selected = items.find((r) => r._id === selectedId) ?? null;

  return (
    <AdminPage title="KYC Review" subtitle="Check each vendor's papers, bank account and agreement before paying them, and the papers of its technicians. Only the office can open them.">
      <div className="mb-6 grid grid-cols-3 gap-3 md:max-w-xl">
        <StatBox label="Vendors" value={queue.isLoading ? '–' : sm?.total ?? 0} active={filter === 'ALL'} onClick={() => setFilter('ALL')} />
        <StatBox label="Need checking" value={queue.isLoading ? '–' : sm?.needsAction ?? 0} tone="orange" active={filter === 'ACTION'} onClick={() => setFilter('ACTION')} />
        <StatBox label="Fully verified" value={queue.isLoading ? '–' : sm?.fullyVerified ?? 0} tone="green" active={filter === 'VERIFIED'} onClick={() => setFilter('VERIFIED')} />
      </div>
      <div className="grid grid-cols-1 gap-8 xl:grid-cols-5">
        <NavyPanel
          className="xl:col-span-2"
          title="Vendors"
          icon={<ShieldCheck className="h-5 w-5" />}
          actions={<SearchBox value={search} onChange={setSearch} placeholder="Search vendors…" className="w-48" />}
        >
          <div className="border-b-2 border-gray-100 px-4 py-3">
            <FilterChips<Filter> value={filter} onChange={setFilter} options={[{ value: 'ACTION', label: 'Need checking' }, { value: 'VERIFIED', label: 'Verified' }, { value: 'ALL', label: 'All' }]} />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead><tr className={THEAD_ROW}><Th>Vendor</Th><Th>GST</Th><Th>PAN</Th><Th>Bank</Th><Th>Agmt</Th></tr></thead>
              <tbody className="divide-y divide-gray-100">
                <TableState colSpan={5} loading={queue.isLoading} error={queue.isError} empty={!queue.isLoading && !queue.isError && items.length === 0} emptyText={filter === 'ACTION' ? 'Nothing to check. Every vendor is verified.' : 'No vendors here.'} />
                {!queue.isLoading && items.map((r) => (
                  <tr key={r._id} onClick={() => setSelectedId(r._id)} className={`cursor-pointer transition-colors hover:bg-gray-50 ${selectedId === r._id ? 'bg-[#3e8914]/5' : ''}`}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#4B1426]">{r.companyName}</p>
                      <p className="text-[11px] text-gray-500">{r.verified}/4 verified{r.documents ? ` · ${r.documents} doc${r.documents === 1 ? '' : 's'}` : ''}{r.blacklisted ? ' · blacklisted' : !r.active ? ' · inactive' : ''}</p>
                      {(r.techniciansWaiting > 0 || r.items.some((it) => (it.item === 'aadhaar' || it.item === 'drivingLicence') && it.status !== 'VERIFIED')) && <p className="text-[11px] font-semibold text-amber-700">{[r.techniciansWaiting ? `${r.techniciansWaiting} technician${r.techniciansWaiting === 1 ? '' : 's'}` : '', ...r.items.filter((it) => (it.item === 'aadhaar' || it.item === 'drivingLicence') && it.status !== 'VERIFIED').map((it) => ITEM_LABEL[it.item])].filter(Boolean).join(', ')} to check</p>}
                      {r.drivingLicence && r.drivingLicence.status !== 'VALID' && <ValidityPill what="Licence" validity={r.drivingLicence.status} until={r.drivingLicence.expiresAt} />}
                    </td>
                    {r.items.filter((it) => it.item !== 'aadhaar' && it.item !== 'drivingLicence').map((it) => (
                      <td key={it.item} className="px-2 py-3"><span className={`block h-2.5 w-2.5 rounded-full ${it.status === 'VERIFIED' ? 'bg-[#23714a]' : it.status === 'REJECTED' ? 'bg-[#dc2626]' : it.status === 'PENDING' ? 'bg-[#f59e0b]' : 'bg-gray-300'}`} title={`${ITEM_LABEL[it.item]}: ${STATE_LABEL[it.status]}`} /></td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap gap-3 border-t border-[#e8e5df] bg-[#fafafa] px-4 py-2 text-[11px] font-semibold text-gray-500">
            <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[#23714a]" />Verified</span>
            <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[#f59e0b]" />To check</span>
            <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[#dc2626]" />Rejected</span>
            <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-gray-300" />Not added</span>
          </div>
        </NavyPanel>

        <Panel className="xl:col-span-3" title={selected ? 'KYC details' : 'Pick a vendor'} icon={<Banknote className="h-5 w-5" />} tone="orange">
          {selected ? <VendorKycPanel key={selected._id} row={selected} /> : <EmptyNote icon={<ShieldCheck className="h-5 w-5" />} title="Click a vendor" text="Check each item against the proof, then verify or reject with a note." />}
        </Panel>
      </div>
    </AdminPage>
  );
}
