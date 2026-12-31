'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Eye, Hourglass, MapPin, RefreshCw } from 'lucide-react';
import { ActionButton, EmptyNote, Pagination, Pill, TableState, Th, THEAD_ROW } from '@/components/admin-kit/AdminKit';
import { durationText, useNow } from '@/components/dispatch/AutoAssignLine';
import { HAPPY_OUTCOME, type HappyCallOutcome } from '@/lib/hooks/useHappyCalls';
import { customerProfilePath } from '@/lib/hooks/useCustomerProfiles';
import { useRequests, type RequestAction, type RequestFilters, type RequestRow } from '@/lib/hooks/useCustomerWorkspace';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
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
      <ActionButton size={wide ? 'md' : 'sm'} tone="outline" icon={<Eye className="h-3.5 w-3.5" />} aria-label={`Open ${row.number}, ${row.customer.name}`} onClick={() => open(row, 'DETAILS')}>Open</ActionButton>
    </div>
  );
}

function AutoTime({ at }: { at: string }) {
  const wait = new Date(at).getTime() - useNow();
  return <span className="flex items-center gap-1 text-[11px] font-semibold text-[#1d4ed8]"><Hourglass className="h-3 w-3 shrink-0" />{wait <= 0 ? 'Assigns automatically soon' : `Assigns automatically in ${durationText(wait)}`}</span>;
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

/** Requests as a table on wide screens and as cards on phones. */
export function RequestList({ filters, page, pageSize = 20, onPage, emptyText = 'No request matches these filters.', hideCustomer }: {
  filters: RequestFilters; page: number; pageSize?: number; onPage: (page: number) => void; emptyText?: string; hideCustomer?: boolean;
}) {
  const [target, setTarget] = useState<SheetTarget | null>(null);
  const list = useRequests({ ...filters, page, limit: pageSize });
  const rows = list.data?.items ?? [];
  const meta = list.data?.meta;
  const open: Open = (row, view) => setTarget({ key: row.key, view, row });
  const columns = hideCustomer ? 6 : 7;

  return (
    <>
      {list.isError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 border-2 border-[#fca5a5] bg-[#fee2e2] px-3 py-2 text-sm font-semibold text-[#b91c1c]">
          {apiErrorMessage(list.error, 'Could not load the requests.')}
          <ActionButton size="sm" tone="outline" icon={<RefreshCw className="h-3.5 w-3.5" />} loading={list.isFetching} onClick={() => void list.refetch()}>Try again</ActionButton>
        </div>
      )}
      <div className={list.isPlaceholderData ? 'opacity-60' : undefined} aria-busy={list.isPlaceholderData}>
        <div className="hidden overflow-x-auto lg:block">
          <table className="w-full border-collapse text-left text-[12px]">
            <thead><tr className={THEAD_ROW}><Th>Request</Th>{!hideCustomer && <Th>Customer</Th>}<Th>Service and visit</Th><Th>Address</Th><Th>Status</Th><Th>Technician</Th><Th className="text-right">Action</Th></tr></thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map((row) => (
                <tr key={row.key} className="align-top hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <button type="button" onClick={() => open(row, 'DETAILS')} className="block font-mono font-bold text-blue-700 hover:underline">{row.number}</button>
                    <Pill tone={SOURCE[row.source].tone} className="mt-1">{row.sourceLabel}</Pill>
                  </td>
                  {!hideCustomer && <td className="max-w-44 px-4 py-3"><Customer row={row} /></td>}
                  <td className="max-w-52 px-4 py-3"><span className="block font-semibold text-[#334155]">{row.service ?? 'Service not chosen'}</span><span className="block text-[11px] text-gray-600">{visitDay(row.scheduled.date)}</span><span className="text-[11px] text-gray-600">{row.scheduled.slot}</span>{row.scheduled.toConfirm && <ToConfirm />}</td>
                  <td className="max-w-52 px-4 py-3 text-gray-600"><span className="line-clamp-2" title={placeText(row)}>{placeText(row) || '—'}</span></td>
                  <td className="px-4 py-3"><Status row={row} /></td>
                  <td className="max-w-44 px-4 py-3"><Technician row={row} /></td>
                  <td className="px-4 py-3"><RowButtons row={row} open={open} /></td>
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
            <article key={row.key} className="space-y-3 border-2 border-gray-200 bg-white p-3 text-sm">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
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
