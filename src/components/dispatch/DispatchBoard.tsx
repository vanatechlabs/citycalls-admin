'use client';

import { useMemo, useState } from 'react';
import { AlertTriangle, CalendarClock, GitBranch, MapPin, Navigation, RefreshCw, Store, Truck, Users2, Wrench } from 'lucide-react';
import { GateAccessStatus } from '@/components/service-requests/GateAccessStatus';
import { VendorTechnicianAllocation } from '@/components/service-requests/VendorTechnicianAllocation';
import {
  ActionButton, EmptyNote, FilterChips, LABEL, NavyPanel, Panel, Pill, SearchBox, SELECT, SELECT_ARROW, StatBox, type PillTone,
} from '@/components/admin-kit/AdminKit';
import { useEmployees } from '@/lib/hooks/useEmployees';
import { useBranches, useSubBranches } from '@/lib/hooks/useOrganization';
import { OPEN_SERVICE_REQUEST_STATUSES, SERVICE_REQUEST_STAGES, useServiceRequests, type ServiceRequest } from '@/lib/hooks/useServiceRequests';
import { AssignPanel } from './AssignPanel';
import { TeamAssign } from './TeamAssign';
import { TrackPanel } from './TrackPanel';

type ListFilter = 'ACTION' | 'URGENT' | 'ASSIGNED' | 'ALL';
type View = 'ASSIGN' | 'TRACK';

const NEEDS_BRANCH = new Set(['NEW', 'NEEDS_MANUAL_BRANCH_ASSIGNMENT']);
const NEEDS_PERSON = new Set([...NEEDS_BRANCH, 'ASSIGNED_TO_BRANCH', 'ASSIGNED_TO_SUB_BRANCH', 'ASSIGNED_TO_TEAM', 'REASSIGNMENT_REQUIRED']);
/** The work is done: nobody can be sent any more, only the steps are of interest. */
const WORK_DONE = new Set(SERVICE_REQUEST_STAGES.Resolved);
// A reopened job goes on as its repeat visit.
const ON_BOARD = OPEN_SERVICE_REQUEST_STATUSES.split(',').filter((s) => s !== 'REOPENED').join(',');
/** What the list endpoint gives at most. */
const MOST = 100;

function whatIsMissing(r: ServiceRequest): string | null {
  if (NEEDS_BRANCH.has(r.status)) return 'Needs branch';
  if (r.status === 'REASSIGNMENT_REQUIRED') return 'Needs someone else';
  if (NEEDS_PERSON.has(r.status)) return 'Needs technician';
  if (!WORK_DONE.has(r.status) && r.assigneeType === 'VENDOR' && !r.vendorTechnicianUserId) return 'Partner has not chosen a technician';
  return null;
}

const human = (s: string) => s.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
const isUrgent = (r: ServiceRequest) => r.priority === 'HIGH' || r.priority === 'URGENT' || !!r.isEscalated;
const slotText = (r: ServiceRequest) =>
  r.scheduledDate ? `${new Date(r.scheduledDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', timeZone: 'Asia/Kolkata' })}${r.scheduledSlot ? ` · ${r.scheduledSlot}` : ''}` : 'Not scheduled';
const statusTone = (s: string): PillTone => (s === 'REASSIGNMENT_REQUIRED' || NEEDS_BRANCH.has(s) ? 'red' : s.startsWith('ASSIGNED') ? 'amber' : WORK_DONE.has(s) ? 'green' : 'blue');

export function DispatchBoard() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [listFilter, setListFilter] = useState<ListFilter>('ACTION');
  const [search, setSearch] = useState('');
  const requests = useServiceRequests({ status_in: ON_BOARD });

  const rows = useMemo(() => requests.data ?? [], [requests.data]);
  const selected = rows.find((r) => r._id === selectedId) ?? null;
  const filters: Record<ListFilter, (r: ServiceRequest) => boolean> = {
    ACTION: (r) => !!whatIsMissing(r),
    URGENT: isUrgent,
    ASSIGNED: (r) => !!r.assignee && !whatIsMissing(r),
    ALL: () => true,
  };
  const count = (f: ListFilter) => rows.filter(filters[f]).length;
  const wanted = search.trim().toLowerCase();
  const visible = rows
    .filter(filters[listFilter])
    .filter((r) => !wanted || [r.number, r.customer?.name, r.customer?.mobile, r.service?.name, r.addressSnapshot?.city, r.addressSnapshot?.pinCode].some((v) => v?.toLowerCase().includes(wanted)))
    .sort((a, b) => Number(isUrgent(b)) - Number(isUrgent(a)) || (a.scheduledDate ?? a.createdAt).localeCompare(b.scheduledDate ?? b.createdAt));
  const number = (value: number) => (requests.data ? value : '–');

  return (
    <>
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-5">
        <StatBox label="Open" value={number(rows.length)} onClick={() => setListFilter('ALL')} active={listFilter === 'ALL'} />
        <StatBox label="Need action" value={number(count('ACTION'))} tone="orange" onClick={() => setListFilter('ACTION')} active={listFilter === 'ACTION'} />
        <StatBox label="Need branch" value={number(rows.filter((r) => NEEDS_BRANCH.has(r.status)).length)} tone="red" onClick={() => setListFilter('ACTION')} />
        <StatBox label="Urgent" value={number(count('URGENT'))} tone="red" onClick={() => setListFilter('URGENT')} active={listFilter === 'URGENT'} />
        <StatBox label="Assigned" value={number(count('ASSIGNED'))} tone="green" onClick={() => setListFilter('ASSIGNED')} active={listFilter === 'ASSIGNED'} />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
        <NavyPanel className="xl:col-span-2" title="Open jobs" icon={<Wrench className="h-5 w-5" />}
          actions={<>
            <SearchBox value={search} onChange={setSearch} placeholder="Number, customer, PIN…" className="w-56" />
            <ActionButton tone="outline" size="sm" icon={<RefreshCw className="h-3.5 w-3.5" />} loading={requests.isFetching} onClick={() => void requests.refetch()}>Refresh</ActionButton>
          </>}>
          <div className="border-b-2 border-gray-100 px-4 py-3">
            <FilterChips<ListFilter> value={listFilter} onChange={setListFilter} options={[
              { value: 'ACTION', label: 'Need action', count: count('ACTION') },
              { value: 'URGENT', label: 'Urgent', count: count('URGENT') },
              { value: 'ASSIGNED', label: 'Assigned', count: count('ASSIGNED') },
              { value: 'ALL', label: 'All open', count: rows.length },
            ]} />
          </div>
          <div className="max-h-[calc(100vh-150px)] divide-y divide-gray-100 overflow-y-auto">
            {requests.isLoading ? (
              Array.from({ length: 6 }, (_, i) => <div key={i} className="m-3 h-20 animate-pulse rounded bg-gray-100" />)
            ) : requests.isError ? (
              <EmptyNote icon={<AlertTriangle className="h-5 w-5" />} title="Could not load the jobs" text="Check your connection and press Refresh." />
            ) : visible.length === 0 ? (
              <EmptyNote icon={<Wrench className="h-5 w-5" />} title="Nothing here" text={listFilter === 'ACTION' && !wanted ? 'Every open job already has someone on it.' : 'No jobs match this view.'} />
            ) : visible.map((r) => <JobRow key={r._id} job={r} active={r._id === selectedId} onSelect={() => setSelectedId(r._id)} />)}
            {rows.length >= MOST && <p className="px-4 py-3 text-xs text-gray-500">These are the newest {MOST} open jobs. Older ones are under Service Requests.</p>}
          </div>
        </NavyPanel>

        <div className="space-y-6 xl:col-span-3">
          {selected
            ? <JobPanel key={selected._id} job={selected} />
            : <Panel><EmptyNote icon={<Truck className="h-6 w-6" />} title="Pick a job" text="Choose one from the list to see who can do it, or to follow the technician who has it." /></Panel>}
        </div>
      </div>
    </>
  );
}

function JobRow({ job: r, active, onSelect }: { job: ServiceRequest; active: boolean; onSelect: () => void }) {
  const missing = whatIsMissing(r);
  return (
    <button type="button" onClick={onSelect} aria-pressed={active}
      className={`block w-full border-l-4 px-4 py-3 text-left transition-colors ${active ? 'border-l-[#3e8914] bg-[#3e8914]/6' : 'border-l-transparent hover:bg-gray-50'}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-mono text-sm font-bold text-[#233D4D]">#{r.number}</span>
            {isUrgent(r) && <Pill tone="red">{r.isEscalated ? 'Escalated' : human(r.priority)}</Pill>}
          </div>
          <p className="mt-0.5 truncate text-sm font-semibold text-[#4B1426]">{r.customer?.name || 'Unknown customer'}</p>
          <p className="truncate text-xs text-gray-500">{r.service?.name ?? 'Service'}</p>
        </div>
        <Pill tone={statusTone(r.status)}>{human(r.status)}</Pill>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-gray-500">
        <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{r.addressSnapshot ? `${r.addressSnapshot.city} · ${r.addressSnapshot.pinCode}` : 'No address'}</span>
        <span className="inline-flex items-center gap-1"><CalendarClock className="h-3 w-3" />{slotText(r)}</span>
      </div>
      <div className="mt-1.5 flex flex-wrap gap-1">
        {r.assignee ? <Pill tone={r.assignee.type === 'VENDOR' ? 'purple' : r.assignee.type === 'TEAM' ? 'green' : 'blue'}>{human(r.assignee.type)}: {r.assignee.name}</Pill> : <Pill tone="red">Unassigned</Pill>}
        {missing && <Pill tone="amber">{missing}</Pill>}
      </div>
    </button>
  );
}

function Fact({ label, main, small }: { label: string; main: string; small?: string }) {
  return (
    <div className="border-2 border-gray-100 bg-gray-50 px-3 py-2">
      <p className="text-[10px] font-bold text-gray-500 uppercase">{label}</p>
      <p className="truncate font-bold text-[#233D4D]">{main}</p>
      {small && <p className="truncate text-xs text-gray-500">{small}</p>}
    </div>
  );
}

function JobPanel({ job }: { job: ServiceRequest }) {
  const [chosenView, setChosenView] = useState<View | null>(null);
  const [chosenBranch, setChosenBranch] = useState('');
  const [subBranchId, setSubBranchId] = useState('');
  const { data: branches } = useBranches();
  const employees = useEmployees({ enabled: !!subBranchId });

  const waiting = NEEDS_PERSON.has(job.status);
  const done = WORK_DONE.has(job.status);
  const view: View = done ? 'TRACK' : chosenView ?? (waiting ? 'ASSIGN' : 'TRACK');
  const branchId = job.branchId || chosenBranch || null;
  const { data: subBranches } = useSubBranches(branchId || undefined);
  const activeSubBranches = (subBranches ?? []).filter((b) => b.active);
  const subBranch = subBranchId && employees.data
    ? { id: subBranchId, employeeIds: employees.data.filter((e) => e.subBranchId === subBranchId).map((e) => e._id) }
    : undefined;
  const mode = waiting ? 'assign' : 'reassign';

  return (
    <>
      <Panel title={<>Job <span className="font-mono">#{job.number}</span></>} icon={<Truck className="h-5 w-5" />} tone="orange" actions={<Pill tone={statusTone(job.status)}>{human(job.status)}</Pill>}>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <Fact label="Customer" main={job.customer?.name ?? '—'} small={job.customer?.mobile} />
          <Fact label="Service · Slot" main={job.service?.name ?? '—'} small={slotText(job)} />
          <Fact label="Address" main={job.addressSnapshot ? `${job.addressSnapshot.city} · ${job.addressSnapshot.pinCode}` : '—'} small={job.addressSnapshot?.line1} />
        </div>
        {view === 'ASSIGN' && (
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            <div>
              <label className={LABEL} htmlFor="dispatch-branch"><Store className="mr-1 inline h-3.5 w-3.5" />Branch</label>
              {job.branchId ? (
                <div className="border-2 border-gray-200 bg-gray-50 px-3 py-2 text-sm font-bold text-[#233D4D]">{branches?.find((b) => b._id === job.branchId)?.name ?? 'Branch'}</div>
              ) : (
                <select id="dispatch-branch" className={SELECT} style={{ backgroundImage: SELECT_ARROW }} value={chosenBranch} onChange={(e) => { setChosenBranch(e.target.value); setSubBranchId(''); }}>
                  <option value="">Choose a branch…</option>
                  {branches?.filter((b) => b.active).map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
                </select>
              )}
            </div>
            {activeSubBranches.length > 0 && (
              <div>
                <label className={LABEL} htmlFor="dispatch-sub-branch"><GitBranch className="mr-1 inline h-3.5 w-3.5" />Sub-branch (employees)</label>
                <select id="dispatch-sub-branch" className={SELECT} style={{ backgroundImage: SELECT_ARROW }} value={subBranchId} onChange={(e) => setSubBranchId(e.target.value)}>
                  <option value="">Whole branch</option>
                  {activeSubBranches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
                </select>
              </div>
            )}
          </div>
        )}
      </Panel>

      <NavyPanel title={view === 'ASSIGN' ? 'Who should go' : 'Where the job stands'} icon={view === 'ASSIGN' ? <Users2 className="h-5 w-5" /> : <Navigation className="h-5 w-5" />}
        actions={!done && (
          <FilterChips<View> value={view} onChange={setChosenView} options={[{ value: 'ASSIGN', label: waiting ? 'Assign' : 'Change technician' }, { value: 'TRACK', label: 'Track' }]} />
        )}>
        <div className="p-4">
          {view === 'TRACK' ? <TrackPanel serviceRequestId={job._id} />
            : !branchId ? <EmptyNote icon={<Store className="h-5 w-5" />} title="Choose a branch first" text="No branch covers this address by itself. Then you see who can do the job." />
            : (
              <>
                <AssignPanel key={`${mode}:${branchId}`} serviceRequestId={job._id} mode={mode} branchId={branchId} subBranch={subBranch} onDone={() => setChosenView(null)} />
                <TeamAssign job={job} mode={mode} branchId={branchId} onDone={() => setChosenView(null)} />
              </>
            )}
        </div>
      </NavyPanel>

      {!done && job.assigneeType === 'VENDOR' && job.assigneeId && (
        <Panel title="Partner technician and gate entry" icon={<Store className="h-5 w-5" />} tone="navy">
          <div className="space-y-4">
            <VendorTechnicianAllocation key={job._id + job.assigneeId} jobId={job._id} vendorId={job.assigneeId} assigned={job.vendorTechnicianUserId} />
            <GateAccessStatus jobId={job._id} />
          </div>
        </Panel>
      )}
    </>
  );
}
