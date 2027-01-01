'use client';

import { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertTriangle, ClipboardList, Eye, LayoutGrid, Plus, Search, Trash2 } from 'lucide-react';
import Swal from 'sweetalert2';

import { PageShell } from '@/components/registrations/shared/PageShell';
import { formatDate, formatTime } from '@/lib/registrations/format';
import { AllCustomersLink, PageNote } from '@/components/customer-workspace/PageNote';
import { useIsSuperAdmin } from '@/lib/hooks/useSkills';
import { useServiceRequests, stageForStatus, useDeleteServiceRequest, SERVICE_REQUEST_STAGE_NAMES, type ServiceRequest } from '@/lib/hooks/useServiceRequests';
import { statusStyle, statusText } from '@/components/service-requests/statusStyle';
import { CloseOldJobsPanel } from '@/components/service-requests/CloseOldJobsPanel';
import { QuitRequestsStrip } from '@/components/service-requests/QuitRequestsStrip';

const PAGE_SIZE = 10;
const ICON_BUTTON = 'flex h-[25px] w-[25px] items-center justify-center rounded-[6px] border backdrop-blur-md transition-all hover:scale-105 active:scale-95';
const FILTER = 'h-9 border-2 border-gray-300 bg-white px-2 text-xs font-bold text-gray-800 outline-none';

const PRIORITY_STYLE: Record<string, string> = {
  URGENT: 'text-red-600',
  HIGH: 'text-red-600',
  NORMAL: 'text-amber-600',
  LOW: 'text-green-600',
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

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden border border-[#e8e5df] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-[#233D4D] px-6 py-4">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-white">
              <ClipboardList className="h-5 w-5 text-[#88be1e]" /> Tickets
            </h2>
            <p className="mt-0.5 text-[12px] text-slate-200">Showing {filtered.length} of {tickets.length} requests</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select value={stage} onChange={(e) => { setStage(e.target.value); setPage(1); }} className={FILTER} aria-label="Stage">
              <option value="">All Stages</option>
              {SERVICE_REQUEST_STAGE_NAMES.map((s) => <option key={s} value={s}>{s}</option>)}
              <option value="CANCELLED">Cancelled</option>
            </select>
            <select value={priority} onChange={(e) => { setPriority(e.target.value); setPage(1); }} className={FILTER} aria-label="Priority">
              <option value="">All Priorities</option>
              {priorities.map((p) => <option key={p} value={p}>{statusText(p)}</option>)}
            </select>
            <div className="relative w-64">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                placeholder="Search SR ID, customer, assignee..."
                className="h-9 w-full border-2 border-gray-300 bg-white pl-10 pr-3 text-sm outline-none focus:border-[#88be1e]"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] border-collapse text-left">
            <thead>
              <tr className="bg-[#233D4D] text-xs font-bold uppercase tracking-wider text-white">
                {['S.No', 'SR ID', 'Customer', 'Service', 'Priority', 'Status', 'Assignee', 'Created On'].map((h) => (
                  <th key={h} className="whitespace-nowrap px-[12px] py-[8px]">{h}</th>
                ))}
                <th className="px-[12px] py-[8px] text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-[12px] text-[#6c7587]">
                    {isLoading ? 'Loading service requests...' : isError ? 'Could not load service requests — please refresh.' : 'No service requests found.'}
                  </td>
                </tr>
              ) : (
                rows.map((t, i) => (
                  <tr key={t._id} onClick={() => open(t)} className="cursor-pointer transition hover:bg-slate-50/80">
                    <td className="px-[12px] py-[8px] text-[12px] font-bold text-[#3e8914]">{start + i + 1}</td>
                    <td className="whitespace-nowrap px-[12px] py-[8px]">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11.5px] font-bold text-[#233D4D]">
                        {t.isEscalated && <AlertTriangle className="h-3.5 w-3.5 text-red-600" aria-label="SLA breached" />}
                        {t.number}
                      </span>
                    </td>
                    <td className="max-w-[200px] px-[12px] py-[8px]">
                      <span className="block truncate text-[12px] font-bold capitalize text-[#4B1426]" title={t.customer?.name}>{t.customer?.name || 'Unknown'}</span>
                      {t.customer?.mobile && <span className="block text-[10.5px] font-semibold text-gray-500">{t.customer.mobile}</span>}
                    </td>
                    <td className="max-w-[180px] truncate px-[12px] py-[8px] text-[12px] font-medium text-gray-700" title={t.service?.name ?? undefined}>{t.service?.name ?? '—'}</td>
                    <td className={`px-[12px] py-[8px] text-[11px] font-bold ${PRIORITY_STYLE[t.priority] ?? 'text-gray-600'}`}>{t.priority}</td>
                    <td className="px-[12px] py-[8px]">
                      <span className={`whitespace-nowrap rounded-[4px] border px-[8px] py-[3px] text-[10.5px] font-bold ${statusStyle(t.status)}`}>{statusText(t.status)}</span>
                    </td>
                    <td className="whitespace-nowrap px-[12px] py-[8px] text-[12px]">
                      {t.assignee?.name ? <span className="font-bold text-[#4B1426]">{t.assignee.name}</span> : <span className="font-medium text-gray-400">Unassigned</span>}
                    </td>
                    <td className="px-[12px] py-[8px]">
                      <span className="block whitespace-nowrap text-[11px] font-semibold text-gray-700">{formatDate(t.createdAt)}</span>
                      <span className="block whitespace-nowrap text-[10px] font-medium text-blue-500">{formatTime(t.createdAt)}</span>
                    </td>
                    <td className="px-[12px] py-[8px]">
                      <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                        <button type="button" title="Open request" onClick={() => open(t)} className={`${ICON_BUTTON} border-blue-400/30 bg-blue-500/10 text-blue-600 hover:bg-blue-500/20`}>
                          <Eye className="h-[12px] w-[12px]" />
                        </button>
                        {canDelete && <button
                          type="button"
                          title="Delete request"
                          onClick={() => void remove(t)}
                          disabled={deleteServiceRequest.isPending}
                          className={`${ICON_BUTTON} border-red-400/30 bg-red-500/10 text-red-600 hover:bg-red-500/20 disabled:opacity-50`}
                        >
                          <Trash2 className="h-[12px] w-[12px]" />
                        </button>}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {filtered.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e8e5df] bg-[#fafafa] px-[12px] py-[6px] text-[11px]">
            <span className="font-semibold text-[#2563eb]">
              Showing {start + 1}–{start + rows.length} of <strong className="font-bold text-[#1d4ed8]">{filtered.length}</strong>
            </span>
            <div className="flex items-center gap-[4px]">
              {pageNumbers.map((p, index) => (
                <span key={p} className="flex items-center gap-[4px]">
                  {index > 0 && p - pageNumbers[index - 1] > 1 && <span className="px-0.5 text-slate-400">…</span>}
                  <button
                    type="button"
                    onClick={() => setPage(p)}
                    className={`flex h-[22px] min-w-[22px] items-center justify-center rounded-[4px] border px-1.5 text-[11px] font-bold ${p === safePage ? 'border-[#233D4D] bg-[#233D4D] text-white' : 'border-[#d8dce2] bg-white text-[#334155] hover:bg-slate-50'}`}
                  >
                    {p}
                  </button>
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </PageShell>
  );
}
