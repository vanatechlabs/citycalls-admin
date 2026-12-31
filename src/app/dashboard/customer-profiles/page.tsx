'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowRight, CalendarDays, ChevronLeft, ChevronRight, CircleCheckBig, Clock3, Eye, FileSpreadsheet, Loader2, PackageSearch, Search,
  ListChecks, Sparkles, Trash2, UserRoundPlus, UsersRound, X, type LucideIcon,
} from 'lucide-react';
import Swal from 'sweetalert2';

import { PageShell } from '@/components/registrations/shared/PageShell';
import { RequestSheet, type SheetTarget } from '@/components/customer-workspace/RequestSheet';
import { LatestRequestButtons, LatestTechnician } from '@/components/customer-workspace/LatestRequest';
import { RequestsPanel } from '@/components/customer-workspace/RequestsPanel';
import { PermissionGate } from '@/components/ui/PermissionGate';
import { usePermission } from '@/lib/hooks/useAuth';
import { useIsSuperAdmin } from '@/lib/hooks/useSkills';
import {
  CUSTOMER_KIND_META, CUSTOMER_STATUS_META, CUSTOMER_WEBSITES, CustomerDateField, CustomerRow, CustomerSort, CustomerStatus, CustomerStatusMove, CustomerWebsite,
  customerProfilePath, customerStatusMoves, downloadCustomersExcel, useCustomerList, useCustomerStatusCounts, useDebouncedValue,
  useDeleteCustomer, useSetCustomerStatus,
} from '@/lib/hooks/useCustomerProfiles';
import { formatDate, formatTime } from '@/lib/registrations/format';

const PAGE_SIZE = 10;
const ICON_BUTTON = 'flex h-[24px] w-[24px] items-center justify-center rounded-[6px] border transition-all hover:scale-105 active:scale-95';

// Same card style as Pages Section → Testimonials (white → tint, round icon).
// Clicking a card shows only those customers; Total shows everyone.
const SUMMARY_CARDS: { key: 'total' | CustomerStatus; title: string; icon: LucideIcon; tint: string; num: string; ring: string }[] = [
  { key: 'total', title: 'TOTAL CUSTOMERS', icon: UsersRound, tint: '#e2e8f0', num: '#334155', ring: 'text-slate-600 ring-slate-200' },
  { key: 'NEW', title: 'NEW ENQUIRY', icon: Sparkles, tint: '#bae6fd', num: '#0369a1', ring: 'text-sky-600 ring-sky-200' },
  { key: 'PENDING', title: 'PENDING', icon: Clock3, tint: '#fed7aa', num: '#c2410c', ring: 'text-orange-600 ring-orange-200' },
  { key: 'PART_PENDING', title: 'PENDING PARTS', icon: PackageSearch, tint: '#fde68a', num: '#b45309', ring: 'text-amber-600 ring-amber-200' },
  { key: 'CLOSED', title: 'CLOSED', icon: CircleCheckBig, tint: '#bbf7d0', num: '#15803d', ring: 'text-green-700 ring-green-200' },
];

const SOURCE_STYLE: Record<NonNullable<CustomerRow['source']>['kind'], string> = {
  WEBSITE: 'border-blue-200 bg-blue-50 text-blue-700',
  ADD_NEW_CALL: 'border-purple-200 bg-purple-50 text-purple-700',
  CALL_ENQUIRY: 'border-teal-200 bg-teal-50 text-teal-700',
  MOBILE_APP: 'border-green-200 bg-green-50 text-green-700',
  CRM: 'border-slate-200 bg-slate-50 text-slate-700',
};

// The Status filter: every status, New as "New Enquiry".
const STATUS_FILTERS = (Object.keys(CUSTOMER_STATUS_META) as CustomerStatus[]).map((s) => ({
  value: s,
  label: s === 'NEW' ? 'New Enquiry' : CUSTOMER_STATUS_META[s].label,
}));

const statusLabel = (row: Pick<CustomerRow, 'status' | 'latestCall' | 'latestJob'>) =>
  row.status === 'NEW' && !row.latestCall && !row.latestJob ? 'New Enquiry' : CUSTOMER_STATUS_META[row.status].label;

const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);

// Everyone who booked a service or enquired, one row per mobile number,
// newest activity first.
type Origin = CustomerWebsite | 'MOBILE_APP';
const ORIGINS: { value: Origin; label: string }[] = [...CUSTOMER_WEBSITES, { value: 'MOBILE_APP', label: 'Mobile App' }];

/** Shown when the screen has room; the newest call's date is always under Source. */
const WIDE_ONLY = ['Last Activity', 'Since'];

const some = (n: number, one: string, many: string) => (n ? [`${n} ${n === 1 ? one : many}`] : []);
const historyText = ({ stats }: CustomerRow) =>
  [...some(stats.services, 'service', 'services'), ...some(stats.enquiries + stats.webEnquiries, 'enquiry', 'enquiries')].join(' · ') || 'Nothing booked yet';

function CustomersView() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const canEdit = usePermission('customers', 'edit');
  // Deleting is for a Super Admin only; the server checks it too.
  const canDelete = useIsSuperAdmin();
  const deleteCustomer = useDeleteCustomer();
  const setStatus = useSetCustomerStatus();
  const [downloading, setDownloading] = useState(false);

  const [text, setText] = useState(params.get('q') ?? '');
  const [sort, setSort] = useState<CustomerSort>((params.get('sort') as CustomerSort) || 'recent');
  const [page, setPage] = useState(Math.max(1, Number(params.get('page')) || 1));
  const [status, setStatusFilter] = useState<CustomerStatus | ''>((params.get('status') as CustomerStatus) || '');
  const [website, setWebsite] = useState<Origin | ''>(ORIGINS.find((w) => w.value === params.get('site'))?.value ?? '');
  const [target, setTarget] = useState<SheetTarget | null>(null);
  // Custom date range, on last activity or "customer since".
  const [from, setFrom] = useState(params.get('from') ?? '');
  const [to, setTo] = useState(params.get('to') ?? '');
  const [dateField, setDateField] = useState<CustomerDateField>(params.get('by') === 'since' ? 'firstSeenAt' : 'lastSeenAt');
  const q = useDebouncedValue(text.trim(), 350);
  const rangeValid = !from || !to || from <= to;
  const hasRange = !!(from || to) && rangeValid;

  // Keep the filters in the URL so a refresh / back button keeps them.
  useEffect(() => {
    const next = new URLSearchParams();
    if (q) next.set('q', q);
    if (status) next.set('status', status);
    if (website) next.set('site', website);
    if (sort !== 'recent') next.set('sort', sort);
    if (page > 1) next.set('page', String(page));
    if (from) next.set('from', from);
    if (to) next.set('to', to);
    if ((from || to) && dateField === 'firstSeenAt') next.set('by', 'since');
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [q, status, website, sort, page, from, to, dateField, pathname, router]);

  const filters = {
    q: q || undefined,
    ...(website === 'MOBILE_APP' ? { source: website } : website ? { website } : {}),
    ...(hasRange ? { from: from || undefined, to: to || undefined, dateField } : {}),
  };
  const { data: counts } = useCustomerStatusCounts(filters);
  const { data, isLoading, isFetching, isError } = useCustomerList({ ...filters, page, limit: PAGE_SIZE, sort, status: status || undefined });

  const clearDates = () => { setFrom(''); setTo(''); setPage(1); };
  const showStatus = (next: CustomerStatus | '') => { setStatusFilter(next); setPage(1); };
  const showWebsite = (next: Origin | '') => { setWebsite(next); setPage(1); };
  const websiteLabel = ORIGINS.find((w) => w.value === website)?.label;
  const items = data?.items ?? [];
  const meta = data?.meta;
  const totalPages = meta?.totalPages ?? 1;
  const start = (page - 1) * PAGE_SIZE;

  const remove = async (c: CustomerRow) => {
    const result = await Swal.fire({
      title: 'Delete this customer?',
      html: `<b>${escapeHtml(c.name)}</b> (${c.customerCode}) will be removed from All Customers and the search.<br><span class="text-[13px] text-gray-500">Their service calls and enquiries are kept. If they call or book again, they come back.</span>`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      cancelButtonColor: '#6B7280',
      confirmButtonText: 'Yes, delete',
    });
    if (!result.isConfirmed) return;
    try {
      await deleteCustomer.mutateAsync(c.customerCode);
      void Swal.fire({ icon: 'success', title: 'Customer deleted', timer: 1300, showConfirmButton: false });
    } catch {
      void Swal.fire({ icon: 'error', title: 'Could not delete the customer', confirmButtonColor: '#3e8914' });
    }
  };

  // Status dropdown → note → moves the customer's latest call (or closes a New Enquiry).
  const changeStatus = async (c: CustomerRow, target: CustomerStatusMove) => {
    const label = CUSTOMER_STATUS_META[target].label;
    const what = c.latestCall
      ? `Call <b>${escapeHtml(c.latestCall.registrationNo)}</b> · ${escapeHtml(c.latestCall.serviceName)} moves to <b>${label}</b> — the Service Call Section lists change with it.`
      : 'No service call yet — their open Call Enquiries and website enquiries are closed too.';
    const result = await Swal.fire({
      title: `${escapeHtml(c.name)} → ${label}`,
      html: `<p class="text-[13px] text-gray-600">${what}</p>`,
      input: 'textarea',
      inputLabel: 'Note',
      inputPlaceholder: target === 'PART_PENDING' ? 'e.g. Compressor ordered, arriving Friday' : 'Write a note for this change',
      inputValidator: (value) => (value.trim() ? null : 'Please write a note'),
      showCancelButton: true,
      confirmButtonText: `Move to ${label}`,
      confirmButtonColor: '#3e8914',
      cancelButtonColor: '#6B7280',
    });
    if (!result.isConfirmed) return;
    try {
      await setStatus.mutateAsync({ code: c.customerCode, status: target, note: String(result.value).trim(), registrationId: c.latestCall?._id });
      void Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: `${c.name} moved to ${label}`, timer: 2000, showConfirmButton: false });
    } catch (error) {
      const message = (error as { response?: { data?: { message?: string } } }).response?.data?.message;
      void Swal.fire({ icon: 'error', title: 'Could not change the status', text: message, confirmButtonColor: '#3e8914' });
    }
  };

  const download = async () => {
    setDownloading(true);
    try {
      await downloadCustomersExcel({ ...filters, sort, status: status || undefined });
    } catch {
      void Swal.fire({ icon: 'error', title: 'Download failed', confirmButtonColor: '#3e8914' });
    } finally {
      setDownloading(false);
    }
  };

  // Pages around the current one: 1 … 4 5 [6] 7 8 … 20
  const pageNumbers = Array.from({ length: totalPages }, (_, i) => i + 1).filter(
    (p) => p === 1 || p === totalPages || Math.abs(p - page) <= 2
  );

  return (
    <PageShell
      title="All Customers"
      description="Every customer from the websites, the app and the phone, with their full history."
      actions={
        <div className="flex flex-wrap items-center gap-2">
        {/* PermissionGate waits for hydration, so the server HTML always matches. */}
        <Link href="/dashboard/customer-profiles?view=requests" className="flex items-center gap-1.5 rounded-[6px] border border-[#233D4D] bg-white px-4 py-2 text-xs font-bold text-[#233D4D] hover:bg-slate-50">
          <ListChecks className="h-3.5 w-3.5" /> All Requests
        </Link>
        <PermissionGate module="customers" action="create">
          <Link
            href="/dashboard/call-enquiries/add"
            className="flex items-center gap-1.5 rounded-[6px] bg-[#4B1426] px-4 py-2 text-xs font-bold text-white shadow-[0_5px_12px_rgba(75,20,38,0.25)] hover:bg-[#3a0f1d]"
          >
            <UserRoundPlus className="h-3.5 w-3.5" /> New Customer Enquiry
          </Link>
        </PermissionGate>
        </div>
      }
    >
      <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
        {SUMMARY_CARDS.map((card) => {
          const Icon = card.icon;
          const value = counts?.[card.key];
          const selected = card.key === 'total' ? !status : status === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => showStatus(card.key === 'total' ? '' : card.key)}
              aria-pressed={selected}
              className="flex items-center gap-2 overflow-hidden rounded-[10px] border px-2.5 py-2 text-left transition-all hover:-translate-y-px"
              style={{
                background: `linear-gradient(135deg, #ffffff 0%, #ffffff 42%, ${card.tint} 100%)`,
                borderColor: selected ? card.num : card.tint,
                boxShadow: selected
                  ? `0 0 0 1px ${card.num}, 0 6px 14px -8px ${card.num}`
                  : 'rgba(0, 0, 0, 0.02) 0px 1px 3px 0px, rgba(27, 31, 35, 0.15) 0px 0px 0px 1px',
              }}
            >
              <div className={`grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white/80 shadow-xs ring-1 ${card.ring}`}>
                <Icon className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[10px] font-semibold tracking-[0.01em] text-slate-900">{card.title}</p>
                <div className="mt-0.5 flex items-end justify-between gap-1">
                  <span className="text-[18px] font-semibold leading-none tracking-[-0.04em]" style={{ color: card.num }}>
                    {value !== undefined ? value.toLocaleString('en-IN') : '—'}
                  </span>
                  <span className="flex shrink-0 items-center gap-0.5 text-[10px] font-semibold text-[#293957]">
                    {selected ? 'Showing' : card.key === 'total' ? 'View all' : 'View'} <ArrowRight className="h-2.5 w-2.5" />
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden border border-[#e8e5df] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-[#233D4D] px-4 py-1.5">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
          <div>
            <h2 className="flex items-center gap-1.5 text-[13px] font-bold text-white">
              <UsersRound className="h-4 w-4 text-[#88be1e]" /> {websiteLabel ? `${websiteLabel} Customers` : 'Customers'}
              {status && (
                <span className="flex items-center gap-1 rounded bg-white/15 px-1.5 py-px text-[10px] font-bold">
                  {status === 'NEW' ? 'New Enquiry' : CUSTOMER_STATUS_META[status].label}
                  <button type="button" onClick={() => showStatus('')} aria-label="Show all statuses" className="rounded-full hover:bg-white/20">
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}
              {isFetching && <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-300" />}
            </h2>
            <p className="text-[10px] leading-tight text-slate-200">
              {meta ? `${meta.total.toLocaleString('en-IN')} customer${meta.total === 1 ? '' : 's'}${q ? ` matching “${q}”` : ''}${hasRange ? ` · ${dateField === 'firstSeenAt' ? 'joined' : 'active'} ${from ? formatDate(from) : '…'} – ${to ? formatDate(to) : '…'}` : ''}` : 'Loading…'}
            </p>
          </div>
        {/* Which website's customers: anyone with a call or enquiry from it */}
        <div role="group" aria-label="Website" className="flex h-7 items-center rounded-[7px] bg-white p-0.5 shadow-xs">
          {[{ value: '' as const, label: 'All' }, ...ORIGINS].map((w) => (
            <button
              key={w.value || 'all'}
              type="button"
              onClick={() => showWebsite(w.value)}
              aria-pressed={website === w.value}
              className={`h-full rounded-[5px] px-3 text-[11px] font-bold transition-colors ${
                website === w.value ? 'bg-[#233D4D] text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {w.label}
            </button>
          ))}
        </div>
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 2xl:w-auto">
            {/* Status: All / New Enquiry / Active / Pending / Pending Parts / Reopened / Closed / Cancelled */}
            <select
              value={status}
              onChange={(e) => showStatus(e.target.value as CustomerStatus | '')}
              className="h-7 border-2 border-gray-300 bg-white px-1.5 text-[11px] font-bold text-gray-800 outline-none"
              aria-label="Status"
            >
              <option value="">All statuses</option>
              {STATUS_FILTERS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}{counts ? ` (${counts[s.value].toLocaleString('en-IN')})` : ''}
                </option>
              ))}
            </select>
            {/* Custom date range */}
            <div className={`flex h-7 items-center gap-1 border-2 bg-white px-1.5 ${rangeValid ? 'border-gray-300' : 'border-red-400'}`} title={rangeValid ? undefined : 'From date must be before the To date'}>
              <CalendarDays className="h-3.5 w-3.5 shrink-0 text-[#3e8914]" />
              <select
                value={dateField}
                onChange={(e) => { setDateField(e.target.value as CustomerDateField); setPage(1); }}
                className="bg-transparent text-[10.5px] font-bold text-gray-700 outline-none"
                aria-label="Date is"
              >
                <option value="lastSeenAt">Last activity</option>
                <option value="firstSeenAt">Customer since</option>
              </select>
              <input type="date" value={from} max={to || undefined} onChange={(e) => { setFrom(e.target.value); setPage(1); }} aria-label="From date" className="w-27 bg-transparent text-[11px] font-semibold text-gray-800 outline-none" />
              <span className="text-[10px] font-bold text-gray-400">to</span>
              <input type="date" value={to} min={from || undefined} onChange={(e) => { setTo(e.target.value); setPage(1); }} aria-label="To date" className="w-27 bg-transparent text-[11px] font-semibold text-gray-800 outline-none" />
              {(from || to) && (
                <button type="button" onClick={clearDates} className="rounded-full p-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700" aria-label="Clear dates">
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
            <select
              value={sort}
              onChange={(e) => { setSort(e.target.value as CustomerSort); setPage(1); }}
              className="h-7 border-2 border-gray-300 bg-white px-1.5 text-[11px] font-bold text-gray-800 outline-none"
              aria-label="Sort customers"
            >
              <option value="recent">Latest activity</option>
              <option value="oldest">Oldest customers</option>
              <option value="name">Name A–Z</option>
            </select>
            <div className="relative min-w-30 flex-1 2xl:w-64 2xl:flex-none">
              <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
              <input
                value={text}
                onChange={(e) => { setText(e.target.value.slice(0, 100)); setPage(1); }}
                placeholder="Mobile, name, email, CC ID, Reg No, city..."
                className="h-7 w-full border-2 border-gray-300 bg-white pl-8 pr-2 text-[12px] text-gray-800 outline-none focus:border-[#88be1e]"
              />
            </div>
            {/* Every customer matching the filters, not just this page */}
            <button
              type="button"
              onClick={() => void download()}
              disabled={downloading || !meta?.total}
              className="flex h-7 items-center gap-1.5 bg-[#3e8914] px-3 text-[11px] font-bold text-white transition-colors hover:bg-[#347311] disabled:opacity-60"
            >
              {downloading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileSpreadsheet className="h-3.5 w-3.5" />}
              Download Excel
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-230 border-collapse text-left">
            <thead>
              <tr className="bg-[#233D4D] text-[10px] font-bold uppercase tracking-wider text-white">
                {['S.No', 'Customer', 'Contact', 'Source', 'Status', 'Technician', 'History', 'Last Activity', 'Since'].map((h) => (
                  <th key={h} className={`whitespace-nowrap px-2 py-1.5 ${WIDE_ONLY.includes(h) ? 'hidden 2xl:table-cell' : ''}`}>{h}</th>
                ))}
                <th className="sticky right-0 bg-[#233D4D] px-2 py-1.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className={`divide-y divide-gray-100 transition-opacity ${isFetching && !isLoading ? 'opacity-60' : ''}`}>
              {items.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-10 text-center text-[11.5px] text-[#6c7587]">
                    {isLoading ? 'Loading customers...' : isError ? 'Could not load customers — please refresh.' : q || hasRange || status || website ? 'No customer matches these filters.' : 'No customers yet.'}
                  </td>
                </tr>
              ) : (
                items.map((c, i) => {
                  const kind = CUSTOMER_KIND_META[c.kind];
                  const href = customerProfilePath(c.customerCode);
                  const moves = canEdit ? customerStatusMoves(c) : [];
                  const statusMeta = CUSTOMER_STATUS_META[c.status];
                  return (
                    <tr key={c._id} onClick={() => router.push(href)} className="group cursor-pointer text-[11px] transition hover:bg-slate-50">
                      <td className="px-2 py-1.25 font-bold text-[#3e8914]">{start + i + 1}</td>
                      <td className="max-w-32 px-2 py-1.25 2xl:max-w-47.5">
                        <span className="block truncate font-bold capitalize leading-tight text-[#4B1426]" title={c.name}>{c.name}</span>
                        <span className="font-mono text-[9.5px] font-bold text-[#3e8914]">{c.customerCode}</span>
                      </td>
                      <td className="max-w-36 px-2 py-1.25 leading-tight 2xl:max-w-60">
                        <span className="block truncate text-slate-600" title={c.city}><span className="font-semibold text-slate-800">{c.phone}</span>{c.city ? ` · ${c.city}` : ''}</span>
                        {c.email && <span className="mt-0.5 block truncate text-[10px] text-blue-600" title={c.email}>{c.email}</span>}
                      </td>
                      {/* Where their latest call / enquiry came from, who added it and when */}
                      <td className="max-w-41 px-2 py-1.25 2xl:max-w-56">
                        {c.source ? (
                          <div className="leading-tight" title={[c.source.label, c.source.detail, c.source.ref].filter(Boolean).join(' · ')}>
                            <span className={`inline-block max-w-full truncate align-bottom rounded border px-1 py-px text-[9.5px] font-bold ${SOURCE_STYLE[c.source.kind]}`}>
                              {c.source.label}{c.source.detail ? ` · ${c.source.detail}` : ''}
                            </span>
                            <span className="mt-0.5 block truncate text-[9.5px] text-slate-500">
                              <span className="font-semibold text-slate-700">{c.source.by ?? (c.source.kind === 'WEBSITE' || c.source.kind === 'MOBILE_APP' ? 'Online' : '—')}</span>
                              {' · '}{formatDate(c.source.at)} {formatTime(c.source.at)}
                            </span>
                          </div>
                        ) : '—'}
                      </td>
                      <td className="px-2 py-1.25" onClick={(e) => e.stopPropagation()}>
                        {moves.length ? (
                          <select
                            value=""
                            onChange={(e) => void changeStatus(c, e.target.value as CustomerStatusMove)}
                            disabled={setStatus.isPending}
                            aria-label={`Status of ${c.name}`}
                            title={c.latestCall ? `Latest call ${c.latestCall.registrationNo}` : 'No service call yet'}
                            className={`h-5.5 w-22 cursor-pointer 2xl:w-auto rounded border px-1 text-[10px] font-bold outline-none ${statusMeta.className}`}
                          >
                            <option value="" disabled>{statusLabel(c)}</option>
                            {moves.map((m) => (
                              <option key={m} value={m} className="bg-white text-slate-800">→ {CUSTOMER_STATUS_META[m].label}</option>
                            ))}
                          </select>
                        ) : (
                          <span className={`whitespace-nowrap rounded border px-1.5 py-px text-[10px] font-bold ${statusMeta.className}`}>{statusLabel(c)}</span>
                        )}
                      </td>
                      <td className="max-w-26 px-2 py-1.25 2xl:max-w-40"><LatestTechnician row={c.request} /></td>
                      <td className="max-w-22 px-2 py-1.25 leading-tight 2xl:max-w-none" title={`${kind.label}: ${c.stats.services} services, ${c.stats.reopens} reopened, ${c.stats.enquiries} call enquiries, ${c.stats.webEnquiries} website enquiries`}>
                        <span className={`inline-block whitespace-nowrap rounded border px-1 py-px text-[9.5px] font-bold ${kind.className}`}>{c.kind === 'NEW' ? 'New' : kind.label}</span>
                        <span className="mt-0.5 block text-[9.5px] font-semibold text-slate-600">{historyText(c)}{c.stats.reopens > 0 && <span className="block text-red-600">{c.stats.reopens} reopened</span>}</span>
                      </td>
                      <td className="hidden whitespace-nowrap px-2 py-1.25 text-slate-700 2xl:table-cell">{formatDate(c.lastSeenAt)}</td>
                      <td className="hidden whitespace-nowrap px-2 py-1.25 text-slate-700 2xl:table-cell">{formatDate(c.firstSeenAt)}</td>
                      <td className="sticky right-0 bg-white px-2 py-1.25 shadow-[-6px_0_8px_-6px_rgba(35,61,77,0.18)] group-hover:bg-slate-50">
                        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <LatestRequestButtons row={c.request} onOpen={(row, view) => setTarget({ key: row.key, view, row })} />
                          <Link href={href} title="View profile" className={`${ICON_BUTTON} border-blue-400/30 bg-blue-500/10 text-blue-600 hover:bg-blue-500/20`}>
                            <Eye className="h-3 w-3" />
                          </Link>
                          {canDelete && (
                            <button type="button" title="Delete customer" onClick={() => void remove(c)} className={`${ICON_BUTTON} border-red-400/30 bg-red-500/10 text-red-600 hover:bg-red-500/20`}>
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {meta && meta.total > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e8e5df] bg-[#fafafa] px-3 py-1.5 text-[11px]">
            <span className="font-semibold text-[#2563eb]">
              Showing {start + 1}–{start + items.length} of <strong className="font-bold text-[#1d4ed8]">{meta.total.toLocaleString('en-IN')}</strong>
            </span>
            <div className="flex items-center gap-1">
              <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="flex h-5.5 w-5.5 items-center justify-center rounded border border-[#d8dce2] bg-white disabled:opacity-40" aria-label="Previous page">
                <ChevronLeft className="h-3 w-3" />
              </button>
              {pageNumbers.map((p, index) => (
                <span key={p} className="flex items-center gap-1">
                  {index > 0 && p - pageNumbers[index - 1] > 1 && <span className="px-0.5 text-slate-400">…</span>}
                  <button
                    type="button"
                    onClick={() => setPage(p)}
                    className={`flex h-5.5 min-w-5.5 items-center justify-center rounded border px-1.5 text-[11px] font-bold ${p === page ? 'border-[#233D4D] bg-[#233D4D] text-white' : 'border-[#d8dce2] bg-white text-[#334155] hover:bg-slate-50'}`}
                  >
                    {p}
                  </button>
                </span>
              ))}
              <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="flex h-5.5 w-5.5 items-center justify-center rounded border border-[#d8dce2] bg-white disabled:opacity-40" aria-label="Next page">
                <ChevronRight className="h-3 w-3" />
              </button>
            </div>
          </div>
        )}
      </div>
      <RequestSheet target={target} onClose={() => setTarget(null)} showHistory={false} />
    </PageShell>
  );
}

// Customer Section → All Customers.
function AllCustomers() {
  const requests = useSearchParams().get('view') === 'requests';
  if (!requests) return <CustomersView />;
  return (
    <PageShell
      title="All Requests"
      description="Every request from the websites, the app and the phone in one place. Assign a technician, follow the visit and answer the customer from here."
      actions={
        <div className="flex flex-wrap items-center gap-2">
        <Link href="/dashboard/customer-profiles" className="flex items-center gap-1.5 rounded-[6px] border border-[#233D4D] bg-white px-4 py-2 text-xs font-bold text-[#233D4D] hover:bg-slate-50"><ChevronLeft className="h-3.5 w-3.5" /> All Customers</Link>
        <PermissionGate module="customers" action="create">
          <Link href="/dashboard/registrations/new" className="flex w-fit items-center gap-1.5 bg-[#4B1426] px-4 py-2 text-xs font-bold text-white hover:bg-[#3a0f1d]"><UserRoundPlus className="h-3.5 w-3.5" /> New service call</Link>
        </PermissionGate>
        </div>
      }
    >
      <RequestsPanel />
    </PageShell>
  );
}

export default function AllCustomersPage() {
  return (
    <Suspense fallback={null}>
      <AllCustomers />
    </Suspense>
  );
}
