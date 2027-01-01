'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { ClipboardList, SlidersHorizontal, X } from 'lucide-react';
import { ActionButton, FilterChips, INPUT, LABEL, SearchBox, SELECT, SELECT_ARROW } from '@/components/admin-kit/AdminKit';
import { usePermission } from '@/lib/hooks/useAuth';
import { useDebouncedValue } from '@/lib/hooks/useCustomerProfiles';
import { useOnboardingOptions } from '@/lib/hooks/useSkills';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import { useRequestCounts, useSaveWorkspaceSettings, useWorkspaceSettings, type RequestFilters, type RequestGroup, type RequestSource, type RequestView } from '@/lib/hooks/useCustomerWorkspace';
import { RequestList } from './RequestList';
import { GROUP, SOURCE, VIEWS } from './requestText';

const oneOf = <T extends string>(value: string | null, all: readonly T[]) => all.find((v) => v === value);
const SOURCES = Object.keys(SOURCE) as RequestSource[];
const GROUPS = Object.keys(GROUP) as RequestGroup[];
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * All Bookings (and the older All Customers → Requests address). Filters live in the
 * address bar, so Back and a refresh keep them; `urlBase` is kept in it too.
 */
export function RequestsPanel({ urlBase = { view: 'requests' }, selectable = false }: { urlBase?: Record<string, string>; selectable?: boolean } = {}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const categories = useOnboardingOptions().data?.businessCategories ?? [];
  const day = (name: string) => { const value = params.get(name) ?? ''; return DAY.test(value) ? value : ''; };

  const [text, setText] = useState(params.get('q') ?? '');
  const [view, setView] = useState<RequestView | 'ALL'>(oneOf(params.get('show'), VIEWS.map((v) => v.value)) ?? 'ALL');
  const [source, setSource] = useState<RequestSource | ''>(oneOf(params.get('source'), SOURCES) ?? '');
  const [status, setStatus] = useState<RequestGroup | ''>(oneOf(params.get('status'), GROUPS) ?? '');
  const [category, setCategory] = useState(params.get('category') ?? '');
  const [from, setFrom] = useState(day('from'));
  const [to, setTo] = useState(day('to'));
  const [page, setPage] = useState(Math.max(1, Number(params.get('page')) || 1));
  // (a new call made to be assigned straight away: its Assign opens)
  const [openKey] = useState(params.get('assign') ?? undefined);
  const [more, setMore] = useState(!!(source || status || category || from || to));
  const q = useDebouncedValue(text.trim(), 350);
  const rangeValid = !from || !to || from <= to;
  const active = [source, status, category, from || to].filter(Boolean).length;

  useEffect(() => {
    const next = new URLSearchParams(urlBase);
    const put = (name: string, value: string) => { if (value) next.set(name, value); };
    put('q', q); put('show', view === 'ALL' ? '' : view); put('source', source); put('status', status); put('category', category); put('from', from); put('to', to);
    if (page > 1) next.set('page', String(page));
    router.replace(`${pathname}?${next}`, { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- urlBase is fixed per page
  }, [q, view, source, status, category, from, to, page, pathname, router]);

  /** Every filter starts again at page 1. */
  const change = <T,>(set: (value: T) => void) => (value: T) => { set(value); setPage(1); };
  const base: Omit<RequestFilters, 'view'> = {
    ...(q ? { q } : {}), ...(source ? { source } : {}), ...(status ? { status } : {}), ...(category ? { businessCategory: category } : {}),
    ...(rangeValid && from ? { from } : {}), ...(rangeValid && to ? { to } : {}),
  };
  const counts = useRequestCounts(base).data;
  const clear = () => { setSource(''); setStatus(''); setCategory(''); setFrom(''); setTo(''); setPage(1); };
  const select = (id: string, label: string, value: string, set: (v: string) => void, options: { value: string; label: string }[]) => (
    <div>
      <label className={LABEL} htmlFor={id}>{label}</label>
      <select id={id} className={SELECT} style={{ backgroundImage: SELECT_ARROW }} value={value} onChange={(e) => set(e.target.value)}>
        <option value="">All</option>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );

  return (
    <div className="space-y-3">
      <AutoConvert />
      <FilterChips<RequestView | 'ALL'> value={view} onChange={change(setView)} options={VIEWS.map((v) => ({ ...v, count: counts?.[v.value] }))} />
      <div className="overflow-hidden border border-[#e8e5df] bg-white">
      <div className="flex flex-wrap items-center gap-2 bg-[#233D4D] px-4 py-2">
        <h2 className="mr-auto flex items-center gap-1.5 text-[13px] font-bold text-white"><ClipboardList className="h-4 w-4 text-[#88be1e]" /> {VIEWS.find((v) => v.value === view)?.label ?? 'Requests'}</h2>
        <SearchBox value={text} onChange={change((v: string) => setText(v.slice(0, 100)))} placeholder="Name, mobile, request number, address" className="w-full sm:w-80" />
        <ActionButton tone="outline" size="sm" icon={<SlidersHorizontal className="h-4 w-4" />} aria-expanded={more} onClick={() => setMore((v) => !v)}>Filters{active ? ` (${active})` : ''}</ActionButton>
        {active > 0 && <ActionButton tone="outline" size="sm" icon={<X className="h-4 w-4" />} onClick={clear}>Clear</ActionButton>}
      </div>
      {more && (
        <div className="grid gap-3 border-b border-gray-200 bg-gray-50 p-3 sm:grid-cols-2 xl:grid-cols-5">
          {select('f-source', 'Came from', source, change((v: string) => setSource(v as RequestSource | '')), SOURCES.map((value) => ({ value, label: SOURCE[value].label })))}
          {select('f-status', 'Status', status, change((v: string) => setStatus(v as RequestGroup | '')), GROUPS.map((value) => ({ value, label: GROUP[value].label })))}
          {select('f-category', 'Business', category, change(setCategory), categories.map((c) => ({ value: c.key, label: c.label })))}
          <div><label className={LABEL} htmlFor="f-from">From</label><input id="f-from" type="date" className={INPUT} value={from} max={to || undefined} onChange={(e) => change(setFrom)(e.target.value)} /></div>
          <div><label className={LABEL} htmlFor="f-to">To</label><input id="f-to" type="date" className={INPUT} value={to} min={from || undefined} onChange={(e) => change(setTo)(e.target.value)} /></div>
          {!rangeValid && <p className="text-xs font-semibold text-red-700 sm:col-span-2 xl:col-span-5">The From day must be before the To day.</p>}
        </div>
      )}
      <RequestList filters={{ ...base, ...(view !== 'ALL' ? { view } : {}) }} page={page} onPage={setPage} selectable={selectable} openKey={openKey} />
      </div>
    </div>
  );
}

/** Whether website bookings become jobs by themselves. */
function AutoConvert() {
  const allowed = usePermission('config', 'manageSettings');
  const { data } = useWorkspaceSettings(allowed);
  const save = useSaveWorkspaceSettings();
  if (!allowed || !data) return null;
  const toggle = () => save.mutate({ autoConvert: !data.autoConvert }, {
    onSuccess: ({ autoConvert }) => toast.success(autoConvert ? 'Website bookings now become jobs by themselves' : 'Website bookings now wait for the office'),
    onError: (error) => toast.error(apiErrorMessage(error, 'Could not save this.')),
  });
  return (
    <label className="flex w-fit cursor-pointer items-start gap-2 text-xs text-[#334155]">
      <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#3e8914]" checked={data.autoConvert} disabled={save.isPending} onChange={toggle} />
      <span><b>Make jobs from website bookings by themselves</b><span className="block text-gray-500">When the service is clear, a new booking becomes a job right away. Otherwise it waits here for Assign.</span></span>
    </label>
  );
}
