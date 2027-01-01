'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, CalendarClock, ClipboardCheck, CreditCard, ExternalLink, History, PanelRightOpen, Printer, Wrench } from 'lucide-react';

import { Pill } from '@/components/admin-kit/AdminKit';
import { DetailTable, SectionHeading, Td, Th } from '@/components/registrations/overview/DetailTable';
import { customerProfilePath } from '@/lib/hooks/useCustomerProfiles';
import type { RequestRow } from '@/lib/hooks/useCustomerWorkspace';
import { useAssignmentHistory, type ServiceRequest } from '@/lib/hooks/useServiceRequests';
import { formatDate, formatTime } from '@/lib/registrations/format';
import { LatestRequestButtons } from './LatestRequest';
import { RequestSheet, type SheetTarget } from './RequestSheet';
import { GROUP, placeText, SOURCE, statusWords, technicianOf, visitDay } from './requestText';

// All Bookings → View for a job (a booking from the app, or a website / phone
// call already made into a job): the booking's own page, laid out like the
// Service Call Section's Registration Overview. Assign, track and the rest open
// in the same side sheet as on the list.

const rupees = (n?: number) => (n === undefined ? undefined : `₹${n.toLocaleString('en-IN')}`);
const HISTORY_WORDS: Record<string, string> = {
  ASSIGNED: 'Assigned', REASSIGNED: 'Reassigned', UNASSIGNED: 'Taken back', ACCEPTED: 'Accepted', REJECTED: 'Turned down', AUTO_ASSIGNED: 'Auto-assigned',
};

export function BookingOverview({ row, job }: { row: RequestRow; job?: ServiceRequest }) {
  const router = useRouter();
  const [target, setTarget] = useState<SheetTarget | null>(null);
  const { data: history = [] } = useAssignmentHistory(row.id);
  const person = technicianOf(row);
  const product = job?.customerProduct;
  const address = job?.addressSnapshot;
  const price = job?.bookingPrice;

  return (
    <div className="-ml-3 -mt-3 min-h-[calc(100vh-100px)] w-[calc(100%+12px)] bg-slate-50 p-5 pb-10 print:m-0 print:w-full print:bg-white print:p-0">
      {/* Top bar */}
      <div className="mb-6 flex flex-col gap-3 bg-[#23471d] p-3 px-5 text-white shadow-sm sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div className="flex items-center gap-2 text-sm font-medium">
          <button type="button" onClick={() => router.back()} className="transition-opacity hover:opacity-80" aria-label="Back">
            <ArrowLeft className="h-4 w-4" />
          </button>
          <span>
            <Link href="/dashboard" className="hover:underline">Dashboard</Link> /{' '}
            <Link href="/dashboard/bookings" className="hover:underline">All Bookings</Link> / {row.customer.name}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button type="button" onClick={() => window.print()} className="flex items-center gap-2 bg-white px-4 py-1.5 text-sm font-bold text-slate-800 shadow-sm transition-colors hover:bg-slate-100">
            <Printer className="h-4 w-4" /> Print
          </button>
          <Link href={`/dashboard/service-requests/${row.id}`} className="flex items-center gap-1.5 bg-amber-500 px-4 py-1.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-amber-600">
            <ExternalLink className="h-4 w-4" /> Job details
          </Link>
          <button type="button" onClick={() => router.push('/dashboard/bookings')} className="flex items-center gap-1.5 bg-red-600 px-4 py-1.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-red-700">
            <ArrowLeft className="h-4 w-4" /> Back
          </button>
        </div>
      </div>

      <div className="border-2 border-gray-200 bg-white p-6 shadow-sm">
        <SectionHeading
          action={
            <div className="flex flex-wrap items-center gap-2 print:hidden">
              <LatestRequestButtons row={row} onOpen={(r, view) => setTarget({ key: r.key, view, row: r })} />
              <button
                type="button"
                onClick={() => setTarget({ key: row.key, view: 'DETAILS', row })}
                className="flex h-6 items-center gap-1 rounded-[6px] border border-[#233D4D]/30 bg-white px-2 text-[10px] font-bold text-[#233D4D] hover:bg-slate-50"
              >
                <PanelRightOpen className="h-3 w-3" /> All actions
              </button>
              <span className="border border-[#3e8914]/30 bg-[#3e8914]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#23471d]">
                {row.businessCategory ? `${row.businessCategory} Booking` : 'Booking'}
              </span>
            </div>
          }
        >
          Booking Overview
        </SectionHeading>

        {/* Highlight card */}
        <div className="mb-6 flex flex-col items-start justify-between gap-4 border-2 border-emerald-200 bg-[#f0fdf4] p-4 md:flex-row md:items-center">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center border-2 border-[#3e8914] bg-white shadow-sm">
              <Wrench className="h-7 w-7 text-[#3e8914]" />
            </div>
            <div>
              <div className="mb-1 flex flex-wrap items-center gap-2">
                <ClipboardCheck className="h-4 w-4 text-emerald-700" />
                <h3 className="text-sm font-bold uppercase tracking-wide text-emerald-950">{row.service ?? 'Service'}</h3>
                <Pill tone={GROUP[row.statusGroup].tone}>{statusWords(row)}</Pill>
              </div>
              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-emerald-800">
                <CalendarClock className="h-3.5 w-3.5" />
                Visit: {row.scheduled.date ? visitDay(row.scheduled.date) : 'Not scheduled'}{row.scheduled.slot ? `, ${row.scheduled.slot}` : ''}
              </p>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-600">Booking No:</span>
                <span className="border border-purple-300 bg-white px-2.5 py-1 font-mono text-sm font-extrabold tracking-wider text-purple-950 shadow-xs">{row.number}</span>
              </div>
            </div>
          </div>
          {(row.payment || price) && (
            <div className="flex items-center gap-3 border-2 border-gray-200 bg-white px-4 py-2">
              <CreditCard className="h-5 w-5 text-slate-500" />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wide text-gray-500">{row.payment?.status === 'PAID' ? 'Paid online' : 'Booking price'}</p>
                <p className="text-sm font-extrabold text-slate-900">{rupees(row.payment?.amount ?? price?.total)}</p>
              </div>
            </div>
          )}
        </div>

        <DetailTable>
          <tr>
            <Th>Customer</Th>
            <Td className="text-[14px] font-semibold">
              {row.customer.code ? <Link href={customerProfilePath(row.customer.code)} className="capitalize text-[#4B1426] hover:underline">{row.customer.name}</Link> : row.customer.name}
            </Td>
            <Th>Booking No</Th>
            <Td className="font-mono font-bold">{row.number}</Td>
          </tr>
          <tr>
            <Th>Booked On</Th>
            <Td className="font-semibold">{formatDate(row.createdAt)} <span className="ml-2 font-medium text-slate-500">{formatTime(row.createdAt)}</span></Td>
            <Th>Came From</Th>
            <Td><Pill tone={SOURCE[row.source].tone}>{row.sourceLabel}</Pill></Td>
          </tr>
          <tr>
            <Th>Service</Th>
            <Td className="font-semibold">{row.service}</Td>
            <Th>Business</Th>
            <Td className="font-semibold">{row.businessCategory ?? undefined}</Td>
          </tr>
          <tr>
            <Th>Visit Date</Th>
            <Td className="font-semibold">{row.scheduled.date ? visitDay(row.scheduled.date) : undefined}</Td>
            <Th>Time Slot</Th>
            <Td className="font-semibold">{row.scheduled.slot}</Td>
          </tr>
          <tr>
            <Th>Status</Th>
            <Td><Pill tone={GROUP[row.statusGroup].tone}>{statusWords(row)}</Pill></Td>
            <Th>Technician</Th>
            <Td className="font-semibold">
              {person ? <>{person.name}{person.under && <span className="ml-1 text-[11px] font-medium text-slate-500">({person.under})</span>}</> : row.statusGroup === 'CANCELLED' || row.statusGroup === 'COMPLETED' ? undefined : <span className="font-bold text-red-600">Not assigned</span>}
            </Td>
          </tr>
          <tr>
            <Th>Mobile Number</Th>
            <Td className="font-medium">{row.customer.phone}</Td>
            <Th>Branch</Th>
            <Td className="font-semibold">{row.branch?.name}</Td>
          </tr>
          <tr>
            <Th>Made From Call</Th>
            <Td className="font-mono font-semibold">
              {row.call && <Link href={`/dashboard/registrations/${row.call.id}`} className="text-[#3e8914] hover:underline">{row.call.number}</Link>}
            </Td>
            <Th>Created By</Th>
            <Td className="font-semibold">{job?.createdByName ?? undefined}</Td>
          </tr>
          <tr>
            <Th>Another Visit</Th>
            <Td className="font-semibold">{row.reopenCount ? `${row.reopenCount} time${row.reopenCount === 1 ? '' : 's'}` : undefined}</Td>
            <Th>Happy Call</Th>
            <Td className="font-semibold">{row.happyCall ? `${row.happyCall.status.replace(/_/g, ' ').toLowerCase()}${row.happyCall.rating ? ` · ${row.happyCall.rating}/5` : ''}` : undefined}</Td>
          </tr>
        </DetailTable>

        {(row.cancellationRequest || row.reopenRequest || row.quitRequest) && (
          <div className="mt-6 space-y-2">
            {row.cancellationRequest && <p className="border-2 border-amber-200 bg-amber-50 px-4 py-2 text-[12.5px] text-amber-900"><b>Wants to cancel:</b> {row.cancellationRequest.reason}</p>}
            {row.reopenRequest && <p className="border-2 border-purple-200 bg-purple-50 px-4 py-2 text-[12.5px] text-purple-900"><b>Wants another visit:</b> {row.reopenRequest.reason}</p>}
            {row.quitRequest && <p className="border-2 border-amber-200 bg-amber-50 px-4 py-2 text-[12.5px] text-amber-900"><b>Technician gives it back:</b> {row.quitRequest.reason}</p>}
          </div>
        )}

        <div className="mt-10">
          <SectionHeading>Issue Details</SectionHeading>
          <DetailTable>
            <tr>
              <Th>Brand</Th>
              <Td className="font-semibold text-red-600">{product?.brand}</Td>
              <Th>Model Number</Th>
              <Td className="font-mono">{product?.modelNumber}</Td>
            </tr>
            <tr>
              <Th>Type</Th>
              <Td className="font-semibold">{product?.productType}</Td>
              <Th>Warranty Until</Th>
              <Td>{product?.warrantyExpiresAt ? formatDate(product.warrantyExpiresAt) : undefined}</Td>
            </tr>
            <tr>
              <Th>Reported Issues</Th>
              <Td colSpan={3}>
                {job?.symptoms?.length ? (
                  <div className="flex flex-wrap gap-1.5">
                    {job.symptoms.map((s) => <span key={s} className="border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">{s}</span>)}
                  </div>
                ) : undefined}
              </Td>
            </tr>
            <tr>
              <Th>Notes</Th>
              <Td colSpan={3} className="whitespace-pre-wrap leading-relaxed">{job?.notes}</Td>
            </tr>
          </DetailTable>
        </div>

        {price && (
          <div className="mt-10">
            <SectionHeading>Price</SectionHeading>
            <DetailTable>
              <tr>
                <Th>Pricing</Th>
                <Td className="font-semibold">{price.mode === 'HOURLY' ? `Hourly · ${price.hours} hr${price.helpers > 1 ? ` · ${price.helpers} helpers` : ''}` : price.mode === 'ESTIMATE' ? 'Estimate after inspection' : 'Fixed price'}</Td>
                <Th>Total</Th>
                <Td className="font-bold">{rupees(price.total)}</Td>
              </tr>
            </DetailTable>
          </div>
        )}

        <div className="mt-10">
          <SectionHeading>Address &amp; Location</SectionHeading>
          <DetailTable>
            <tr>
              <Th>Complete Address</Th>
              <Td colSpan={3}>{address ? [address.line1, address.line2, address.landmark].filter(Boolean).join(', ') : placeText(row)}</Td>
            </tr>
            <tr>
              <Th>City</Th>
              <Td>{address?.city ?? row.address.city}</Td>
              <Th>State</Th>
              <Td>{address?.state}</Td>
            </tr>
            <tr>
              <Th>Pincode</Th>
              <Td className="font-mono">{address?.pinCode ?? row.address.pinCode}</Td>
              <Th>Priority</Th>
              <Td className="capitalize">{job?.priority?.toLowerCase()}</Td>
            </tr>
          </DetailTable>
        </div>

        <div className="mt-10">
          <SectionHeading>Assignment History</SectionHeading>
          {history.length ? (
            <ol className="space-y-2">
              {history.map((h) => (
                <li key={h._id} className="flex items-start gap-3 border-l-4 border-[#3e8914]/40 bg-slate-50 px-4 py-2 text-[12.5px]">
                  <History className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#3e8914]" />
                  <span className="flex-1">
                    <b className="text-slate-800">{HISTORY_WORDS[h.action] ?? h.action.replace(/_/g, ' ').toLowerCase()}</b>
                    {h.toAssigneeType && <span className="text-slate-600"> → {h.toAssigneeType.replace(/_/g, ' ').toLowerCase()}</span>}
                    {h.reason && <span className="block text-slate-500">{h.reason}</span>}
                  </span>
                  <span className="shrink-0 text-right text-[11px] text-slate-500">
                    {h.actorId?.name ?? h.actorRole.replace(/_/g, ' ').toLowerCase()}
                    <span className="block">{formatDate(h.timestamp)} {formatTime(h.timestamp)}</span>
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-[12.5px] text-slate-400">Not assigned yet.</p>
          )}
        </div>
      </div>
      <RequestSheet target={target} onClose={() => setTarget(null)} showHistory />
    </div>
  );
}
