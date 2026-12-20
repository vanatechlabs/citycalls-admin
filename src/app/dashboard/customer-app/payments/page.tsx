'use client';

import { useState } from 'react';
import { AlertTriangle, CheckCircle2, CreditCard, RefreshCw, X } from 'lucide-react';
import Swal from 'sweetalert2';

import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import {
  BookingPaymentReview, CHECKOUT_RESOLUTIONS, CheckoutResolution,
  useBookingPaymentReviews, useResolveBookingPayment, useRetryBookingPayment,
} from '@/lib/hooks/useBookingPayments';

const Toast = Swal.mixin({ toast: true, position: 'top-end', showConfirmButton: false, timer: 3500, timerProgressBar: true, background: '#1e2433', color: '#e2e8f0' });
function showToast(icon: 'success' | 'error' | 'warning', title: string) {
  void Toast.fire({ icon, title, iconColor: icon === 'success' ? '#4ade80' : icon === 'error' ? '#f87171' : '#facc15' });
}

const FIELD = 'w-full px-3 py-2 border-2 border-gray-300 focus:outline-none focus:border-[#3e8914] transition-colors text-sm shadow-sm';
const LABEL = 'block text-xs font-medium text-gray-700 mb-1';

const OUTCOME_LABELS: Record<CheckoutResolution, string> = {
  BOOKED_MANUALLY: 'Booked by hand',
  REFUNDED: 'Refunded in Razorpay',
  OTHER: 'Other',
};

const rupees = (value: number) => `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
function formatWhen(value?: string) {
  if (!value) return '—';
  return new Date(value).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}
function formatDay(value?: string) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
}

type Dialog = { kind: 'retry' | 'close'; row: BookingPaymentReview } | null;

export default function BookingPaymentsPage() {
  const { data: rows = [], isLoading, refetch, isFetching } = useBookingPaymentReviews();
  const [dialog, setDialog] = useState<Dialog>(null);
  const total = rows.reduce((sum, row) => sum + row.amount, 0);

  return (
    <div className="min-h-[calc(100vh-100px)] w-[calc(100%+12px)] -mt-3 -ml-3 bg-white">
      <div className="flex min-h-full flex-col p-6" style={{ zoom: 0.75 }}>
        <div className="mb-5 pb-3 border-b-2 border-black flex items-end justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold text-[#3e8914] uppercase tracking-wide">App Payments to Review</h1>
            <p className="text-base text-gray-600 mt-1">Customers who paid online but whose booking could not be made automatically. Retry the booking, or close it after booking by hand or refunding.</p>
          </div>
          <button type="button" onClick={() => void refetch()} className="inline-flex items-center gap-2 border-2 border-gray-300 px-4 py-2 text-sm font-semibold hover:border-[#3e8914]">
            <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>

        <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="border-2 border-gray-200 bg-[#f8fafc] p-4 shadow">
            <p className="text-xs font-bold uppercase tracking-wider text-gray-500">Waiting for the office</p>
            <p className="mt-1 text-3xl font-bold text-[#233D4D]">{rows.length}</p>
          </div>
          <div className="border-2 border-gray-200 bg-[#f8fafc] p-4 shadow">
            <p className="text-xs font-bold uppercase tracking-wider text-gray-500">Money received, not yet booked</p>
            <p className="mt-1 text-3xl font-bold text-[#233D4D]">{rupees(total)}</p>
          </div>
        </div>

        {isLoading ? (
          <p className="py-16 text-center text-sm text-gray-500">Loading…</p>
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center gap-2 border-2 border-dashed border-gray-200 py-16 text-center">
            <CheckCircle2 className="h-10 w-10 text-[#3e8914]" />
            <p className="text-base font-semibold text-gray-800">All clear</p>
            <p className="text-sm text-gray-500">Every online payment has a booking.</p>
          </div>
        ) : (
          <div className="overflow-x-auto border-2 border-gray-200 shadow">
            <table className="w-full min-w-[960px] text-sm">
              <thead className="bg-[#233D4D] text-left text-xs uppercase tracking-wider text-white">
                <tr>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Service</th>
                  <th className="px-4 py-3">Wanted slot</th>
                  <th className="px-4 py-3">Paid</th>
                  <th className="px-4 py-3">Why it was not booked</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row._id} className="border-t border-gray-200 align-top">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-gray-900">{row.customer?.name ?? 'Customer'}</p>
                      <p className="text-xs text-gray-500">{row.customer?.mobile ?? '—'}{row.payload.addressSnapshot?.city ? ` · ${row.payload.addressSnapshot.city}` : ''}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-gray-900">{row.serviceName}</p>
                      {row.bookingPrice?.option?.label && <p className="text-xs text-gray-500">{row.bookingPrice.option.label}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <p>{formatDay(row.payload.scheduledDate)}</p>
                      <p className="text-xs text-gray-500">{row.payload.scheduledSlot ?? 'No slot chosen'}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-gray-900">{rupees(row.amount)}</p>
                      <p className="text-xs text-gray-500">{formatWhen(row.paidAt ?? row.updatedAt)}</p>
                      <p className="font-mono text-[11px] text-gray-400">{row.paymentId}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="flex items-start gap-1.5 text-amber-700"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{row.lastError ?? 'Unknown'}</p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => setDialog({ kind: 'retry', row })} className="inline-flex items-center gap-1.5 bg-[#3e8914] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2f6a0f]">
                          <RefreshCw className="h-3.5 w-3.5" /> Retry booking
                        </button>
                        <button type="button" onClick={() => setDialog({ kind: 'close', row })} className="inline-flex items-center gap-1.5 border-2 border-gray-300 px-3 py-1.5 text-xs font-semibold hover:border-[#233D4D]">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Close
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <p className="mt-4 flex items-center gap-2 text-xs text-gray-500">
          <CreditCard className="h-4 w-4" /> Refunds are made in the Razorpay dashboard; close the payment here afterwards so it leaves this list.
        </p>
      </div>

      {dialog?.kind === 'retry' && <RetryDialog row={dialog.row} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'close' && <CloseDialog row={dialog.row} onClose={() => setDialog(null)} />}
    </div>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-md bg-white p-5 shadow-2xl" onClick={(event) => event.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between border-b-2 border-black pb-2">
          <h2 className="text-lg font-bold text-[#233D4D]">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close"><X className="h-5 w-5" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

function RetryDialog({ row, onClose }: { row: BookingPaymentReview; onClose: () => void }) {
  const retry = useRetryBookingPayment();
  const [date, setDate] = useState('');
  const [slot, setSlot] = useState('');
  const changing = Boolean(date || slot);

  async function submit() {
    if (changing && !(date && slot.trim())) {
      showToast('warning', 'Enter both a new date and a time slot, or leave both empty.');
      return;
    }
    try {
      const result = await retry.mutateAsync({
        orderId: row.orderId,
        ...(changing ? { scheduledDate: `${date}T00:00:00+05:30`, scheduledSlot: slot.trim() } : {}),
      });
      if (result.status === 'BOOKED') {
        showToast('success', `Booked${result.number ? ` as ${result.number}` : ''}. The payment is attached to the job.`);
        onClose();
      } else {
        showToast('warning', 'Still could not book it — see the reason in the list.');
        onClose();
      }
    } catch (error) {
      showToast('error', apiErrorMessage(error, 'Retry failed'));
    }
  }

  return (
    <Modal title="Retry booking" onClose={onClose}>
      <p className="mb-4 text-sm text-gray-600">
        Books <b>{row.serviceName}</b> for <b>{row.customer?.name ?? 'the customer'}</b> at the price already paid ({rupees(row.amount)}).
        Leave the slot empty to try the time they chose ({formatDay(row.payload.scheduledDate)}, {row.payload.scheduledSlot ?? 'no slot'}).
      </p>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={LABEL}>New date (optional)</label>
          <input type="date" className={FIELD} value={date} onChange={(event) => setDate(event.target.value)} />
        </div>
        <div>
          <label className={LABEL}>New time slot</label>
          <input className={FIELD} placeholder="10:00 AM - 12:00 PM" value={slot} onChange={(event) => setSlot(event.target.value)} />
        </div>
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" onClick={onClose} className="border-2 border-gray-300 px-4 py-2 text-sm font-semibold">Cancel</button>
        <button type="button" disabled={retry.isPending} onClick={() => void submit()} className="bg-[#3e8914] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
          {retry.isPending ? 'Booking…' : 'Retry booking'}
        </button>
      </div>
    </Modal>
  );
}

function CloseDialog({ row, onClose }: { row: BookingPaymentReview; onClose: () => void }) {
  const resolve = useResolveBookingPayment();
  const [outcome, setOutcome] = useState<CheckoutResolution>('REFUNDED');
  const [note, setNote] = useState('');

  async function submit() {
    if (note.trim().length < 3) {
      showToast('warning', 'Add a short note (refund id, job number…).');
      return;
    }
    try {
      await resolve.mutateAsync({ orderId: row.orderId, outcome, note: note.trim() });
      showToast('success', 'Payment closed');
      onClose();
    } catch (error) {
      showToast('error', apiErrorMessage(error, 'Could not close the payment'));
    }
  }

  return (
    <Modal title="Close payment" onClose={onClose}>
      <p className="mb-4 text-sm text-gray-600">
        {rupees(row.amount)} from {row.customer?.name ?? 'the customer'} for {row.serviceName}. Say how it was handled.
      </p>
      <label className={LABEL}>What happened</label>
      <div className="mb-3 grid grid-cols-3 gap-2">
        {CHECKOUT_RESOLUTIONS.map((value) => (
          <button key={value} type="button" onClick={() => setOutcome(value)}
            className={`border-2 px-2 py-2 text-xs font-semibold ${outcome === value ? 'border-[#3e8914] bg-[#f0fdf4] text-[#2f6a0f]' : 'border-gray-300'}`}>
            {OUTCOME_LABELS[value]}
          </button>
        ))}
      </div>
      <label className={LABEL}>Note</label>
      <textarea className={FIELD} rows={3} maxLength={500} placeholder="Refund id rfnd_…, or the job number you booked" value={note} onChange={(event) => setNote(event.target.value)} />
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" onClick={onClose} className="border-2 border-gray-300 px-4 py-2 text-sm font-semibold">Cancel</button>
        <button type="button" disabled={resolve.isPending} onClick={() => void submit()} className="bg-[#233D4D] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
          {resolve.isPending ? 'Saving…' : 'Close payment'}
        </button>
      </div>
    </Modal>
  );
}
