'use client';

import { useMemo, useState } from 'react';
import { AlertTriangle, Building2, Download, Layers, Map as MapIcon, MapPin, Store } from 'lucide-react';
import { useCoverage, type CoveragePin } from '@/lib/hooks/useVendorApp';
import { OsmMap, type MapPoint } from '@/components/admin-kit/OsmMap';
import { downloadCsv } from '@/lib/csv';
import {
  ActionButton, AdminPage, EmptyNote, FilterChips, NavyPanel, Pagination, Panel, Pill, SearchBox, StatBox, TableState, THEAD_ROW, Th,
} from '@/components/admin-kit/AdminKit';

// Which PIN codes have someone to send — a branch or a vendor — and where
// demand (bookings in the last 90 days) has nobody, or several vendors overlap.

type Filter = 'ALL' | CoveragePin['state'];
const COLOR: Record<CoveragePin['state'], string> = { UNCOVERED: '#dc2626', OVERLAP: '#DE802B', COVERED: '#23714a' };
const PAGE_SIZE = 15;

export default function CoveragePage() {
  const coverage = useCoverage();
  const [filter, setFilter] = useState<Filter>('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);

  const items = useMemo(() => coverage.data?.items ?? [], [coverage.data]);
  const sm = coverage.data?.summary;
  const filtered = useMemo(() => items
    .filter((p) => filter === 'ALL' || p.state === filter)
    .filter((p) => !search.trim() || p.pinCode.includes(search.trim()) || p.city?.toLowerCase().includes(search.trim().toLowerCase()) || p.vendors.some((v) => v.name.toLowerCase().includes(search.trim().toLowerCase()))),
  [items, filter, search]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const rows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const pin = items.find((p) => p.pinCode === selected) ?? null;

  const points: MapPoint[] = useMemo(() => filtered.filter((p) => p.point).map((p) => ({
    id: p.pinCode,
    lat: p.point!.lat,
    lng: p.point!.lng,
    color: COLOR[p.state],
    label: p.pinCode,
    title: `${p.pinCode}${p.city ? ` · ${p.city}` : ''} — ${p.jobs90d} bookings · ${p.vendors.length} vendors · ${p.branches.length} branches`,
    size: Math.min(26, 10 + Math.sqrt(p.jobs90d) * 2),
  })), [filtered]);

  const exportCsv = () => downloadCsv(
    `coverage-${new Date().toISOString().slice(0, 10)}.csv`,
    ['PIN code', 'City', 'State', 'Bookings (90 days)', 'Open jobs', 'Branches', 'Vendors'],
    filtered.map((p) => [p.pinCode, p.city ?? '', p.state, p.jobs90d, p.openJobs, p.branches.map((b) => b.name).join('; '), p.vendors.map((v) => v.name).join('; ')]),
  );

  const changeFilter = (f: Filter) => { setFilter(f); setPage(1); };

  return (
    <AdminPage
      title="Coverage Map"
      subtitle="PIN codes your branches and vendors serve, set against bookings from the last 90 days. Red = bookings with nobody to send."
      actions={<ActionButton tone="outline" size="sm" icon={<Download className="h-3.5 w-3.5" />} disabled={!filtered.length} onClick={exportCsv}>Export CSV</ActionButton>}
    >
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-5">
        <StatBox label="PIN codes" value={coverage.isLoading ? '–' : sm?.pins ?? 0} active={filter === 'ALL'} onClick={() => changeFilter('ALL')} />
        <StatBox label="Uncovered" value={coverage.isLoading ? '–' : sm?.uncovered ?? 0} tone="red" active={filter === 'UNCOVERED'} onClick={() => changeFilter('UNCOVERED')} />
        <StatBox label="Bookings lost to gaps" value={coverage.isLoading ? '–' : sm?.uncoveredJobs ?? 0} tone="red" hint="last 90 days" />
        <StatBox label="Vendor overlap" value={coverage.isLoading ? '–' : sm?.overlap ?? 0} tone="orange" active={filter === 'OVERLAP'} onClick={() => changeFilter('OVERLAP')} />
        <StatBox label="Active vendors" value={coverage.isLoading ? '–' : sm?.vendors ?? 0} tone="green" />
      </div>

      <div className="mb-6 grid grid-cols-1 gap-6 xl:grid-cols-5">
        <NavyPanel className="xl:col-span-3" title="Map" icon={<MapIcon className="h-5 w-5" />}
          actions={
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-white">
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full border border-white" style={{ background: COLOR.UNCOVERED }} />Nobody</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full border border-white" style={{ background: COLOR.OVERLAP }} />2+ vendors</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full border border-white" style={{ background: COLOR.COVERED }} />Covered</span>
            </div>
          }>
          <div className="p-4">
            <OsmMap points={points} height={440} selectedId={selected} onSelect={setSelected} emptyText={coverage.isLoading ? 'Loading…' : 'Pins appear for PIN codes whose bookings have a map location.'} />
            <p className="mt-2 text-[11px] text-gray-500">Bigger pin = more bookings. A PIN shows on the map once one of its bookings has a map pin.</p>
          </div>
        </NavyPanel>

        <Panel className="xl:col-span-2" title={pin ? `PIN ${pin.pinCode}` : 'Pick a PIN code'} icon={<MapPin className="h-5 w-5" />} tone="orange">
          {!pin ? <EmptyNote icon={<Layers className="h-5 w-5" />} title="Click a pin or a row" text="See which branches and vendors serve it and how many bookings came from there." /> : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Pill tone={pin.state === 'UNCOVERED' ? 'red' : pin.state === 'OVERLAP' ? 'amber' : 'green'}>{pin.state === 'UNCOVERED' ? 'Nobody serves this PIN' : pin.state === 'OVERLAP' ? 'Several vendors' : 'Covered'}</Pill>
                {pin.city && <span className="text-sm font-semibold text-gray-600">{pin.city}</span>}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <StatBox label="Bookings · 90 days" value={pin.jobs90d} />
                <StatBox label="Open now" value={pin.openJobs} tone="orange" />
              </div>
              <div>
                <p className="mb-1 text-xs font-bold text-gray-500 uppercase">Branches</p>
                {pin.branches.length ? <div className="flex flex-wrap gap-1">{pin.branches.map((b) => <Pill key={b.id} tone="blue"><Building2 className="h-3 w-3" />{b.name}</Pill>)}</div> : <p className="text-xs text-gray-400">None — add this PIN to a branch&apos;s coverage.</p>}
              </div>
              <div>
                <p className="mb-1 text-xs font-bold text-gray-500 uppercase">Vendors</p>
                {pin.vendors.length ? <div className="flex flex-wrap gap-1">{pin.vendors.map((v) => <Pill key={v.id} tone="purple"><Store className="h-3 w-3" />{v.name}</Pill>)}</div> : <p className="text-xs text-gray-400">None — a vendor can add it to their service area.</p>}
              </div>
              {pin.state === 'UNCOVERED' && pin.jobs90d > 0 && (
                <p className="flex items-start gap-2 border-2 border-[#fca5a5] bg-[#fee2e2] p-3 text-xs font-semibold text-[#b91c1c]"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{pin.jobs90d} booking{pin.jobs90d === 1 ? '' : 's'} came from here with no branch or vendor listed. Approve a partner request from this area or extend a branch.</p>
              )}
            </div>
          )}
        </Panel>
      </div>

      <NavyPanel
        title="PIN codes"
        icon={<Layers className="h-5 w-5" />}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <FilterChips<Filter> value={filter} onChange={changeFilter} options={[
              { value: 'ALL', label: 'All' }, { value: 'UNCOVERED', label: 'Uncovered' }, { value: 'OVERLAP', label: 'Overlap' }, { value: 'COVERED', label: 'Covered' },
            ]} />
            <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="PIN, city or vendor…" className="w-52" />
          </div>
        }
        footer={<Pagination page={safePage} totalPages={totalPages} total={filtered.length} pageSize={PAGE_SIZE} onPage={setPage} />}
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead><tr className={THEAD_ROW}><Th>PIN</Th><Th>City</Th><Th>Bookings · 90d</Th><Th>Open</Th><Th>Branches</Th><Th>Vendors</Th><Th>Status</Th></tr></thead>
            <tbody className="divide-y divide-gray-100">
              <TableState colSpan={7} loading={coverage.isLoading} error={coverage.isError} empty={!coverage.isLoading && !coverage.isError && rows.length === 0} emptyText="No PIN codes match." />
              {!coverage.isLoading && rows.map((p) => (
                <tr key={p.pinCode} onClick={() => setSelected(p.pinCode)} className={`cursor-pointer transition-colors hover:bg-gray-50 ${selected === p.pinCode ? 'bg-[#3e8914]/5' : ''}`}>
                  <td className="px-4 py-3 font-mono font-bold text-[#233D4D]">{p.pinCode}</td>
                  <td className="px-4 py-3 text-sm text-gray-600">{p.city ?? '—'}</td>
                  <td className="px-4 py-3 text-sm font-bold text-[#334155]">{p.jobs90d}</td>
                  <td className="px-4 py-3 text-sm text-[#334155]">{p.openJobs}</td>
                  <td className="px-4 py-3 text-xs text-gray-600">{p.branches.map((b) => b.name).join(', ') || '—'}</td>
                  <td className="px-4 py-3 text-xs text-gray-600">{p.vendors.length ? `${p.vendors.slice(0, 2).map((v) => v.name).join(', ')}${p.vendors.length > 2 ? ` +${p.vendors.length - 2}` : ''}` : '—'}</td>
                  <td className="px-4 py-3"><Pill tone={p.state === 'UNCOVERED' ? 'red' : p.state === 'OVERLAP' ? 'amber' : 'green'}>{p.state === 'UNCOVERED' ? 'Uncovered' : p.state === 'OVERLAP' ? 'Overlap' : 'Covered'}</Pill></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </NavyPanel>
    </AdminPage>
  );
}
