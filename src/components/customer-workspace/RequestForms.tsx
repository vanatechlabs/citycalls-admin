'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { INPUT, LABEL } from '@/components/admin-kit/AdminKit';
import {
  useAddNote, useAskCancellation, useCancelRequest, useDecideCancellation, useMoveCall, useOfficeStatus, useRescheduleRequest,
  type OfficeStep, type RequestRow,
} from '@/lib/hooks/useCustomerWorkspace';
import { callMoves, moveMeta, type CallMove } from '@/lib/registrations/constants';
import type { RegistrationStatus } from '@/lib/hooks/useRegistrations';
import { formatDate } from '@/lib/registrations/format';
import { Choices, SaveBar, TextArea, type FormProps } from './FormBits';
import { SlotPicker, type Visit } from './SlotPicker';
import { customerKey, indiaDay, STEP_WORDS } from './requestText';

// What the office can do with one request, one small form each.
type Props = FormProps & { row: RequestRow };

/** Marking a step for the technician, when their phone is off or they rang in. */
export function OfficeStatusForm({ row, onDone, onCancel }: Props) {
  const save = useOfficeStatus();
  const [to, setTo] = useState<OfficeStep | ''>('');
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [collected, setCollected] = useState('');
  const done = to === 'COMPLETED';
  const missing = !to || reason.trim().length < 2 || (done && note.trim().length < 2);
  const submit = () => {
    if (!to || missing) return;
    save.mutate({ row, input: { to, reason: reason.trim(), ...(done ? { completion: { note: note.trim(), ...(Number(collected) > 0 ? { collected: Number(collected) } : {}) } } : {}) } }, {
      onSuccess: () => { toast.success(`Marked: ${STEP_WORDS[to].label}`); onDone(); },
    });
  };
  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-600">The technician normally marks these steps in the partner app. Use this when they told you on the phone.</p>
      <Choices<OfficeStep> label="What happened?" value={to} onChange={setTo} options={(row.officeSteps ?? []).map((step) => ({ value: step, ...STEP_WORDS[step] }))} />
      <TextArea id="step-reason" label="Why is the office marking it?" value={reason} onChange={setReason} placeholder="For example: technician called, his phone battery is empty" />
      {done && (
        <>
          <TextArea id="step-note" label="How do you know the work is finished?" value={note} onChange={setNote} max={1000} placeholder="For example: customer confirmed on the phone, AC is cooling" />
          <div className="max-w-xs">
            <label className={LABEL} htmlFor="step-collected">Money the technician collected (₹), if any</label>
            <input id="step-collected" type="number" min={0} className={INPUT} value={collected} onChange={(e) => setCollected(e.target.value)} />
            <p className="mt-1 text-xs text-gray-500">Only noted here. Record the payment itself under Finance.</p>
          </div>
        </>
      )}
      <SaveBar label="Save status" saving={save.isPending} disabled={missing} error={save.error} onSave={submit} onCancel={onCancel} />
    </div>
  );
}

/** Moving a website or phone call that is not a job yet. */
export function MoveCallForm({ row, onDone, onCancel }: Props) {
  const save = useMoveCall();
  const [move, setMove] = useState<CallMove | ''>('');
  const [note, setNote] = useState('');
  const submit = () => {
    if (!move || !note.trim()) return;
    save.mutate({ row, input: { move, note: note.trim() } }, { onSuccess: () => { toast.success(`Moved to ${move === 'ACTIVE' ? 'Open' : moveMeta(move).label}`); onDone(); } });
  };
  return (
    <div className="space-y-4">
      {/* Pending Parts only for home appliances; "Active" is called Open here */}
      <Choices<CallMove> label="Move to" value={move} onChange={setMove} options={callMoves({ status: row.status as RegistrationStatus, partPending: row.partPending, serviceCategory: row.businessCategory ?? undefined }).map((m) => ({ value: m, label: m === 'ACTIVE' ? 'Move to Open' : moveMeta(m).action }))} />
      <TextArea id="move-note" label="Note" value={note} onChange={setNote} max={1000} placeholder={move ? moveMeta(move).notePlaceholder : 'What was agreed with the customer?'} />
      <SaveBar label="Save status" saving={save.isPending} disabled={!move || !note.trim()} error={save.error} onSave={submit} onCancel={onCancel} />
    </div>
  );
}

export function RescheduleForm({ row, onDone, onCancel }: Props) {
  const save = useRescheduleRequest();
  const own: Visit = { date: row.scheduled.date ? indiaDay(row.scheduled.date) : '', slot: row.scheduled.slot ?? '' };
  const [visit, setVisit] = useState<Visit>({ date: own.date >= indiaDay() ? own.date : indiaDay(), slot: '' });
  const [reason, setReason] = useState('');
  const submit = () => save.mutate({ row, input: { scheduledDate: visit.date, scheduledSlot: visit.slot, ...(reason.trim() ? { reason: reason.trim() } : {}) } }, {
    onSuccess: () => { toast.success('Visit moved'); onDone(); },
  });
  return (
    <div className="space-y-4">
      <SlotPicker value={visit} onChange={setVisit} branchId={row.branch?.id} pincode={row.address.pinCode} serviceRequestId={row.id} serviceName={row.service} />
      <TextArea id="move-reason" label="Reason (shown in the history)" value={reason} onChange={setReason} placeholder="For example: customer is out of town" />
      <SaveBar label="Move the visit" saving={save.isPending} disabled={!visit.date || !visit.slot} error={save.error} onSave={submit} onCancel={onCancel} />
    </div>
  );
}

type Whose = 'CUSTOMER' | 'PARTNER' | 'OFFICE';
export function CancelForm({ row, onDone, onCancel }: Props) {
  const save = useCancelRequest();
  const [cancelledBy, setCancelledBy] = useState<Whose | ''>('');
  const [reason, setReason] = useState('');
  const [tell, setTell] = useState(true);
  const submit = () => cancelledBy && save.mutate({ row, input: { cancelledBy, reason: reason.trim(), notifyCustomer: tell } }, { onSuccess: () => { toast.success('Booking cancelled'); onDone(); } });
  return (
    <div className="space-y-4">
      <p className="text-sm font-semibold text-[#b91c1c]">A cancelled booking can’t be opened again. If the customer only wants another day, change the time instead.</p>
      <Choices<Whose> label="Who wants to cancel?" value={cancelledBy} onChange={setCancelledBy} options={[{ value: 'CUSTOMER', label: 'The customer' }, { value: 'PARTNER', label: 'The technician or partner' }, { value: 'OFFICE', label: 'Our office' }]} />
      <TextArea id="cancel-reason" label="Reason" value={reason} onChange={setReason} placeholder="For example: customer got it repaired elsewhere" />
      <label className="flex items-center gap-2 text-sm font-semibold text-[#334155]"><input type="checkbox" className="h-4 w-4 accent-[#3e8914]" checked={tell} onChange={(e) => setTell(e.target.checked)} />Tell the customer that the booking is cancelled</label>
      <SaveBar tone="red" label="Cancel this booking" saving={save.isPending} disabled={!cancelledBy || reason.trim().length < 3} error={save.error} onSave={submit} onCancel={onCancel} />
    </div>
  );
}

/** For staff who may not cancel by themselves at this stage. */
export function AskCancellationForm({ row, onDone, onCancel }: Props) {
  const save = useAskCancellation();
  const [reason, setReason] = useState('');
  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-600">At this stage an admin or the branch manager decides. The booking goes on until they answer.</p>
      <TextArea id="ask-cancel" label="Why should it be cancelled?" value={reason} onChange={setReason} />
      <SaveBar tone="orange" label="Send to the manager" saving={save.isPending} disabled={reason.trim().length < 3} error={save.error}
        onSave={() => save.mutate({ row, input: { reason: reason.trim() } }, { onSuccess: () => { toast.success('Sent for a decision'); onDone(); } })} onCancel={onCancel} />
    </div>
  );
}

export function DecideCancellationForm({ row, onDone, onCancel }: Props) {
  const save = useDecideCancellation();
  const [decision, setDecision] = useState<'APPROVE' | 'REJECT' | ''>('');
  const [note, setNote] = useState('');
  const asked = row.cancellationRequest;
  return (
    <div className="space-y-4">
      {asked && (
        <blockquote className="border-l-4 border-[#DE802B] bg-[#fef3c7]/50 px-3 py-2 text-sm">
          <p className="font-semibold text-[#334155]">“{asked.reason}”</p>
          <p className="mt-1 text-xs text-gray-500">{asked.requestedBy ?? 'Asked'} · {formatDate(asked.requestedAt)}</p>
        </blockquote>
      )}
      <Choices<'APPROVE' | 'REJECT'> label="Your decision" value={decision} onChange={setDecision} options={[{ value: 'APPROVE', label: 'Yes, cancel the booking' }, { value: 'REJECT', label: 'No, the booking goes on' }]} />
      <TextArea id="decide-note" label="Note" value={note} onChange={setNote} placeholder="What did you agree with the customer?" />
      <SaveBar tone={decision === 'APPROVE' ? 'red' : 'green'} label={decision === 'APPROVE' ? 'Cancel the booking' : 'Save decision'} saving={save.isPending} disabled={!decision || note.trim().length < 3} error={save.error}
        onSave={() => decision && save.mutate({ row, input: { decision, note: note.trim() } }, { onSuccess: () => { toast.success(decision === 'APPROVE' ? 'Booking cancelled' : 'The booking goes on'); onDone(); } })} onCancel={onCancel} />
    </div>
  );
}

/** A note about the customer, or about one of their requests. */
export function NoteForm({ customer, requestKey, onDone, onCancel }: FormProps & { customer: string; requestKey?: string }) {
  const save = useAddNote();
  const [note, setNote] = useState('');
  return (
    <div className="space-y-3">
      <TextArea id="customer-note" label="Note" value={note} onChange={setNote} max={1000} placeholder="Only the office sees this" />
      <SaveBar label="Save note" saving={save.isPending} disabled={!note.trim()} error={save.error}
        onSave={() => save.mutate({ customer, note: note.trim(), requestKey }, { onSuccess: () => { toast.success('Note saved'); onDone(); } })} onCancel={onCancel} />
    </div>
  );
}

export const RequestNoteForm = ({ row, ...rest }: Props) => <NoteForm customer={customerKey(row)} requestKey={row.key} {...rest} />;
