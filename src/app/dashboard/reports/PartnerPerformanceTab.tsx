'use client';

import { useDeferredValue, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Download, Star } from 'lucide-react';
import { ActionButton, EmptyNote, FilterChips, NavyPanel, Pagination, Pill, SearchBox, SELECT, SELECT_ARROW, TableState, THEAD_ROW } from '@/components/admin-kit/AdminKit';
import { PARTNER_LABEL } from '@/components/dispatch/CandidateCard';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { downloadCsv } from '@/lib/csv';
import type { PartnerType } from '@/lib/hooks/useDispatch';
import { useTeams } from '@/lib/hooks/useOrganization';
import { fetchAllPerformance, usePartnerDetail, usePartnerPerformance, type Average, type NumberMeaning, type PartnerNumbers, type PartnerPerformance, type PerformancePeriod, type PerformanceSort } from '@/lib/hooks/usePerformance';
import { useReport, type ReportFilterParams } from '@/lib/hooks/useReports';
import { useOnboardingOptions } from '@/lib/hooks/useSkills';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';

const PAGE_SIZE = 25;
const percent = (rate: number | null) => (rate === null ? '–' : `${Math.round(rate * 100)}%`);
const time = ({ average }: Average) => (average === null ? '–' : average < 60 ? `${average} min` : `${Math.floor(average / 60)} h ${average % 60} min`);
const human = (s: string) => s.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

const COLUMNS: { key: PerformanceSort; label: string; show: (n: PartnerNumbers) => React.ReactNode }[] = [
  { key: 'assigned', label: 'Jobs given', show: (n) => n.assigned },
  { key: 'completed', label: 'Completed', show: (n) => n.completed },
  { key: 'openJobs', label: 'Open now', show: (n) => n.openJobs },
  { key: 'acceptanceRate', label: 'Acceptance', show: (n) => percent(n.acceptanceRate) },
  { key: 'completionRate', label: 'Completion', show: (n) => percent(n.completionRate) },
  { key: 'onTimeRate', label: 'On time', show: (n) => percent(n.onTimeRate) },
  { key: 'reopenRate', label: 'Repeat visits', show: (n) => percent(n.reopenRate) },
  { key: 'rating', label: 'Rating', show: (n) => <Rating n={n} /> },
];

function Rating({ n }: { n: PartnerNumbers }) {
  if (n.rating === null) return <>–</>;
  return <span className="inline-flex items-center gap-1 whitespace-nowrap"><Star className="h-3.5 w-3.5 fill-[#f59e0b] text-[#f59e0b]" />{n.rating} <span className="text-xs text-gray-400">({n.ratingCount})</span></span>;
}

/** Employees, partner companies and their technicians side by side, for those who hand out jobs. */
export function PartnerPerformanceTab({ filters }: { filters: ReportFilterParams }) {
  const [type, setType] = useState<PartnerType | 'ALL'>('ALL');
  const [category, setCategory] = useState('');
  const [teamId, setTeamId] = useState('');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<{ key: PerformanceSort; dir: 'asc' | 'desc' }>({ key: 'completed', dir: 'desc' });
  // The page belongs to one filter: any other filter starts at the first page again.
  const [paging, setPaging] = useState({ of: '', page: 1 });
  const [open, setOpen] = useState<PartnerPerformance | null>(null);
  const [exporting, setExporting] = useState(false);
  const q = useDeferredValue(search.trim());
  const options = useOnboardingOptions();
  const teams = useTeams();

  const period: PerformancePeriod = { from: filters.dateFrom, to: filters.dateTo, branchId: filters.branchId, businessCategory: category || undefined };
  const query = { ...period, partnerType: type === 'ALL' ? undefined : type, teamId: teamId || undefined, q: q || undefined, sort: sort.key, dir: sort.dir };
  const filterKey = JSON.stringify(query);
  const page = paging.of === filterKey ? paging.page : 1;
  const list = usePartnerPerformance({ ...query, page, limit: PAGE_SIZE });
  const rows = list.data?.items ?? [];

  const exportCsv = async () => {
    setExporting(true);
    try {
      const all = await fetchAllPerformance(query);
      if (!all.length) { toast.info('There is nothing to export for this choice.'); return; }
      const rate = (value: number | null) => (value === null ? '' : Math.round(value * 1000) / 10);
      downloadCsv('partner-performance.csv', [
        'Name', 'Type', 'Company', 'Branch', 'Team', 'Mobile', 'Work', 'Jobs given', 'Accepted', 'Rejected', 'Not answered', 'Completed', 'Given back', 'Cancelled', 'Cancelled by partner', 'Moved to someone else', 'Reopened', 'Open now',
        'Acceptance %', 'Completion %', 'Fixed first time %', 'Repeat visits %', 'On time %', 'Minutes to accept', 'Minutes to arrive', 'Minutes to finish', 'Rating', 'Number of ratings', 'Happy calls: satisfied', 'Happy calls: dissatisfied',
      ], all.map(({ numbers: n, ...p }) => [
        p.name, PARTNER_LABEL[p.kind], p.vendorName, p.branchName, p.teamName, p.mobile, p.businessCategories.join(', '), n.assigned, n.accepted, n.rejected, n.missed, n.completed, n.givenUp, n.cancelled, n.cancelledByPartner, n.reassigned, n.reopened, n.openJobs,
        rate(n.acceptanceRate), rate(n.completionRate), rate(n.firstTimeRate), rate(n.reopenRate), rate(n.onTimeRate), n.responseMinutes.average, n.travelMinutes.average, n.workMinutes.average, n.rating, n.ratingCount, n.happyCalls.successful, n.happyCalls.dissatisfied,
      ]));
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Could not make the file. Please try again.'));
    } finally {
      setExporting(false);
    }
  };

  const head = (key: PerformanceSort, label: string, left = false) => {
    const on = sort.key === key;
    return (
      <th key={key} aria-sort={on ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'} className={`px-3 py-3 ${left ? 'text-left' : 'text-right'}`}>
        <button type="button" className="inline-flex items-center gap-1 uppercase hover:text-[#fbbf77]" onClick={() => setSort({ key, dir: on ? (sort.dir === 'asc' ? 'desc' : 'asc') : key === 'name' ? 'asc' : 'desc' })}>
          {label}{on && (sort.dir === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)}
        </button>
      </th>
    );
  };
  const branchTeams = (teams.data ?? []).filter((t) => t.active && (!filters.branchId || t.branchId === filters.branchId));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <FilterChips<PartnerType | 'ALL'> value={type} onChange={setType} options={[{ value: 'ALL', label: 'Everyone' }, { value: 'EMPLOYEE', label: 'Employees' }, { value: 'VENDOR', label: 'Partner companies' }, { value: 'VENDOR_TECHNICIAN', label: 'Partner technicians' }]} />
        <select aria-label="Kind of work" className={`${SELECT} w-full sm:w-52`} style={{ backgroundImage: SELECT_ARROW }} value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All kinds of work</option>
          {options.data?.businessCategories.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
        </select>
        {branchTeams.length > 0 && (
          <select aria-label="Team" className={`${SELECT} w-full sm:w-44`} style={{ backgroundImage: SELECT_ARROW }} value={teamId} onChange={(e) => setTeamId(e.target.value)}>
            <option value="">All teams</option>
            {branchTeams.map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}
          </select>
        )}
        <SearchBox value={search} onChange={setSearch} placeholder="Name, mobile or company" className="w-full sm:w-60" />
        <ActionButton tone="outline" size="sm" icon={<Download className="h-3.5 w-3.5" />} loading={exporting} onClick={() => void exportCsv()}>Export CSV</ActionButton>
      </div>

      <NavyPanel title="Partner performance"
        footer={list.data && <Pagination page={page} totalPages={list.data.totalPages} total={list.data.total} pageSize={PAGE_SIZE} onPage={(next) => setPaging({ of: filterKey, page: next })} />}>
        <div className={`overflow-x-auto ${list.isPlaceholderData ? 'opacity-60' : ''}`}>
          <table className="w-full text-sm">
            <thead><tr className={THEAD_ROW}>{head('name', 'Name', true)}{COLUMNS.map((c) => head(c.key, c.label))}</tr></thead>
            <tbody className="divide-y divide-gray-100">
              <TableState colSpan={COLUMNS.length + 1} loading={list.isLoading} error={list.isError} empty={!!list.data && !rows.length} emptyText="Nobody matches this choice." errorText={apiErrorMessage(list.error, 'Could not load the numbers.')} />
              {rows.map((p) => (
                <tr key={`${p.kind}:${p.id}`} className="hover:bg-gray-50">
                  <td className="px-3 py-2.5">
                    <button type="button" className="text-left font-bold text-[#4B1426] hover:underline" onClick={() => setOpen(p)}>{p.name}</button>
                    <p className="text-xs text-gray-500">{PARTNER_LABEL[p.kind]}{p.kind === 'VENDOR_TECHNICIAN' && p.vendorName ? ` · ${p.vendorName}` : ''}{p.branchName ? ` · ${p.branchName}` : ''}{p.active ? '' : ' · not active'}</p>
                  </td>
                  {COLUMNS.map((c) => <td key={c.key} className="px-3 py-2.5 text-right tabular-nums">{c.show(p.numbers)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </NavyPanel>
      {list.data && <p className="text-xs text-gray-500">Percentages show from {list.data.minJobsForRates} completed jobs; before that “–” is shown.</p>}
      {list.data && <Meanings definitions={list.data.definitions} />}
      <PartnerDrawer partner={open} period={period} onClose={() => setOpen(null)} />
    </div>
  );
}

function Meanings({ definitions }: { definitions: NumberMeaning[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-2 border-gray-100 bg-white px-4 py-3">
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="flex items-center gap-1 text-sm font-bold text-[#334155]">
        {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}What each number means
      </button>
      {open && <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2 text-sm md:grid-cols-2">{definitions.map((d) => <div key={d.key}><dt className="font-bold text-[#233D4D]">{d.label}</dt><dd className="text-gray-600">{d.meaning}</dd></div>)}</dl>}
    </div>
  );
}

function PartnerDrawer({ partner, period, onClose }: { partner: PartnerPerformance | null; period: PerformancePeriod; onClose: () => void }) {
  const detail = usePartnerDetail(partner, period);
  return (
    <Sheet open={!!partner} onOpenChange={(next) => { if (!next) onClose(); }}>
      <SheetContent className="gap-0 overflow-y-auto bg-white p-6 data-[side=right]:w-full data-[side=right]:sm:max-w-2xl">
        <SheetTitle className="pr-8 text-lg font-bold text-[#4B1426]">{partner?.name ?? 'Partner'}</SheetTitle>
        {partner && <p className="text-sm text-gray-500">{[PARTNER_LABEL[partner.kind], partner.kind === 'VENDOR_TECHNICIAN' && partner.vendorName, partner.branchName, partner.teamName, partner.mobile].filter(Boolean).join(' · ')}</p>}
        {partner && partner.businessCategories.length > 0 && <div className="mt-2 flex flex-wrap gap-1">{partner.businessCategories.map((c) => <Pill key={c} tone="purple">{c}</Pill>)}</div>}
        {detail.isLoading ? <div className="mt-4 space-y-2" aria-busy>{Array.from({ length: 5 }, (_, i) => <div key={i} className="h-12 animate-pulse bg-gray-100" />)}</div>
          : !detail.data ? partner && (
            <div className="mt-4 space-y-3">
              <EmptyNote title="Could not load the details" text={apiErrorMessage(detail.error, 'Check your connection and try again.')} />
              <div className="flex justify-center"><ActionButton tone="outline" size="sm" loading={detail.isFetching} onClick={() => void detail.refetch()}>Try again</ActionButton></div>
            </div>
          ) : (
            <div className="mt-4 space-y-5">
              <Numbers n={detail.data.numbers} />
              {!detail.data.numbers.enoughJobs && <p className="text-xs text-gray-500">Percentages show from {detail.data.minJobsForRates} completed jobs.</p>}
              {detail.data.technicians.length > 0 && (
                <Section title="Technicians of this company">
                  {detail.data.technicians.map((t) => (
                    <li key={t.id} className="flex items-center justify-between gap-3 py-2 text-sm"><span className="font-semibold">{t.name}{t.active ? '' : ' (not active)'}</span><span className="text-right text-xs text-gray-600">{t.numbers.completed} completed · {t.numbers.openJobs} open · <Rating n={t.numbers} /></span></li>
                  ))}
                </Section>
              )}
              <Section title="Latest jobs">
                {detail.data.latestJobs.length === 0 && <li className="py-2 text-sm text-gray-500">No jobs yet.</li>}
                {detail.data.latestJobs.map((j) => (
                  <li key={j.serviceRequestId} className="flex items-start justify-between gap-3 py-2 text-sm">
                    <div className="min-w-0">
                      <Link href={`/dashboard/service-requests/${j.serviceRequestId}`} className="font-mono font-bold text-[#1d4ed8] hover:underline">#{j.number}</Link>
                      <p className="truncate text-xs text-gray-500">{j.service ?? 'Service'} · {j.customerName ?? 'Customer'}{j.scheduledDate ? ` · ${new Date(j.scheduledDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', timeZone: 'Asia/Kolkata' })}` : ''}</p>
                    </div>
                    <div className="flex shrink-0 flex-wrap justify-end gap-1">
                      {j.repeatVisit && <Pill tone="amber">Repeat visit</Pill>}
                      {j.onTime !== null && <Pill tone={j.onTime ? 'green' : 'red'}>{j.onTime ? 'On time' : 'Late'}</Pill>}
                      {j.rating && <Pill tone="amber">{j.rating} ★</Pill>}
                      <Pill>{human(j.status)}</Pill>
                    </div>
                  </li>
                ))}
              </Section>
            </div>
          )}
      </SheetContent>
    </Sheet>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <section><h3 className="text-sm font-bold text-[#233D4D]">{title}</h3><ul className="mt-1 divide-y divide-gray-100 border-t-2 border-gray-100">{children}</ul></section>;
}

function Numbers({ n }: { n: PartnerNumbers }) {
  const items: [string, React.ReactNode, string?][] = [
    ['Jobs given', n.assigned], ['Accepted', n.accepted], ['Rejected', n.rejected], ['Not answered', n.missed],
    ['Completed', n.completed], ['Given back', n.givenUp], ['Cancelled', n.cancelled, n.cancelledByPartner ? `${n.cancelledByPartner} because of them` : undefined], ['Moved to someone else', n.reassigned],
    ['Acceptance', percent(n.acceptanceRate)], ['Completion', percent(n.completionRate)], ['Fixed the first time', percent(n.firstTimeRate)], ['On time', percent(n.onTimeRate), `${n.onTimeJobs} jobs measured`],
    ['Time to accept', time(n.responseMinutes), `${n.responseMinutes.jobs} jobs`], ['Time to arrive', time(n.travelMinutes), `${n.travelMinutes.jobs} jobs`], ['Time to finish', time(n.workMinutes), `${n.workMinutes.jobs} jobs`], ['Rating', <Rating key="r" n={n} />],
    ['Customers satisfied', n.happyCalls.successful, 'from happy calls'], ['Not satisfied', n.happyCalls.dissatisfied, 'from happy calls'], ['Reopened', n.reopened], ['Open now', n.openJobs],
  ];
  return (
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {items.map(([label, value, small]) => (
        <div key={label} className="flex flex-col border-2 border-gray-100 bg-gray-50 px-3 py-2">
          <dt className="order-2 text-[11px] font-semibold text-gray-500">{label}{small && <span className="block font-normal text-gray-400">{small}</span>}</dt>
          <dd className="text-lg font-bold text-[#233D4D]">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** For people who may read reports but don't hand out jobs: the short report on employees. */
export function EmployeeReport({ filters }: { filters: ReportFilterParams }) {
  const report = useReport('technician-performance', filters);
  const rows = report.data ?? [];
  return (
    <NavyPanel title="Technician performance"
      actions={<ActionButton tone="outline" size="sm" icon={<Download className="h-3.5 w-3.5" />} disabled={!rows.length}
        onClick={() => downloadCsv('technician-performance.csv', ['Name', 'Jobs given', 'Completed', 'Completion %'], rows.map((r) => [r.name, r.assigned, r.completed, r.completionRate === null ? '' : Math.round(r.completionRate * 1000) / 10]))}>Export CSV</ActionButton>}>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className={THEAD_ROW}><th className="px-3 py-3 text-left">Name</th><th className="px-3 py-3 text-right">Jobs given</th><th className="px-3 py-3 text-right">Completed</th><th className="px-3 py-3 text-right">Completion</th></tr></thead>
          <tbody className="divide-y divide-gray-100">
            <TableState colSpan={4} loading={report.isLoading} error={report.isError} empty={!!report.data && !rows.length} emptyText="No jobs in this period." />
            {rows.map((r) => <tr key={r.employeeId}><td className="px-3 py-2.5 font-bold text-[#4B1426]">{r.name}</td><td className="px-3 py-2.5 text-right">{r.assigned}</td><td className="px-3 py-2.5 text-right">{r.completed}</td><td className="px-3 py-2.5 text-right">{percent(r.completionRate)}</td></tr>)}
          </tbody>
        </table>
      </div>
    </NavyPanel>
  );
}
