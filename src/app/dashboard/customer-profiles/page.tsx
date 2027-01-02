'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowRight, ArrowRightLeft, CalendarCheck2, CalendarDays, ChevronLeft, ChevronRight, CircleCheckBig, CircleDot, Clock3, Eye, FileSpreadsheet,
  Globe, Headset, Inbox, Loader2, PackageSearch, Phone, Search, Smartphone, Sparkles, Trash2, UserRoundPlus, UsersRound, X, type LucideIcon,
} from 'lucide-react';
import Swal from 'sweetalert2';

import { PageShell } from '@/components/registrations/shared/PageShell';
import { ASSIGN_BUTTON, AssignLabel, LatestRequestButtons, LatestTechnician } from '@/components/customer-workspace/LatestRequest';
import { RequestSheet, type SheetTarget } from '@/components/customer-workspace/RequestSheet';
import { statusWords } from '@/components/customer-workspace/requestText';
import { BulkBar, RowCheck, useRowSelection } from '@/components/ui/RowSelection';
import { ChannelFilter } from '@/components/customer-workspace/ChannelFilter';
import { PermissionGate } from '@/components/ui/PermissionGate';
import { usePermission } from '@/lib/hooks/useAuth';
import { useIsSuperAdmin } from '@/lib/hooks/useSkills';
import {
  CUSTOMER_STATUS_META, CUSTOMER_WEBSITES, CustomerChannel, CustomerDateField, CustomerRow, CustomerSort, CustomerStatus, CustomerStatusMove,
  CustomerWebsite, customerProfilePath, customerStatusMoves, downloadCustomersExcel, useCustomerList, useCustomerOriginCounts, useCustomerStatusCounts,
  useDebouncedValue, useDeleteCustomer, useDeleteCustomers, useSetCustomerStatus,
} from '@/lib/hooks/useCustomerProfiles';
import { formatDate, formatTime } from '@/lib/registrations/format';
import { tintVars } from '@/lib/tintCard';

const PAGE_SIZE = 10;
const ICON_BUTTON = 'flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-[7px] border shadow-xs transition-all hover:scale-105 active:scale-95';

// Same card style as Pages Section → Testimonials (white → tint, round icon).
// Clicking a card shows only those customers; Total shows everyone.
const SUMMARY_CARDS: { key: 'total' | CustomerStatus; title: string; icon: LucideIcon; tint: string; num: string; ring: string }[] = [
  { key: 'total', title: 'TOTAL CUSTOMERS', icon: UsersRound, tint: '#e2e8f0', num: '#334155', ring: 'text-slate-600 ring-slate-200' },
  { key: 'ENQUIRY_OPEN', title: 'ENQUIRY OPEN', icon: Inbox, tint: '#ddd6fe', num: '#6d28d9', ring: 'text-violet-600 ring-violet-200' },
  { key: 'NEW', title: 'NEW', icon: Sparkles, tint: '#bae6fd', num: '#0369a1', ring: 'text-sky-600 ring-sky-200' },
  { key: 'ACTIVE', title: 'OPEN', icon: CircleDot, tint: '#c7d2fe', num: '#4338ca', ring: 'text-indigo-600 ring-indigo-200' },
  { key: 'PENDING', title: 'PENDING', icon: Clock3, tint: '#fed7aa', num: '#c2410c', ring: 'text-orange-600 ring-orange-200' },
  { key: 'PART_PENDING', title: 'PENDING PARTS', icon: PackageSearch, tint: '#fde68a', num: '#b45309', ring: 'text-amber-600 ring-amber-200' },
  { key: 'CLOSED', title: 'CLOSED', icon: CircleCheckBig, tint: '#bbf7d0', num: '#15803d', ring: 'text-green-700 ring-green-200' },
];

// "Call From" — a channel, shown apart from the brand tabs so it doesn't read as one more brand.
const CHANNELS: { value: CustomerChannel; label: string; icon: LucideIcon }[] = [
  { value: 'WEBSITE', label: 'Website', icon: Globe },
  { value: 'MOBILE_APP', label: 'Mobile App', icon: Smartphone },
  { value: 'CRM', label: 'Office', icon: Headset },
];

// Call From: coloured words, no background.
type SourceKind = NonNullable<CustomerRow['source']>['kind'];
const SOURCE_STYLE: Record<SourceKind, string> = {
  WEBSITE: 'text-[#4f46e5]',
  ADD_NEW_CALL: 'text-[#be185d]',
  CALL_ENQUIRY: 'text-[#0f766e]',
  MOBILE_APP: 'text-[#7c3aed]',
  CRM: 'text-[#475569]',
};
// Source: the channel, as in the "Call From" filter — Website, Mobile App or Office.
const SOURCE_CHANNEL: Record<SourceKind, { label: string; icon: LucideIcon; color: string }> = {
  WEBSITE: { label: 'Website', icon: Globe, color: 'text-[#0e7490]' },
  MOBILE_APP: { label: 'Mobile App', icon: Smartphone, color: 'text-[#a21caf]' },
  ADD_NEW_CALL: { label: 'Office', icon: Headset, color: 'text-[#c2410c]' },
  CALL_ENQUIRY: { label: 'Office', icon: Headset, color: 'text-[#c2410c]' },
  CRM: { label: 'Office', icon: Headset, color: 'text-[#c2410c]' },
};
// Call From: the form / lead source; words that would only repeat the Source are swapped.
const cameFrom = (s: NonNullable<CustomerRow['source']>) =>
  s.detail ?? (s.kind === 'MOBILE_APP' ? 'App booking' : s.kind === 'CRM' ? 'CRM entry' : s.label);

const STATUS_FILTERS = (Object.keys(CUSTOMER_STATUS_META) as CustomerStatus[]).map((s) => ({ value: s, label: CUSTOMER_STATUS_META[s].label }));
// Status pill in the table: brand green, red only for a cancelled call.
const GREEN_PILL = 'border-[#a5d6a7] bg-[#e8f5e9] text-[#23714a]';
const statusPill = (s: CustomerStatus) => (s === 'CANCELLED' ? CUSTOMER_STATUS_META.CANCELLED.className : GREEN_PILL);
const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
/** Where the customer's newest booking or enquiry stands now: a job in its own words, else the call's / enquiry's status. */
const finalStatus = (c: CustomerRow) => (c.latestJob && c.request ? statusWords(c.request) : CUSTOMER_STATUS_META[c.status].label);
/** Only enquiries so far, no call or job. */
const enquiryOnly = (c: CustomerRow) => !c.latestCall && !c.latestJob;

// Customer Section → All Customer List: every customer from the websites
// (CityCalls, HiGlow, ClapPro), the app (everyone who logged in) and the
// office, one row per person, newest activity first — with the status of
// their latest booking or enquiry, who has it, and the next step (assign a
// technician, or turn an enquiry into a call). Everything else about them is
// on their profile (View); every booking is in All Bookings.
function CustomersView() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const canEdit = usePermission('customers', 'edit');
  const canCreate = usePermission('customers', 'create');
  // Deleting is for a Super Admin only; the server checks it too.
  const canDelete = useIsSuperAdmin();
  const deleteCustomer = useDeleteCustomer();
  const deleteCustomers = useDeleteCustomers();
  const setStatus = useSetCustomerStatus();
  const [downloading, setDownloading] = useState(false);
  const [target, setTarget] = useState<SheetTarget | null>(null);

  const [text, setText] = useState(params.get('q') ?? '');
  const [sort, setSort] = useState<CustomerSort>((params.get('sort') as CustomerSort) || 'recent');
  const [page, setPage] = useState(Math.max(1, Number(params.get('page')) || 1));
  const [status, setStatusFilter] = useState<CustomerStatus | ''>((params.get('status') as CustomerStatus) || '');
  const [website, setWebsite] = useState<CustomerWebsite | ''>(CUSTOMER_WEBSITES.find((w) => w.value === params.get('site'))?.value ?? '');
  const [channel, setChannel] = useState<CustomerChannel | ''>(CHANNELS.find((c) => c.value === params.get('from_'))?.value ?? (params.get('site') === 'MOBILE_APP' ? 'MOBILE_APP' : ''));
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
    if (channel) next.set('from_', channel);
    if (sort !== 'recent') next.set('sort', sort);
    if (page > 1) next.set('page', String(page));
    if (from) next.set('from', from);
    if (to) next.set('to', to);
    if ((from || to) && dateField === 'firstSeenAt') next.set('by', 'since');
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [q, status, website, channel, sort, page, from, to, dateField, pathname, router]);

  const filters = {
    q: q || undefined,
    website: website || undefined,
    source: channel || undefined,
    ...(hasRange ? { from: from || undefined, to: to || undefined, dateField } : {}),
  };
  const { data: counts } = useCustomerStatusCounts(filters);
  const { data: origins } = useCustomerOriginCounts(filters);
  const { data, isLoading, isFetching, isError } = useCustomerList({ ...filters, page, limit: PAGE_SIZE, sort, status: status || undefined });

  const clearDates = () => { setFrom(''); setTo(''); setPage(1); };
  const showStatus = (next: CustomerStatus | '') => { setStatusFilter(next); setPage(1); };
  const showWebsite = (next: CustomerWebsite | '') => { setWebsite(next); setPage(1); };
  const showChannel = (next: CustomerChannel | '') => { setChannel(next); setPage(1); };
  const websiteLabel = CUSTOMER_WEBSITES.find((w) => w.value === website)?.label;
  const channelLabel = CHANNELS.find((c) => c.value === channel)?.label;
  const items = data?.items ?? [];
  const meta = data?.meta;
  const totalPages = meta?.totalPages ?? 1;
  const start = (page - 1) * PAGE_SIZE;
  const selection = useRowSelection(items.map((c) => c.customerCode));
  const columns = canDelete ? 10 : 9;

  const remove = async (c: CustomerRow) => {
    const result = await Swal.fire({
      title: 'Delete this customer?',
      html: `<b>${escapeHtml(c.name)}</b> (${c.customerCode}) will be removed from All Customer List and the search.<br><span class="text-[13px] text-gray-500">Their bookings and enquiries are kept. If they call or book again, they come back.</span>`,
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

  const removeSelected = async () => {
    const picked = items.filter((c) => selection.selected.has(c.customerCode));
    const result = await Swal.fire({
      title: `Delete ${picked.length} customer${picked.length === 1 ? '' : 's'}?`,
      html: `<p class="text-[13px] text-gray-600">${picked.slice(0, 6).map((c) => `<b>${escapeHtml(c.name)}</b> (${c.customerCode})`).join('<br>')}${picked.length > 6 ? `<br>…and ${picked.length - 6} more` : ''}</p><p class="mt-2 text-[12px] text-gray-500">Removed from All Customer List and the search. Their bookings and enquiries are kept; anyone who books again comes back.</p>`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      cancelButtonColor: '#6B7280',
      confirmButtonText: 'Yes, delete',
    });
    if (!result.isConfirmed) return;
    try {
      const done = await deleteCustomers.mutateAsync(picked.map((c) => c.customerCode));
      selection.clear();
      void Swal.fire({ icon: 'success', title: `${done.deleted} customer${done.deleted === 1 ? '' : 's'} deleted`, timer: 1500, showConfirmButton: false });
    } catch {
      void Swal.fire({ icon: 'error', title: 'Could not delete the customers', confirmButtonColor: '#3e8914' });
    }
  };

  // Status dropdown → note → moves the customer's latest call (or closes an open enquiry).
  const changeStatus = async (c: CustomerRow, move: CustomerStatusMove) => {
    const label = CUSTOMER_STATUS_META[move].label;
    const what = c.latestCall
      ? `Call <b>${escapeHtml(c.latestCall.registrationNo)}</b> · ${escapeHtml(c.latestCall.serviceName)} moves to <b>${label}</b> — the Service Call Section and All Bookings change with it.`
      : 'No service call yet — their open Call Enquiries and website enquiries are closed too.';
    const result = await Swal.fire({
      title: `${escapeHtml(c.name)} → ${label}`,
      html: `<p class="text-[13px] text-gray-600">${what}</p>`,
      input: 'textarea',
      inputLabel: 'Note',
      inputPlaceholder: move === 'PART_PENDING' ? 'e.g. Compressor ordered, arriving Friday' : 'Write a note for this change',
      inputValidator: (value) => (value.trim() ? null : 'Please write a note'),
      showCancelButton: true,
      confirmButtonText: `Move to ${label}`,
      confirmButtonColor: '#3e8914',
      cancelButtonColor: '#6B7280',
    });
    if (!result.isConfirmed) return;
    try {
      await setStatus.mutateAsync({ code: c.customerCode, status: move, note: String(result.value).trim(), registrationId: c.latestCall?._id });
      void Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: `${c.name} moved to ${label}`, timer: 2000, showConfirmButton: false });
    } catch (error) {
      const message = (error as { response?: { data?: { message?: string } } }).response?.data?.message;
      void Swal.fire({ icon: 'error', title: 'Could not change the status', text: message, confirmButtonColor: '#3e8914' });
    }
  };

  // Actions → Change status: pick where the customer's latest call (or open enquiry) goes, then the note.
  const pickStatus = async (c: CustomerRow, moves: CustomerStatusMove[]) => {
    const picked = await Swal.fire({
      title: `Change status — ${escapeHtml(c.name)}`,
      html: `<p class="text-[13px] text-gray-600">Now: <b>${CUSTOMER_STATUS_META[c.status].label}</b>${c.latestCall ? ` · call <b>${escapeHtml(c.latestCall.registrationNo)}</b>` : ''}</p>`,
      input: 'select',
      inputOptions: Object.fromEntries(moves.map((m) => [m, m === 'CLOSED' ? 'Close' : CUSTOMER_STATUS_META[m].label])),
      inputPlaceholder: 'Move to…',
      inputValidator: (value) => (value ? null : 'Choose a status'),
      showCancelButton: true,
      confirmButtonText: 'Next',
      confirmButtonColor: '#3e8914',
      cancelButtonColor: '#6B7280',
    });
    if (picked.isConfirmed) await changeStatus(c, picked.value as CustomerStatusMove);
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
  const count = (n?: number) => (n === undefined ? '' : ` ${n.toLocaleString('en-IN')}`);

  return (
    <PageShell
      title="All Customer List"
      description="Every customer from the websites, the app and the office — their latest status and who has it. Open View for their full profile and history."
      actions={
        <div className="flex flex-wrap items-center gap-2">
        <Link href="/dashboard/bookings" className="flex items-center gap-1.5 rounded-[6px] border border-[#233D4D] bg-white px-4 py-2 text-xs font-bold text-[#233D4D] hover:bg-slate-50">
          <CalendarCheck2 className="h-3.5 w-3.5" /> All Bookings
        </Link>
        {/* PermissionGate waits for hydration, so the server HTML always matches. */}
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
      <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 xl:grid-cols-7">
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
              className="tint-card flex items-center gap-2 overflow-hidden rounded-[10px] border px-2.5 py-2 text-left transition-all hover:-translate-y-px"
              style={{
                ...tintVars(card.tint, card.num),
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
                  <span className="tint-num text-[18px] font-semibold leading-none tracking-[-0.04em]" style={{ color: card.num }}>
                    {value !== undefined ? value.toLocaleString('en-IN') : '—'}
                  </span>
                  <span className="flex shrink-0 items-center gap-0.5 text-[10px] font-semibold text-[#293957]">
                    {selected ? 'Showing' : 'View'} <ArrowRight className="h-2.5 w-2.5" />
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[4px] border border-[#dfe3e8] bg-white shadow-[0_1px_3px_rgba(15,23,42,0.06)]">
        {/* Title, brand tabs and "came from" */}
        <div className="list-top flex flex-wrap items-center justify-between gap-3 bg-[#2d333b] px-4 pb-1.5 pt-2.5">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <div>
              <h2 className="flex items-center gap-1.5 text-[13px] font-bold text-white">
                <UsersRound className="h-4 w-4 text-[#88be1e]" /> {[websiteLabel, channelLabel].filter(Boolean).join(' · ') || 'All'} Customers
                {status && (
                  <span className="flex items-center gap-1 rounded-[3px] bg-white/15 px-1.5 py-px text-[10px] font-bold text-white">
                    {CUSTOMER_STATUS_META[status].label}
                    <button type="button" onClick={() => showStatus('')} aria-label="Show all statuses" className="rounded-full hover:bg-white/20">
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}
                {isFetching && <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" />}
              </h2>
              <p className="text-[10px] leading-tight text-slate-300">
                {meta ? `${meta.total.toLocaleString('en-IN')} customer${meta.total === 1 ? '' : 's'}${q ? ` matching “${q}”` : ''}${hasRange ? ` · ${dateField === 'firstSeenAt' ? 'joined' : 'active'} ${from ? formatDate(from) : '…'} – ${to ? formatDate(to) : '…'}` : ''}` : 'Loading…'}
              </p>
            </div>
            {/* Brand: anyone with a call or enquiry from that website */}
            <div role="group" aria-label="Brand" className="flex h-7 items-center rounded-[4px] border border-white/15 bg-black/20 p-0.5">
              {[{ value: '' as const, label: 'All' }, ...CUSTOMER_WEBSITES].map((w) => (
                <button
                  key={w.value || 'all'}
                  type="button"
                  onClick={() => showWebsite(w.value)}
                  aria-pressed={website === w.value}
                  className={`h-full rounded-[3px] px-3 text-[11px] font-bold transition-colors ${
                    website === w.value ? 'bg-[#88be1e] text-[#13240a] shadow-sm' : 'text-slate-200 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {w.label}<span className="ml-1 text-[10px] opacity-60">{count(origins?.brands[w.value || 'ALL'])}</span>
                </button>
              ))}
            </div>
          </div>
          {/* Call From: how they reached us (across all three brands) */}
          <ChannelFilter value={channel} onChange={showChannel} counts={origins?.channels} />
        </div>

        {/* Filters */}
        <div className="list-filters flex flex-wrap items-center gap-2 border-b border-black/30 bg-[#2d333b] px-4 pb-2.5 pt-1.5">
          <select
            value={status}
            onChange={(e) => showStatus(e.target.value as CustomerStatus | '')}
            className="h-8 rounded-[4px] border border-gray-300 bg-white px-2 text-[11.5px] font-semibold text-gray-800 outline-none focus:border-[#3e8914]"
            aria-label="Status"
          >
            <option value="">All statuses</option>
            {STATUS_FILTERS.map((s) => (
              <option key={s.value} value={s.value}>{s.label}{counts ? ` (${counts[s.value].toLocaleString('en-IN')})` : ''}</option>
            ))}
          </select>
          <div className={`flex h-8 items-center gap-1 rounded-[4px] border bg-white px-2 ${rangeValid ? 'border-gray-300' : 'border-red-400'}`} title={rangeValid ? undefined : 'From date must be before the To date'}>
            <CalendarDays className="h-3.5 w-3.5 shrink-0 text-[#3e8914]" />
            <select
              value={dateField}
              onChange={(e) => { setDateField(e.target.value as CustomerDateField); setPage(1); }}
              className="bg-transparent text-[11px] font-semibold text-gray-700 outline-none"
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
            className="h-8 rounded-[4px] border border-gray-300 bg-white px-2 text-[11.5px] font-semibold text-gray-800 outline-none focus:border-[#3e8914]"
            aria-label="Sort customers"
          >
            <option value="recent">Latest activity</option>
            <option value="oldest">Oldest customers</option>
            <option value="name">Name A–Z</option>
          </select>
          <div className="relative min-w-52 flex-1">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
            <input
              value={text}
              onChange={(e) => { setText(e.target.value.slice(0, 100)); setPage(1); }}
              placeholder="Search mobile, name, email, CC ID, Reg No, city…"
              className="h-8 w-full rounded-[4px] border border-gray-300 bg-white pl-8 pr-2 text-[12px] text-gray-800 outline-none focus:border-[#3e8914]"
            />
          </div>
          {/* Every customer matching the filters, not just this page */}
          <button
            type="button"
            onClick={() => void download()}
            disabled={downloading || !meta?.total}
            className="flex h-8 items-center gap-1.5 rounded-[4px] border border-[#3e8914] bg-white px-3 text-[11.5px] font-bold text-[#2f6b0f] shadow-xs transition-colors hover:bg-[#3e8914] hover:text-white disabled:opacity-50"
          >
            {downloading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileSpreadsheet className="h-3.5 w-3.5" />}
            Export Excel
          </button>
        </div>

        {canDelete && <BulkBar count={selection.selected.size} noun="customer" busy={deleteCustomers.isPending} onDelete={() => void removeSelected()} onClear={selection.clear} />}

        <div className="overflow-x-auto">
          <table className="w-full min-w-225 border-collapse text-left text-[12px]">
            <thead>
              <tr className="list-head bg-gradient-to-r from-[#1f3d17] via-[#2a5a17] to-[#2f6b0f] text-[10.5px] font-bold uppercase tracking-wider text-white">
                {canDelete && (
                  <th className="w-9 px-3 py-2.5">
                    <RowCheck checked={selection.all} indeterminate={selection.some} onChange={selection.toggleAll} label="Select all customers on this page" />
                  </th>
                )}
                <th className="w-10 px-3 py-2.5">#</th>
                <th className="px-3 py-2.5">Customer</th>
                <th className="px-3 py-2.5">Mobile</th>
                <th className="px-3 py-2.5">City</th>
                <th className="px-3 py-2.5">Source</th>
                <th className="px-3 py-2.5">Call From</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">Technician</th>
                <th className="sticky right-0 bg-[#2f6b0f] px-3 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className={`transition-opacity ${isFetching && !isLoading ? 'opacity-60' : ''}`}>
              {items.length === 0 ? (
                <tr>
                  <td colSpan={columns} className="py-12 text-center text-[12px] text-[#6c7587]">
                    {isLoading ? 'Loading customers…' : isError ? 'Could not load customers — please refresh.' : q || hasRange || status || website || channel ? 'No customer matches these filters.' : 'No customers yet.'}
                  </td>
                </tr>
              ) : (
                items.map((c, i) => {
                  const href = customerProfilePath(c.customerCode);
                  const picked = selection.selected.has(c.customerCode);
                  const moves = canEdit ? customerStatusMoves(c) : [];
                  const enquiry = enquiryOnly(c);
                  const newCall = `/dashboard/registrations/new?customer=${encodeURIComponent(c.customerCode)}`;
                  return (
                    <tr
                      key={c._id}
                      onClick={() => router.push(href)}
                      className={`group cursor-pointer border-b border-[#f1f3f5] transition-colors hover:bg-[#f6faf3] ${picked ? 'bg-red-50/60' : ''}`}
                    >
                      {canDelete && (
                        <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                          <RowCheck checked={picked} onChange={() => selection.toggle(c.customerCode)} label={`Select ${c.name}`} />
                        </td>
                      )}
                      <td className="px-3 py-2 font-semibold text-slate-400">{start + i + 1}</td>
                      <td className="max-w-48 px-3 py-2">
                        <Link href={href} onClick={(e) => e.stopPropagation()} className="block truncate font-bold capitalize text-[#1e3a5f] hover:underline" title={c.name}>{c.name}</Link>
                        <span className="font-mono text-[10px] font-bold text-[#166534]">{c.customerCode}</span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2">
                        <a href={`tel:+91${c.phone}`} onClick={(e) => e.stopPropagation()} className="inline-flex items-center gap-1 font-semibold text-[#0f172a] hover:text-[#0e7490] hover:underline">
                          <Phone className="h-3 w-3 text-[#0e7490]" /> {c.phone}
                        </a>
                      </td>
                      <td className="max-w-32 truncate px-3 py-2 font-medium text-[#0f172a]" title={c.city}>{c.city || <span className="text-slate-300">—</span>}</td>
                      {/* Website, Mobile App or Office */}
                      <td className="whitespace-nowrap px-3 py-2">
                        {c.source ? (() => {
                          const channel = SOURCE_CHANNEL[c.source.kind];
                          return (
                            <span className={`inline-flex items-center gap-1 text-[11.5px] font-bold ${channel.color}`}>
                              <channel.icon className="h-3.5 w-3.5" /> {channel.label}
                            </span>
                          );
                        })() : <span className="text-slate-300">—</span>}
                      </td>
                      {/* Where their latest booking / enquiry came from; who added it and when on hover */}
                      <td className="max-w-52 px-3 py-2">
                        {c.source ? (
                          <span
                            title={[c.source.label, c.source.detail, c.source.ref, c.source.by ?? 'Online', `${formatDate(c.source.at)} ${formatTime(c.source.at)}`].filter(Boolean).join(' · ')}
                            className={`inline-block max-w-full truncate align-middle text-[11.5px] font-bold ${SOURCE_STYLE[c.source.kind]}`}
                          >
                            {cameFrom(c.source)}
                          </span>
                        ) : <span className="text-slate-300">—</span>}
                      </td>
                      {/* Where their newest booking / enquiry stands now (change it from Actions) */}
                      <td className="px-3 py-2">
                        <span
                          className={`inline-block whitespace-nowrap rounded-[4px] border px-2 py-0.5 text-[10.5px] font-bold ${statusPill(c.status)}`}
                          title={c.latestJob ? `Job ${c.latestJob.number}` : c.latestCall ? `Call ${c.latestCall.registrationNo}` : 'Only enquiries so far'}
                        >
                          {finalStatus(c)}
                        </span>
                      </td>
                      <td className="max-w-36 px-3 py-2">{enquiry ? <span className="text-slate-300">—</span> : <LatestTechnician row={c.request} />}</td>
                      <td className={`sticky right-0 px-3 py-2 shadow-[-6px_0_8px_-6px_rgba(35,61,77,0.15)] group-hover:bg-[#f6faf3] ${picked ? 'bg-red-50' : 'bg-white'}`}>
                        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                          {enquiry && canCreate && c.status === 'ENQUIRY_OPEN' && (
                            // An enquiry gets a technician once it is a call: make the call, then Assign opens
                            <Link href={`${newCall}&then=assign`} title="Assign technician — makes a new call first" aria-label={`Assign technician: ${c.name}`} className={ASSIGN_BUTTON}>
                              <AssignLabel />
                            </Link>
                          )}
                          <LatestRequestButtons row={c.request} iconOnly onOpen={(row, view) => setTarget({ key: row.key, view, row })} />
                          {moves.length > 0 && (
                            <button
                              type="button"
                              title="Change status (with a note)"
                              aria-label={`Change status: ${c.name}`}
                              disabled={setStatus.isPending}
                              onClick={() => void pickStatus(c, moves)}
                              className={`${ICON_BUTTON} border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 disabled:opacity-50`}
                            >
                              <ArrowRightLeft className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <Link href={href} title="View profile" aria-label={`View profile: ${c.name}`} className={`${ICON_BUTTON} border-blue-300 bg-blue-50 text-blue-600 hover:bg-blue-100`}>
                            <Eye className="h-3.5 w-3.5" />
                          </Link>
                          {canDelete && (
                            <button type="button" title="Delete customer" aria-label={`Delete ${c.name}`} onClick={() => void remove(c)} className={`${ICON_BUTTON} border-red-300 bg-red-50 text-red-600 hover:bg-red-100`}>
                              <Trash2 className="h-3.5 w-3.5" />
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
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e5e7eb] bg-[#f8fafc] px-4 py-2 text-[11.5px]">
            <span className="font-semibold text-slate-600">
              Showing <b className="text-slate-900">{start + 1}–{start + items.length}</b> of <b className="text-slate-900">{meta.total.toLocaleString('en-IN')}</b>
            </span>
            <div className="flex items-center gap-1">
              <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="flex h-7 w-7 items-center justify-center rounded-[6px] border border-[#d8dce2] bg-white disabled:opacity-40" aria-label="Previous page">
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              {pageNumbers.map((p, index) => (
                <span key={p} className="flex items-center gap-1">
                  {index > 0 && p - pageNumbers[index - 1] > 1 && <span className="px-0.5 text-slate-400">…</span>}
                  <button
                    type="button"
                    onClick={() => setPage(p)}
                    className={`flex h-7 min-w-7 items-center justify-center rounded-[6px] border px-2 text-[11.5px] font-bold ${p === page ? 'border-[#233D4D] bg-[#233D4D] text-white' : 'border-[#d8dce2] bg-white text-[#334155] hover:bg-slate-50'}`}
                  >
                    {p}
                  </button>
                </span>
              ))}
              <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="flex h-7 w-7 items-center justify-center rounded-[6px] border border-[#d8dce2] bg-white disabled:opacity-40" aria-label="Next page">
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
      <RequestSheet target={target} onClose={() => setTarget(null)} showHistory={false} />
    </PageShell>
  );
}

// Customer Section → All Customer List. The old "All Requests" address
// (?view=requests) is now All Bookings.
function AllCustomers() {
  const params = useSearchParams();
  const router = useRouter();
  const requests = params.get('view') === 'requests';
  useEffect(() => {
    if (!requests) return;
    const next = new URLSearchParams(params.toString());
    next.delete('view');
    const query = next.toString();
    router.replace(query ? `/dashboard/bookings?${query}` : '/dashboard/bookings');
  }, [requests, params, router]);
  return requests ? null : <CustomersView />;
}

export default function AllCustomersPage() {
  return (
    <Suspense fallback={null}>
      <AllCustomers />
    </Suspense>
  );
}
