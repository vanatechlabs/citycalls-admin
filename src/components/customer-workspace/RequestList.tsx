'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Eye, Hourglass, MapPin, RefreshCw } from 'lucide-react';
import Swal from 'sweetalert2';
import { ActionButton, EmptyNote, Pagination, Pill, TableState } from '@/components/admin-kit/AdminKit';
import { BulkBar, RowCheck, useRowSelection } from '@/components/ui/RowSelection';
import { useIsSuperAdmin } from '@/lib/hooks/useSkills';
import { durationText, useNow } from '@/components/dispatch/AutoAssignLine';
import { HAPPY_OUTCOME, type HappyCallOutcome } from '@/lib/hooks/useHappyCalls';
import { customerProfilePath } from '@/lib/hooks/useCustomerProfiles';
import { bookingPath, useDeleteBookings, useRequests, type RequestAction, type RequestFilters, type RequestRow } from '@/lib/hooks/useCustomerWorkspace';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import { LatestRequestButtons, LatestTechnician } from './LatestRequest';
import { ACTION, RequestSheet, type SheetTarget, type SheetView } from './RequestSheet';
import { GROUP, placeText, SOURCE, statusWords, technicianOf, visitDay } from './requestText';

type Open = (row: RequestRow, view: SheetView) => void;

/** The one or two things most likely wanted next, always in sight. The rest is in the side sheet. */
const ALWAYS: RequestAction[] = ['ASSIGN', 'REASSIGN', 'TRACK'];
const ALSO: RequestAction[] = ['DECIDE_CANCELLATION', 'DECIDE_REOPEN', 'HAPPY_CALL'];

function RowButtons({ row, open, wide }: { row: RequestRow; open: Open; wide?: boolean }) {
  const shown = [...ALWAYS, ...ALSO].filter((a) => row.actions.includes(a)) as Exclude<RequestAction, 'CONTACT'>[];
  return (
    <div className={wide ? 'grid grid-cols-2 gap-2' : 'flex flex-wrap justify-end gap-1.5'}>
      {shown.map((action) => {
        const { label, icon: Icon } = ACTION[action];
        return (
          <ActionButton key={action} size={wide ? 'md' : 'sm'} tone={action === 'ASSIGN' ? 'green' : action === 'TRACK' ? 'navy' : action === 'REASSIGN' ? 'outline' : 'orange'}
            icon={<Icon className="h-3.5 w-3.5" />} aria-label={`${label}: ${row.number}, ${row.customer.name}`} onClick={() => open(row, action)}>{label}</ActionButton>
        );
      })}
      <Link href={bookingPath(row.key)} aria-label={`View ${row.number}, ${row.customer.name}`} className="flex items-center justify-center gap-1.5 border-2 border-gray-300 bg-white px-3 py-1.5 text-xs font-bold text-[#233D4D] hover:bg-gray-50"><Eye className="h-3.5 w-3.5" /> View</Link>
    </div>
  );
}

function AutoTime({ at }: { at: string }) {
  const wait = new Date(at).getTime() - useNow();
  return <span className="flex items-center gap-1 whitespace-nowrap text-[9.5px] font-semibold text-[#1d4ed8]"><Hourglass className="h-3 w-3 shrink-0" />{wait <= 0 ? 'Auto-assign soon' : `Auto-assign in ${durationText(wait)}`}</span>;
}

function Technician({ row }: { row: RequestRow }) {
  const person = technicianOf(row);
  if (person) return <><span className="block font-bold text-[#233D4D]">{person.name}</span>{person.under && <span className="block text-[11px] text-gray-500">{person.under}</span>}</>;
  if (row.statusGroup === 'CANCELLED' || row.statusGroup === 'COMPLETED') return <span className="text-gray-400">—</span>;
  return <><span className="block font-bold text-[#dc2626]">Not assigned</span>{row.autoAssignAt && <AutoTime at={row.autoAssignAt} />}</>;
}

function Status({ row }: { row: RequestRow }) {
  const happy = row.happyCall && HAPPY_OUTCOME[row.happyCall.status as HappyCallOutcome];
  return (
    <span className="flex flex-col items-start gap-1">
      <Pill tone={GROUP[row.statusGroup].tone}>{statusWords(row)}</Pill>
      {row.cancellationRequest && <Pill tone="amber">Wants to cancel</Pill>}
      {row.reopenRequest && <Pill tone="purple">Wants another visit</Pill>}
      {row.quitRequest && <Pill tone="amber">Technician gives it back</Pill>}
      {happy && row.statusGroup === 'COMPLETED' && <span className="text-[11px] text-gray-500">Happy call: {happy.label}{row.happyCall?.rating ? ` (${row.happyCall.rating}/5)` : ''}</span>}
    </span>
  );
}

/** Wished for on the website; nobody has promised it. */
const ToConfirm = () => <span className="block text-[11px] font-bold text-[#b45309]">Agree the time with the customer</span>;

const Customer = ({ row }: { row: RequestRow }) => (
  <>
    {row.customer.code
      ? <Link href={customerProfilePath(row.customer.code)} className="block truncate font-bold text-[#4B1426] capitalize hover:underline">{row.customer.name}</Link>
      : <span className="block truncate font-bold text-[#4B1426] capitalize">{row.customer.name}</span>}
    <span className="text-[11px] text-gray-600">{row.customer.phone}</span>
  </>
);

/** Requests as a table on wide screens and as cards on phones. `selectable`: tick boxes to delete many (Super Admin). */
export function RequestList({ filters, page, pageSize = 20, onPage, emptyText = 'No request matches these filters.', hideCustomer, selectable, openKey }: {
  filters: RequestFilters; page: number; pageSize?: number; onPage: (page: number) => void; emptyText?: string; hideCustomer?: boolean; selectable?: boolean;
  /** A request whose Assign opens as soon as the list does. */
  openKey?: string;
}) {
  const [target, setTarget] = useState<SheetTarget | null>(openKey ? { key: openKey, view: 'ASSIGN' } : null);
  const list = useRequests({ ...filters, page, limit: pageSize });
  const rows = list.data?.items ?? [];
  const meta = list.data?.meta;
  const open: Open = (row, view) => setTarget({ key: row.key, view, row });
  const canDelete = useIsSuperAdmin() && !!selectable;
  const selection = useRowSelection(rows.map((r) => r.key));
  const remove = useDeleteBookings();
  const columns = (hideCustomer ? 8 : 9) + (canDelete ? 1 : 0);

  const deleteSelected = async () => {
    const picked = rows.filter((r) => selection.selected.has(r.key));
    const ok = await Swal.fire({
      title: `Delete ${picked.length} booking${picked.length === 1 ? '' : 's'}?`,
      html: `<p class="text-[13px] text-gray-600">${picked.slice(0, 6).map((r) => `<b>${r.number}</b> · ${r.customer.name.replace(/[<>&]/g, '')}`).join('<br>')}${picked.length > 6 ? `<br>…and ${picked.length - 6} more` : ''}</p><p class="mt-2 text-[12px] text-gray-500">A job that has a payment, invoice or estimate is kept. This cannot be undone.</p>`,
      icon: 'warning', showCancelButton: true, confirmButtonText: 'Yes, delete', confirmButtonColor: '#dc2626', cancelButtonColor: '#6B7280',
    });
    if (!ok.isConfirmed) return;
    try {
      const result = await remove.mutateAsync(picked.map((r) => r.key));
      selection.clear();
      const kept = result.keptWithMoney ? ` ${result.keptWithMoney} kept (payment, invoice or estimate).` : '';
      void Swal.fire({ icon: result.deleted ? 'success' : 'info', title: `${result.deleted} deleted`, text: kept.trim() || undefined, confirmButtonColor: '#3e8914' });
    } catch (error) {
      void Swal.fire({ icon: 'error', title: 'Could not delete', text: apiErrorMessage(error, 'Please try again.'), confirmButtonColor: '#3e8914' });
    }
  };

  return (
    <>
      {list.isError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 border-2 border-[#fca5a5] bg-[#fee2e2] px-3 py-2 text-sm font-semibold text-[#b91c1c]">
          {apiErrorMessage(list.error, 'Could not load the requests.')}
          <ActionButton size="sm" tone="outline" icon={<RefreshCw className="h-3.5 w-3.5" />} loading={list.isFetching} onClick={() => void list.refetch()}>Try again</ActionButton>
        </div>
      )}
      {canDelete && <BulkBar count={selection.selected.size} noun="booking" busy={remove.isPending} onDelete={() => void deleteSelected()} onClear={selection.clear} />}
      <div className={list.isPlaceholderData ? 'opacity-60' : undefined} aria-busy={list.isPlaceholderData}>
        <div className="hidden overflow-x-auto lg:block">
          <table className="w-full min-w-220 border-collapse text-left text-[11px]">
            <thead>
              <tr className="bg-[#233D4D] text-[10px] font-bold uppercase tracking-wider text-white">
                {canDelete && <th className="w-8 px-2 py-1.5"><RowCheck checked={selection.all} indeterminate={selection.some} onChange={selection.toggleAll} label="Select all bookings on this page" /></th>}
                {['S.No', 'Request', ...(hideCustomer ? [] : ['Customer']), 'Service', 'Visit', 'Address', 'Status', 'Technician'].map((h) => <th key={h} className={`whitespace-nowrap px-2 py-1.5 ${h === 'Address' ? 'hidden 2xl:table-cell' : ''}`}>{h}</th>)}
                <th className="sticky right-0 bg-[#233D4D] px-2 py-1.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map((row, i) => (
                <tr key={row.key} className={`group transition hover:bg-slate-50 ${selection.selected.has(row.key) ? 'bg-red-50/60' : ''}`}>
                  {canDelete && <td className="px-2 py-1.25"><RowCheck checked={selection.selected.has(row.key)} onChange={() => selection.toggle(row.key)} label={`Select ${row.number}`} /></td>}
                  <td className="px-2 py-1.25 font-bold text-[#3e8914]">{(page - 1) * pageSize + i + 1}</td>
                  <td className="whitespace-nowrap px-2 py-1.25"><button type="button" onClick={() => open(row, 'DETAILS')} className="font-mono text-[10.5px] font-bold text-[#3e8914] hover:underline">{row.number}</button><span className="mt-0.5 block"><Pill tone={SOURCE[row.source].tone}>{row.sourceLabel}</Pill></span></td>
                  {!hideCustomer && (
                      <td className="max-w-34 px-2 py-1.25 2xl:max-w-40">
                        {row.customer.code
                          ? <Link href={customerProfilePath(row.customer.code)} title={row.customer.name} className="block truncate font-bold capitalize text-[#4B1426] hover:underline">{row.customer.name}</Link>
                          : <span className="block truncate font-bold capitalize text-[#4B1426]" title={row.customer.name}>{row.customer.name}</span>}
                        <span className="block whitespace-nowrap text-[10px] font-semibold text-slate-600">{row.customer.phone}</span>
                      </td>
                  )}
                  <td className="max-w-44 px-2 py-1.25 leading-tight">
                    <span className="block truncate font-semibold text-slate-800" title={row.service}>{row.service ?? 'Not chosen'}</span>
                    <span className="mt-0.5 block truncate text-[9.5px] text-slate-500 2xl:hidden" title={placeText(row)}>{placeText(row)}</span>
                  </td>
                  <td className="whitespace-nowrap px-2 py-1.25 leading-tight text-slate-700">{visitDay(row.scheduled.date)}<span className="block text-[9.5px] text-slate-500">{row.scheduled.slot}</span>{row.scheduled.toConfirm && <ToConfirm />}</td>
                  <td className="hidden max-w-60 truncate px-2 py-1.25 text-slate-700 2xl:table-cell" title={placeText(row)}>{placeText(row) || '—'}</td>
                  <td className="px-2 py-1.25"><Status row={row} /></td>
                  <td className="max-w-36 px-2 py-1.25"><LatestTechnician row={row} />{row.statusGroup === 'UNASSIGNED' && row.autoAssignAt && <AutoTime at={row.autoAssignAt} />}</td>
                  <td className="sticky right-0 bg-white px-2 py-1.25 shadow-[-6px_0_8px_-6px_rgba(35,61,77,0.18)] group-hover:bg-slate-50">
                    <div className="flex items-center justify-end gap-1.5">
                      <LatestRequestButtons row={row} onOpen={open} />
                      <Link href={bookingPath(row.key)} title="View booking" aria-label={`View ${row.number}, ${row.customer.name}`} className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] border border-blue-400/30 bg-blue-500/10 text-blue-600 hover:bg-blue-500/20"><Eye className="h-3 w-3" /></Link>
                    </div>
                  </td>
                </tr>
              ))}
              <TableState colSpan={columns} loading={list.isLoading} empty={!list.isLoading && !list.isError && rows.length === 0} emptyText={emptyText} />
            </tbody>
          </table>
        </div>
        <div className="space-y-3 p-3 lg:hidden">
          {list.isLoading && Array.from({ length: 3 }, (_, i) => <div key={i} className="h-40 animate-pulse bg-gray-100" />)}
          {!list.isLoading && !list.isError && rows.length === 0 && <EmptyNote title={emptyText} />}
          {rows.map((row) => (
            <article key={row.key} className={`space-y-3 border-2 bg-white p-3 text-sm ${selection.selected.has(row.key) ? 'border-red-300' : 'border-gray-200'}`}>
              <div className="flex items-start justify-between gap-2">
                {canDelete && <RowCheck checked={selection.selected.has(row.key)} onChange={() => selection.toggle(row.key)} label={`Select ${row.number}`} />}
                <div className="min-w-0 flex-1">
                  {!hideCustomer && <Customer row={row} />}
                  <span className="block font-mono text-xs font-bold text-gray-500">{row.number}</span>
                </div>
                <Pill tone={SOURCE[row.source].tone}>{row.sourceLabel}</Pill>
              </div>
              <div>
                <p className="font-bold text-[#334155]">{row.service ?? 'Service not chosen'}</p>
                <p className="text-xs text-gray-600">{[visitDay(row.scheduled.date), row.scheduled.slot].filter(Boolean).join(', ')}</p>
                {row.scheduled.toConfirm && <ToConfirm />}
                <p className="mt-1 flex items-start gap-1 text-xs text-gray-600"><MapPin className="mt-0.5 h-3 w-3 shrink-0" />{placeText(row) || 'No address'}</p>
              </div>
              <div className="flex flex-wrap items-start justify-between gap-2 border-t border-gray-100 pt-2 text-xs"><Status row={row} /><div className="text-right"><Technician row={row} /></div></div>
              <RowButtons row={row} open={open} wide />
            </article>
          ))}
        </div>
      </div>
      {meta && <Pagination page={page} totalPages={meta.totalPages} total={meta.total} pageSize={pageSize} onPage={onPage} />}
      <RequestSheet target={target} onClose={() => setTarget(null)} showHistory={!hideCustomer} />
    </>
  );
}
