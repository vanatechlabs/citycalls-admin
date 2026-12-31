'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Briefcase, Clock, ExternalLink, MapPin, Navigation, Phone, Radar, RefreshCw, Store, User, Wrench } from 'lucide-react';
import { useLiveTechnicians, type LiveSignal, type LiveState, type LiveTechnician } from '@/lib/hooks/useVendorApp';
import { useBranches } from '@/lib/hooks/useOrganization';
import { OsmMap, type MapPoint } from '@/components/admin-kit/OsmMap';
import {
  ActionButton, AdminPage, EmptyNote, FilterChips, NavyPanel, Panel, Pill, SearchBox, SELECT, SELECT_ARROW, StatBox, TableState, THEAD_ROW, Th, timeAgo,
  type PillTone,
} from '@/components/admin-kit/AdminKit';

const STATE: Record<LiveState, { label: string; color: string; tone: PillTone }> = {
  TRAVELLING: { label: 'Travelling', color: '#2563eb', tone: 'blue' },
  ON_SITE: { label: 'On site', color: '#DE802B', tone: 'amber' },
  BUSY: { label: 'Has jobs', color: '#7c3aed', tone: 'purple' },
  FREE: { label: 'Free', color: '#23714a', tone: 'green' },
  OFF_TODAY: { label: 'Off today', color: '#6b7280', tone: 'gray' },
  NOT_SIGNED_IN: { label: 'Not signed in', color: '#dc2626', tone: 'red' },
};
const SIGNAL: Record<LiveSignal, { label: string; tone: PillTone }> = {
  LIVE: { label: 'Live', tone: 'green' }, STALE: { label: 'Old position', tone: 'amber' }, UNAVAILABLE: { label: 'No position', tone: 'gray' },
};
const clock = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
type Filter = 'ALL' | LiveState;
const human = (s: string) => s.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

function Detail({ t }: { t: LiveTechnician }) {
  const st = STATE[t.state];
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-white" style={{ background: st.color }}>
          {t.kind === 'EMPLOYEE' ? <User className="h-6 w-6" /> : <Store className="h-6 w-6" />}
        </div>
        <div className="min-w-0">
          <p className="truncate text-lg font-bold text-[#4B1426]">{t.name}</p>
          <p className="text-xs text-gray-500">{t.kind === 'EMPLOYEE' ? 'Employee' : `Vendor technician · ${t.company ?? ''}`}</p>
          <div className="mt-1 flex flex-wrap gap-1"><Pill tone={st.tone}>{st.label}</Pill>{!t.accountActive && <Pill tone="red">Login blocked</Pill>}</div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <StatBox label="Today" value={t.todayJobs} />
        <StatBox label="Done" value={t.doneToday} tone="green" />
        <StatBox label="Open" value={t.openJobs} tone="orange" />
      </div>

      {t.currentJob ? (
        <div className="border-2 border-[#DE802B]/40 bg-[#DE802B]/5 p-3">
          <p className="text-[10px] font-bold text-gray-500 uppercase">Now working on</p>
          <Link href={`/dashboard/service-requests/${t.currentJob.id}`} className="mt-0.5 inline-flex items-center gap-1 font-mono font-bold text-[#233D4D] hover:underline">
            #{t.currentJob.number}<ExternalLink className="h-3 w-3" />
          </Link>
          <p className="text-xs text-gray-600">{human(t.currentJob.status)}{t.currentJob.area ? ` · ${t.currentJob.area}` : ''}</p>
        </div>
      ) : (
        <p className="border-2 border-dashed border-gray-200 p-3 text-xs text-gray-500">No job in progress right now.</p>
      )}

      <div className="space-y-1.5 text-sm">
        <p className="flex items-center gap-2 text-[#334155]"><Phone className="h-4 w-4 text-gray-400" /><a href={`tel:${t.mobile}`} className="font-semibold hover:underline">{t.mobile}</a></p>
        <p className="flex items-center gap-2 text-[#334155]"><Clock className="h-4 w-4 text-gray-400" />{t.signedIn ? `Last sign-in ${timeAgo(t.lastLoginAt)}` : 'Invited — has not signed in to the app yet'}</p>
        <p className="flex items-center gap-2 text-[#334155]"><MapPin className="h-4 w-4 text-gray-400" />
          <Pill tone={SIGNAL[t.signal].tone}>{SIGNAL[t.signal].label}</Pill>{t.lastSeenAt ? `Last update ${timeAgo(t.lastSeenAt)} (${clock(t.lastSeenAt)})` : 'Their phone has not sent a position.'}
        </p>
      </div>
      {t.location && (
        <a href={`https://www.google.com/maps/search/?api=1&query=${t.location.lat},${t.location.lng}`} target="_blank" rel="noreferrer"
          className="inline-flex h-9 w-full items-center justify-center gap-1.5 bg-[#233D4D] text-sm font-bold text-white hover:bg-[#1a2e3a]">
          <Navigation className="h-4 w-4" />Open in Google Maps
        </a>
      )}
    </div>
  );
}

export default function LiveTechniciansPage() {
  const [branchId, setBranchId] = useState('');
  const [filter, setFilter] = useState<Filter>('ALL');
  const [kind, setKind] = useState<'ALL' | 'EMPLOYEE' | 'VENDOR_TECHNICIAN'>('ALL');
  const [signal, setSignal] = useState<'ALL' | LiveSignal>('ALL');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const live = useLiveTechnicians(branchId || undefined);
  const { data: branches } = useBranches();

  const items = useMemo(() => live.data?.items ?? [], [live.data]);
  const sm = live.data?.summary;
  const visible = useMemo(() => items
    .filter((t) => filter === 'ALL' || t.state === filter)
    .filter((t) => kind === 'ALL' || t.kind === kind)
    .filter((t) => signal === 'ALL' || t.signal === signal)
    .filter((t) => !search.trim() || [t.name, t.mobile, t.company, t.currentJob?.number].some((v) => v?.toLowerCase().includes(search.trim().toLowerCase()))),
  [items, filter, kind, signal, search]);
  const selected = visible.find((t) => t.userId === selectedId) ?? items.find((t) => t.userId === selectedId) ?? null;

  const points: MapPoint[] = useMemo(() => visible.filter((t) => t.location).map((t) => ({
    id: t.userId,
    lat: t.location!.lat,
    lng: t.location!.lng,
    color: t.location!.fresh ? STATE[t.state].color : '#9ca3af',
    label: t.name,
    title: `${t.name} — ${STATE[t.state].label}${t.currentJob ? ` · #${t.currentJob.number}` : ''} · ${timeAgo(t.location!.at)}`,
    size: t.state === 'TRAVELLING' ? 16 : 13,
    ring: t.state === 'TRAVELLING' && t.location!.fresh,
  })), [visible]);

  const stat = (label: string, value: number | undefined, tone: Parameters<typeof StatBox>[0]['tone'], f: Filter) => (
    <StatBox label={label} value={live.isLoading ? '–' : value ?? 0} tone={tone} active={filter === f} onClick={() => setFilter(filter === f ? 'ALL' : f)} />
  );

  return (
    <AdminPage
      title="Live Technicians"
      subtitle="Where your employees and vendor technicians are, what they are working on, and who has not signed in yet. Updates every 30 seconds."
      actions={
        <>
          <span className="text-[11px] font-semibold text-gray-500">{live.data ? `Updated ${new Date(live.data.generatedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}` : ''}</span>
          <ActionButton tone="outline" size="sm" icon={<RefreshCw className="h-3.5 w-3.5" />} loading={live.isFetching} onClick={() => void live.refetch()}>Refresh</ActionButton>
        </>
      }
    >
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
        {stat('Everyone', sm?.total, 'navy', 'ALL')}
        {stat('Travelling', sm?.travelling, 'blue', 'TRAVELLING')}
        {stat('On site', sm?.onSite, 'orange', 'ON_SITE')}
        {stat('Has jobs', sm?.busy, 'purple', 'BUSY')}
        {stat('Free', sm?.free, 'green', 'FREE')}
        {stat('Off today', sm?.offToday, 'navy', 'OFF_TODAY')}
        {stat('Not signed in', sm?.notSignedIn, 'red', 'NOT_SIGNED_IN')}
      </div>

      <div className="mb-6">
        <FilterChips<'ALL' | LiveSignal> value={signal} onChange={setSignal} options={[
          { value: 'ALL', label: 'Any position' }, { value: 'LIVE', label: 'Live now', count: sm?.live }, { value: 'STALE', label: 'Old position', count: sm?.stale }, { value: 'UNAVAILABLE', label: 'No position', count: sm?.unavailable },
        ]} />
      </div>

      <div className="mb-6 grid grid-cols-1 gap-6 xl:grid-cols-5">
        <NavyPanel
          className="xl:col-span-3"
          title="Map"
          icon={<Radar className="h-5 w-5" />}
          actions={
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-white">
              {(['TRAVELLING', 'ON_SITE', 'BUSY', 'FREE'] as LiveState[]).map((s) => (
                <span key={s} className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full border border-white" style={{ background: STATE[s].color }} />{STATE[s].label}</span>
              ))}
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full border border-white bg-gray-400" />Old location</span>
            </div>
          }
        >
          <div className="p-4">
            <OsmMap points={points} height={460} selectedId={selectedId} onSelect={setSelectedId}
              emptyText={live.isLoading ? 'Loading…' : 'No locations yet — pins appear when technicians open the app or travel to a job.'} />
            <p className="mt-2 text-[11px] text-gray-500">{sm ? `${sm.withLocation} of ${sm.total} shared a location in the last 12 hours.` : ''} Drag to move, use + / − to zoom.</p>
          </div>
        </NavyPanel>

        <Panel className="xl:col-span-2" title={selected ? 'Technician' : 'Pick a technician'} icon={<User className="h-5 w-5" />} tone="orange">
          {selected ? <Detail t={selected} /> : <EmptyNote icon={<MapPin className="h-5 w-5" />} title="Click a pin or a row" text="You will see their current job, today's work, last sign-in and a link to their location." />}
        </Panel>
      </div>

      <NavyPanel
        title="Everyone in the field"
        icon={<Wrench className="h-5 w-5" />}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select className={`${SELECT} h-9 w-44 py-0`} style={{ backgroundImage: SELECT_ARROW }} value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
              <option value="ALL">Employees + vendors</option>
              <option value="EMPLOYEE">Employees only</option>
              <option value="VENDOR_TECHNICIAN">Vendor technicians only</option>
            </select>
            <select className={`${SELECT} h-9 w-44 py-0`} style={{ backgroundImage: SELECT_ARROW }} value={branchId} onChange={(e) => setBranchId(e.target.value)}>
              <option value="">All branches</option>
              {branches?.filter((b) => b.active).map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
            </select>
            <SearchBox value={search} onChange={setSearch} placeholder="Name, mobile, job…" className="w-52" />
          </div>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className={THEAD_ROW}><Th>Name</Th><Th>Type</Th><Th>State</Th><Th>Current job</Th><Th>Today</Th><Th>Location</Th><Th>App</Th></tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              <TableState colSpan={7} loading={live.isLoading} error={live.isError} empty={!live.isLoading && !live.isError && visible.length === 0} emptyText="No one matches this view." />
              {!live.isLoading && visible.map((t) => (
                <tr key={t.userId} onClick={() => setSelectedId(t.userId)} className={`cursor-pointer transition-colors hover:bg-gray-50 ${selectedId === t.userId ? 'bg-[#3e8914]/5' : ''}`}>
                  <td className="px-4 py-3"><p className="font-semibold text-[#4B1426]">{t.name}</p><p className="text-[11px] text-gray-500">{t.mobile}</p></td>
                  <td className="px-4 py-3 text-xs">{t.kind === 'EMPLOYEE' ? <Pill tone="blue"><Briefcase className="h-3 w-3" />Employee</Pill> : <Pill tone="purple"><Store className="h-3 w-3" />{t.company ?? 'Vendor'}</Pill>}</td>
                  <td className="px-4 py-3"><Pill tone={STATE[t.state].tone}>{STATE[t.state].label}</Pill></td>
                  <td className="px-4 py-3 text-xs">{t.currentJob ? <><span className="font-mono font-bold text-[#233D4D]">#{t.currentJob.number}</span><p className="text-gray-500">{human(t.currentJob.status)}</p></> : <span className="text-gray-400">—</span>}</td>
                  <td className="px-4 py-3 text-xs font-semibold text-[#334155]">{t.doneToday}/{t.todayJobs} done{t.openJobs ? <span className="text-gray-500"> · {t.openJobs} open</span> : null}</td>
                  <td className="px-4 py-3 text-xs"><Pill tone={SIGNAL[t.signal].tone}>{SIGNAL[t.signal].label}</Pill>{t.lastSeenAt && <p className="mt-1 text-gray-500" title={clock(t.lastSeenAt)}>{timeAgo(t.lastSeenAt)}</p>}</td>
                  <td className="px-4 py-3 text-xs">{t.signedIn ? <span className="text-gray-600">Signed in {timeAgo(t.lastLoginAt)}</span> : <Pill tone="red">Invite pending</Pill>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </NavyPanel>
    </AdminPage>
  );
}
