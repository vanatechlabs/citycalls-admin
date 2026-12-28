'use client';
import { GateAccessStatus } from '@/components/service-requests/GateAccessStatus';
import { VendorTechnicianAllocation } from '@/components/service-requests/VendorTechnicianAllocation';
import { CloseJobPanel } from '@/components/service-requests/CloseJobPanel';

import { use, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft, CalendarClock, Check, ClipboardList, History, IndianRupee, LayoutGrid, MapPin, Phone, User, UserCog, Wrench, XCircle,
  type LucideIcon,
} from 'lucide-react';

import { PageShell } from '@/components/registrations/shared/PageShell';
import { formatDate, formatTime } from '@/lib/registrations/format';
import {
  useServiceRequest,
  useAssignmentHistory,
  useServiceVisits,
  AssignmentHistoryEntry,
  ServiceVisit,
  SERVICE_REQUEST_STAGE_NAMES,
  stageIndexForStatus,
} from '@/lib/hooks/useServiceRequests';
import { useEstimates, Estimate } from '@/lib/hooks/useEstimates';
import { useInvoices, Invoice } from '@/lib/hooks/useInvoices';
import { statusStyle, statusText } from '@/components/service-requests/statusStyle';

const PRIORITY_STYLE: Record<string, string> = {
  URGENT: 'border-red-300 bg-red-50 text-red-700',
  HIGH: 'border-red-300 bg-red-50 text-red-700',
  NORMAL: 'border-amber-300 bg-amber-50 text-amber-700',
  LOW: 'border-green-300 bg-green-50 text-green-700',
};
const DOC_STYLE = (status: string) =>
  status === 'APPROVED' || status === 'PAID'
    ? 'border-[#a5d6a7] bg-[#e8f5e9] text-[#23714a]'
    : status === 'REJECTED' || status === 'CANCELLED'
      ? 'border-[#fca5a5] bg-[#fee2e2] text-[#dc2626]'
      : 'border-[#ffe082] bg-[#fff8e1] text-[#b78103]';
const dateTime = (iso: string) => `${formatDate(iso)}, ${formatTime(iso)}`;

// One block of the page: the admin's dark title bar (as on Blogs List) and a white body.
function Panel({ title, icon: Icon, children, aside }: { title: string; icon: LucideIcon; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="overflow-hidden border border-[#e8e5df] bg-white">
      <div className="flex items-center justify-between gap-2 bg-[#233D4D] px-4 py-2.5">
        <h2 className="flex items-center gap-2 text-[13px] font-bold text-white">
          <Icon className="h-4 w-4 text-[#88be1e]" /> {title}
        </h2>
        {aside}
      </div>
      <div className="p-4 text-[12px] text-slate-700">{children}</div>
    </section>
  );
}

// Label / value rows.
function Facts({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[minmax(120px,max-content)_1fr] gap-x-4 gap-y-2">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">{label}</dt>
          <dd className="font-semibold text-slate-800">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

const Empty = ({ children }: { children: ReactNode }) => (
  <p className="border border-dashed border-gray-300 bg-gray-50 px-3 py-4 text-center text-[11.5px] font-medium text-gray-500">{children}</p>
);

function FinancialDocRow({ label, status, total, onClick }: { label: string; status: string; total: number; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center justify-between border border-gray-200 bg-white px-3 py-2 text-left transition-colors hover:bg-slate-50"
    >
      <span className="flex items-center gap-2">
        <span className="font-mono text-[11.5px] font-bold text-[#233D4D]">{label}</span>
        <span className={`rounded-[4px] border px-1.5 py-px text-[10px] font-bold ${DOC_STYLE(status)}`}>{statusText(status)}</span>
      </span>
      <span className="text-[12.5px] font-bold text-[#4B1426]">₹{total.toLocaleString('en-IN')}</span>
    </button>
  );
}

function warrantyLabel(warrantyExpiresAt?: string): { text: string; className: string } {
  if (!warrantyExpiresAt) return { text: 'Not recorded', className: 'text-gray-400' };
  const expired = new Date(warrantyExpiresAt).getTime() < Date.now();
  const date = formatDate(warrantyExpiresAt);
  return expired
    ? { text: `Out of Warranty (expired ${date})`, className: 'text-red-600' }
    : { text: `In Warranty (until ${date})`, className: 'text-green-700' };
}

function ServiceVisitItem({ visit }: { visit: ServiceVisit }) {
  const partsTotal = visit.parts.reduce((sum, p) => sum + p.qty * p.unitPrice, 0);
  const done = !!visit.completedAt;
  return (
    <div className="space-y-2 border border-gray-200 bg-white p-3">
      <div className="flex items-center justify-between">
        <span className="text-[12.5px] font-bold text-[#4B1426]">Visit #{visit.visitNumber}</span>
        <span className={`rounded-[4px] border px-1.5 py-px text-[10px] font-bold ${done ? 'border-[#a5d6a7] bg-[#e8f5e9] text-[#23714a]' : 'border-[#bfdbfe] bg-[#eff6ff] text-[#1d4ed8]'}`}>
          {done ? 'Completed' : 'In Progress'}
        </span>
      </div>
      <Facts
        rows={[
          ['Arrived', visit.arrivedAt ? dateTime(visit.arrivedAt) : 'Not recorded'],
          ['Completed', visit.completedAt ? dateTime(visit.completedAt) : '—'],
          ...(visit.inspection?.defectFound ? [['Defect', visit.inspection.defectFound] as [string, ReactNode]] : []),
          ...(visit.parts.length > 0
            ? [['Parts used', `${visit.parts.map((p) => `${p.name} x${p.qty}`).join(', ')} (₹${partsTotal.toLocaleString('en-IN')})`] as [string, ReactNode]]
            : []),
          ...(visit.labourCharge != null ? [['Labour charge', `₹${visit.labourCharge.toLocaleString('en-IN')}`] as [string, ReactNode]] : []),
          ...(visit.workNotes ? [['Notes', visit.workNotes] as [string, ReactNode]] : []),
          ['Photos', `${visit.beforeImages.length} before / ${visit.afterImages.length} after`],
        ]}
      />
    </div>
  );
}

// One entry of the Activity Timeline (newest first).
function TimelineItem({ title, at, detail, first, last }: { title: string; at: string; detail: string; first?: boolean; last?: boolean }) {
  return (
    <li className="relative pb-4 pl-8 last:pb-0">
      {!last && <span className="absolute left-[11px] top-6 bottom-0 w-px bg-gray-200" />}
      <span className={`absolute left-0 top-0.5 grid h-6 w-6 place-items-center rounded-full border-2 border-white shadow ${first ? 'bg-[#3e8914] text-white' : 'bg-[#e8f0fb] text-[#233D4D]'}`}>
        <UserCog className="h-3 w-3" />
      </span>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <p className="text-[12px] font-bold capitalize text-[#4B1426]">{title}</p>
        <time className="text-[10.5px] font-semibold text-gray-500">{formatDate(at)}, <span className="text-blue-500">{formatTime(at)}</span></time>
      </div>
      <p className="mt-0.5 text-[11px] text-gray-600">{detail}</p>
    </li>
  );
}

const historyTitle = (entry: AssignmentHistoryEntry) =>
  (entry.toAssigneeType ? `${entry.action.replace(/_/g, ' ')} — ${entry.toAssigneeType.replace(/_/g, ' ')}` : entry.action.replace(/_/g, ' ')).toLowerCase();

export default function ServiceRequestDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter();
  const { id } = use(params);
  const { data: ticket, isLoading, isError } = useServiceRequest(id);
  const { data: history } = useAssignmentHistory(id);
  const { data: visits } = useServiceVisits(id);
  const { data: estimates } = useEstimates(id);
  const { data: invoices } = useInvoices(id);

  if (isLoading) return <PageShell title="Service Request"><p className="py-12 text-center text-[12px] text-[#6c7587]">Loading ticket details...</p></PageShell>;
  if (isError || !ticket) {
    return <PageShell title="Service Request"><p className="py-12 text-center text-[12px] text-red-600">Failed to load ticket details or ticket not found.</p></PageShell>;
  }

  const currentStageIndex = stageIndexForStatus(ticket.status);
  const isCancelled = ticket.status === 'CANCELLED';
  const warranty = warrantyLabel(ticket.customerProduct?.warrantyExpiresAt);
  const applianceLabel = ticket.customerProduct
    ? [ticket.customerProduct.brand, ticket.customerProduct.productType].filter(Boolean).join(' ') || 'Not recorded'
    : 'Not recorded';
  const address = ticket.addressSnapshot;
  const timeline = (history ?? []).slice().reverse();

  return (
    <PageShell
      title={
        <span className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => router.back()}
            aria-label="Back"
            className="grid h-7 w-7 place-items-center rounded-[6px] border border-gray-300 bg-white text-gray-600 transition-colors hover:bg-gray-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
          </button>
          Request: <span className="font-mono">{ticket.number}</span>
        </span>
      }
      description={
        <>
          {ticket.service?.name ?? 'Service Ticket'} • Created on {formatDate(ticket.createdAt)}, {formatTime(ticket.createdAt)}
          {ticket.createdByName ? <> by <b className="text-[#4B1426]">{ticket.createdByName}</b></> : ''}
        </>
      }
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-[4px] border px-2 py-1 text-[11px] font-bold ${PRIORITY_STYLE[ticket.priority] ?? 'border-gray-300 bg-gray-50 text-gray-600'}`}>
            {statusText(ticket.priority)} Priority
          </span>
          <span className={`rounded-[4px] border px-2 py-1 text-[11px] font-bold ${statusStyle(ticket.status)}`}>{statusText(ticket.status)}</span>
        </div>
      }
    >
      <div className="space-y-4">
        {ticket.assigneeType === 'VENDOR' && <GateAccessStatus jobId={ticket._id} />}
        {ticket.assigneeType === 'VENDOR' && ticket.assigneeId && (
          <VendorTechnicianAllocation jobId={ticket._id} vendorId={ticket.assigneeId} assigned={ticket.vendorTechnicianUserId} />
        )}

        {/* Where the job is: Open → Assigned → In Progress → Resolved */}
        {isCancelled ? (
          <div className="flex items-center gap-2 border border-red-200 bg-red-50 px-4 py-3 text-[12.5px] font-semibold text-red-700">
            <XCircle className="h-4 w-4" /> This service request was cancelled.
            {ticket.cancelReason && <span className="font-medium">Reason: {ticket.cancelReason}</span>}
          </div>
        ) : (
          <ol className="flex items-center border border-[#e8e5df] bg-[#fafafa] px-5 py-3">
            {SERVICE_REQUEST_STAGE_NAMES.map((stage, i) => {
              const done = i < currentStageIndex;
              const current = i === currentStageIndex;
              return (
                <li key={stage} className="flex flex-1 items-center last:flex-none">
                  <span className="flex items-center gap-2">
                    <span
                      className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[11px] font-bold ${
                        done ? 'bg-[#3e8914] text-white' : current ? 'bg-[#233D4D] text-white ring-4 ring-[#233D4D]/15' : 'border-2 border-gray-300 bg-white text-gray-400'
                      }`}
                    >
                      {done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : i + 1}
                    </span>
                    <span className={`whitespace-nowrap text-[12px] ${done ? 'font-bold text-[#3e8914]' : current ? 'font-bold text-[#233D4D]' : 'font-semibold text-gray-400'}`}>{stage}</span>
                  </span>
                  {i < SERVICE_REQUEST_STAGE_NAMES.length - 1 && (
                    <span className={`mx-3 h-[2px] flex-1 rounded ${i < currentStageIndex ? 'bg-[#3e8914]' : 'bg-gray-200'}`} />
                  )}
                </li>
              );
            })}
          </ol>
        )}

        <CloseJobPanel job={ticket} />

        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-4">
            <Panel title="Issue Details" icon={ClipboardList}>
              <div className="mb-3 border border-orange-200 bg-orange-50 px-3 py-2.5 text-orange-800">
                <span className="text-[11px] font-bold uppercase tracking-wide">Symptoms Reported</span>
                <p className="mt-0.5 text-[12.5px] font-semibold">{ticket.symptoms && ticket.symptoms.length > 0 ? ticket.symptoms.join(', ') : 'None recorded.'}</p>
                {ticket.notes && <p className="mt-1 text-[11px] text-orange-700">Notes: {ticket.notes}</p>}
              </div>
              <Facts
                rows={[
                  ['Appliance', `${applianceLabel}${ticket.customerProduct?.modelNumber ? ` (${ticket.customerProduct.modelNumber})` : ''}`],
                  ['Warranty Status', <span key="w" className={warranty.className}>{warranty.text}</span>],
                  ...(ticket.scheduledDate
                    ? [['Scheduled', `${formatDate(ticket.scheduledDate)}${ticket.scheduledSlot ? ` • ${ticket.scheduledSlot}` : ''}`] as [string, ReactNode]]
                    : []),
                ]}
              />
            </Panel>

            <Panel title="Service Visits" icon={Wrench}>
              {!visits || visits.length === 0 ? (
                <Empty>No technician visits recorded yet.</Empty>
              ) : (
                <div className="space-y-2.5">{visits.map((v) => <ServiceVisitItem key={v._id} visit={v} />)}</div>
              )}
            </Panel>

            <Panel title="Financial" icon={IndianRupee}>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-gray-500">Estimates</p>
                  {!estimates || estimates.length === 0 ? (
                    <Empty>No estimates for this request yet.</Empty>
                  ) : (
                    <div className="space-y-1.5">
                      {estimates.map((e: Estimate) => (
                        <FinancialDocRow key={e._id} label={e.number} status={e.status} total={e.total} onClick={() => router.push('/dashboard/finance/estimates')} />
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-gray-500">Invoices</p>
                  {!invoices || invoices.length === 0 ? (
                    <Empty>No invoices for this request yet.</Empty>
                  ) : (
                    <div className="space-y-1.5">
                      {invoices.map((inv: Invoice) => (
                        <FinancialDocRow key={inv._id} label={inv.number} status={inv.status} total={inv.total} onClick={() => router.push('/dashboard/finance/invoices')} />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </Panel>

            <Panel title="Activity Timeline" icon={History}>
              <ol>
                {timeline.map((entry, i) => (
                  <TimelineItem
                    key={entry._id}
                    first={i === 0}
                    title={historyTitle(entry)}
                    at={entry.timestamp}
                    detail={`By ${entry.actorId?.name ?? 'Unknown'} (${entry.actorRole.replace(/_/g, ' ')}) — ${entry.method.replace(/_/g, ' ')}${entry.reason ? ` — ${entry.reason}` : ''}`}
                  />
                ))}
                <TimelineItem
                  last
                  first={timeline.length === 0}
                  title="Ticket created"
                  at={ticket.createdAt}
                  detail={`By ${ticket.createdByName ?? 'Unknown'}${ticket.notes ? ` — ${ticket.notes}` : ''}`}
                />
              </ol>
            </Panel>
          </div>

          <div className="space-y-4">
            {ticket.bookingPrice && (
              <Panel title="Agreed Booking Price" icon={IndianRupee}>
                <div className="flex items-baseline justify-between">
                  <span className="rounded-[4px] border border-[#3e8914]/25 bg-[#3e8914]/10 px-1.5 py-0.5 text-[10.5px] font-bold text-[#2f6b0f]">{statusText(ticket.bookingPrice.mode)}</span>
                  <span className="text-[20px] font-bold tracking-tight text-[#4B1426]">₹{ticket.bookingPrice.total.toLocaleString('en-IN')}</span>
                </div>
                {ticket.bookingPrice.mode === 'HOURLY' && (
                  <p className="mt-1 text-[11.5px] font-semibold text-gray-600">
                    {ticket.bookingPrice.hours} hours × {ticket.bookingPrice.helpers} helpers at ₹{ticket.bookingPrice.unitPrice}/hour
                  </p>
                )}
                <p className="mt-2 text-[10.5px] text-gray-500">Saved at booking. Catalog edits do not change this amount.</p>
              </Panel>
            )}

            <Panel title="Customer Details" icon={User}>
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#4B1426]/10 text-[15px] font-bold uppercase text-[#4B1426]">
                  {(ticket.customer?.name || '?').trim().charAt(0)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-bold capitalize text-[#4B1426]">{ticket.customer?.name || 'Unknown'}</p>
                  {ticket.customer?.mobile && (
                    <a href={`tel:${ticket.customer.mobile}`} className="flex items-center gap-1 text-[11.5px] font-semibold text-blue-600 hover:underline">
                      <Phone className="h-3 w-3" /> {ticket.customer.mobile}
                    </a>
                  )}
                </div>
              </div>
              {address && (
                <p className="mt-3 flex gap-1.5 border-t border-gray-100 pt-3 text-[11.5px] text-gray-600">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#3e8914]" />
                  {[address.line1, address.line2, address.landmark, address.city, address.state, address.pinCode].filter(Boolean).join(', ')}
                </p>
              )}
            </Panel>

            {ticket.scheduledDate && (
              <Panel title="Appointment" icon={CalendarClock}>
                <p className="text-[14px] font-bold text-[#233D4D]">{formatDate(ticket.scheduledDate)}</p>
                {ticket.scheduledSlot && <p className="text-[12px] font-semibold text-blue-600">{ticket.scheduledSlot}</p>}
              </Panel>
            )}

            <Panel title="Assignment" icon={UserCog}>
              {ticket.assignee ? (
                <p className="text-[12.5px] font-semibold text-slate-800">
                  Assigned to <b className="text-[#4B1426]">{ticket.assignee.name}</b>{' '}
                  <span className="text-[11px] text-gray-500">({ticket.assignee.type.replace(/_/g, ' ').toLowerCase()})</span>
                </p>
              ) : (
                <Empty>No technician assigned yet.</Empty>
              )}
              <button
                type="button"
                onClick={() => router.push('/dashboard/dispatch')}
                className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-[6px] bg-[#4B1426] px-4 py-2 text-xs font-bold text-white shadow-[0_5px_12px_rgba(75,20,38,0.25)] hover:bg-[#3a0f1d]"
              >
                <LayoutGrid className="h-3.5 w-3.5" /> Go to Dispatch Board
              </button>
            </Panel>
          </div>
        </div>
      </div>
    </PageShell>
  );
}
