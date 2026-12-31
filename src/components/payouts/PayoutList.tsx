'use client';

import { Fragment, useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCheck, ChevronDown, ChevronRight, IndianRupee, Wallet, X } from 'lucide-react';
import { ActionButton, EmptyNote, FilterChips, INPUT, NavyPanel, Pagination, Pill, SELECT, SELECT_ARROW, SearchBox, TableState, THEAD_ROW, Th } from '@/components/admin-kit/AdminKit';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import { usePayoutDetail, usePayoutList, type PayoutFilters, type PayoutRow, type PayoutState, type PayoutSummary } from '@/lib/hooks/usePayouts';
import { ApproveDialog, MakePayoutsDialog } from './PayoutActionDialogs';
import { PayoutCalculation } from './PayoutCalculation';
import { STATE_TONE, dayText, jobsText, money, owed, stateText, today } from './payoutText';

const PAGE_SIZE = 25;
const STATES: { value: PayoutState | 'ALL'; label: string }[] = [
  { value: 'ALL', label: 'All' }, { value: 'PENDING', label: 'To approve' }, { value: 'APPROVED', label: 'Approved' }, { value: 'PROCESSING', label: 'Sent to bank' },
  { value: 'PAID', label: 'Paid' }, { value: 'FAILED', label: 'Failed' }, { value: 'ON_HOLD', label: 'On hold' }, { value: 'REJECTED', label: 'Rejected' },
];
const EMPTY: Partial<Record<PayoutState, string>> = { PENDING: 'Nothing to approve. All caught up.', APPROVED: 'Nothing waiting to be paid.', PROCESSING: 'No bank transfer is on its way.', FAILED: 'No bank payment has failed.', ON_HOLD: 'Nothing is on hold.' };

type Change = Partial<Record<keyof PayoutFilters | 'page', string | undefined>>;

/** Typing goes to the address bar only when it pauses, so the list isn't asked for every letter. */
function LazySearch({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [text, setText] = useState(value);
  const [seen, setSeen] = useState(value);
  const [sent, setSent] = useState(value);
  // Changed from outside ("Clear filters", the Back button), not by our own typing.
  if (value !== seen) {
    setSeen(value);
    if (value !== sent) { setSent(value); setText(value); }
  }
  const typed = text.trim();
  useEffect(() => {
    if (typed === sent) return;
    const timer = setTimeout(() => { setSent(typed); onChange(typed); }, 400);
    return () => clearTimeout(timer);
  }, [typed, sent, onChange]);
  return <SearchBox value={text} onChange={setText} placeholder="Vendor, job, number or UTR" className="w-full sm:w-64" />;
}

function RowCalculation({ id }: { id: string }) {
  const detail = usePayoutDetail(id);
  if (detail.data) return <PayoutCalculation figures={detail.data.calculation} lines={detail.data.lines} entries={detail.data.adjustmentEntries} />;
  if (detail.isError) return <p className="text-sm font-semibold text-red-600">{apiErrorMessage(detail.error, 'Could not load the calculation.')}</p>;
  return <div className="h-24 animate-pulse bg-gray-100" aria-busy />;
}

export function PayoutList({ filters, page, summary, onChange, onOpen, onClear }: {
  filters: PayoutFilters; page: number; summary?: PayoutSummary; onChange: (change: Change) => void; onOpen: (id: string) => void; onClear: () => void;
}) {
  const list = usePayoutList(filters, page, PAGE_SIZE);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [shown, setShown] = useState<string | null>(null);
  const [dialog, setDialog] = useState<'approve' | 'payout' | null>(null);

  const rows = list.data?.rows ?? [];
  const canApprove = summary?.can.approve ?? false;
  const selectable = (row: PayoutRow) => canApprove && row.record === 'INVOICE' && (row.state === 'PENDING' || (row.state === 'APPROVED' && row.type === 'JOBS'));
  const choices = rows.filter(selectable);
  const selected = choices.filter((row) => picked.has(row.id));
  const toApprove = selected.filter((row) => row.state === 'PENDING');
  const toPayOut = selected.filter((row) => row.state === 'APPROVED');
  const allPicked = choices.length > 0 && selected.length === choices.length;
  const toggle = (id: string) => setPicked((old) => { const next = new Set(old); if (!next.delete(id)) next.add(id); return next; });
  const finish = () => { setDialog(null); setPicked(new Set()); };

  const change = useCallback((next: Change) => { setPicked(new Set()); onChange(next); }, [onChange]);
  const search = useCallback((q: string) => change({ q: q || undefined }), [change]);
  const filtered = !!(filters.q || filters.vendorId || filters.businessCategory || filters.from || filters.to);
  const categoryLabel = (key: string) => summary?.categories.find((item) => item.key === key)?.label ?? key;

  return (
    <NavyPanel title="Vendor payouts" icon={<Wallet className="h-5 w-5" />}
      actions={<LazySearch value={filters.q ?? ''} onChange={search} />}
      footer={<Pagination page={page} totalPages={list.data?.totalPages ?? 1} total={list.data?.total ?? 0} pageSize={PAGE_SIZE} onPage={(next) => change({ page: String(next) })} />}>
      <div className="space-y-3 border-b-2 border-gray-100 px-4 py-3">
        <FilterChips<PayoutState | 'ALL'> value={filters.state ?? 'ALL'} onChange={(value) => change({ state: value === 'ALL' ? undefined : value })} options={STATES} />
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-gray-600">
          <select aria-label="Business category" className={`${SELECT} h-9 w-full py-1 sm:w-52`} style={{ backgroundImage: SELECT_ARROW }} value={filters.businessCategory ?? ''} onChange={(e) => change({ businessCategory: e.target.value || undefined })}>
            <option value="">All work types</option>
            {(summary?.categories ?? []).map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
          </select>
          <label className="flex items-center gap-1.5">From <input type="date" max={filters.to ?? today()} className={`${INPUT} h-9 w-auto py-1`} value={filters.from ?? ''} onChange={(e) => change({ from: e.target.value || undefined })} /></label>
          <label className="flex items-center gap-1.5">to <input type="date" min={filters.from} max={today()} className={`${INPUT} h-9 w-auto py-1`} value={filters.to ?? ''} onChange={(e) => change({ to: e.target.value || undefined })} /></label>
          {filters.vendorId && (
            <button type="button" className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-[#233D4D] bg-[#233D4D] px-2.5 text-[12px] font-bold text-white" onClick={() => change({ vendorId: undefined })}>
              Only {rows[0]?.vendor.name ?? 'one vendor'}<X className="h-3.5 w-3.5" aria-label="Show all vendors" />
            </button>
          )}
          {filtered && <button type="button" className="font-bold text-[#2563eb] hover:underline" onClick={onClear}>Clear filters</button>}
        </div>
        {canApprove && (
          <div className="flex flex-wrap items-center gap-2">
            <ActionButton size="sm" tone="green" icon={<CheckCheck className="h-3.5 w-3.5" />} disabled={!toApprove.length} onClick={() => setDialog('approve')}>Approve {toApprove.length || ''}</ActionButton>
            <ActionButton size="sm" tone="navy" icon={<IndianRupee className="h-3.5 w-3.5" />} disabled={!toPayOut.length} onClick={() => setDialog('payout')}>Make payout {toPayOut.length || ''}</ActionButton>
            <span className="text-xs text-gray-500">{selected.length ? `${selected.length} selected` : 'Tick rows to approve them or make payouts together.'}</span>
          </div>
        )}
      </div>

      {list.isError ? (
        <div>
          <EmptyNote icon={<AlertTriangle className="h-5 w-5" />} title="Could not load the payouts" text={apiErrorMessage(list.error, 'Check your connection and try again.')} />
          <div className="flex justify-center pb-8"><ActionButton tone="outline" loading={list.isFetching} onClick={() => void list.refetch()}>Try again</ActionButton></div>
        </div>
      ) : (
        <div className={`overflow-x-auto transition-opacity ${list.isPlaceholderData ? 'opacity-50' : ''}`}>
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className={THEAD_ROW}>
                <Th className="w-10">{canApprove && <input type="checkbox" className="h-4 w-4 accent-[#DE802B]" checked={allPicked} disabled={!choices.length} onChange={() => setPicked(allPicked ? new Set() : new Set(choices.map((row) => row.id)))} aria-label="Select all on this page" />}</Th>
                <Th>Vendor</Th><Th className="hidden md:table-cell">Jobs</Th><Th className="hidden sm:table-cell">Status</Th><Th className="text-right">Vendor gets</Th><Th className="hidden md:table-cell">Date</Th><Th><span className="sr-only">Open</span></Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              <TableState colSpan={7} loading={list.isLoading} empty={list.isSuccess && rows.length === 0} emptyText={filtered ? 'Nothing matches these filters.' : (filters.state && EMPTY[filters.state]) || 'No payouts here yet. They appear by themselves when a partner’s job is paid.'} />
              {rows.map((row) => (
                <Fragment key={row.id}>
                  <tr className={`hover:bg-gray-50 ${picked.has(row.id) ? 'bg-[#DE802B]/5' : ''}`}>
                    <td className="px-4 py-3 align-top">{selectable(row) && <input type="checkbox" className="h-4 w-4 accent-[#DE802B]" checked={picked.has(row.id)} onChange={() => toggle(row.id)} aria-label={`Select ${row.number}`} />}</td>
                    <td className="px-2 py-3 sm:px-4">
                      <button type="button" className="text-left font-semibold text-[#4B1426] hover:underline" onClick={() => onOpen(row.id)}>{row.vendor.name}</button>
                      <p className="font-mono text-xs text-[#233D4D]">{row.number}</p>
                      <Pill tone={STATE_TONE[row.state]} className="sm:hidden">{stateText(row)}</Pill>
                      <p className="text-[11px] text-gray-500 md:hidden">{jobsText(row)} · {dayText(row.paidAt ?? row.createdAt)}</p>
                    </td>
                    <td className="hidden px-4 py-3 text-sm text-gray-700 md:table-cell">{jobsText(row)}<span className="block text-[11px] text-gray-500">{row.businessCategories.map(categoryLabel).join(', ')}</span></td>
                    <td className="hidden px-4 py-3 sm:table-cell">
                      <Pill tone={STATE_TONE[row.state]}>{stateText(row)}</Pill>
                      {row.state !== 'PAID' && row.reason && <p className="mt-0.5 max-w-52 text-[11px] text-gray-500">{row.reason}</p>}
                      {row.state === 'PAID' && row.reference && <p className="mt-0.5 font-mono text-[11px] text-gray-600">{row.reference}</p>}
                    </td>
                    <td className="px-2 py-3 text-right text-sm tabular-nums sm:px-4">
                      <b className={row.amount < 0 ? 'text-[#b91c1c]' : 'text-[#334155]'}>{row.type === 'ADJUSTMENT' ? money(row.amount) : owed(row.amount)}</b>
                      {row.adjustments !== 0 && row.type !== 'ADJUSTMENT' && <span className="block text-[11px] text-gray-500">{row.adjustments > 0 ? '+' : ''}{money(row.adjustments)} in changes</span>}
                    </td>
                    <td className="hidden px-4 py-3 text-xs text-gray-500 md:table-cell">{row.state === 'PAID' ? `Paid ${dayText(row.paidAt)}` : dayText(row.createdAt)}</td>
                    <td className="px-2 py-3 sm:px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button type="button" className="hidden h-7 items-center gap-1 border-2 border-gray-300 px-2 text-[12px] font-bold text-[#334155] hover:border-[#233D4D] sm:inline-flex" aria-expanded={shown === row.id} onClick={() => setShown(shown === row.id ? null : row.id)}>
                          {shown === row.id ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}Calculation
                        </button>
                        <ActionButton size="sm" tone="navy" onClick={() => onOpen(row.id)}>Open</ActionButton>
                      </div>
                    </td>
                  </tr>
                  {shown === row.id && <tr><td colSpan={7} className="bg-gray-50 px-4 py-4"><div className="max-w-3xl bg-white"><RowCalculation id={row.id} /></div></td></tr>}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {dialog === 'approve' && <ApproveDialog rows={toApprove} onClose={() => setDialog(null)} onDone={finish} />}
      {dialog === 'payout' && <MakePayoutsDialog rows={toPayOut} waiting={summary?.waitingForNextPayout ?? []} onClose={() => setDialog(null)} onDone={(madeId) => { finish(); if (madeId) onOpen(madeId); }} />}
    </NavyPanel>
  );
}
