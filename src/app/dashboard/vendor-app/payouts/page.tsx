'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { Banknote, CheckCheck, Download, FileSpreadsheet, IndianRupee, Wallet } from 'lucide-react';
import {
  useAllVendorInvoices, useAllVendorPayouts, useBulkApproveInvoices, useCashCollections, useCreatePayout, useMarkPayoutPaid,
  useReceiveCash, useSyncVendorSettlements,
  type AllVendorInvoice, type AllVendorPayout, type CashCollection, type CashState,
} from '@/lib/hooks/useVendorApp';
import { useVendors } from '@/lib/hooks/useVendors';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import { downloadCsv } from '@/lib/csv';
import {
  ActionButton, AdminPage, FilterChips, INPUT, NavyPanel, Pill, SearchBox, StatBox, TableState, THEAD_ROW, Th, rupees, timeAgo, type PillTone,
} from '@/components/admin-kit/AdminKit';

// One place to clear field money:
// - partner vendors: a vendor invoice is made by itself for every paid job
//   (cash the vendor kept comes off); approve, group into a payout, mark paid
//   with the bank UTR. A negative amount means the vendor owes us.
// - our own technicians: cash they collected waits under "Cash with staff"
//   until the office counts it in with "Mark received".
// Everything exports to CSV for the accounts team.

type Tab = 'INVOICES' | 'PAYOUTS' | 'CASH';
type InvFilter = 'PENDING' | 'APPROVED' | 'PAID' | 'ALL';
type PayFilter = 'OPEN' | 'PAID' | 'ALL';
const INV_TONE: Record<AllVendorInvoice['status'], PillTone> = { PENDING: 'amber', APPROVED: 'blue', PAID: 'green', DISPUTED: 'red' };
const PAY_TONE: Record<AllVendorPayout['status'], PillTone> = { PENDING: 'amber', PROCESSING: 'blue', PAID: 'green', FAILED: 'red' };
const signed = (n: number) => (n < 0 ? `Vendor owes ${rupees(-n)}` : rupees(n));
const when = (iso?: string) => (iso ? new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: 'numeric', minute: '2-digit' }) : '');
const day = (iso?: string) => (iso ? new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '');

function PayRow({ p, vendorName }: { p: AllVendorPayout; vendorName: string }) {
  const markPaid = useMarkPayoutPaid();
  const [utr, setUtr] = useState('');
  const open = p.status === 'PENDING' || p.status === 'PROCESSING';
  const pay = async () => {
    const ref = utr.trim();
    if (ref.length < 4) { toast.error('Enter the bank UTR / reference.'); return; }
    try {
      await markPaid.mutateAsync({ id: p._id, reference: ref });
      toast.success(`${p.number} marked paid`);
      setUtr('');
    } catch (err) { toast.error(apiErrorMessage(err, 'Could not mark it paid.')); }
  };
  return (
    <tr className="hover:bg-gray-50">
      <td className="px-4 py-3 font-mono text-xs font-bold text-[#233D4D]">{p.number}</td>
      <td className="px-4 py-3"><Link href={`/dashboard/vendors/${p.vendorId}`} className="font-semibold text-[#4B1426] hover:underline">{vendorName}</Link></td>
      <td className="px-4 py-3 text-sm text-gray-600">{p.vendorInvoiceIds.length}</td>
      <td className={`px-4 py-3 text-sm font-bold ${p.amount < 0 ? 'text-[#dc2626]' : 'text-[#334155]'}`}>{signed(p.amount)}</td>
      <td className="px-4 py-3"><Pill tone={PAY_TONE[p.status]}>{p.status}</Pill></td>
      <td className="px-4 py-3 text-xs text-gray-500">{p.status === 'PAID' ? <>{day(p.paidAt)}<span className="block font-mono text-[11px] text-gray-700">{p.reference}</span></> : timeAgo(p.createdAt)}</td>
      <td className="px-4 py-3">
        {open ? (
          <div className="flex items-center gap-1.5">
            <input className={`${INPUT} w-36 py-1.5 text-xs`} placeholder={p.amount < 0 ? 'Their UTR / receipt' : 'UTR / reference'} value={utr} maxLength={60} disabled={markPaid.isPending} onChange={(e) => setUtr(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void pay(); }} />
            <ActionButton size="sm" tone="green" loading={markPaid.isPending} onClick={() => void pay()}>{p.amount < 0 ? 'Mark settled' : 'Mark paid'}</ActionButton>
          </div>
        ) : <span className="text-xs text-gray-400">—</span>}
      </td>
    </tr>
  );
}

export default function VendorPayoutsPage() {
  const [tab, setTab] = useState<Tab>('INVOICES');
  const [invFilter, setInvFilter] = useState<InvFilter>('PENDING');
  const [payFilter, setPayFilter] = useState<PayFilter>('OPEN');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);

  const [cashState, setCashState] = useState<CashState>('WITH_STAFF');
  const [cashPicked, setCashPicked] = useState<Set<string>>(new Set());

  const invoicesQ = useAllVendorInvoices();
  const payoutsQ = useAllVendorPayouts();
  const cashQ = useCashCollections(cashState);
  const receiveCash = useReceiveCash();
  const sync = useSyncVendorSettlements();

  // Paid partner jobs that have no vendor invoice yet (paid before this was
  // automatic) get one when the page opens.
  const synced = useRef(false);
  const runSync = sync.mutate;
  useEffect(() => {
    if (synced.current) return;
    synced.current = true;
    runSync(undefined, { onSuccess: (res) => { if (res.created.length) toast.success(`${res.created.length} paid partner job${res.created.length === 1 ? '' : 's'} added to invoices`); } });
  }, [runSync]);
  const vendorsQ = useVendors();
  const bulk = useBulkApproveInvoices();
  const createPayout = useCreatePayout();

  const vendorName = useMemo(() => {
    const m = new Map<string, string>();
    for (const v of vendorsQ.data ?? []) m.set(v._id, v.companyName);
    return (id: string) => m.get(id) ?? 'Vendor';
  }, [vendorsQ.data]);

  const invoices = useMemo(() => invoicesQ.data ?? [], [invoicesQ.data]);
  const payouts = useMemo(() => payoutsQ.data ?? [], [payoutsQ.data]);
  const q = search.trim().toLowerCase();
  const matches = (number: string, vendorId: string) => !q || number.toLowerCase().includes(q) || vendorName(vendorId).toLowerCase().includes(q);

  const shownInvoices = invoices.filter((i) => (invFilter === 'ALL' || i.status === invFilter) && matches(i.number, i.vendorId));
  const shownPayouts = payouts.filter((p) => (payFilter === 'ALL' || (payFilter === 'PAID' ? p.status === 'PAID' : p.status === 'PENDING' || p.status === 'PROCESSING')) && matches(p.number, p.vendorId));

  const stats = useMemo(() => {
    const sum = (list: AllVendorInvoice[]) => list.reduce((s, i) => s + (i.commissionBreakup?.netPayable ?? i.amount), 0);
    const pending = invoices.filter((i) => i.status === 'PENDING');
    const approved = invoices.filter((i) => i.status === 'APPROVED');
    const inPayout = new Set(payouts.filter((p) => p.status !== 'FAILED').flatMap((p) => p.vendorInvoiceIds));
    const readyToPay = approved.filter((i) => !inPayout.has(i._id));
    const openPayouts = payouts.filter((p) => p.status === 'PENDING' || p.status === 'PROCESSING');
    const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
    const paidMonth = payouts.filter((p) => p.status === 'PAID' && p.paidAt && new Date(p.paidAt) >= monthStart);
    return {
      pending: pending.length, pendingAmt: sum(pending),
      ready: readyToPay.length, readyAmt: sum(readyToPay), inPayout,
      openPayouts: openPayouts.length, openAmt: openPayouts.reduce((s, p) => s + p.amount, 0),
      paidMonthAmt: paidMonth.reduce((s, p) => s + p.amount, 0),
    };
  }, [invoices, payouts]);

  const cashItems = useMemo(() => cashQ.data?.items ?? [], [cashQ.data]);
  const shownCash = cashItems.filter((c) => !q || c.collector.name.toLowerCase().includes(q) || (c.jobNumber ?? '').toLowerCase().includes(q) || c.number.toLowerCase().includes(q) || (c.customerName ?? '').toLowerCase().includes(q));
  const cashOpen = shownCash.filter((c) => !c.handover);
  const cashSel = cashOpen.filter((c) => cashPicked.has(c._id));
  const cashAllChecked = cashOpen.length > 0 && cashOpen.every((c) => cashPicked.has(c._id));
  const toggleCash = (id: string) => setCashPicked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const markCash = async (rows: CashCollection[], key: string) => {
    if (!rows.length) return;
    setBusy(key);
    try {
      const res = await receiveCash.mutateAsync({ ids: rows.map((r) => r._id) });
      toast.success(`${rupees(res.amount)} cash marked received (${res.received} bill${res.received === 1 ? '' : 's'}). The technician is told.`);
      setCashPicked((s) => { const n = new Set(s); rows.forEach((r) => n.delete(r._id)); return n; });
    } catch (err) { toast.error(apiErrorMessage(err, 'Could not mark it received.')); } finally { setBusy(null); }
  };

  const selectedRows = shownInvoices.filter((i) => selected.has(i._id));
  const selPending = selectedRows.filter((i) => i.status === 'PENDING');
  const selApproved = selectedRows.filter((i) => i.status === 'APPROVED' && !stats.inPayout.has(i._id));
  const allShownSelectable = shownInvoices.filter((i) => i.status === 'PENDING' || (i.status === 'APPROVED' && !stats.inPayout.has(i._id)));
  const allChecked = allShownSelectable.length > 0 && allShownSelectable.every((i) => selected.has(i._id));

  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const toggleAll = () => setSelected(allChecked ? new Set() : new Set(allShownSelectable.map((i) => i._id)));

  const approve = async (ids: string[], key: string) => {
    if (!ids.length) return;
    setBusy(key);
    try {
      const res = await bulk.mutateAsync(ids);
      if (res.approved.length) toast.success(`${res.approved.length} invoice${res.approved.length === 1 ? '' : 's'} approved`);
      if (res.failed.length) toast.error(`${res.failed.length} could not be approved: ${res.failed[0].reason}`);
      setSelected((s) => { const n = new Set(s); res.approved.forEach((id) => n.delete(id)); return n; });
    } catch (err) { toast.error(apiErrorMessage(err, 'Could not approve.')); } finally { setBusy(null); }
  };

  const makePayouts = async (rows: AllVendorInvoice[], key: string) => {
    if (!rows.length) return;
    const byVendor = new Map<string, string[]>();
    for (const r of rows) byVendor.set(r.vendorId, [...(byVendor.get(r.vendorId) ?? []), r._id]);
    setBusy(key);
    let made = 0;
    try {
      for (const [vendorId, ids] of byVendor) {
        try { await createPayout.mutateAsync({ vendorId, vendorInvoiceIds: ids }); made += 1; setSelected((s) => { const n = new Set(s); ids.forEach((id) => n.delete(id)); return n; }); }
        catch (err) { toast.error(`${vendorName(vendorId)}: ${apiErrorMessage(err, 'payout failed')}`); }
      }
      if (made) { toast.success(`${made} payout${made === 1 ? '' : 's'} created. Pay them and add the UTR.`); setTab('PAYOUTS'); setPayFilter('OPEN'); }
    } finally { setBusy(null); }
  };

  const exportInvoices = () => downloadCsv(`vendor-invoices-${new Date().toISOString().slice(0, 10)}.csv`,
    ['Invoice', 'Vendor', 'Jobs', 'Gross', 'Commission %', 'Commission', 'Net payable', 'Status', 'Created'],
    shownInvoices.map((i) => [i.number, vendorName(i.vendorId), String(i.serviceRequestIds.length), String(i.commissionBreakup?.grossAmount ?? i.amount), String(i.commissionBreakup?.commissionRate ?? 0), String(i.commissionBreakup?.commissionAmount ?? 0), String(i.commissionBreakup?.netPayable ?? i.amount), i.status, day(i.createdAt)]),
  );
  const exportCash = () => downloadCsv(`field-cash-${new Date().toISOString().slice(0, 10)}.csv`,
    ['Receipt', 'Collected on', 'Technician', 'Mobile', 'Job', 'Customer', 'Invoice', 'Amount', 'Received on', 'Note'],
    shownCash.map((c) => [c.number, when(c.createdAt), c.collector.name, c.collector.mobile ?? '', c.jobNumber ?? '', c.customerName ?? '', c.invoiceNumber ?? '', String(c.amount), when(c.handover?.receivedAt), c.handover?.note ?? '']),
  );
  const exportPayouts = () => downloadCsv(`vendor-payouts-${new Date().toISOString().slice(0, 10)}.csv`,
    ['Payout', 'Vendor', 'Invoices', 'Amount', 'Status', 'Paid on', 'UTR', 'Created'],
    shownPayouts.map((p) => [p.number, vendorName(p.vendorId), String(p.vendorInvoiceIds.length), String(p.amount), p.status, day(p.paidAt), p.reference ?? '', day(p.createdAt)]),
  );

  return (
    <AdminPage
      title="Vendor Payouts"
      subtitle="Partner settlements are made by themselves when a job is paid: approve them, pay out with the UTR. Cash our technicians collect is counted in under Cash with staff."
      actions={<ActionButton tone="outline" icon={<Download className="h-4 w-4" />} onClick={tab === 'INVOICES' ? exportInvoices : tab === 'PAYOUTS' ? exportPayouts : exportCash}>Export CSV</ActionButton>}
    >
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-5">
        <StatBox label="Cash with staff" value={cashQ.isLoading ? '–' : rupees(cashQ.data?.summary.withStaffAmount ?? 0)} hint={`${cashQ.data?.summary.withStaffCount ?? 0} bill(s) to count in`} tone="orange" active={tab === 'CASH' && cashState === 'WITH_STAFF'} onClick={() => { setTab('CASH'); setCashState('WITH_STAFF'); }} />
        <StatBox label="Invoices to approve" value={invoicesQ.isLoading ? '–' : stats.pending} hint={rupees(stats.pendingAmt)} tone="orange" active={tab === 'INVOICES' && invFilter === 'PENDING'} onClick={() => { setTab('INVOICES'); setInvFilter('PENDING'); }} />
        <StatBox label="Approved, not in payout" value={invoicesQ.isLoading ? '–' : stats.ready} hint={rupees(stats.readyAmt)} active={tab === 'INVOICES' && invFilter === 'APPROVED'} onClick={() => { setTab('INVOICES'); setInvFilter('APPROVED'); }} />
        <StatBox label="Payouts to pay" value={payoutsQ.isLoading ? '–' : stats.openPayouts} hint={rupees(stats.openAmt)} tone="purple" active={tab === 'PAYOUTS' && payFilter === 'OPEN'} onClick={() => { setTab('PAYOUTS'); setPayFilter('OPEN'); }} />
        <StatBox label="Paid this month" value={payoutsQ.isLoading ? '–' : rupees(stats.paidMonthAmt)} tone="green" active={tab === 'PAYOUTS' && payFilter === 'PAID'} onClick={() => { setTab('PAYOUTS'); setPayFilter('PAID'); }} />
      </div>

      <NavyPanel
        title={tab === 'INVOICES' ? 'Vendor invoices' : tab === 'PAYOUTS' ? 'Payouts' : 'Cash with staff'}
        icon={tab === 'INVOICES' ? <FileSpreadsheet className="h-5 w-5" /> : tab === 'PAYOUTS' ? <Wallet className="h-5 w-5" /> : <Banknote className="h-5 w-5" />}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex border-2 border-white/30">
              {(['INVOICES', 'PAYOUTS', 'CASH'] as Tab[]).map((t) => (
                <button key={t} type="button" onClick={() => { setTab(t); setSelected(new Set()); setCashPicked(new Set()); }} className={`px-3 py-1.5 text-xs font-bold ${tab === t ? 'bg-white text-[#233D4D]' : 'text-white/80 hover:text-white'}`}>{t === 'INVOICES' ? 'Invoices' : t === 'PAYOUTS' ? 'Payouts' : 'Cash with staff'}</button>
              ))}
            </div>
            <SearchBox value={search} onChange={setSearch} placeholder={tab === 'CASH' ? 'Technician, job, customer…' : 'Search number or vendor…'} className="w-56" />
          </div>
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-gray-100 px-4 py-3">
          {tab === 'INVOICES'
            ? <FilterChips<InvFilter> value={invFilter} onChange={(v) => { setInvFilter(v); setSelected(new Set()); }} options={[{ value: 'PENDING', label: 'To approve', count: stats.pending }, { value: 'APPROVED', label: 'Approved' }, { value: 'PAID', label: 'Paid' }, { value: 'ALL', label: 'All' }]} />
            : tab === 'PAYOUTS'
              ? <FilterChips<PayFilter> value={payFilter} onChange={setPayFilter} options={[{ value: 'OPEN', label: 'To pay', count: stats.openPayouts }, { value: 'PAID', label: 'Paid' }, { value: 'ALL', label: 'All' }]} />
              : <FilterChips<CashState> value={cashState} onChange={(v) => { setCashState(v); setCashPicked(new Set()); }} options={[{ value: 'WITH_STAFF', label: 'With staff', count: cashState === 'WITH_STAFF' ? cashItems.length : undefined }, { value: 'RECEIVED', label: 'Received' }, { value: 'ALL', label: 'All' }]} />}
          {tab === 'CASH' && (
            <div className="flex flex-wrap items-center gap-2">
              {cashSel.length > 0 && <span className="text-xs font-bold text-gray-500">{cashSel.length} selected · {rupees(cashSel.reduce((sum, c) => sum + c.amount, 0))}</span>}
              <ActionButton size="sm" tone="green" icon={<CheckCheck className="h-3.5 w-3.5" />} disabled={!cashSel.length || !!busy} loading={busy === 'cash-bulk'} onClick={() => void markCash(cashSel, 'cash-bulk')}>Mark received {cashSel.length || ''}</ActionButton>
            </div>
          )}
          {tab === 'INVOICES' && (
            <div className="flex flex-wrap items-center gap-2">
              {selectedRows.length > 0 && <span className="text-xs font-bold text-gray-500">{selectedRows.length} selected</span>}
              <ActionButton size="sm" tone="green" icon={<CheckCheck className="h-3.5 w-3.5" />} disabled={!selPending.length || !!busy} loading={busy === 'bulk-approve'} onClick={() => void approve(selPending.map((i) => i._id), 'bulk-approve')}>Approve {selPending.length || ''}</ActionButton>
              <ActionButton size="sm" tone="navy" icon={<IndianRupee className="h-3.5 w-3.5" />} disabled={!selApproved.length || !!busy} loading={busy === 'bulk-payout'} onClick={() => void makePayouts(selApproved, 'bulk-payout')}>Create payout {selApproved.length || ''}</ActionButton>
            </div>
          )}
        </div>
        <div className="overflow-x-auto">
          {tab === 'INVOICES' ? (
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className={THEAD_ROW}>
                  <Th className="w-10"><input type="checkbox" className="h-4 w-4 accent-[#DE802B]" checked={allChecked} disabled={!allShownSelectable.length} onChange={toggleAll} aria-label="Select all" /></Th>
                  <Th>Invoice</Th><Th>Vendor</Th><Th>Jobs</Th><Th>Gross</Th><Th>Commission</Th><Th>Net payable</Th><Th>Status</Th><Th>Action</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                <TableState colSpan={9} loading={invoicesQ.isLoading} error={invoicesQ.isError} empty={!invoicesQ.isLoading && !invoicesQ.isError && shownInvoices.length === 0} emptyText={invFilter === 'PENDING' ? 'No invoices waiting. All caught up.' : 'No invoices here.'} />
                {!invoicesQ.isLoading && shownInvoices.map((i) => {
                  const inPayout = stats.inPayout.has(i._id);
                  const selectable = i.status === 'PENDING' || (i.status === 'APPROVED' && !inPayout);
                  return (
                    <tr key={i._id} className={`hover:bg-gray-50 ${selected.has(i._id) ? 'bg-[#DE802B]/5' : ''}`}>
                      <td className="px-4 py-3"><input type="checkbox" className="h-4 w-4 accent-[#DE802B]" checked={selected.has(i._id)} disabled={!selectable || !!busy} onChange={() => toggle(i._id)} aria-label={`Select ${i.number}`} /></td>
                      <td className="px-4 py-3"><p className="font-mono text-xs font-bold text-[#233D4D]">{i.number}</p><p className="text-[11px] text-gray-500">{day(i.createdAt)}</p></td>
                      <td className="px-4 py-3"><Link href={`/dashboard/vendors/${i.vendorId}`} className="font-semibold text-[#4B1426] hover:underline">{vendorName(i.vendorId)}</Link></td>
                      <td className="px-4 py-3 text-sm text-gray-600">{i.serviceRequestIds.length}</td>
                      <td className="px-4 py-3 text-sm text-gray-700">{rupees(i.commissionBreakup?.grossAmount ?? i.amount)}{!!i.commissionBreakup?.cashKept && <span className="block text-[11px] text-gray-500">Cash kept by vendor {rupees(i.commissionBreakup.cashKept)}</span>}</td>
                      <td className="px-4 py-3 text-sm text-gray-700">{rupees(i.commissionBreakup?.commissionAmount ?? 0)} <span className="text-[11px] text-gray-400">({i.commissionBreakup?.commissionRate ?? 0}%)</span></td>
                      <td className={`px-4 py-3 text-sm font-bold ${(i.commissionBreakup?.netPayable ?? i.amount) < 0 ? 'text-[#dc2626]' : 'text-[#334155]'}`}>{signed(i.commissionBreakup?.netPayable ?? i.amount)}</td>
                      <td className="px-4 py-3"><Pill tone={INV_TONE[i.status]}>{i.status === 'APPROVED' && inPayout ? 'IN PAYOUT' : i.status}</Pill></td>
                      <td className="px-4 py-3">
                        {i.status === 'PENDING' && <ActionButton size="sm" tone="green" disabled={!!busy} loading={busy === `a:${i._id}`} onClick={() => void approve([i._id], `a:${i._id}`)}>Approve</ActionButton>}
                        {i.status === 'APPROVED' && !inPayout && <ActionButton size="sm" tone="navy" disabled={!!busy} loading={busy === `p:${i._id}`} onClick={() => void makePayouts([i], `p:${i._id}`)}>Payout</ActionButton>}
                        {(i.status === 'PAID' || i.status === 'DISPUTED' || inPayout) && <span className="text-xs text-gray-400">—</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : tab === 'CASH' ? (
            <>
              {cashState === 'WITH_STAFF' && (cashQ.data?.summary.byCollector.length ?? 0) > 0 && (
                <div className="flex flex-wrap gap-2 border-b-2 border-gray-100 px-4 py-3">
                  {cashQ.data!.summary.byCollector.map((c) => (
                    <button key={c.id} type="button" onClick={() => setSearch(c.name)} className="border-2 border-amber-300 bg-amber-50 px-3 py-1.5 text-left text-xs hover:border-amber-400">
                      <span className="block font-bold text-amber-900">{c.name}</span>
                      <span className="text-amber-800">{rupees(c.amount)} · {c.count} bill{c.count === 1 ? '' : 's'}</span>
                    </button>
                  ))}
                </div>
              )}
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className={THEAD_ROW}>
                    <Th className="w-10"><input type="checkbox" className="h-4 w-4 accent-[#DE802B]" checked={cashAllChecked} disabled={!cashOpen.length} onChange={() => setCashPicked(cashAllChecked ? new Set() : new Set(cashOpen.map((c) => c._id)))} aria-label="Select all cash" /></Th>
                    <Th>Receipt</Th><Th>Technician</Th><Th>Job</Th><Th>Customer</Th><Th>Amount</Th><Th>Status</Th><Th>Action</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  <TableState colSpan={8} loading={cashQ.isLoading} error={cashQ.isError} empty={!cashQ.isLoading && !cashQ.isError && shownCash.length === 0} emptyText={cashState === 'WITH_STAFF' ? 'No cash waiting. Every rupee our technicians collected is counted in.' : 'Nothing here.'} />
                  {!cashQ.isLoading && shownCash.map((c) => (
                    <tr key={c._id} className={`hover:bg-gray-50 ${cashPicked.has(c._id) ? 'bg-[#DE802B]/5' : ''}`}>
                      <td className="px-4 py-3"><input type="checkbox" className="h-4 w-4 accent-[#DE802B]" checked={cashPicked.has(c._id)} disabled={!!c.handover || !!busy} onChange={() => toggleCash(c._id)} aria-label={`Select ${c.number}`} /></td>
                      <td className="px-4 py-3"><p className="font-mono text-xs font-bold text-[#233D4D]">{c.number}</p><p className="text-[11px] text-gray-500">{when(c.createdAt)}</p></td>
                      <td className="px-4 py-3 text-sm"><p className="font-semibold text-[#334155]">{c.collector.name}</p>{c.collector.mobile && <p className="text-[11px] text-gray-500">{c.collector.mobile}</p>}</td>
                      <td className="px-4 py-3 text-sm">{c.serviceRequestId ? <Link href={`/dashboard/service-requests/${c.serviceRequestId}`} className="font-mono text-xs font-bold text-[#4B1426] hover:underline">{c.jobNumber ?? 'Job'}</Link> : '—'}{c.invoiceNumber && <p className="text-[11px] text-gray-500">{c.invoiceNumber}</p>}</td>
                      <td className="px-4 py-3 text-sm text-gray-700">{c.customerName ?? '—'}</td>
                      <td className="px-4 py-3 text-sm font-bold text-[#334155]">{rupees(c.amount)}</td>
                      <td className="px-4 py-3">{c.handover ? <><Pill tone="green">RECEIVED</Pill><span className="mt-0.5 block text-[11px] text-gray-500">{when(c.handover.receivedAt)}{c.handover.note ? ` · ${c.handover.note}` : ''}</span></> : <Pill tone="amber">WITH STAFF</Pill>}</td>
                      <td className="px-4 py-3">{c.handover ? <span className="text-xs text-gray-400">—</span> : <ActionButton size="sm" tone="green" disabled={!!busy} loading={busy === `c:${c._id}`} onClick={() => void markCash([c], `c:${c._id}`)}>Received</ActionButton>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          ) : (
            <table className="w-full border-collapse text-left">
              <thead><tr className={THEAD_ROW}><Th>Payout</Th><Th>Vendor</Th><Th>Invoices</Th><Th>Amount</Th><Th>Status</Th><Th>Paid / created</Th><Th>Mark paid</Th></tr></thead>
              <tbody className="divide-y divide-gray-100">
                <TableState colSpan={7} loading={payoutsQ.isLoading} error={payoutsQ.isError} empty={!payoutsQ.isLoading && !payoutsQ.isError && shownPayouts.length === 0} emptyText={payFilter === 'OPEN' ? 'No payouts waiting to be paid.' : 'No payouts here.'} />
                {!payoutsQ.isLoading && shownPayouts.map((p) => <PayRow key={p._id} p={p} vendorName={vendorName(p.vendorId)} />)}
              </tbody>
            </table>
          )}
        </div>
        <div className="border-t border-[#e8e5df] bg-[#fafafa] px-4 py-2 text-[11px] text-gray-500">Shows the latest 100 invoices and payouts (300 cash entries). Commission is taken only from partner vendors, never from our own staff. Cash a partner vendor keeps is taken off their invoice, so it never shows under Cash with staff.</div>
      </NavyPanel>
    </AdminPage>
  );
}
