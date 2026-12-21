'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { CheckCheck, Download, FileSpreadsheet, IndianRupee, Wallet } from 'lucide-react';
import {
  useAllVendorInvoices, useAllVendorPayouts, useBulkApproveInvoices, useCreatePayout, useMarkPayoutPaid,
  type AllVendorInvoice, type AllVendorPayout,
} from '@/lib/hooks/useVendorApp';
import { useVendors } from '@/lib/hooks/useVendors';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import { downloadCsv } from '@/lib/csv';
import {
  ActionButton, AdminPage, FilterChips, INPUT, NavyPanel, Pill, SearchBox, StatBox, TableState, THEAD_ROW, Th, rupees, timeAgo, type PillTone,
} from '@/components/admin-kit/AdminKit';

// One place to clear vendor money: approve their invoices (one or many),
// group approved ones into a payout per vendor, then mark it paid with the
// bank UTR. Everything exports to CSV for the accounts team.

type Tab = 'INVOICES' | 'PAYOUTS';
type InvFilter = 'PENDING' | 'APPROVED' | 'PAID' | 'ALL';
type PayFilter = 'OPEN' | 'PAID' | 'ALL';
const INV_TONE: Record<AllVendorInvoice['status'], PillTone> = { PENDING: 'amber', APPROVED: 'blue', PAID: 'green', DISPUTED: 'red' };
const PAY_TONE: Record<AllVendorPayout['status'], PillTone> = { PENDING: 'amber', PROCESSING: 'blue', PAID: 'green', FAILED: 'red' };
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
      <td className="px-4 py-3 text-sm font-bold text-[#334155]">{rupees(p.amount)}</td>
      <td className="px-4 py-3"><Pill tone={PAY_TONE[p.status]}>{p.status}</Pill></td>
      <td className="px-4 py-3 text-xs text-gray-500">{p.status === 'PAID' ? <>{day(p.paidAt)}<span className="block font-mono text-[11px] text-gray-700">{p.reference}</span></> : timeAgo(p.createdAt)}</td>
      <td className="px-4 py-3">
        {open ? (
          <div className="flex items-center gap-1.5">
            <input className={`${INPUT} w-36 py-1.5 text-xs`} placeholder="UTR / reference" value={utr} maxLength={60} disabled={markPaid.isPending} onChange={(e) => setUtr(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void pay(); }} />
            <ActionButton size="sm" tone="green" loading={markPaid.isPending} onClick={() => void pay()}>Mark paid</ActionButton>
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

  const invoicesQ = useAllVendorInvoices();
  const payoutsQ = useAllVendorPayouts();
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
  const exportPayouts = () => downloadCsv(`vendor-payouts-${new Date().toISOString().slice(0, 10)}.csv`,
    ['Payout', 'Vendor', 'Invoices', 'Amount', 'Status', 'Paid on', 'UTR', 'Created'],
    shownPayouts.map((p) => [p.number, vendorName(p.vendorId), String(p.vendorInvoiceIds.length), String(p.amount), p.status, day(p.paidAt), p.reference ?? '', day(p.createdAt)]),
  );

  return (
    <AdminPage
      title="Vendor Payouts"
      subtitle="Approve vendor invoices, group them into payouts and record the bank UTR when paid."
      actions={<ActionButton tone="outline" icon={<Download className="h-4 w-4" />} onClick={tab === 'INVOICES' ? exportInvoices : exportPayouts}>Export CSV</ActionButton>}
    >
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatBox label="Invoices to approve" value={invoicesQ.isLoading ? '–' : stats.pending} hint={rupees(stats.pendingAmt)} tone="orange" active={tab === 'INVOICES' && invFilter === 'PENDING'} onClick={() => { setTab('INVOICES'); setInvFilter('PENDING'); }} />
        <StatBox label="Approved, not in payout" value={invoicesQ.isLoading ? '–' : stats.ready} hint={rupees(stats.readyAmt)} active={tab === 'INVOICES' && invFilter === 'APPROVED'} onClick={() => { setTab('INVOICES'); setInvFilter('APPROVED'); }} />
        <StatBox label="Payouts to pay" value={payoutsQ.isLoading ? '–' : stats.openPayouts} hint={rupees(stats.openAmt)} tone="purple" active={tab === 'PAYOUTS' && payFilter === 'OPEN'} onClick={() => { setTab('PAYOUTS'); setPayFilter('OPEN'); }} />
        <StatBox label="Paid this month" value={payoutsQ.isLoading ? '–' : rupees(stats.paidMonthAmt)} tone="green" active={tab === 'PAYOUTS' && payFilter === 'PAID'} onClick={() => { setTab('PAYOUTS'); setPayFilter('PAID'); }} />
      </div>

      <NavyPanel
        title={tab === 'INVOICES' ? 'Vendor invoices' : 'Payouts'}
        icon={tab === 'INVOICES' ? <FileSpreadsheet className="h-5 w-5" /> : <Wallet className="h-5 w-5" />}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex border-2 border-white/30">
              {(['INVOICES', 'PAYOUTS'] as Tab[]).map((t) => (
                <button key={t} type="button" onClick={() => { setTab(t); setSelected(new Set()); }} className={`px-3 py-1.5 text-xs font-bold ${tab === t ? 'bg-white text-[#233D4D]' : 'text-white/80 hover:text-white'}`}>{t === 'INVOICES' ? 'Invoices' : 'Payouts'}</button>
              ))}
            </div>
            <SearchBox value={search} onChange={setSearch} placeholder="Search number or vendor…" className="w-56" />
          </div>
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-gray-100 px-4 py-3">
          {tab === 'INVOICES'
            ? <FilterChips<InvFilter> value={invFilter} onChange={(v) => { setInvFilter(v); setSelected(new Set()); }} options={[{ value: 'PENDING', label: 'To approve', count: stats.pending }, { value: 'APPROVED', label: 'Approved' }, { value: 'PAID', label: 'Paid' }, { value: 'ALL', label: 'All' }]} />
            : <FilterChips<PayFilter> value={payFilter} onChange={setPayFilter} options={[{ value: 'OPEN', label: 'To pay', count: stats.openPayouts }, { value: 'PAID', label: 'Paid' }, { value: 'ALL', label: 'All' }]} />}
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
                      <td className="px-4 py-3 text-sm text-gray-700">{rupees(i.commissionBreakup?.grossAmount ?? i.amount)}</td>
                      <td className="px-4 py-3 text-sm text-gray-700">{rupees(i.commissionBreakup?.commissionAmount ?? 0)} <span className="text-[11px] text-gray-400">({i.commissionBreakup?.commissionRate ?? 0}%)</span></td>
                      <td className="px-4 py-3 text-sm font-bold text-[#334155]">{rupees(i.commissionBreakup?.netPayable ?? i.amount)}</td>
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
        <div className="border-t border-[#e8e5df] bg-[#fafafa] px-4 py-2 text-[11px] text-gray-500">Shows the latest 100 invoices and payouts. Commission is taken only from partner vendors, never from our own staff.</div>
      </NavyPanel>
    </AdminPage>
  );
}
