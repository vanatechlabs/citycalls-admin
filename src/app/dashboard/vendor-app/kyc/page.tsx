'use client';

import { useRef, useState, type ChangeEvent } from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Banknote, CheckCircle2, ExternalLink, FileText, Landmark, RotateCcw, ShieldCheck, Trash2, Upload, XCircle } from 'lucide-react';
import {
  useKycQueue, useSetKyc, useVendorKyc, type KycItem, type KycRow, type KycState, type VendorKycDetail,
} from '@/lib/hooks/useVendorApp';
import { resolveFileUrl, useDeleteFile, useUploadFile } from '@/lib/hooks/useFiles';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import {
  ActionButton, AdminPage, EmptyNote, FilterChips, INPUT, NavyPanel, Panel, Pill, SearchBox, StatBox, TableState, THEAD_ROW, Th, timeAgo, type PillTone,
} from '@/components/admin-kit/AdminKit';

// The office checks each vendor's GST, PAN, bank account and agreement
// before money moves. Proof documents stay private (never on public links).

type Filter = 'ACTION' | 'VERIFIED' | 'ALL';
const ITEM_LABEL: Record<KycItem, string> = { gst: 'GST', pan: 'PAN', bank: 'Bank account', agreement: 'Agreement' };
const STATE_TONE: Record<KycState, PillTone> = { MISSING: 'gray', PENDING: 'amber', VERIFIED: 'green', REJECTED: 'red' };
const STATE_LABEL: Record<KycState, string> = { MISSING: 'Not added', PENDING: 'To check', VERIFIED: 'Verified', REJECTED: 'Rejected' };
const KYC_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

function ItemCard({ vendorId, item, detail }: { vendorId: string; item: KycItem; detail: VendorKycDetail }) {
  const setKyc = useSetKyc();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<'VERIFIED' | 'REJECTED' | 'PENDING' | null>(null);
  const v = detail.vendor;
  const check = v.kyc?.[item];
  const value = item === 'gst' ? v.gst : item === 'pan' ? v.pan : item === 'bank' ? (v.bankDetails?.accountNumber ? `${v.bankDetails.accountNumber}` : '') : v.agreement?.url;
  const provided = item === 'bank' ? !!(v.bankDetails?.accountNumber && v.bankDetails?.ifsc) : !!value;
  const state: KycState = !provided ? 'MISSING' : check?.status ?? 'PENDING';

  const act = async (status: 'VERIFIED' | 'REJECTED' | 'PENDING') => {
    if (status === 'REJECTED' && note.trim().length < 3) { toast.error('Write what is wrong so the vendor can fix it.'); return; }
    setBusy(status);
    try {
      await setKyc.mutateAsync({ vendorId, item, status, note: note.trim() || undefined });
      toast.success(`${ITEM_LABEL[item]}: ${status === 'VERIFIED' ? 'verified' : status === 'REJECTED' ? 'rejected' : 'back to pending'}`);
      setNote('');
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not save.'));
    } finally { setBusy(null); }
  };

  return (
    <div className={`border-2 p-4 ${state === 'VERIFIED' ? 'border-[#a5d6a7] bg-[#e8f5e9]/40' : state === 'REJECTED' ? 'border-[#fca5a5] bg-[#fee2e2]/40' : 'border-gray-200 bg-white'}`}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 font-bold text-[#233D4D]">{item === 'bank' ? <Landmark className="h-4 w-4" /> : <FileText className="h-4 w-4" />}{ITEM_LABEL[item]}</p>
        <Pill tone={STATE_TONE[state]}>{STATE_LABEL[state]}</Pill>
      </div>
      {item === 'bank' ? (
        provided ? (
          <div className="space-y-0.5 text-sm">
            <p className="font-mono font-bold text-[#334155]">{v.bankDetails?.accountNumber}</p>
            <p className="text-xs text-gray-600">IFSC <span className="font-mono font-semibold">{v.bankDetails?.ifsc}</span> · {v.bankDetails?.accountHolderName || 'No holder name'}</p>
          </div>
        ) : <p className="text-xs text-gray-500">No bank details on the vendor yet.</p>
      ) : item === 'agreement' ? (
        provided ? <a href={v.agreement!.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm font-semibold text-[#2563eb] hover:underline">Open agreement<ExternalLink className="h-3 w-3" /></a> : <p className="text-xs text-gray-500">No agreement link yet.</p>
      ) : (
        provided ? <p className="font-mono text-sm font-bold text-[#334155]">{value}</p> : <p className="text-xs text-gray-500">Not added on the vendor.</p>
      )}
      {check?.note && <p className="mt-2 text-xs text-gray-600">Note: {check.note}</p>}
      {check?.at && <p className="mt-1 text-[10px] text-gray-400">{check.by?.name ? `${check.by.name} · ` : ''}{timeAgo(check.at)}</p>}
      {provided && (
        <div className="mt-3 space-y-2">
          <input className={`${INPUT} py-1.5 text-xs`} maxLength={300} value={note} disabled={!!busy} placeholder="Note (needed to reject)" onChange={(e) => setNote(e.target.value)} />
          <div className="flex flex-wrap gap-1.5">
            {state !== 'VERIFIED' && <ActionButton size="sm" tone="green" icon={<CheckCircle2 className="h-3.5 w-3.5" />} loading={busy === 'VERIFIED'} disabled={!!busy} onClick={() => void act('VERIFIED')}>Verify</ActionButton>}
            {state !== 'REJECTED' && <ActionButton size="sm" tone="ghostRed" icon={<XCircle className="h-3.5 w-3.5" />} loading={busy === 'REJECTED'} disabled={!!busy} onClick={() => void act('REJECTED')}>Reject</ActionButton>}
            {state !== 'PENDING' && <ActionButton size="sm" tone="outline" icon={<RotateCcw className="h-3.5 w-3.5" />} loading={busy === 'PENDING'} disabled={!!busy} onClick={() => void act('PENDING')}>Reset</ActionButton>}
          </div>
        </div>
      )}
    </div>
  );
}

function Documents({ vendorId, detail }: { vendorId: string; detail: VendorKycDetail }) {
  const qc = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const { upload, isPending } = useUploadFile('VENDOR_KYC', vendorId, { skipGlobalToast: true });
  const del = useDeleteFile();
  const [deleting, setDeleting] = useState<string | null>(null);
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ['vendor-kyc-detail', vendorId] }), qc.invalidateQueries({ queryKey: ['vendor-kyc'] })]);

  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!KYC_TYPES.includes(file.type)) { toast.error('Use a JPG, PNG, WebP or PDF file.'); return; }
    if (file.size > 10 * 1024 * 1024) { toast.error('File is larger than 10 MB.'); return; }
    try {
      await upload(file, 'VENDOR_DOCUMENT');
      await refresh();
      toast.success('Document added');
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Upload failed.'));
    }
  };
  const remove = async (id: string) => {
    setDeleting(id);
    try {
      await del.mutateAsync({ id, entityType: 'VENDOR_KYC', entityId: vendorId });
      await refresh();
      toast.success('Document removed');
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not remove the document.'));
    } finally { setDeleting(null); }
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <p className="text-xs font-bold text-gray-500 uppercase">Proof documents ({detail.documents.length})</p>
        <ActionButton size="sm" tone="navy" icon={<Upload className="h-3.5 w-3.5" />} loading={isPending} onClick={() => input.current?.click()}>{isPending ? 'Uploading…' : 'Upload'}</ActionButton>
        <input ref={input} type="file" accept={KYC_TYPES.join(',')} className="hidden" onChange={(e) => void pick(e)} />
      </div>
      {detail.documents.length === 0 ? (
        <p className="border-2 border-dashed border-gray-200 p-3 text-xs text-gray-500">No documents yet. Upload a PAN card, GST certificate or cancelled cheque. Only the office can see them.</p>
      ) : (
        <div className="divide-y divide-gray-100 border-2 border-gray-100">
          {detail.documents.map((d) => (
            <div key={d._id} className="flex items-center justify-between gap-2 px-3 py-2">
              <a href={resolveFileUrl(d)} target="_blank" rel="noreferrer" className="flex min-w-0 items-center gap-2 text-sm font-semibold text-[#2563eb] hover:underline">
                <FileText className="h-4 w-4 shrink-0" /><span className="truncate">{d.key.split('/').pop() || 'Document'}</span>
              </a>
              <div className="flex shrink-0 items-center gap-2">
                <span className="text-[10px] text-gray-400">{timeAgo(d.createdAt)}</span>
                <ActionButton size="sm" tone="ghostRed" className="h-6.5 w-6.5 px-0" loading={deleting === d._id} disabled={!!deleting} onClick={() => void remove(d._id)} title="Remove" icon={<Trash2 className="h-3 w-3" />} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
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
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {(['gst', 'pan', 'bank', 'agreement'] as KycItem[]).map((it) => <ItemCard key={it} vendorId={row._id} item={it} detail={detail.data!} />)}
      </div>
      <Documents vendorId={row._id} detail={detail.data} />
      <p className="text-[11px] text-gray-500">If the vendor changes a verified GST, PAN, bank account or agreement, it goes back to “To check” on its own.</p>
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
    <AdminPage title="KYC Review" subtitle="Check each vendor's GST, PAN, bank account and agreement before paying them. Upload proofs here; only the office sees them.">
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
                    </td>
                    {r.items.map((it) => (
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
