'use client';

import { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertTriangle, ChevronLeft, ChevronRight, ClipboardList, Eye, LayoutGrid, Phone, Plus, Search, Trash2 } from 'lucide-react';
import Swal from 'sweetalert2';

import { PageShell } from '@/components/registrations/shared/PageShell';
import { formatDate, formatTime } from '@/lib/registrations/format';
import { AllCustomersLink, PageNote } from '@/components/customer-workspace/PageNote';
import { useIsSuperAdmin } from '@/lib/hooks/useSkills';
import { useServiceRequests, stageForStatus, useDeleteServiceRequest, SERVICE_REQUEST_STAGE_NAMES, type ServiceRequest } from '@/lib/hooks/useServiceRequests';
import { statusText } from '@/components/service-requests/statusStyle';
import { CloseOldJobsPanel } from '@/components/service-requests/CloseOldJobsPanel';
import { QuitRequestsStrip } from '@/components/service-requests/QuitRequestsStrip';

const PAGE_SIZE = 10;
// Same buttons, filters and pills as All Customer List / All Bookings.
const ICON_BUTTON = 'flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-[7px] border shadow-xs transition-all hover:scale-105 active:scale-95';
const FILTER = 'h-8 rounded-[4px] border border-gray-300 bg-white px-2 text-[11.5px] font-semibold text-gray-800 outline-none focus:border-[#3e8914]';
const GREEN_PILL = 'border-[#a5d6a7] bg-[#e8f5e9] text-[#23714a]';
const RED_PILL = 'border-red-300 bg-red-50 text-red-700';

const PRIORITY_STYLE: Record<string, string> = {
  URGENT: 'text-[#b91c1c]',
  HIGH: 'text-[#c2410c]',
  NORMAL: 'text-[#0e7490]',
  LOW: 'text-[#4d7c0f]',
};

export default function ServiceRequestsPage() {
  return (
    <Suspense>
      <ServiceRequestsPageContent />
    </Suspense>
  );
}

function ServiceRequestsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const vertical = searchParams.get('vertical') ?? undefined;
  const { data: tickets = [], isLoading, isError } = useServiceRequests({ vertical });
  const deleteServiceRequest = useDeleteServiceRequest();
  const canDelete = useIsSuperAdmin();
  const [escalatedOnly, setEscalatedOnly] = useState(false);
  const [stage, setStage] = useState('');
  const [priority, setPriority] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const escalatedCount = useMemo(() => tickets.filter((t) => t.isEscalated).length, [tickets]);
  const priorities = useMemo(() => [...new Set(tickets.map((t) => t.priority))].sort(), [tickets]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter(
      (t) =>
        (!escalatedOnly || t.isEscalated) &&
        (!priority || t.priority === priority) &&
        (!stage || (stage === 'CANCELLED' ? t.status === 'CANCELLED' : t.status !== 'CANCELLED' && stageForStatus(t.status) === stage)) &&
        (!q || [t.number, t.customer?.name, t.customer?.mobile, t.assignee?.name, t.service?.name, t.status].some((v) => v?.toLowerCase().includes(q)))
    );
  }, [tickets, escalatedOnly, priority, stage, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * PAGE_SIZE;
  const rows = filtered.slice(start, start + PAGE_SIZE);
  // 1 … 4 5 [6] 7 8 … 20
  const pageNumbers = Array.from({ length: totalPages }, (_, i) => i + 1).filter((p) => p === 1 || p === totalPages || Math.abs(p - safePage) <= 2);
  const open = (t: ServiceRequest) => router.push(`/dashboard/service-requests/${t._id}`);

  const remove = async (t: ServiceRequest) => {
    const result = await Swal.fire({
      title: 'Delete this request?',
      html: `<b>${t.number}</b> — ${(t.customer?.name ?? 'Unknown').replace(/</g, '&lt;')} will be deleted.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      cancelButtonColor: '#6B7280',
      confirmButtonText: 'Yes, delete it!',
    });
    if (!result.isConfirmed) return;
    try {
      await deleteServiceRequest.mutateAsync(t._id);
      void Swal.fire({ icon: 'success', title: 'Deleted!', timer: 1300, showConfirmButton: false });
    } catch {
      void Swal.fire({ icon: 'error', title: 'Could not delete the request', confirmButtonColor: '#3e8914' });
    }
  };

  return (
    <PageShell
      title={vertical === 'BEAUTY' ? 'Beauty & Salon Requests' : 'Service Requests'}
      description="Manage and track customer tickets — open one to see its full details."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => { setEscalatedOnly((v) => !v); setPage(1); }}
            aria-pressed={escalatedOnly}
            className={`flex items-center gap-1.5 rounded-[6px] border px-3 py-2 text-xs font-bold transition-colors ${
              escalatedOnly ? 'border-red-600 bg-red-600 text-white' : 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            {escalatedOnly ? 'Showing Escalated' : `Escalated (${escalatedCount})`}
          </button>
          <Link href="/dashboard/dispatch" className="flex items-center gap-1.5 rounded-[6px] border border-[#233D4D]/25 bg-white px-3 py-2 text-xs font-bold text-[#233D4D] hover:bg-slate-50">
            <LayoutGrid className="h-3.5 w-3.5" /> Dispatch Board
          </Link>
          <Link
            href="/dashboard/service-requests/create"
            className="flex items-center gap-1.5 rounded-[6px] bg-[#4B1426] px-4 py-2 text-xs font-bold text-white shadow-[0_5px_12px_rgba(75,20,38,0.25)] hover:bg-[#3a0f1d]"
          >
            <Plus className="h-3.5 w-3.5" /> Create Request
          </Link>
        </div>
      }
    >
      <PageNote>Only jobs, with every detail. Website and phone calls, and assigning and tracking for all of them, are in <AllCustomersLink bookings />.</PageNote>
      <QuitRequestsStrip />

      {/* After the list loads (it reads the signed-in user, which the server doesn't know) */}
      {!isLoading && (
        <div className="mb-3 flex justify-end">
          <CloseOldJobsPanel tickets={tickets} />
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[4px] border border-[#dfe3e8] bg-white shadow-[0_1px_3px_rgba(15,23,42,0.06)]">
        {/* Title (same dark bar as All Customer List / All Bookings) */}
        <div className="list-top flex flex-wrap items-center justify-between gap-3 bg-[#2d333b] px-4 pb-1.5 pt-2.5">
          <div>
            <h2 className="flex items-center gap-1.5 text-[13px] font-bold text-white">
              <ClipboardList className="h-4 w-4 text-[#88be1e]" /> Tickets
              {escalatedOnly && <span className="rounded-[3px] bg-red-600 px-1.5 py-px text-[10px] font-bold text-white">Escalated</span>}
            </h2>
            <p className="text-[10px] leading-tight text-slate-300">
              {isLoading ? 'Loading…' : `Showing ${filtered.length.toLocaleString('en-IN')} of ${tickets.length.toLocaleString('en-IN')} requests`}
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="list-filters flex flex-wrap items-center gap-2 border-b border-black/30 bg-[#2d333b] px-4 pb-2.5 pt-1.5">
          <select value={stage} onChange={(e) => { setStage(e.target.value); setPage(1); }} className={FILTER} aria-label="Stage">
            <option value="">All Stages</option>
            {SERVICE_REQUEST_STAGE_NAMES.map((s) => <option key={s} value={s}>{s}</option>)}
            <option value="CANCELLED">Cancelled</option>
          </select>
          <select value={priority} onChange={(e) => { setPriority(e.target.value); setPage(1); }} className={FILTER} aria-label="Priority">
            <option value="">All Priorities</option>
            {priorities.map((p) => <option key={p} value={p}>{statusText(p)}</option>)}
          </select>
          <div className="relative min-w-52 flex-1">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
            <input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search SR ID, customer, mobile, service, assignee…"
              className="h-8 w-full rounded-[4px] border border-gray-300 bg-white pl-8 pr-2 text-[12px] text-gray-800 outline-none focus:border-[#3e8914]"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-225 border-collapse text-left text-[12px]">
            <thead>
              <tr className="list-head bg-gradient-to-r from-[#1f3d17] via-[#2a5a17] to-[#2f6b0f] text-[10.5px] font-bold uppercase tracking-wider text-white">
                <th className="w-10 px-3 py-2.5">#</th>
                <th className="px-3 py-2.5">SR ID</th>
                <th className="px-3 py-2.5">Customer</th>
                <th className="px-3 py-2.5">Service</th>
                <th className="px-3 py-2.5">Priority</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">Technician</th>
                <th className="px-3 py-2.5">Created On</th>
                <th className="sticky right-0 bg-[#2f6b0f] px-3 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-[12px] text-[#6c7587]">
                    {isLoading ? 'Loading service requests…' : isError ? 'Could not load service requests — please refresh.' : 'No service requests found.'}
                  </td>
                </tr>
              ) : (
                rows.map((t, i) => (
                  <tr key={t._id} onClick={() => open(t)} className="group cursor-pointer border-b border-[#f1f3f5] transition-colors hover:bg-[#f6faf3]">
                    <td className="px-3 py-2 font-semibold text-slate-400">{start + i + 1}</td>
                    <td className="whitespace-nowrap px-3 py-2">
                      <span className="inline-flex items-center gap-1 font-mono text-[10.5px] font-bold text-[#3e8914]">
                        {t.isEscalated && <AlertTriangle className="h-3.5 w-3.5 text-red-600" aria-label="SLA breached" />}
                        {t.number}
                      </span>
                    </td>
                    {/* Name and mobile (tap to call) */}
                    <td className="max-w-48 px-3 py-2">
                      <span className="block truncate font-bold capitalize text-[#4B1426]" title={t.customer?.name}>{t.customer?.name || 'Unknown'}</span>
                      {t.customer?.mobile && (
                        <a href={`tel:+91${t.customer.mobile}`} onClick={(e) => e.stopPropagation()} className="inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-semibold text-slate-700 hover:text-[#3e8914] hover:underline">
                          <Phone className="h-3 w-3 text-[#3e8914]" /> {t.customer.mobile}
                        </a>
                      )}
                    </td>
                    <td className="max-w-44 truncate px-3 py-2 font-semibold text-slate-800" title={t.service?.name ?? undefined}>{t.service?.name ?? <span className="text-slate-400">—</span>}</td>
                    <td className={`whitespace-nowrap px-3 py-2 text-[11px] font-bold ${PRIORITY_STYLE[t.priority] ?? 'text-slate-600'}`}>{statusText(t.priority)}</td>
                    <td className="px-3 py-2">
                      <span className={`inline-block whitespace-nowrap rounded-[4px] border px-2 py-0.5 text-[10.5px] font-bold ${t.status === 'CANCELLED' ? RED_PILL : GREEN_PILL}`}>{statusText(t.status)}</span>
                    </td>
                    <td className="max-w-36 truncate px-3 py-2">
                      {t.assignee?.name ? <span className="font-semibold text-slate-800" title={t.assignee.name}>{t.assignee.name}</span> : <span className="font-medium text-slate-400">Not assigned</span>}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 leading-tight">
                      <span className="block font-medium text-slate-900">{formatDate(t.createdAt)}</span>
                      <span className="block text-[10px] text-slate-500">{formatTime(t.createdAt)}</span>
                    </td>
                    <td className="sticky right-0 bg-white px-3 py-2 shadow-[-6px_0_8px_-6px_rgba(35,61,77,0.15)] group-hover:bg-[#f6faf3]">
                      <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                        <button type="button" title="Open request" aria-label={`Open ${t.number}`} onClick={() => open(t)} className={`${ICON_BUTTON} border-blue-300 bg-blue-50 text-blue-600 hover:bg-blue-100`}>
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            title="Delete request"
                            aria-label={`Delete ${t.number}`}
                            onClick={() => void remove(t)}
                            disabled={deleteServiceRequest.isPending}
                            className={`${ICON_BUTTON} border-red-300 bg-red-50 text-red-600 hover:bg-red-100 disabled:opacity-50`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {filtered.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e5e7eb] bg-[#f8fafc] px-4 py-2 text-[11.5px]">
            <span className="font-semibold text-slate-600">
              Showing <b className="text-slate-900">{start + 1}–{start + rows.length}</b> of <b className="text-slate-900">{filtered.length.toLocaleString('en-IN')}</b>
            </span>
            <div className="flex items-center gap-1">
              <button type="button" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)} className="flex h-7 w-7 items-center justify-center rounded-[6px] border border-[#d8dce2] bg-white disabled:opacity-40" aria-label="Previous page">
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              {pageNumbers.map((p, index) => (
                <span key={p} className="flex items-center gap-1">
                  {index > 0 && p - pageNumbers[index - 1] > 1 && <span className="px-0.5 text-slate-400">…</span>}
                  <button
                    type="button"
                    onClick={() => setPage(p)}
                    className={`flex h-7 min-w-7 items-center justify-center rounded-[6px] border px-2 text-[11.5px] font-bold ${p === safePage ? 'border-[#233D4D] bg-[#233D4D] text-white' : 'border-[#d8dce2] bg-white text-[#334155] hover:bg-slate-50'}`}
                  >
                    {p}
                  </button>
                </span>
              ))}
              <button type="button" disabled={safePage >= totalPages} onClick={() => setPage(safePage + 1)} className="flex h-7 w-7 items-center justify-center rounded-[6px] border border-[#d8dce2] bg-white disabled:opacity-40" aria-label="Next page">
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </PageShell>
  );
}
