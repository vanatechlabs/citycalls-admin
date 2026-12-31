'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { Banknote, CheckCheck, Download } from 'lucide-react';
import { ActionButton, FilterChips, NavyPanel, Pill, SearchBox, TableState, THEAD_ROW, Th } from '@/components/admin-kit/AdminKit';
import { downloadCsv } from '@/lib/csv';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import { useCashCollections, useReceiveCash, type CashCollection, type CashState } from '@/lib/hooks/useVendorApp';
import { money, timeText, today } from './payoutText';

/**
 * Cash our own technicians collected. It waits here until the office counts it
 * in. Cash a partner vendor keeps comes off their invoice and never shows here.
 */
export function StaffCash() {
  const [state, setState] = useState<CashState>('WITH_STAFF');
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const cash = useCashCollections(state);
  const receive = useReceiveCash();

  const items = useMemo(() => cash.data?.items ?? [], [cash.data]);
  const q = search.trim().toLowerCase();
  const shown = items.filter((c) => !q || [c.collector.name, c.jobNumber, c.number, c.customerName].some((value) => value?.toLowerCase().includes(q)));
  const open = shown.filter((c) => !c.handover);
  const selected = open.filter((c) => picked.has(c._id));
  const allPicked = open.length > 0 && selected.length === open.length;
  const toggle = (id: string) => setPicked((old) => { const next = new Set(old); if (!next.delete(id)) next.add(id); return next; });

  const markReceived = async (rows: CashCollection[], key: string) => {
    if (!rows.length || busy) return;
    setBusy(key);
    try {
      const res = await receive.mutateAsync({ ids: rows.map((row) => row._id) });
      toast.success(`${money(res.amount)} cash marked received (${res.received} bill${res.received === 1 ? '' : 's'}). The technician is told.`);
      setPicked((old) => { const next = new Set(old); rows.forEach((row) => next.delete(row._id)); return next; });
    } catch (err) { toast.error(apiErrorMessage(err, 'Could not mark it received.')); } finally { setBusy(null); }
  };

  const exportCash = () => downloadCsv(`field-cash-${today()}.csv`,
    ['Receipt', 'Collected on', 'Technician', 'Mobile', 'Job', 'Customer', 'Invoice', 'Amount', 'Received on', 'Note'],
    shown.map((c) => [c.number, timeText(c.createdAt), c.collector.name, c.collector.mobile ?? '', c.jobNumber ?? '', c.customerName ?? '', c.invoiceNumber ?? '', String(c.amount), c.handover ? timeText(c.handover.receivedAt) : '', c.handover?.note ?? '']),
  );

  return (
    <NavyPanel title="Cash with our own staff" icon={<Banknote className="h-5 w-5" />} actions={<SearchBox value={search} onChange={setSearch} placeholder="Technician, job, customer…" className="w-56" />}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-gray-100 px-4 py-3">
        <FilterChips<CashState> value={state} onChange={(value) => { setState(value); setPicked(new Set()); }} options={[{ value: 'WITH_STAFF', label: 'With staff', count: state === 'WITH_STAFF' ? items.length : undefined }, { value: 'RECEIVED', label: 'Received' }, { value: 'ALL', label: 'All' }]} />
        <div className="flex flex-wrap items-center gap-2">
          {selected.length > 0 && <span className="text-xs font-bold text-gray-500">{selected.length} selected · {money(selected.reduce((sum, c) => sum + c.amount, 0))}</span>}
          <ActionButton size="sm" tone="outline" icon={<Download className="h-3.5 w-3.5" />} disabled={!shown.length} onClick={exportCash}>Export</ActionButton>
          <ActionButton size="sm" tone="green" icon={<CheckCheck className="h-3.5 w-3.5" />} disabled={!selected.length || !!busy} loading={busy === 'all'} onClick={() => void markReceived(selected, 'all')}>Mark received {selected.length || ''}</ActionButton>
        </div>
      </div>
      {state === 'WITH_STAFF' && !!cash.data?.summary.byCollector.length && (
        <div className="flex flex-wrap gap-2 border-b-2 border-gray-100 px-4 py-3">
          {cash.data.summary.byCollector.map((c) => (
            <button key={c.id} type="button" onClick={() => setSearch(c.name)} className="border-2 border-amber-300 bg-amber-50 px-3 py-1.5 text-left text-xs hover:border-amber-400">
              <span className="block font-bold text-amber-900">{c.name}</span>
              <span className="text-amber-800">{money(c.amount)} · {c.count} bill{c.count === 1 ? '' : 's'}</span>
            </button>
          ))}
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className={THEAD_ROW}>
              <Th className="w-10"><input type="checkbox" className="h-4 w-4 accent-[#DE802B]" checked={allPicked} disabled={!open.length} onChange={() => setPicked(allPicked ? new Set() : new Set(open.map((c) => c._id)))} aria-label="Select all cash" /></Th>
              <Th>Receipt</Th><Th>Technician</Th><Th>Job</Th><Th>Customer</Th><Th>Amount</Th><Th>Status</Th><Th>Action</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            <TableState colSpan={8} loading={cash.isLoading} error={cash.isError} empty={cash.isSuccess && shown.length === 0} emptyText={q ? 'Nothing matches your search.' : state === 'WITH_STAFF' ? 'No cash waiting. Every rupee our technicians collected is counted in.' : 'Nothing here.'} />
            {shown.map((c) => (
              <tr key={c._id} className={`hover:bg-gray-50 ${picked.has(c._id) ? 'bg-[#DE802B]/5' : ''}`}>
                <td className="px-4 py-3"><input type="checkbox" className="h-4 w-4 accent-[#DE802B]" checked={picked.has(c._id)} disabled={!!c.handover || !!busy} onChange={() => toggle(c._id)} aria-label={`Select ${c.number}`} /></td>
                <td className="px-4 py-3"><p className="font-mono text-xs font-bold text-[#233D4D]">{c.number}</p><p className="text-[11px] text-gray-500">{timeText(c.createdAt)}</p></td>
                <td className="px-4 py-3 text-sm"><p className="font-semibold text-[#334155]">{c.collector.name}</p>{c.collector.mobile && <p className="text-[11px] text-gray-500">{c.collector.mobile}</p>}</td>
                <td className="px-4 py-3 text-sm">{c.serviceRequestId ? <Link href={`/dashboard/service-requests/${c.serviceRequestId}`} className="font-mono text-xs font-bold text-[#4B1426] hover:underline">{c.jobNumber ?? 'Job'}</Link> : '—'}{c.invoiceNumber && <p className="text-[11px] text-gray-500">{c.invoiceNumber}</p>}</td>
                <td className="px-4 py-3 text-sm text-gray-700">{c.customerName ?? '—'}</td>
                <td className="px-4 py-3 text-sm font-bold text-[#334155]">{money(c.amount)}</td>
                <td className="px-4 py-3">{c.handover ? <><Pill tone="green">Received</Pill><span className="mt-0.5 block text-[11px] text-gray-500">{timeText(c.handover.receivedAt)}{c.handover.note ? ` · ${c.handover.note}` : ''}</span></> : <Pill tone="amber">With staff</Pill>}</td>
                <td className="px-4 py-3">{c.handover ? <span className="text-xs text-gray-400">—</span> : <ActionButton size="sm" tone="green" disabled={!!busy} loading={busy === c._id} onClick={() => void markReceived([c], c._id)}>Received</ActionButton>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="border-t border-[#e8e5df] bg-[#fafafa] px-4 py-2 text-[11px] text-gray-500">Shows the latest 300 entries. Cash a partner vendor keeps is taken off their invoice, so it is not listed here.</p>
    </NavyPanel>
  );
}
