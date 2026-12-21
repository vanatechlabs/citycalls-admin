'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AlertTriangle, CalendarClock, ChevronDown, ChevronRight, Clock, GitBranch, MapPin, Navigation, Phone, RefreshCw,
  Sparkles, Star, Store, Truck, User, Users2, Wrench,
} from 'lucide-react';
import { apiClient } from '@/lib/api/client';
import { useVendors } from '@/lib/hooks/useVendors';
import { useServiceRequests, type ServiceRequest } from '@/lib/hooks/useServiceRequests';
import { useEmployees } from '@/lib/hooks/useEmployees';
import { useBranches, useSubBranches, useTeams } from '@/lib/hooks/useOrganization';
import {
  useDispatchSuggestions, type EmployeeSuggestion, type TeamSuggestion, type VendorSuggestion,
} from '@/lib/hooks/useVendorApp';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import { VendorTechnicianAllocation } from '@/components/service-requests/VendorTechnicianAllocation';
import { GateAccessStatus } from '@/components/service-requests/GateAccessStatus';
import {
  ActionButton, AdminPage, EmptyNote, FilterChips, LABEL, NavyPanel, Panel, Pill, SearchBox, SELECT, SELECT_ARROW, StatBox, timeAgo,
  type PillTone,
} from '@/components/admin-kit/AdminKit';

type AssigneeType = 'EMPLOYEE' | 'TEAM' | 'VENDOR';
type Tab = 'SUGGESTED' | AssigneeType;
type ListFilter = 'ACTION' | 'URGENT' | 'ASSIGNED' | 'ALL';

const CLOSED_STATUSES = new Set(['CLOSED', 'CANCELLED']);
const DIRECT_TO_EMPLOYEE_STATUSES = new Set(['ASSIGNED_TO_BRANCH', 'ASSIGNED_TO_SUB_BRANCH', 'ASSIGNED_TO_TEAM', 'REASSIGNMENT_REQUIRED']);
const NEEDS_BRANCH_FIRST_STATUSES = new Set(['NEW', 'NEEDS_MANUAL_BRANCH_ASSIGNMENT']);

function dispatchReason(req: ServiceRequest): string | null {
  if (NEEDS_BRANCH_FIRST_STATUSES.has(req.status)) return 'Needs branch';
  if (req.status === 'REASSIGNMENT_REQUIRED') return 'Needs re-assignment';
  if (DIRECT_TO_EMPLOYEE_STATUSES.has(req.status)) return 'Needs technician';
  if (req.assigneeType === 'VENDOR' && !req.vendorTechnicianUserId) return 'Vendor technician pending';
  return null;
}

const human = (s: string) => s.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
const isUrgent = (r: ServiceRequest) => r.priority === 'HIGH' || r.priority === 'URGENT' || !!r.isEscalated;
const slotText = (r: Pick<ServiceRequest, 'scheduledDate' | 'scheduledSlot'>) =>
  r.scheduledDate ? `${new Date(r.scheduledDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}${r.scheduledSlot ? ` · ${r.scheduledSlot}` : ''}` : 'Not scheduled';

function ScoreBar({ score }: { score: number }) {
  const pct = Math.max(4, Math.min(100, score));
  const color = score >= 75 ? '#23714a' : score >= 50 ? '#DE802B' : '#dc2626';
  return (
    <div className="flex items-center gap-2" title={`Match score ${score}`}>
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-gray-200"><div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} /></div>
      <span className="text-[11px] font-bold" style={{ color }}>{score}</span>
    </div>
  );
}

function Reasons({ reasons, warnings }: { reasons: string[]; warnings: string[] }) {
  return (
    <div className="mt-1.5 flex flex-wrap gap-1">
      {reasons.map((r) => <Pill key={r} tone={/★/.test(r) ? 'amber' : /km/.test(r) ? 'blue' : 'gray'}>{/★/.test(r) && <Star className="h-3 w-3" />}{/km/.test(r) && <Navigation className="h-3 w-3" />}{r}</Pill>)}
      {warnings.map((w) => <Pill key={w} tone="red"><AlertTriangle className="h-3 w-3" />{w}</Pill>)}
    </div>
  );
}

function AssigneeRow({ icon, name, sub, score, reasons, warnings, best, children }: {
  icon: React.ReactNode; name: string; sub?: React.ReactNode; score?: number; reasons?: string[]; warnings?: string[]; best?: boolean; children: React.ReactNode;
}) {
  return (
    <div className={`border-2 bg-white px-4 py-3 transition-colors ${best ? 'border-[#3e8914]/50 bg-[#3e8914]/3' : 'border-gray-100 hover:border-gray-200'}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#233D4D]/8 text-[#233D4D]">{icon}</div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="truncate font-bold text-[#4B1426]">{name}</span>
              {best && <Pill tone="green"><Sparkles className="h-3 w-3" />Best match</Pill>}
            </div>
            {sub && <div className="mt-0.5 text-xs text-gray-500">{sub}</div>}
            {score !== undefined && <div className="mt-1"><ScoreBar score={score} /></div>}
            {(reasons?.length || warnings?.length) ? <Reasons reasons={reasons ?? []} warnings={warnings ?? []} /> : null}
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">{children}</div>
      </div>
    </div>
  );
}

export default function DispatchBoardPage() {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [branchOverride, setBranchOverride] = useState<string | null>(null);
  const [subBranchChoice, setSubBranchChoice] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('SUGGESTED');
  const [listFilter, setListFilter] = useState<ListFilter>('ACTION');
  const [search, setSearch] = useState('');
  const [vendorSearch, setVendorSearch] = useState('');
  const [openTeam, setOpenTeam] = useState<string | null>(null);
  // The one assignment in flight ("TYPE:id"): only that button spins, every
  // other assign button waits — so a double click can never assign twice.
  const [pending, setPending] = useState<string | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);

  const requests = useServiceRequests();
  const employees = useEmployees();
  const { data: branches } = useBranches();
  const vendors = useVendors();
  const teams = useTeams();

  const openRequests = useMemo(() => (requests.data ?? []).filter((r) => !CLOSED_STATUSES.has(r.status)), [requests.data]);
  const selected = openRequests.find((r) => r._id === selectedId) ?? null;
  const effectiveBranchId = selected?.branchId || branchOverride;
  const { data: subBranches } = useSubBranches(effectiveBranchId || undefined);
  const suggestions = useDispatchSuggestions(selected?._id ?? null, effectiveBranchId ?? null);

  const dispatch = useMutation({
    mutationFn: ({ id, ...data }: { id: string; assigneeType: AssigneeType; assigneeId: string; branchId: string; subBranchId?: string }) =>
      apiClient.post('/service-requests/' + id + '/dispatch', data),
    onSuccess: (_, { id }) => Promise.all([
      queryClient.invalidateQueries({ queryKey: ['service-requests'] }),
      queryClient.invalidateQueries({ queryKey: ['service-request', id] }),
      queryClient.invalidateQueries({ queryKey: ['gate-access', id] }),
      queryClient.invalidateQueries({ queryKey: ['dispatch-suggestions', id] }),
      queryClient.invalidateQueries({ queryKey: ['vendor-app-live'] }),
    ]),
  });

  const counts = useMemo(() => ({
    open: openRequests.length,
    action: openRequests.filter((r) => dispatchReason(r)).length,
    branch: openRequests.filter((r) => NEEDS_BRANCH_FIRST_STATUSES.has(r.status)).length,
    urgent: openRequests.filter(isUrgent).length,
    assigned: openRequests.filter((r) => r.assignee && !dispatchReason(r)).length,
  }), [openRequests]);

  const visibleRequests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return openRequests
      .filter((r) => listFilter === 'ALL' || (listFilter === 'ACTION' ? !!dispatchReason(r) : listFilter === 'URGENT' ? isUrgent(r) : !!r.assignee && !dispatchReason(r)))
      .filter((r) => !q || [r.number, r.customer?.name, r.customer?.mobile, r.service?.name, r.addressSnapshot?.city, r.addressSnapshot?.pinCode].some((v) => v?.toLowerCase().includes(q)))
      .sort((a, b) => Number(isUrgent(b)) - Number(isUrgent(a)) || (a.scheduledDate ?? a.createdAt).localeCompare(b.scheduledDate ?? b.createdAt));
  }, [openRequests, listFilter, search]);

  const selectRequest = (id: string) => {
    if (pending) return;
    setSelectedId(id);
    setBranchOverride(null);
    setSubBranchChoice(null);
    setTab('SUGGESTED');
    setOpenTeam(null);
    setLastError(null);
  };

  const assign = async (assigneeType: AssigneeType, assigneeId: string, name: string) => {
    if (!selected || pending) return;
    if (!effectiveBranchId) { toast.error('Pick a branch first'); return; }
    const key = `${assigneeType}:${assigneeId}`;
    setPending(key);
    setLastError(null);
    try {
      await dispatch.mutateAsync({
        id: selected._id,
        assigneeType,
        assigneeId,
        branchId: effectiveBranchId,
        subBranchId: assigneeType === 'EMPLOYEE' ? subBranchChoice ?? undefined : undefined,
      });
      toast.success(`${selected.number} assigned to ${name}`);
    } catch (err) {
      const msg = apiErrorMessage(err, 'Could not assign this request.');
      setLastError(msg);
      toast.error(msg);
    } finally {
      setPending(null);
    }
  };

  const isCurrent = (type: AssigneeType, id: string) => selected?.assigneeType === type && selected?.assigneeId === id;
  const assignButton = (type: AssigneeType, id: string, name: string, label = 'Assign') => (
    isCurrent(type, id)
      ? <Pill tone="green">Assigned</Pill>
      : (
        <ActionButton size="sm" tone={type === 'VENDOR' ? 'navy' : type === 'TEAM' ? 'green' : 'orange'} loading={pending === `${type}:${id}`} disabled={!!pending || !effectiveBranchId} onClick={() => void assign(type, id, name)}>
          {pending === `${type}:${id}` ? 'Assigning…' : label}
        </ActionButton>
      )
  );

  const s = suggestions.data;
  const employeeScore = new Map((s?.employees ?? []).map((e) => [e.id, e]));
  const vendorScore = new Map((s?.vendors ?? []).map((v) => [v.id, v]));
  const scopedEmployees = effectiveBranchId
    ? (employees.data ?? []).filter((e) => e.active && e.branchId === effectiveBranchId && (!subBranchChoice || e.subBranchId === subBranchChoice))
      .sort((a, b) => (employeeScore.get(b._id)?.score ?? -999) - (employeeScore.get(a._id)?.score ?? -999))
    : [];
  const scopedTeams = (teams.data ?? []).filter((t) => t.active && t.branchId === effectiveBranchId);
  const teamDetail = new Map((s?.teams ?? []).map((t) => [t.id, t]));
  const activeVendors = (vendors.data ?? []).filter((v) => v.active && !v.blacklisted)
    .filter((v) => !vendorSearch.trim() || v.companyName.toLowerCase().includes(vendorSearch.trim().toLowerCase()))
    .sort((a, b) => (vendorScore.get(b._id)?.score ?? -999) - (vendorScore.get(a._id)?.score ?? -999));

  const employeeSub = (e: EmployeeSuggestion) => (
    <span className="flex flex-wrap items-center gap-x-3">
      <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" />{e.mobile}</span>
      {e.locationAt && <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" />seen {timeAgo(e.locationAt)}</span>}
    </span>
  );
  const vendorSub = (v: VendorSuggestion) => `${v.technicians} technician${v.technicians === 1 ? '' : 's'} · KYC ${v.kycVerified}/4 verified`;

  const teamCard = (t: TeamSuggestion | { id: string; name: string; reasons: string[]; warnings: string[]; members: TeamSuggestion['members']; vendors: TeamSuggestion['vendors']; score?: number; bestPick?: TeamSuggestion['bestPick'] }, best = false) => {
    const open = openTeam === t.id;
    return (
      <div key={t.id} className={`border-2 bg-white ${best ? 'border-[#3e8914]/50' : 'border-gray-100'}`}>
        <div className="flex items-start justify-between gap-3 px-4 py-3">
          <button type="button" className="flex min-w-0 items-start gap-3 text-left" onClick={() => setOpenTeam(open ? null : t.id)}>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#3e8914]/10 text-[#3e8914]"><Users2 className="h-5 w-5" /></div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 font-bold text-[#4B1426]">
                {open ? <ChevronDown className="h-4 w-4 text-gray-400" /> : <ChevronRight className="h-4 w-4 text-gray-400" />}
                {t.name}
                {best && <Pill tone="green"><Sparkles className="h-3 w-3" />Best team</Pill>}
              </div>
              {t.score !== undefined && <div className="mt-1"><ScoreBar score={t.score} /></div>}
              <Reasons reasons={t.reasons} warnings={t.warnings} />
            </div>
          </button>
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            {assignButton('TEAM', t.id, t.name, 'Assign team')}
            {t.bestPick && !isCurrent(t.bestPick.assigneeType, t.bestPick.id) && (
              <ActionButton size="sm" tone="outline" loading={pending === `${t.bestPick.assigneeType}:${t.bestPick.id}`} disabled={!!pending} onClick={() => void assign(t.bestPick!.assigneeType, t.bestPick!.id, t.bestPick!.name)}>
                Give to {t.bestPick.name.split(' ')[0]}
              </ActionButton>
            )}
          </div>
        </div>
        {open && (
          <div className="space-y-1.5 border-t-2 border-gray-100 bg-gray-50/60 px-4 py-3">
            {t.members.length + t.vendors.length === 0 && <p className="text-xs text-gray-500">No members yet. Add employees or vendors to this team from Teams.</p>}
            {t.members.map((m) => (
              <div key={m.id} className="flex items-center justify-between gap-2 bg-white px-3 py-2">
                <div className="min-w-0"><span className="text-sm font-semibold text-[#334155]"><User className="mr-1 inline h-3.5 w-3.5 text-gray-400" />{m.name}</span><Reasons reasons={m.reasons.slice(0, 3)} warnings={m.warnings} /></div>
                {assignButton('EMPLOYEE', m.id, m.name)}
              </div>
            ))}
            {t.vendors.map((v) => (
              <div key={v.id} className="flex items-center justify-between gap-2 bg-white px-3 py-2">
                <div className="min-w-0"><span className="text-sm font-semibold text-[#334155]"><Store className="mr-1 inline h-3.5 w-3.5 text-gray-400" />{v.name}</span><Reasons reasons={v.reasons.slice(0, 3)} warnings={v.warnings} /></div>
                {assignButton('VENDOR', v.id, v.name)}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const statusTone = (st: string): PillTone => (st === 'REASSIGNMENT_REQUIRED' || NEEDS_BRANCH_FIRST_STATUSES.has(st) ? 'red' : st.startsWith('ASSIGNED') ? 'amber' : 'blue');

  return (
    <AdminPage
      title="Dispatch Board"
      subtitle="Pick a request, see who is nearest, free and skilled, then assign it to an employee, a team member or a vendor."
      actions={<ActionButton tone="outline" size="sm" icon={<RefreshCw className="h-3.5 w-3.5" />} loading={requests.isFetching} onClick={() => void requests.refetch()}>Refresh</ActionButton>}
    >
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-5">
        <StatBox label="Open" value={requests.isLoading ? '–' : counts.open} onClick={() => setListFilter('ALL')} active={listFilter === 'ALL'} />
        <StatBox label="Need action" value={requests.isLoading ? '–' : counts.action} tone="orange" onClick={() => setListFilter('ACTION')} active={listFilter === 'ACTION'} />
        <StatBox label="Need branch" value={requests.isLoading ? '–' : counts.branch} tone="red" onClick={() => setListFilter('ACTION')} />
        <StatBox label="Urgent" value={requests.isLoading ? '–' : counts.urgent} tone="red" onClick={() => setListFilter('URGENT')} active={listFilter === 'URGENT'} />
        <StatBox label="Assigned" value={requests.isLoading ? '–' : counts.assigned} tone="green" onClick={() => setListFilter('ASSIGNED')} active={listFilter === 'ASSIGNED'} />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
        {/* Requests */}
        <NavyPanel
          className="xl:col-span-2"
          title="Open Requests"
          icon={<Wrench className="h-5 w-5" />}
          actions={<SearchBox value={search} onChange={setSearch} placeholder="Number, customer, PIN…" className="w-56" />}
        >
          <div className="border-b-2 border-gray-100 px-4 py-3">
            <FilterChips<ListFilter> value={listFilter} onChange={setListFilter} options={[
              { value: 'ACTION', label: 'Need action', count: counts.action },
              { value: 'URGENT', label: 'Urgent', count: counts.urgent },
              { value: 'ASSIGNED', label: 'Assigned', count: counts.assigned },
              { value: 'ALL', label: 'All open', count: counts.open },
            ]} />
          </div>
          <div className="max-h-[calc(100vh-150px)] divide-y divide-gray-100 overflow-y-auto">
            {requests.isLoading ? (
              Array.from({ length: 6 }, (_, i) => <div key={i} className="m-3 h-20 animate-pulse rounded bg-gray-100" />)
            ) : requests.isError ? (
              <EmptyNote icon={<AlertTriangle className="h-5 w-5" />} title="Could not load requests" text="Check your connection and press Refresh." />
            ) : visibleRequests.length === 0 ? (
              <EmptyNote icon={<Wrench className="h-5 w-5" />} title="Nothing here" text={listFilter === 'ACTION' ? 'Every open request already has someone on it.' : 'No requests match this view.'} />
            ) : visibleRequests.map((r) => {
              const reason = dispatchReason(r);
              const active = r._id === selectedId;
              return (
                <button key={r._id} type="button" onClick={() => selectRequest(r._id)} disabled={!!pending && !active}
                  className={`block w-full border-l-4 px-4 py-3 text-left transition-colors disabled:opacity-60 ${active ? 'border-l-[#3e8914] bg-[#3e8914]/6' : 'border-l-transparent hover:bg-gray-50'}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-bold text-[#233D4D]">#{r.number}</span>
                        {isUrgent(r) && <Pill tone="red">{r.isEscalated ? 'Escalated' : r.priority}</Pill>}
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
                    {reason && <Pill tone="amber">{reason}</Pill>}
                  </div>
                </button>
              );
            })}
          </div>
        </NavyPanel>

        {/* Assign */}
        <div className="space-y-6 xl:col-span-3">
          {!selected ? (
            <Panel>
              <EmptyNote icon={<Truck className="h-6 w-6" />} title="Pick a request to assign" text="Choose one from the list. You will see the best people for it — nearest, free and with the right skill." />
            </Panel>
          ) : (
            <>
              <Panel title={<>Assign <span className="font-mono">#{selected.number}</span></>} icon={<Truck className="h-5 w-5" />} tone="orange"
                actions={<Pill tone={statusTone(selected.status)}>{human(selected.status)}</Pill>}>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  <div className="border-2 border-gray-100 bg-gray-50 px-3 py-2">
                    <p className="text-[10px] font-bold text-gray-500 uppercase">Customer</p>
                    <p className="truncate font-bold text-[#4B1426]">{selected.customer?.name ?? '—'}</p>
                    <p className="text-xs text-gray-500">{selected.customer?.mobile ?? ''}</p>
                  </div>
                  <div className="border-2 border-gray-100 bg-gray-50 px-3 py-2">
                    <p className="text-[10px] font-bold text-gray-500 uppercase">Service · Slot</p>
                    <p className="truncate font-bold text-[#233D4D]">{selected.service?.name ?? '—'}</p>
                    <p className="text-xs text-gray-500">{slotText(selected)}</p>
                  </div>
                  <div className="border-2 border-gray-100 bg-gray-50 px-3 py-2">
                    <p className="text-[10px] font-bold text-gray-500 uppercase">Address</p>
                    <p className="truncate font-bold text-[#233D4D]">{selected.addressSnapshot ? `${selected.addressSnapshot.city} · ${selected.addressSnapshot.pinCode}` : '—'}</p>
                    <p className="truncate text-xs text-gray-500">{selected.addressSnapshot?.line1 ?? ''}</p>
                  </div>
                </div>
                {selected.assignee && (
                  <p className="mt-3 text-xs font-semibold text-gray-600">Now with: <span className="text-[#4B1426]">{selected.assignee.name}</span> ({human(selected.assignee.type)}). Assigning again moves the job.</p>
                )}

                <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div>
                    <label className={LABEL}><Store className="mr-1 inline h-3.5 w-3.5" />Branch</label>
                    {selected.branchId ? (
                      <div className="border-2 border-gray-200 bg-gray-50 px-3 py-2 text-sm font-bold text-[#233D4D]">{branches?.find((b) => b._id === selected.branchId)?.name ?? 'Branch'}</div>
                    ) : (
                      <select className={SELECT} style={{ backgroundImage: SELECT_ARROW }} value={branchOverride ?? ''} disabled={!!pending}
                        onChange={(e) => { setBranchOverride(e.target.value || null); setSubBranchChoice(null); }}>
                        <option value="">Select a branch…</option>
                        {branches?.filter((b) => b.active).map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
                      </select>
                    )}
                  </div>
                  {effectiveBranchId && (subBranches?.length ?? 0) > 0 && (
                    <div>
                      <label className={LABEL}><GitBranch className="mr-1 inline h-3.5 w-3.5" />Sub-branch (employees)</label>
                      <select className={SELECT} style={{ backgroundImage: SELECT_ARROW }} value={subBranchChoice ?? ''} disabled={!!pending} onChange={(e) => setSubBranchChoice(e.target.value || null)}>
                        <option value="">Whole branch</option>
                        {subBranches?.filter((sb) => sb.active).map((sb) => <option key={sb._id} value={sb._id}>{sb.name}</option>)}
                      </select>
                    </div>
                  )}
                </div>

                {lastError && <div className="mt-4 flex items-start gap-2 border-2 border-[#fca5a5] bg-[#fee2e2] px-3 py-2 text-sm font-semibold text-[#b91c1c]"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{lastError}</div>}
                {(s?.notes ?? []).map((n) => <p key={n} className="mt-3 text-xs font-semibold text-amber-700">{n}</p>)}
              </Panel>

              <NavyPanel
                title="Who should go"
                icon={<Sparkles className="h-5 w-5" />}
                actions={
                  <div className="flex gap-1">
                    {([['SUGGESTED', 'Suggested'], ['EMPLOYEE', 'Employees'], ['TEAM', 'Teams'], ['VENDOR', 'Vendors']] as [Tab, string][]).map(([k, l]) => (
                      <button key={k} type="button" onClick={() => setTab(k)} className={`h-7 rounded-lg px-3 text-[12px] font-bold transition-colors ${tab === k ? 'bg-[#DE802B] text-white' : 'bg-white/10 text-white hover:bg-white/20'}`}>{l}</button>
                    ))}
                  </div>
                }
              >
                <div className="space-y-2 p-4">
                  {tab === 'SUGGESTED' && (
                    suggestions.isLoading ? Array.from({ length: 3 }, (_, i) => <div key={i} className="h-20 animate-pulse bg-gray-100" />)
                    : suggestions.isError ? <EmptyNote icon={<AlertTriangle className="h-5 w-5" />} title="Could not work out suggestions" text={apiErrorMessage(suggestions.error, 'Use the tabs to pick someone by hand.')} />
                    : !s ? null
                    : (
                      <>
                        <p className={LABEL}>Employees</p>
                        {s.employees.length === 0 ? <p className="pb-2 text-xs text-gray-500">{effectiveBranchId ? 'No active employees in this branch.' : 'Pick a branch to see employees.'}</p>
                          : s.employees.slice(0, 3).map((e, i) => (
                            <AssigneeRow key={e.id} icon={<User className="h-5 w-5" />} name={e.name} sub={employeeSub(e)} score={e.score} reasons={e.reasons} warnings={e.warnings} best={i === 0 && e.warnings.length === 0}>
                              {assignButton('EMPLOYEE', e.id, e.name)}
                            </AssigneeRow>
                          ))}
                        {s.teams.length > 0 && (
                          <>
                            <p className={`${LABEL} pt-2`}>Teams</p>
                            {s.teams.slice(0, 2).map((t, i) => teamCard(t, i === 0))}
                          </>
                        )}
                        <p className={`${LABEL} pt-2`}>Vendors</p>
                        {s.vendors.length === 0 ? <p className="text-xs text-gray-500">No active vendors.</p>
                          : s.vendors.slice(0, 3).map((v, i) => (
                            <AssigneeRow key={v.id} icon={<Store className="h-5 w-5" />} name={v.name} sub={vendorSub(v)} score={v.score} reasons={v.reasons} warnings={v.warnings} best={i === 0 && v.coversPin}>
                              {assignButton('VENDOR', v.id, v.name)}
                            </AssigneeRow>
                          ))}
                      </>
                    )
                  )}

                  {tab === 'EMPLOYEE' && (
                    !effectiveBranchId ? <EmptyNote icon={<Store className="h-5 w-5" />} title="Pick a branch first" />
                    : employees.isLoading ? Array.from({ length: 4 }, (_, i) => <div key={i} className="h-16 animate-pulse bg-gray-100" />)
                    : scopedEmployees.length === 0 ? <EmptyNote icon={<User className="h-5 w-5" />} title={`No active employees in this ${subBranchChoice ? 'sub-branch' : 'branch'}`} />
                    : scopedEmployees.map((e) => {
                      const sg = employeeScore.get(e._id);
                      return (
                        <AssigneeRow key={e._id} icon={<User className="h-5 w-5" />} name={e.userId?.name ?? 'Unknown'}
                          sub={sg ? employeeSub(sg) : e.userId?.mobile} score={sg?.score}
                          reasons={sg?.reasons ?? (e.skills ?? []).map((k) => `Skill: ${k}`)} warnings={sg?.warnings ?? []}>
                          {assignButton('EMPLOYEE', e._id, e.userId?.name ?? 'employee')}
                        </AssigneeRow>
                      );
                    })
                  )}

                  {tab === 'TEAM' && (
                    !effectiveBranchId ? <EmptyNote icon={<Store className="h-5 w-5" />} title="Pick a branch first" />
                    : teams.isLoading ? <div className="h-16 animate-pulse bg-gray-100" />
                    : scopedTeams.length === 0 ? <EmptyNote icon={<Users2 className="h-5 w-5" />} title="No active teams in this branch" text="Create one in Teams — add employees and vendors to it." />
                    : scopedTeams.map((t) => teamCard(teamDetail.get(t._id) ?? { id: t._id, name: t.name, reasons: [`${t.memberIds.length} members`, ...((t.vendorIds ?? []).length ? [`${t.vendorIds!.length} vendors`] : [])], warnings: [], members: [], vendors: [] }))
                  )}

                  {tab === 'VENDOR' && (
                    <>
                      <SearchBox value={vendorSearch} onChange={setVendorSearch} placeholder="Search vendors…" className="mb-2 w-full" />
                      {vendors.isLoading ? Array.from({ length: 4 }, (_, i) => <div key={i} className="h-16 animate-pulse bg-gray-100" />)
                        : vendors.isError ? <EmptyNote icon={<AlertTriangle className="h-5 w-5" />} title="Could not load vendors" />
                        : activeVendors.length === 0 ? <EmptyNote icon={<Store className="h-5 w-5" />} title="No active vendors match" />
                        : activeVendors.map((v) => {
                          const sg = vendorScore.get(v._id);
                          return (
                            <AssigneeRow key={v._id} icon={<Store className="h-5 w-5" />} name={v.companyName} sub={sg ? vendorSub(sg) : `${v.serviceAreas?.pinCodes?.length ?? 0} PIN codes`} score={sg?.score} reasons={sg?.reasons} warnings={sg?.warnings}>
                              {assignButton('VENDOR', v._id, v.companyName)}
                            </AssigneeRow>
                          );
                        })}
                    </>
                  )}
                </div>
              </NavyPanel>

              {selected.assigneeType === 'VENDOR' && selected.assigneeId && (
                <Panel title="Vendor technician & gate entry" icon={<Store className="h-5 w-5" />} tone="navy">
                  <div className="space-y-4">
                    <VendorTechnicianAllocation key={selected._id + selected.assigneeId} jobId={selected._id} vendorId={selected.assigneeId} assigned={selected.vendorTechnicianUserId} />
                    <GateAccessStatus jobId={selected._id} />
                  </div>
                </Panel>
              )}
            </>
          )}
        </div>
      </div>
    </AdminPage>
  );
}
