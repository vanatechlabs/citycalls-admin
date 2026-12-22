'use client';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Ban, Hand, Undo2, UserCheck } from 'lucide-react';
import { apiClient } from '@/lib/api/client';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import { useMe } from '@/lib/hooks/useAuth';
import { ActionButton, INPUT, LABEL, timeAgo } from '@/components/admin-kit/AdminKit';
import type { ServiceRequest } from '@/lib/hooks/useServiceRequests';

// Statuses a job can still be closed from (the backend's CANCELLED moves:
// everything before money is collected). Paid and finished jobs close through
// the normal happy-call flow instead.
export const CLOSABLE = new Set([
  'NEW', 'NEEDS_MANUAL_BRANCH_ASSIGNMENT', 'ASSIGNED_TO_BRANCH', 'ASSIGNED_TO_SUB_BRANCH', 'ASSIGNED_TO_TEAM',
  'ASSIGNED_TO_EMPLOYEE', 'ASSIGNED_TO_VENDOR', 'OUTSOURCED', 'REASSIGNMENT_REQUIRED', 'ACCEPTED',
  'APPOINTMENT_SCHEDULED', 'RESCHEDULED', 'CUSTOMER_UNAVAILABLE', 'TECHNICIAN_EN_ROUTE', 'TECHNICIAN_ARRIVED',
  'INSPECTION_STARTED', 'INSPECTION_COMPLETED', 'ESTIMATE_PENDING', 'ESTIMATE_SHARED', 'AWAITING_CUSTOMER_APPROVAL',
  'ESTIMATE_APPROVED', 'PARTS_PENDING', 'WORK_STARTED', 'WORK_IN_PROGRESS', 'ON_HOLD', 'SERVICE_COMPLETED',
  'CUSTOMER_CONFIRMATION_PENDING', 'PAYMENT_PENDING',
]);
export const CLOSERS = new Set(['SUPER_ADMIN', 'ADMIN', 'BRANCH_MANAGER']);
// Open steps the office can take a job back from (mirrors the backend's
// OFFICE_TAKEBACK_STATUSES). After the work is done it is closed or paid instead.
const TAKEBACK = new Set([
  'ACCEPTED', 'APPOINTMENT_SCHEDULED', 'RESCHEDULED', 'CUSTOMER_UNAVAILABLE', 'TECHNICIAN_EN_ROUTE', 'TECHNICIAN_ARRIVED',
  'INSPECTION_STARTED', 'INSPECTION_COMPLETED', 'ESTIMATE_PENDING', 'ESTIMATE_SHARED', 'AWAITING_CUSTOMER_APPROVAL',
  'ESTIMATE_APPROVED', 'ESTIMATE_REJECTED', 'PARTS_PENDING', 'WORK_STARTED', 'WORK_IN_PROGRESS', 'ON_HOLD', 'REASSIGNMENT_REQUIRED',
]);
const OLD_JOB = 'Old / test job';
const REASONS = [OLD_JOB, 'Customer not reachable', 'Customer cancelled on call', 'Duplicate booking', 'Work done outside the app'];

/**
 * Close a job that should no longer be open: old or test jobs, duplicates,
 * customers who cancelled on the phone. Also shows a technician's "Quit job"
 * request so the office can close or reassign the job.
 */
export function CloseJobPanel({ job }: { job: ServiceRequest }) {
  const { data: me } = useMe();
  const [open, setOpen] = useState(false);
  const [preset, setPreset] = useState('');
  const [note, setNote] = useState('');
  const [tellCustomer, setTellCustomer] = useState(true);
  const client = useQueryClient();

  const reason = [preset, note.trim()].filter(Boolean).join(': ');
  const refresh = () => {
    void client.invalidateQueries({ queryKey: ['service-requests'] });
    void client.invalidateQueries({ queryKey: ['service-request', job._id] });
  };
  const close = useMutation({
    mutationFn: () => apiClient.post(`/service-requests/${job._id}/cancel`, { reason, notifyCustomer: tellCustomer }),
    onSuccess: () => {
      toast.success(`Job ${job.number} closed. It no longer shows as open in the apps.`);
      setOpen(false);
      refresh();
    },
    onError: (err) => toast.error(apiErrorMessage(err, 'Could not close this job.')),
  });

  const decide = useMutation({
    mutationFn: (decision: 'RELEASE' | 'KEEP') => apiClient.post(`/service-requests/${job._id}/quit/decision`, { decision }),
    onSuccess: (_res, decision) => {
      toast.success(decision === 'RELEASE'
        ? `Job ${job.number} taken back. Assign it to someone else from this page.`
        : `Job ${job.number} stays with the technician. They have been told.`);
      refresh();
    },
    onError: (err) => toast.error(apiErrorMessage(err, 'Could not answer the request.')),
  });

  const isDecider = !!me && CLOSERS.has(me.role);
  const canTakeBack = TAKEBACK.has(job.status);
  const canClose = CLOSABLE.has(job.status) && isDecider;
  if (!job.quitRequest && !canClose) return null;

  return (
    <section className="space-y-3">
      {job.quitRequest && (
        <div className="flex items-start gap-3 border-2 border-amber-300 bg-amber-50 p-4 text-sm">
          <Hand className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <p className="font-bold text-amber-900">The technician asked to be taken off this job</p>
            <p className="mt-0.5 text-amber-800">&ldquo;{job.quitRequest.reason}&rdquo; · {timeAgo(job.quitRequest.at)}</p>
            {isDecider ? (
              <>
                <div className="mt-3 flex flex-wrap gap-2">
                  {canTakeBack && (
                    <ActionButton tone="orange" size="sm" icon={<Undo2 className="h-3.5 w-3.5" />} loading={decide.isPending && decide.variables === 'RELEASE'} disabled={decide.isPending} onClick={() => decide.mutate('RELEASE')}>
                      Approve: take job back
                    </ActionButton>
                  )}
                  <ActionButton tone="outline" size="sm" icon={<UserCheck className="h-3.5 w-3.5" />} loading={decide.isPending && decide.variables === 'KEEP'} disabled={decide.isPending} onClick={() => decide.mutate('KEEP')}>
                    Decline: keep with technician
                  </ActionButton>
                </div>
                <p className="mt-2 text-xs text-amber-700">
                  {canTakeBack
                    ? 'Taking it back removes it from the technician\'s open jobs; then assign it to someone else. Or close the job below.'
                    : 'The work on this job is already done, so it can\'t be handed back. Collect the payment, or close the job below.'}
                </p>
              </>
            ) : (
              <p className="mt-1 text-xs text-amber-700">An admin or the branch manager will take it back or keep it with the technician.</p>
            )}
          </div>
        </div>
      )}

      {canClose && !open && (
        <div className="flex justify-end">
          <ActionButton tone="ghostRed" size="sm" icon={<Ban className="h-3.5 w-3.5" />} onClick={() => setOpen(true)}>Close job</ActionButton>
        </div>
      )}

      {canClose && open && (
        <div className="border-2 border-red-200 bg-red-50/50 p-4">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#7f1d1d]"><Ban className="h-4 w-4" />Close job {job.number}</h3>
          <p className={LABEL}>Why</p>
          <div className="mb-3 flex flex-wrap gap-2">
            {REASONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => { setPreset(r); if (r === OLD_JOB) setTellCustomer(false); }}
                className={`border-2 px-3 py-1.5 text-xs font-bold ${preset === r ? 'border-[#dc2626] bg-white text-[#dc2626]' : 'border-gray-300 bg-white text-gray-600 hover:border-gray-400'}`}
              >
                {r}
              </button>
            ))}
          </div>
          <label className={LABEL} htmlFor={`close-note-${job._id}`}>Note (optional)</label>
          <input id={`close-note-${job._id}`} className={INPUT} value={note} maxLength={200} placeholder="Anything the team should know" onChange={(e) => setNote(e.target.value)} />
          <label className="mt-3 flex items-center gap-2 text-sm font-semibold text-gray-700">
            <input type="checkbox" checked={tellCustomer} onChange={(e) => setTellCustomer(e.target.checked)} />
            Send the customer a &ldquo;booking cancelled&rdquo; message
          </label>
          <p className="mt-2 text-xs text-gray-500">The job moves to Cancelled and leaves the technician&apos;s open jobs. Issued invoices are not cancelled here; cancel them on the invoice if needed.</p>
          <div className="mt-4 flex justify-end gap-2">
            <ActionButton tone="outline" size="sm" onClick={() => setOpen(false)} disabled={close.isPending}>Keep open</ActionButton>
            <ActionButton tone="red" size="sm" loading={close.isPending} disabled={!reason} onClick={() => close.mutate()}>Close job</ActionButton>
          </div>
        </div>
      )}
    </section>
  );
}
