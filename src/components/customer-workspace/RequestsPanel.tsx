'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowRight, Ban, CalendarCheck2, CalendarClock, CalendarDays, ChevronLeft, ChevronRight, CircleCheckBig, ClipboardList, Eye, FileSpreadsheet, Globe, Headset,
  ArrowRightLeft, Hourglass, IndianRupee, Loader2, Phone, PhoneCall, RotateCcw, Search, Smartphone, Timer, Trash2, UserRoundX, X, type LucideIcon,
} from 'lucide-react';
import Swal from 'sweetalert2';
import { toast } from 'sonner';

import { durationText, useNow } from '@/components/dispatch/AutoAssignLine';
import { BulkBar, RowCheck, useRowSelection } from '@/components/ui/RowSelection';
import { usePermission } from '@/lib/hooks/useAuth';
import { CUSTOMER_WEBSITES, customerProfilePath, useDebouncedValue } from '@/lib/hooks/useCustomerProfiles';
import {
  bookingPath, CALL_STAGES, fetchAllRequests, stageLabel, useDeleteBookings, useRequestCounts, useRequestOrigins, useRequests, useSaveWorkspaceSettings, useWorkspaceSettings,
  type CallStage, type RequestBrand, type RequestChannel, type RequestFilters, type RequestRow, type RequestView,
} from '@/lib/hooks/useCustomerWorkspace';
import { useIsSuperAdmin, useOnboardingOptions } from '@/lib/hooks/useSkills';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import { downloadExcel, excelDate, excelPhone } from '@/lib/excel';
import { formatDate } from '@/lib/registrations/format';
import { tintVars } from '@/lib/tintCard';
import { ChannelFilter } from './ChannelFilter';
import { LatestRequestButtons, LatestTechnician } from './LatestRequest';
import { RequestSheet, statusView, type SheetTarget } from './RequestSheet';
import { placeText, statusWords, visitDay } from './requestText';

const PAGE_SIZE = 20;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const ICON_BUTTON = 'flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-[7px] border shadow-xs transition-all hover:scale-105 active:scale-95';

// The quick filters as cards, in All Customer List's style. Clicking one shows only those bookings.
const CARDS: { view: RequestView | 'ALL'; title: string; icon: LucideIcon; tint: string; num: string; ring: string }[] = [
  { view: 'ALL', title: 'TOTAL BOOKINGS', icon: CalendarCheck2, tint: '#e2e8f0', num: '#334155', ring: 'text-slate-600 ring-slate-200' },
  { view: 'UNASSIGNED', title: 'NOT ASSIGNED', icon: UserRoundX, tint: '#fecaca', num: '#b91c1c', ring: 'text-red-600 ring-red-200' },
  { view: 'TODAY', title: 'TODAY', icon: CalendarClock, tint: '#bae6fd', num: '#0369a1', ring: 'text-sky-600 ring-sky-200' },
  { view: 'IN_PROGRESS', title: 'IN PROGRESS', icon: Timer, tint: '#fed7aa', num: '#c2410c', ring: 'text-orange-600 ring-orange-200' },
  { view: 'COMPLETED', title: 'COMPLETED', icon: CircleCheckBig, tint: '#bbf7d0', num: '#15803d', ring: 'text-green-700 ring-green-200' },
  { view: 'PAYMENT_DUE', title: 'PAYMENT DUE', icon: IndianRupee, tint: '#fde68a', num: '#b45309', ring: 'text-amber-600 ring-amber-200' },
  { view: 'CANCELLATION_REQUESTS', title: 'WANTS TO CANCEL', icon: Ban, tint: '#fecdd3', num: '#be123c', ring: 'text-rose-600 ring-rose-200' },
  { view: 'REOPEN_REQUESTS', title: 'WANTS REVISIT', icon: RotateCcw, tint: '#ddd6fe', num: '#6d28d9', ring: 'text-violet-600 ring-violet-200' },
  { view: 'HAPPY_CALLS_DUE', title: 'HAPPY CALL DUE', icon: PhoneCall, tint: '#c7d2fe', num: '#4338ca', ring: 'text-indigo-600 ring-indigo-200' },
];
const VIEW_LABEL: Record<RequestView | 'ALL', string> = {
  ALL: 'All', UNASSIGNED: 'Not assigned', TODAY: 'Today', IN_PROGRESS: 'In progress', COMPLETED: 'Completed', PAYMENT_DUE: 'Payment due',
  CANCELLATION_REQUESTS: 'Wants to cancel', REOPEN_REQUESTS: 'Wants another visit', HAPPY_CALLS_DUE: 'Happy call due',
};

// "Call From" — a channel, apart from the brand tabs (as in All Customer List).
const CHANNELS: { value: RequestChannel; label: string; icon: LucideIcon }[] = [
  { value: 'WEBSITE', label: 'Website', icon: Globe },
  { value: 'MOBILE_APP', label: 'Mobile App', icon: Smartphone },
  { value: 'CRM', label: 'Office', icon: Headset },
];

// Call From: coloured words, no background (as in All Customer List).
const SOURCE_STYLE: Record<RequestRow['source'], string> = {
  WEBSITE: 'text-[#0e7490]',
  MOBILE_APP: 'text-[#a21caf]',
  CRM: 'text-[#c2410c]',
  REOPEN: 'text-[#be185d]',
};
const sourceText = (row: RequestRow) => (row.source === 'CRM' ? 'Office' : row.sourceLabel);

// Status pill: brand green, red only for a cancelled booking (as in All Customer List).
const GREEN_PILL = 'border-[#a5d6a7] bg-[#e8f5e9] text-[#23714a]';
const RED_PILL = 'border-red-300 bg-red-50 text-red-700';
const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
const oneOf = <T extends string>(value: string | null, all: readonly T[]) => all.find((v) => v === value);

function AutoTime({ at }: { at: string }) {
  const wait = new Date(at).getTime() - useNow();
  return <span className="mt-0.5 flex items-center gap-1 whitespace-nowrap text-[9.5px] font-semibold text-[#1d4ed8]"><Hourglass className="h-3 w-3 shrink-0" />{wait <= 0 ? 'Auto-assign soon' : `Auto-assign in ${durationText(wait)}`}</span>;
}

/**
 * Customer Section → All Bookings: every booking from the websites (CityCalls,
 * HiGlow, ClapPro), the app and the office, one per line, in All Customer
 * List's look — cards for the quick filters, brand tabs and "Call From" on the
 * title bar, tick boxes, and Assign / Reassign / Track as icons. Filters live
 * in the address bar, so Back and a refresh keep them.
 */
export function RequestsPanel() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const categories = useOnboardingOptions().data?.businessCategories ?? [];
  const canDelete = useIsSuperAdmin();
  const remove = useDeleteBookings();
  const day = (name: string) => { const value = params.get(name) ?? ''; return DAY.test(value) ? value : ''; };

  const [text, setText] = useState(params.get('q') ?? '');
  const [view, setView] = useState<RequestView | 'ALL'>(oneOf(params.get('show'), CARDS.map((c) => c.view)) ?? 'ALL');
  const [brand, setBrand] = useState<RequestBrand | ''>(oneOf(params.get('brand'), CUSTOMER_WEBSITES.map((w) => w.value)) ?? '');
  const [channel, setChannel] = useState<RequestChannel | ''>(oneOf(params.get('source'), CHANNELS.map((c) => c.value)) ?? '');
  const [stage, setStage] = useState<CallStage | ''>(oneOf(params.get('stage'), CALL_STAGES.map((s) => s.value)) ?? '');
  const [category, setCategory] = useState(params.get('category') ?? '');
  const [from, setFrom] = useState(day('from'));
  const [to, setTo] = useState(day('to'));
  const [page, setPage] = useState(Math.max(1, Number(params.get('page')) || 1));
  // A new call made to be assigned straight away: its Assign opens.
  const [target, setTarget] = useState<SheetTarget | null>(() => { const key = params.get('assign'); return key ? { key, view: 'ASSIGN' } : null; });
  const [downloading, setDownloading] = useState(false);
  const q = useDebouncedValue(text.trim(), 350);
  const rangeValid = !from || !to || from <= to;

  useEffect(() => {
    const next = new URLSearchParams();
    const put = (name: string, value: string) => { if (value) next.set(name, value); };
    put('q', q); put('show', view === 'ALL' ? '' : view); put('brand', brand); put('source', channel); put('stage', stage); put('category', category); put('from', from); put('to', to);
    if (page > 1) next.set('page', String(page));
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [q, view, brand, channel, stage, category, from, to, page, pathname, router]);

  /** Every filter starts again at page 1. */
  const change = <T,>(set: (value: T) => void) => (value: T) => { set(value); setPage(1); };
  const base: Omit<RequestFilters, 'view'> = {
    ...(q ? { q } : {}), ...(brand ? { brand } : {}), ...(channel ? { source: channel } : {}), ...(stage ? { stage } : {}), ...(category ? { businessCategory: category } : {}),
    ...(rangeValid && from ? { from } : {}), ...(rangeValid && to ? { to } : {}),
  };
  const filters: RequestFilters = { ...base, ...(view !== 'ALL' ? { view } : {}) };
  const counts = useRequestCounts(base).data;
  const origins = useRequestOrigins(base).data;
  const list = useRequests({ ...filters, page, limit: PAGE_SIZE });
  const rows = list.data?.items ?? [];
  const meta = list.data?.meta;
  const totalPages = meta?.totalPages ?? 1;
  const start = (page - 1) * PAGE_SIZE;
  const selection = useRowSelection(rows.map((r) => r.key));
  const columns = canDelete ? 11 : 10;
  const filtered = !!(q || brand || channel || stage || category || from || to || view !== 'ALL');
  const categoryLabel = (key?: string | null) => (key ? categories.find((c) => c.key === key)?.label : undefined);
  const brandLabel = CUSTOMER_WEBSITES.find((w) => w.value === brand)?.label;
  const channelLabel = CHANNELS.find((c) => c.value === channel)?.label;
  const count = (n?: number) => (n === undefined ? '' : ` ${n.toLocaleString('en-IN')}`);
  const clear = () => { setStage(''); setCategory(''); setFrom(''); setTo(''); setText(''); setPage(1); };
  const pageNumbers = Array.from({ length: totalPages }, (_, i) => i + 1).filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 2);

  const confirmDelete = async (picked: RequestRow[]) => {
    const ok = await Swal.fire({
      title: `Delete ${picked.length} booking${picked.length === 1 ? '' : 's'}?`,
      html: `<p class="text-[13px] text-gray-600">${picked.slice(0, 6).map((r) => `<b>${r.number}</b> · ${escapeHtml(r.customer.name)}`).join('<br>')}${picked.length > 6 ? `<br>…and ${picked.length - 6} more` : ''}</p><p class="mt-2 text-[12px] text-gray-500">A job that has a payment, invoice or estimate is kept. This cannot be undone.</p>`,
      icon: 'warning', showCancelButton: true, confirmButtonText: 'Yes, delete', confirmButtonColor: '#dc2626', cancelButtonColor: '#6B7280',
    });
    if (!ok.isConfirmed) return;
    try {
      const result = await remove.mutateAsync(picked.map((r) => r.key));
      selection.clear();
      const kept = result.keptWithMoney ? `${result.keptWithMoney} kept (payment, invoice or estimate).` : undefined;
      void Swal.fire({ icon: result.deleted ? 'success' : 'info', title: `${result.deleted} deleted`, text: kept, confirmButtonColor: '#3e8914' });
    } catch (error) {
      void Swal.fire({ icon: 'error', title: 'Could not delete', text: apiErrorMessage(error, 'Please try again.'), confirmButtonColor: '#3e8914' });
    }
  };

  const download = async () => {
    setDownloading(true);
    try {
      const { rows: all, total } = await fetchAllRequests(filters);
      await downloadExcel({
        fileName: `citycalls_bookings_${new Date().toISOString().slice(0, 10)}.xlsx`,
        title: 'All Bookings',
        subtitle: [brandLabel, channelLabel, view !== 'ALL' ? VIEW_LABEL[view] : '', stageLabel(stage) ?? '', categoryLabel(category), q ? `“${q}”` : '', total > all.length ? `first ${all.length} of ${total}` : '']
          .filter(Boolean).join(' · ') || undefined,
        rows: all,
        columns: [
          { header: 'S.No', value: (_r, i) => i + 1, align: 'center' },
          { header: 'Booking No', value: (r) => r.number },
          { header: 'Booked On', value: (r) => excelDate(r.createdAt), format: 'dd mmm yyyy, hh:mm AM/PM' },
          { header: 'Customer', value: (r) => r.customer.name },
          { header: 'CC ID', value: (r) => r.customer.code ?? '' },
          { header: 'Mobile', value: (r) => excelPhone(r.customer.phone) },
          { header: 'City', value: (r) => r.address.city ?? '' },
          { header: 'Call From', value: (r) => sourceText(r) },
          { header: 'Service', value: (r) => r.service ?? 'Not chosen' },
          { header: 'Business', value: (r) => categoryLabel(r.businessCategory) ?? '' },
          { header: 'Visit Day', value: (r) => (r.scheduled.date ? visitDay(r.scheduled.date) : '') },
          { header: 'Time Slot', value: (r) => r.scheduled.slot ?? '' },
          { header: 'Status', value: (r) => stageLabel(r.stage) ?? statusWords(r) },
          { header: 'Status Detail', value: (r) => statusWords(r) },
          { header: 'Technician', value: (r) => r.assignee?.technician?.name ?? r.assignee?.name ?? (r.statusGroup === 'UNASSIGNED' ? 'Not assigned' : '') },
          { header: 'Address', value: (r) => placeText(r), wrap: true, width: 40 },
        ],
      });
    } catch (error) {
      void Swal.fire({ icon: 'error', title: 'Download failed', text: apiErrorMessage(error, 'Please try again.'), confirmButtonColor: '#3e8914' });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <>
      <AutoConvert />

      <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5 2xl:grid-cols-9">
        {CARDS.map((card) => {
          const Icon = card.icon;
          const value = counts?.[card.view];
          const selected = view === card.view;
          return (
            <button
              key={card.view}
              type="button"
              onClick={() => change(setView)(card.view)}
              aria-pressed={selected}
              className="tint-card flex items-center gap-2 overflow-hidden rounded-[10px] border px-2.5 py-2 text-left transition-all hover:-translate-y-px"
              style={{
                ...tintVars(card.tint, card.num),
                background: `linear-gradient(135deg, #ffffff 0%, #ffffff 42%, ${card.tint} 100%)`,
                borderColor: selected ? card.num : card.tint,
                boxShadow: selected ? `0 0 0 1px ${card.num}, 0 6px 14px -8px ${card.num}` : 'rgba(0, 0, 0, 0.02) 0px 1px 3px 0px, rgba(27, 31, 35, 0.15) 0px 0px 0px 1px',
              }}
            >
              <div className={`grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white/80 shadow-xs ring-1 ${card.ring}`}>
                <Icon className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 min-h-6 text-[10px] font-semibold leading-tight tracking-[0.01em] text-slate-900" title={card.title}>{card.title}</p>
                <div className="mt-0.5 flex items-end justify-between gap-1">
                  <span className="tint-num text-[18px] font-semibold leading-none tracking-[-0.04em]" style={{ color: card.num }}>
                    {value !== undefined ? value.toLocaleString('en-IN') : '—'}
                  </span>
                  <span className="flex shrink-0 items-center gap-0.5 text-[10px] font-semibold text-[#293957]">
                    <span className="hidden min-[1800px]:inline">{selected ? 'Showing' : 'View'}</span> <ArrowRight className="h-2.5 w-2.5" />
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
                <ClipboardList className="h-4 w-4 text-[#88be1e]" /> {[brandLabel, channelLabel].filter(Boolean).join(' · ') || 'All'} Bookings
                {view !== 'ALL' && (
                  <span className="flex items-center gap-1 rounded-[3px] bg-white/15 px-1.5 py-px text-[10px] font-bold text-white">
                    {VIEW_LABEL[view]}
                    <button type="button" onClick={() => change(setView)('ALL')} aria-label="Show all bookings" className="rounded-full hover:bg-white/20"><X className="h-3 w-3" /></button>
                  </span>
                )}
                {list.isFetching && <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" />}
              </h2>
              <p className="text-[10px] leading-tight text-slate-300">
                {meta ? `${meta.total.toLocaleString('en-IN')} booking${meta.total === 1 ? '' : 's'}${q ? ` matching “${q}”` : ''}${(from || to) && rangeValid ? ` · booked ${from ? formatDate(from) : '…'} – ${to ? formatDate(to) : '…'}` : ''}` : 'Loading…'}
              </p>
            </div>
            <div role="group" aria-label="Brand" className="flex h-7 items-center rounded-[4px] border border-white/15 bg-black/20 p-0.5">
              {[{ value: '' as const, label: 'All' }, ...CUSTOMER_WEBSITES].map((w) => (
                <button
                  key={w.value || 'all'}
                  type="button"
                  onClick={() => change(setBrand)(w.value)}
                  aria-pressed={brand === w.value}
                  className={`h-full rounded-[3px] px-3 text-[11px] font-bold transition-colors ${brand === w.value ? 'bg-[#88be1e] text-[#13240a] shadow-sm' : 'text-slate-200 hover:bg-white/10 hover:text-white'}`}
                >
                  {w.label}<span className="ml-1 text-[10px] opacity-60">{count(origins?.brands[w.value || 'ALL'])}</span>
                </button>
              ))}
            </div>
          </div>
          {/* Call From: website, app or office */}
          <ChannelFilter value={channel} onChange={change(setChannel)} counts={origins?.channels} />
        </div>

        {/* Filters */}
        <div className="list-filters flex flex-wrap items-center gap-2 border-b border-black/30 bg-[#2d333b] px-4 pb-2.5 pt-1.5">
          <select
            value={stage}
            onChange={(e) => change(setStage)(e.target.value as CallStage | '')}
            className="h-8 rounded-[4px] border border-gray-300 bg-white px-2 text-[11.5px] font-semibold text-gray-800 outline-none focus:border-[#3e8914]"
            aria-label="Status"
          >
            <option value="">All statuses</option>
            {CALL_STAGES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
          <select
            value={category}
            onChange={(e) => change(setCategory)(e.target.value)}
            className="h-8 max-w-48 rounded-[4px] border border-gray-300 bg-white px-2 text-[11.5px] font-semibold text-gray-800 outline-none focus:border-[#3e8914]"
            aria-label="Business"
          >
            <option value="">All services</option>
            {categories.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
          </select>
          <div className={`flex h-8 items-center gap-1 rounded-[4px] border bg-white px-2 ${rangeValid ? 'border-gray-300' : 'border-red-400'}`} title={rangeValid ? 'Booked on' : 'From date must be before the To date'}>
            <CalendarDays className="h-3.5 w-3.5 shrink-0 text-[#3e8914]" />
            <span className="text-[11px] font-semibold text-gray-700">Booked</span>
            <input type="date" value={from} max={to || undefined} onChange={(e) => change(setFrom)(e.target.value)} aria-label="Booked from" className="w-27 bg-transparent text-[11px] font-semibold text-gray-800 outline-none" />
            <span className="text-[10px] font-bold text-gray-400">to</span>
            <input type="date" value={to} min={from || undefined} onChange={(e) => change(setTo)(e.target.value)} aria-label="Booked to" className="w-27 bg-transparent text-[11px] font-semibold text-gray-800 outline-none" />
          </div>
          <div className="relative min-w-52 flex-1">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
            <input
              value={text}
              onChange={(e) => change(setText)(e.target.value.slice(0, 100))}
              placeholder="Search name, mobile, booking no, address…"
              className="h-8 w-full rounded-[4px] border border-gray-300 bg-white pl-8 pr-2 text-[12px] text-gray-800 outline-none focus:border-[#3e8914]"
            />
          </div>
          {(stage || category || from || to || text) && (
            <button type="button" onClick={clear} className="flex h-8 items-center gap-1 rounded-[4px] border border-gray-300 bg-white px-2.5 text-[11.5px] font-bold text-slate-600 hover:bg-slate-50">
              <X className="h-3.5 w-3.5" /> Clear
            </button>
          )}
          {/* Every booking matching the filters, not just this page */}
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

        {canDelete && <BulkBar count={selection.selected.size} noun="booking" busy={remove.isPending} onDelete={() => void confirmDelete(rows.filter((r) => selection.selected.has(r.key)))} onClear={selection.clear} />}

        <div className="overflow-x-auto">
          <table className="w-full min-w-240 border-collapse text-left text-[12px]">
            <thead>
              <tr className="list-head bg-gradient-to-r from-[#1f3d17] via-[#2a5a17] to-[#2f6b0f] text-[10.5px] font-bold uppercase tracking-wider text-white">
                {canDelete && (
                  <th className="w-9 px-2.5 py-2.5">
                    <RowCheck checked={selection.all} indeterminate={selection.some} onChange={selection.toggleAll} label="Select all bookings on this page" />
                  </th>
                )}
                <th className="w-8 px-2.5 py-2.5">#</th>
                <th className="px-2.5 py-2.5">Booking</th>
                <th className="px-2.5 py-2.5">Customer</th>
                <th className="px-2.5 py-2.5">City</th>
                <th className="px-2.5 py-2.5">Call From</th>
                <th className="px-2.5 py-2.5">Service</th>
                <th className="px-2.5 py-2.5">Visit</th>
                <th className="px-2.5 py-2.5">Status</th>
                <th className="px-2.5 py-2.5">Technician</th>
                <th className="sticky right-0 bg-[#2f6b0f] px-2.5 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className={`transition-opacity ${list.isPlaceholderData ? 'opacity-60' : ''}`}>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={columns} className="py-12 text-center text-[12px] text-[#6c7587]">
                    {list.isLoading ? 'Loading bookings…' : list.isError ? apiErrorMessage(list.error, 'Could not load bookings — please refresh.') : filtered ? 'No booking matches these filters.' : 'No bookings yet.'}
                  </td>
                </tr>
              ) : (
                rows.map((row, i) => {
                  const href = bookingPath(row.key);
                  const picked = selection.selected.has(row.key);
                  const cancelled = row.statusGroup === 'CANCELLED';
                  const moveTo = statusView(row);
                  const business = categoryLabel(row.businessCategory);
                  return (
                    <tr
                      key={row.key}
                      onClick={() => router.push(href)}
                      className={`group cursor-pointer border-b border-[#f1f3f5] transition-colors hover:bg-[#f6faf3] ${picked ? 'bg-red-50/60' : ''}`}
                    >
                      {canDelete && (
                        <td className="px-2.5 py-2" onClick={(e) => e.stopPropagation()}>
                          <RowCheck checked={picked} onChange={() => selection.toggle(row.key)} label={`Select ${row.number}`} />
                        </td>
                      )}
                      <td className="px-2.5 py-2 font-semibold text-slate-400">{start + i + 1}</td>
                      <td className="whitespace-nowrap px-2.5 py-2">
                        <Link href={href} onClick={(e) => e.stopPropagation()} className="font-mono text-[10.5px] font-bold text-[#3e8914] hover:underline">{row.number}</Link>
                        <span className="block text-[10px] font-medium text-slate-900">{formatDate(row.createdAt)}</span>
                      </td>
                      {/* Name (their profile) and mobile (tap to call) */}
                      <td className="max-w-40 px-2.5 py-2">
                        {row.customer.code ? (
                          <Link href={customerProfilePath(row.customer.code)} onClick={(e) => e.stopPropagation()} className="block truncate font-bold capitalize text-[#4B1426] hover:underline" title={`${row.customer.name} · ${row.customer.code}`}>{row.customer.name}</Link>
                        ) : (
                          <span className="block truncate font-bold capitalize text-[#4B1426]" title={row.customer.name}>{row.customer.name}</span>
                        )}
                        <a href={`tel:+91${row.customer.phone}`} onClick={(e) => e.stopPropagation()} className="inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-semibold text-slate-700 hover:text-[#3e8914] hover:underline">
                          <Phone className="h-3 w-3 text-[#3e8914]" /> {row.customer.phone}
                        </a>
                      </td>
                      <td className="max-w-28 truncate px-2.5 py-2 font-medium text-[#0f172a]" title={placeText(row)}>{row.address.city || <span className="text-slate-300">—</span>}</td>
                      <td className="px-2.5 py-2">
                        <span className={`inline-block whitespace-nowrap text-[11.5px] font-bold ${SOURCE_STYLE[row.source]}`}>{sourceText(row)}</span>
                      </td>
                      <td className="max-w-40 px-2.5 py-2 leading-tight">
                        <span className="block truncate font-semibold text-slate-800" title={row.service}>{row.service ?? <span className="text-slate-400">Not chosen</span>}</span>
                        {business && <span className="block truncate text-[10px] text-slate-500">{business}</span>}
                      </td>
                      <td className="whitespace-nowrap px-2.5 py-2 leading-tight text-slate-700">
                        {visitDay(row.scheduled.date)}
                        <span className="block text-[10px] text-slate-500">{row.scheduled.slot}</span>
                        {row.scheduled.toConfirm && <span className="block text-[10px] font-bold text-[#b45309]">Time to be agreed</span>}
                      </td>
                      <td className="max-w-36 px-2.5 py-2">
                        {/* New / Open / Pending / Part Pending / Reopen / Closed / Cancelled; the exact step on hover */}
                        <span title={statusWords(row)} className={`inline-block rounded-[4px] border px-2 py-0.5 text-[10.5px] font-bold leading-tight ${cancelled ? RED_PILL : GREEN_PILL}`}>{stageLabel(row.stage) ?? statusWords(row)}</span>
                        {row.cancellationRequest && <span className="mt-0.5 block text-[10px] font-bold text-rose-600">Wants to cancel</span>}
                        {row.reopenRequest && <span className="mt-0.5 block text-[10px] font-bold text-violet-600">Wants another visit</span>}
                        {row.quitRequest && <span className="mt-0.5 block text-[10px] font-bold text-amber-700">Technician gives it back</span>}
                      </td>
                      <td className="max-w-32 px-2.5 py-2">
                        <LatestTechnician row={row} />
                        {row.statusGroup === 'UNASSIGNED' && row.autoAssignAt && <AutoTime at={row.autoAssignAt} />}
                      </td>
                      <td className={`sticky right-0 px-2.5 py-2 shadow-[-6px_0_8px_-6px_rgba(35,61,77,0.15)] group-hover:bg-[#f6faf3] ${picked ? 'bg-red-50' : 'bg-white'}`}>
                        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <LatestRequestButtons row={row} iconOnly onOpen={(r, v) => setTarget({ key: r.key, view: v, row: r })} />
                          {/* Calls: Open / Pending / Part Pending / Close / Cancel with a note; jobs: a step, reopen or cancel */}
                          {moveTo && (
                            <button type="button" title="Change status" aria-label={`Change status: ${row.number}`} onClick={() => setTarget({ key: row.key, view: moveTo, row })} className={`${ICON_BUTTON} border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100`}>
                              <ArrowRightLeft className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <Link href={href} title="View booking" aria-label={`View ${row.number}, ${row.customer.name}`} className={`${ICON_BUTTON} border-blue-300 bg-blue-50 text-blue-600 hover:bg-blue-100`}>
                            <Eye className="h-3.5 w-3.5" />
                          </Link>
                          {canDelete && (
                            <button type="button" title="Delete booking" aria-label={`Delete ${row.number}`} onClick={() => void confirmDelete([row])} className={`${ICON_BUTTON} border-red-300 bg-red-50 text-red-600 hover:bg-red-100`}>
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
              Showing <b className="text-slate-900">{start + 1}–{start + rows.length}</b> of <b className="text-slate-900">{meta.total.toLocaleString('en-IN')}</b>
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
      <RequestSheet target={target} onClose={() => setTarget(null)} showHistory />
    </>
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
    <label className="mb-3 flex w-fit cursor-pointer items-start gap-2 text-xs text-[#334155]">
      <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#3e8914]" checked={data.autoConvert} disabled={save.isPending} onChange={toggle} />
      <span><b>Make jobs from website bookings by themselves</b><span className="block text-gray-500">When the service is clear, a new booking becomes a job right away. Otherwise it waits here for Assign.</span></span>
    </label>
  );
}
