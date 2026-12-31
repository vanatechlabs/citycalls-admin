'use client';

import { useState } from 'react';
import { AlertTriangle, CalendarClock, CheckCircle2, ChevronDown, ChevronRight, MapPin, RefreshCw, UserPlus, X } from 'lucide-react';
import { ActionButton, EmptyNote, FilterChips, LABEL, Pill, SearchBox, StatBox, timeAgo, type PillTone } from '@/components/admin-kit/AdminKit';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import { useDispatchAttempts, useDispatchQueue, type QueueRow, type QueueStatus } from '@/lib/hooks/useDispatch';
import { AssignPanel } from './AssignPanel';
import { autoAssignText, QueueButtons, useNow } from './AutoAssignLine';

type Show = 'ALL' | QueueStatus;
const STATUS: Record<QueueStatus, { label: string; tone: PillTone; border: string }> = {
  EXHAUSTED: { label: 'Needs you', tone: 'red', border: 'border-l-[#dc2626]' },
  WAITING: { label: 'Automatic', tone: 'blue', border: 'border-l-[#2563eb]' },
  PAUSED: { label: 'Paused', tone: 'gray', border: 'border-l-[#94a3b8]' },
};
const RESULT: Record<string, { label: string; tone: PillTone }> = {
  ASSIGNED: { label: 'Assigned', tone: 'green' },
  NOBODY: { label: 'Nobody free', tone: 'amber' },
  NO_BRANCH: { label: 'No branch', tone: 'red' },
  TOO_LATE: { label: 'Time passed', tone: 'red' },
  ALREADY_ASSIGNED: { label: 'Already taken', tone: 'gray' },
  INTERRUPTED: { label: 'Cut short', tone: 'gray' },
  ERROR: { label: 'Problem', tone: 'red' },
};
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });

/** Everything the automatic assignment is working on, what needs a person first. */
export function WaitingJobs() {
  const queue = useDispatchQueue();
  const [show, setShow] = useState<Show>('ALL');
  const [search, setSearch] = useState('');
  const data = queue.data;

  if (queue.isLoading) return <div className="space-y-2" aria-busy>{Array.from({ length: 5 }, (_, i) => <div key={i} className="h-20 animate-pulse bg-gray-100" />)}</div>;
  if (!data) {
    return (
      <div className="border-2 border-gray-100">
        <EmptyNote icon={<AlertTriangle className="h-5 w-5" />} title="Could not load the waiting jobs" text={apiErrorMessage(queue.error, 'Check your connection and try again.')} />
        <div className="flex justify-center pb-6"><ActionButton tone="outline" size="sm" loading={queue.isFetching} onClick={() => void queue.refetch()}>Try again</ActionButton></div>
      </div>
    );
  }
  const { summary, items, opensAt } = data;
  const wanted = search.trim().toLowerCase();
  const visible = items.filter((r) => (show === 'ALL' || r.status === show) && (!wanted || [r.number, r.customerName, r.service, r.area].some((v) => v?.toLowerCase().includes(wanted))));
  const total = summary.waiting + summary.paused + summary.needsOffice;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatBox label="Need you" value={summary.needsOffice} tone="red" active={show === 'EXHAUSTED'} onClick={() => setShow('EXHAUSTED')} />
        <StatBox label="Assigned automatically soon" value={summary.waiting} tone="blue" active={show === 'WAITING'} onClick={() => setShow('WAITING')} />
        <StatBox label="Paused" value={summary.paused} active={show === 'PAUSED'} onClick={() => setShow('PAUSED')} />
        <StatBox label="Left to the office" value={summary.byHand} tone="orange" hint="On the Board under Need action" />
      </div>
      {opensAt && <p className="border-2 border-[#fcd34d] bg-[#fef3c7]/50 px-3 py-2 text-sm font-semibold text-[#92400e]">Automatic assignment is outside its working hours and goes on at {when(opensAt)}. You can still assign by hand.</p>}
      {summary.byHand > 0 && <p className="text-sm text-gray-600">{summary.byHand === 1 ? '1 open job is' : `${summary.byHand} open jobs are`} never assigned automatically: booked before this was switched on, or left to the office in the settings. Find {summary.byHand === 1 ? 'it' : 'them'} on the Board.</p>}
      <div className="flex flex-wrap items-center gap-2">
        <FilterChips<Show> value={show} onChange={setShow} options={[
          { value: 'ALL', label: 'All', count: total }, { value: 'EXHAUSTED', label: 'Need you', count: summary.needsOffice },
          { value: 'WAITING', label: 'Automatic', count: summary.waiting }, { value: 'PAUSED', label: 'Paused', count: summary.paused },
        ]} />
        <SearchBox value={search} onChange={setSearch} placeholder="Number, customer, area" className="w-full sm:w-60" />
        <ActionButton tone="outline" size="sm" icon={<RefreshCw className="h-3.5 w-3.5" />} loading={queue.isFetching} onClick={() => void queue.refetch()}>Refresh</ActionButton>
      </div>
      {visible.length === 0
        ? <div className="border-2 border-gray-100"><EmptyNote icon={<CheckCircle2 className="h-5 w-5" />} title={items.length ? 'No jobs match this view' : 'No job is waiting'} text={items.length ? undefined : 'New jobs show here until somebody has them.'} /></div>
        : visible.map((row) => <WaitingRow key={row.serviceRequestId} row={row} opensAt={opensAt} />)}
      {total > items.length && <p className="text-xs text-gray-500">The first {items.length} of {total} are shown.</p>}
    </div>
  );
}

function WaitingRow({ row, opensAt }: { row: QueueRow; opensAt: string | null }) {
  const [open, setOpen] = useState<'assign' | 'tries' | null>(null);
  const at = useNow();
  const status = STATUS[row.status];
  return (
    <div className={`border-2 border-l-4 border-gray-200 bg-white ${status.border}`}>
      <div className="flex flex-col gap-3 px-4 py-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm font-bold text-[#233D4D]">#{row.number}</span>
            <Pill tone={status.tone}>{status.label}</Pill>
            {(row.priority === 'HIGH' || row.priority === 'URGENT') && <Pill tone="red">Urgent</Pill>}
          </div>
          <p className="mt-0.5 text-sm font-semibold text-[#4B1426]">{row.customerName ?? 'Customer'} · {row.service ?? 'Service'}</p>
          <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-gray-500">
            {row.area && <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{row.area}</span>}
            <span className="inline-flex items-center gap-1"><CalendarClock className="h-3 w-3" />{row.scheduledDate ? `${new Date(row.scheduledDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', timeZone: 'Asia/Kolkata' })}${row.scheduledSlot ? ` · ${row.scheduledSlot}` : ''}` : 'Not scheduled'}</span>
            <span>{row.waitingBecause}, waiting since {timeAgo(row.waitingSince)}</span>
          </p>
          <p className={`mt-1.5 text-sm font-bold ${row.status === 'EXHAUSTED' ? 'text-[#b91c1c]' : 'text-[#1d4ed8]'}`}>{autoAssignText(row, opensAt, at)}</p>
          {row.lastReason && <p className="text-xs text-[#b45309]">{row.lastReason}</p>}
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          <ActionButton size="sm" tone={open === 'assign' ? 'gray' : 'orange'} icon={open === 'assign' ? <X className="h-3.5 w-3.5" /> : <UserPlus className="h-3.5 w-3.5" />} onClick={() => setOpen(open === 'assign' ? null : 'assign')}>{open === 'assign' ? 'Close' : 'Choose someone'}</ActionButton>
          <QueueButtons row={row} />
        </div>
      </div>
      {row.attempts > 0 && (
        <button type="button" aria-expanded={open === 'tries'} onClick={() => setOpen(open === 'tries' ? null : 'tries')} className="flex w-full items-center gap-1 border-t-2 border-gray-100 px-4 py-2 text-left text-xs font-bold text-[#475569] hover:bg-gray-50">
          {open === 'tries' ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}Tried {row.attempts} of {row.maxAttempts} times{row.escalatedAt ? ' · the office was told' : ''}
        </button>
      )}
      {open === 'tries' && <Tries serviceRequestId={row.serviceRequestId} />}
      {open === 'assign' && <div className="border-t-2 border-gray-100 p-4"><AssignPanel serviceRequestId={row.serviceRequestId} mode="assign" branchId={row.branchId} onDone={() => setOpen(null)} /></div>}
    </div>
  );
}

function Tries({ serviceRequestId }: { serviceRequestId: string }) {
  const tries = useDispatchAttempts(serviceRequestId);
  return (
    <div className="border-t-2 border-gray-100 bg-gray-50/60 px-4 py-3">
      <p className={LABEL}>What the system tried</p>
      {tries.isLoading ? <div className="h-10 animate-pulse bg-gray-100" aria-busy />
        : tries.isError ? <p className="text-xs font-semibold text-red-600">{apiErrorMessage(tries.error, 'Could not load this list.')}</p>
        : (
          <ul className="space-y-1.5 text-xs text-[#475569]">
            {tries.data?.map((t) => (
              <li key={t._id} className="flex flex-wrap items-center gap-2">
                <span className="w-28 shrink-0 tabular-nums">{when(t.at)}</span>
                <Pill tone={RESULT[t.result]?.tone ?? 'gray'}>{RESULT[t.result]?.label ?? t.result}</Pill>
                <span>{t.reason}{t.considered ? ` (${t.considered} looked at)` : ''}{t.trigger === 'RUN_NOW' ? ' · asked by the office' : ''}</span>
              </li>
            ))}
          </ul>
        )}
    </div>
  );
}
