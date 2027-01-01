'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Swal from 'sweetalert2';

import {
  BULK_LIMIT, fetchRegistrationPage, useCallOwners, useMarkRegistrationsViewed, useRegistrations,
  useHiGlowServices, useRegistrationServices, useRegistrationStats, Registration, RegistrationFilters,
} from '@/lib/hooks/useRegistrations';
import { usePermission } from '@/lib/hooks/useAuth';
import { AllCustomersLink, PageNote } from '@/components/customer-workspace/PageNote';
import { ownerGroups } from '@/lib/registrations/callOwner';
import {
  ALL_CATEGORIES, HELP_NOW_CALL_SERVICES, helpNowCallListPath, higlowCallListPath, registrationListPath, STAGE_BY_SLUG, STAGE_PART_PENDING, STAGE_TITLE, StageSlug,
} from '@/lib/registrations/constants';
import { downloadRegistrationsExcel } from '@/lib/registrations/exportExcel';
import { formatDate, todayISO, toISODate } from '@/lib/registrations/format';
import { PageShell } from '../shared/PageShell';
import { useAssignCallOwner } from '../shared/useAssignCallOwner';
import { useStageTransition } from '../shared/useStageTransition';
import { BulkActionBar } from './BulkActionBar';
import { RegistrationStatsCards } from './RegistrationStatsCards';
import { RegistrationTable } from './RegistrationTable';
import { RegistrationFilterControls, RegistrationToolbar, ToolbarFilters } from './RegistrationToolbar';
import { TablePagination } from './TablePagination';

const PAGE_SIZE = 10;

const INITIAL_FILTERS: ToolbarFilters = {
  search: '', datePreset: 'all', customFrom: '', customTo: '', source: '', serviceId: '', ownerId: '',
};

const STAGE_DESCRIPTION: Record<StageSlug, string> = {
  all: 'Every call in every status — change any status (with a note) straight from here.',
  new: 'Fresh calls nobody has worked on yet — move one to Active, Pending or Cancelled with a note.',
  active: 'Calls the team is working on — move to Pending, or close once the work is done.',
  pending: 'Calls on hold (call back, customer away…) — move back to Active, to Pending Parts, or close when done.',
  'pending-parts': 'Calls waiting for a spare part — move to Active when it arrives, or close when done.',
  reopen: 'Closed calls the customer came back about — move to Active / Pending or close again.',
  closed: 'Work done — reopen a call (with a note) if the customer comes back.',
  cancelled: 'New calls that were cancelled, with the reason noted.',
};

// Turns the toolbar's date preset into the API's from/to (YYYY-MM-DD).
function dateRange(filters: ToolbarFilters): { from?: string; to?: string } {
  const today = new Date();
  switch (filters.datePreset) {
    case 'today':
      return { from: todayISO(), to: todayISO() };
    case 'week': {
      const start = new Date(today);
      start.setDate(today.getDate() - today.getDay());
      return { from: toISODate(start.toISOString()), to: todayISO() };
    }
    case 'month':
      return { from: toISODate(new Date(today.getFullYear(), today.getMonth(), 1).toISOString()), to: todayISO() };
    case 'custom':
      return { from: filters.customFrom || undefined, to: filters.customTo || undefined };
    default:
      return {};
  }
}

interface RegistrationListProps {
  // A Navbar List menu slug (e.g. "home-appliance") or "all" — or, with
  // helpNow, a Help Now service slug (e.g. "dish-washing") or "all".
  categorySlug: string;
  stageSlug: StageSlug;
  // Help Now Call Section: Help Now bookings only, one list per service.
  helpNow?: boolean;
  // HiGlow Call Section: HiGlow salon bookings (categorySlug "all").
  higlow?: boolean;
}

// One component behind every /registrations/list/[category]/[stage] page,
// every /help-now-calls/list/[service]/[stage] page and every
// /higlow-calls/list/[stage] page.
export function RegistrationList({ categorySlug, stageSlug, helpNow = false, higlow = false }: RegistrationListProps) {
  const router = useRouter();
  const stage = STAGE_BY_SLUG[stageSlug];
  const partPending = STAGE_PART_PENDING[stageSlug];
  const [filters, setFilters] = useState<ToolbarFilters>(INITIAL_FILTERS);
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [picked, setPicked] = useState<Registration[]>([]);
  const [exporting, setExporting] = useState(false);
  const [selectingAll, setSelectingAll] = useState(false);
  const canEdit = usePermission('customers', 'edit');
  const { data: callOwners } = useCallOwners();
  const { changeStatus, changeStatusOfMany, isPending: moving } = useStageTransition();
  const { assignOwner } = useAssignCallOwner();

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(filters.search.trim()), 350);
    return () => clearTimeout(timer);
  }, [filters.search]);

  // Registrations store the category by its menu name, so resolve the URL's
  // slug to the menu first — and hold the queries until that's known.
  const { data: menus = [], isLoading: menusLoading } = useRegistrationServices();
  const { data: higlowMenu = [], isLoading: higlowLoading } = useHiGlowServices({ enabled: higlow });
  const isAll = categorySlug === ALL_CATEGORIES;
  const higlowCategory = higlow && !isAll ? higlowMenu.find((c) => c.slug === categorySlug) : undefined;
  const menu = isAll || helpNow ? undefined : menus.find((m) => m.slug === categorySlug);
  const helpNowService = helpNow && !isAll ? HELP_NOW_CALL_SERVICES.find((s) => s.slug === categorySlug) : undefined;
  const categoryReady = isAll || (higlow ? !!higlowCategory : helpNow ? !!helpNowService : !!menu);
  const categoryName = higlow
    ? (isAll ? 'All HiGlow Calls' : higlowCategory?.name ?? '')
    : helpNow
      ? (isAll ? 'All Help Now Calls' : helpNowService?.name ?? '')
      : (isAll ? 'All Categories' : menu?.name ?? '');
  const listPath = (stage: StageSlug) =>
    (higlow ? higlowCallListPath(categorySlug, stage) : helpNow ? helpNowCallListPath(categorySlug, stage) : registrationListPath(categorySlug, stage));

  // Help Now and HiGlow calls are matched by service name (the service filter
  // carries the name); City Calls' "All Categories" leaves them out.
  const apiFilters: RegistrationFilters = higlow
    ? {
      q: debouncedSearch || undefined,
      source: filters.source || undefined,
      ownerId: filters.ownerId || undefined,
      website: 'HIGLOW',
      serviceGroup: higlowCategory?.name,
      serviceName: filters.serviceId || undefined,
      ...dateRange(filters),
    }
    : helpNow
    ? {
      q: debouncedSearch || undefined,
      source: filters.source || undefined,
      ownerId: filters.ownerId || undefined,
      website: 'HELP_NOW',
      serviceName: helpNowService?.name ?? (filters.serviceId || undefined),
      ...dateRange(filters),
    }
    : {
      q: debouncedSearch || undefined,
      source: filters.source || undefined,
      ownerId: filters.ownerId || undefined,
      serviceCategory: menu?.name,
      website: isAll ? 'CITY_CALLS' : undefined,
      serviceId: filters.serviceId || undefined,
      ...dateRange(filters),
    };

  const { data: list, isFetching } = useRegistrations({ ...apiFilters, status: stage, partPending, page, limit: PAGE_SIZE }, { enabled: categoryReady });
  const { data: stats } = useRegistrationStats(apiFilters, { enabled: categoryReady });

  const rows = list?.items ?? [];
  const total = list?.total ?? 0;
  // Ticked calls, with the newest copy of any that are on this page.
  const selected = picked.map((call) => rows.find((row) => row._id === call._id) ?? call);

  // Seeing a registration in the list counts as reading it: the unread rows
  // on screen are marked read, so the sidebar badges drop. Each id is sent once.
  const { mutate: markViewed } = useMarkRegistrationsViewed();
  const sentViewedIds = useRef(new Set<string>());
  const unreadIds = rows.filter((r) => !r.viewedAt).map((r) => r._id).join(',');
  useEffect(() => {
    const ids = unreadIds.split(',').filter((id) => id && !sentViewedIds.current.has(id));
    if (ids.length === 0) return;
    ids.forEach((id) => sentViewedIds.current.add(id));
    markViewed(ids);
  }, [unreadIds, markViewed]);
  const serviceOptions = higlow
    ? (higlowCategory ? [higlowCategory] : higlowMenu).flatMap((c) => c.services.map((s) => ({ id: s.name, name: s.name })))
    : helpNow
    ? (isAll ? HELP_NOW_CALL_SERVICES.map((s) => ({ id: s.name, name: s.name })) : [])
    : (menu ? [menu] : menus).flatMap((m) => m.services.map((s) => ({ id: s.id, name: s.name })));

  const ownerOptions = ownerGroups(callOwners);

  function changeFilters(patch: Partial<ToolbarFilters>) {
    setFilters((f) => ({ ...f, ...patch }));
    setPage(1);
    setPicked([]);
  }

  async function handleChangeStatus(row: Registration) {
    const updated = await changeStatus(row);
    if (updated) setPicked((calls) => calls.filter((call) => call._id !== row._id));
  }

  // The calls matching the current filters, not just this page.
  async function fetchMatching(max = Infinity) {
    const all: Registration[] = [];
    for (let p = 1; ; p++) {
      const result = await fetchRegistrationPage({ ...apiFilters, status: stage, partPending, page: p, limit: 100 });
      all.push(...result.items);
      if (all.length >= Math.min(result.total, max) || result.items.length === 0) return all.slice(0, max);
    }
  }

  async function handleSelectMatching() {
    setSelectingAll(true);
    try {
      setPicked(await fetchMatching(BULK_LIMIT));
    } catch {
      void Swal.fire({ icon: 'error', title: 'Could not select the calls', text: 'Please try again.' });
    } finally {
      setSelectingAll(false);
    }
  }

  async function handleBulkStatus() {
    if (await changeStatusOfMany(selected)) setPicked([]);
  }

  async function handleBulkOwner() {
    if (await assignOwner(selected)) setPicked([]);
  }

  // Shown in the file's second line, so it's clear what was exported.
  function filterSummary() {
    const { from, to } = dateRange(filters);
    const owner = filters.ownerId === 'none' ? 'No owner' : ownerOptions.flatMap((g) => g.items).find((i) => i.refId === filters.ownerId)?.name;
    return [
      from || to ? `${from ? formatDate(from) : 'Start'} – ${to ? formatDate(to) : 'today'}` : '',
      filters.source && `Source: ${filters.source === 'WEBSITE' ? 'Website' : 'Admin'}`,
      filters.serviceId && `Service: ${serviceOptions.find((service) => service.id === filters.serviceId)?.name ?? filters.serviceId}`,
      owner && `Owner: ${owner}`,
      debouncedSearch && `Search: "${debouncedSearch}"`,
    ].filter(Boolean).join('  |  ');
  }

  // Everything matching the filters, or only the ticked calls.
  async function handleExport(only?: Registration[]) {
    setExporting(true);
    try {
      const site = higlow ? 'HiGlow' : helpNow ? 'Help Now' : '';
      await downloadRegistrationsExcel(only ?? (await fetchMatching()), {
        title: [site && !isAll ? site : '', categoryName, STAGE_TITLE[stageSlug]].filter(Boolean).join(' - '),
        subtitle: only ? 'Selected calls' : filterSummary(),
        fileName: `${higlow ? 'higlow_' : helpNow ? 'helpnow_' : ''}${categorySlug}_${stageSlug}_${only ? 'selected_' : ''}calls_${todayISO()}`,
      });
    } catch {
      void Swal.fire({ icon: 'error', title: 'Export failed' });
    } finally {
      setExporting(false);
    }
  }

  // A slug that isn't (or is no longer) a Navbar List menu / Help Now service.
  if ((higlow ? !higlowLoading : helpNow || !menusLoading) && !categoryReady) {
    return (
      <PageShell
        title={helpNow ? 'Service not found' : 'Category not found'}
        description={higlow ? `No active HiGlow category has the slug "${categorySlug}".` : helpNow ? `No Help Now service has the slug "${categorySlug}".` : `No active Navbar List menu has the slug "${categorySlug}".`}
      >
        <Link
          href={higlow ? higlowCallListPath(ALL_CATEGORIES, stageSlug) : helpNow ? helpNowCallListPath(ALL_CATEGORIES, stageSlug) : registrationListPath(ALL_CATEGORIES, stageSlug)}
          className="w-fit bg-[#3e8914] px-4 py-2 text-xs font-bold text-white hover:bg-[#347311]"
        >
          {higlow ? 'Open All HiGlow Calls' : helpNow ? 'Open All Help Now Calls' : 'Open All Categories'}
        </Link>
      </PageShell>
    );
  }

  return (
    <PageShell
      title={<>{helpNow && !isAll && <span className="mr-1 text-[#b5730f]">Help Now ·</span>}{categoryName} <span className="ml-1 text-[#3e8914]">- {STAGE_TITLE[stageSlug]}</span></>}
      description={STAGE_DESCRIPTION[stageSlug]}
      actions={<RegistrationFilterControls filters={filters} onChange={changeFilters} services={serviceOptions} owners={ownerOptions} />}
    >
      <PageNote>Website and phone calls by status. To give a call to a technician and follow the visit, use <AllCustomersLink bookings />.</PageNote>
      <div className="space-y-8">
        <RegistrationStatsCards
          stats={stats}
          stageSlug={stageSlug}
          categorySlug={categorySlug}
          onTodayClick={() => changeFilters({ datePreset: 'today' })}
          listPathFor={listPath}
        />

        <div className="overflow-hidden border-2 border-gray-200 bg-white shadow-sm">
          <RegistrationToolbar
            title={`${STAGE_TITLE[stageSlug]} List`}
            filters={filters}
            onChange={changeFilters}
            shown={rows.length}
            total={total}
            exporting={exporting}
            onExport={() => void handleExport()}
          />

          {selected.length > 0 && (
            <BulkActionBar
              count={selected.length}
              matching={Math.min(total, BULK_LIMIT)}
              canEdit={canEdit}
              busy={exporting || selectingAll || moving}
              onSelectMatching={handleSelectMatching}
              onChangeStatus={handleBulkStatus}
              onAssignOwner={handleBulkOwner}
              onExport={() => void handleExport(selected)}
              onClear={() => setPicked([])}
            />
          )}

          <RegistrationTable
            stage={stage}
            rows={rows}
            startIndex={(page - 1) * PAGE_SIZE}
            loading={isFetching || !categoryReady}
            selected={selected}
            onSelectionChange={setPicked}
            onView={(row) => router.push(`/dashboard/registrations/${row._id}`)}
            onEdit={helpNow || higlow ? undefined : (row) => router.push(`/dashboard/registrations/${row._id}/edit`)}
            showPayment={helpNow || higlow}
            onChangeStatus={handleChangeStatus}
            onAssignOwner={canEdit ? (row) => void assignOwner([row]) : undefined}
          />

          <div className="border-t border-gray-100 px-4 py-4">
            <TablePagination page={page} limit={PAGE_SIZE} total={total} label="registrations" onPageChange={setPage} />
          </div>
        </div>
      </div>
    </PageShell>
  );
}
