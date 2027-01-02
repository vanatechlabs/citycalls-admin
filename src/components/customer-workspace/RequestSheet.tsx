'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import {
  ArrowLeft, Ban, CalendarClock, ClipboardCheck, ExternalLink, Loader2, MapPin, MessageCircle, Navigation, NotebookPen, Phone, RotateCcw, SmilePlus, UserCheck, UserCog, Wrench, type LucideIcon,
} from 'lucide-react';
import { ActionButton, EmptyNote, LABEL, Pill, SELECT, SELECT_ARROW } from '@/components/admin-kit/AdminKit';
import { AssignPanel } from '@/components/dispatch/AssignPanel';
import { PartnerSheet } from '@/components/partners/PartnerSheet';
import { AutoAssignLine } from '@/components/dispatch/AutoAssignLine';
import { TrackPanel } from '@/components/dispatch/TrackPanel';
import { HAPPY_OUTCOME, type HappyCallOutcome } from '@/lib/hooks/useHappyCalls';
import { customerProfilePath } from '@/lib/hooks/useCustomerProfiles';
import { useRefreshRequest, useRequestRow, type RequestAction, type RequestRow } from '@/lib/hooks/useCustomerWorkspace';
import { useBranches } from '@/lib/hooks/useOrganization';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import { ConvertForm } from './ConvertForm';
import { DecideReopenForm } from './DecideReopenForm';
import { HappyCallForm } from './HappyCallForm';
import { AskCancellationForm, CancelForm, DecideCancellationForm, MoveCallForm, OfficeStatusForm, RequestNoteForm, RescheduleForm } from './RequestForms';
import { Timeline } from './Timeline';
import { customerKey, GROUP, placeText, requestPage, SOURCE, statusWords, technicianOf, telLink, visitText, whatsAppLink } from './requestText';

// STATUS: a choice of the status moves a job has (a step, reopen, cancel).
export type SheetView = 'DETAILS' | 'STATUS' | Exclude<RequestAction, 'CONTACT'>;

/** The actions that change where a booking stands, for All Bookings → Change status. */
export const STATUS_ACTIONS = ['MOVE_CALL', 'CHANGE_STATUS', 'REOPEN', 'CANCEL', 'REQUEST_CANCELLATION'] as const;
/** What Change status opens: a call's own status form, the one move a job has, or a choice. */
export function statusView(row: RequestRow): SheetView | null {
  const moves = STATUS_ACTIONS.filter((a) => row.actions.includes(a));
  if (!moves.length) return null;
  if (moves.includes('MOVE_CALL')) return 'MOVE_CALL';
  return moves.length === 1 ? moves[0] : 'STATUS';
}
export interface SheetTarget { key: string; view: SheetView; row?: RequestRow }

export const ACTION: Record<Exclude<RequestAction, 'CONTACT'>, { label: string; icon: LucideIcon; title: string }> = {
  ASSIGN: { label: 'Assign', icon: UserCheck, title: 'Who should go?' },
  REASSIGN: { label: 'Reassign', icon: UserCog, title: 'Give the job to someone else' },
  TRACK: { label: 'Track', icon: Navigation, title: 'Where the job stands' },
  CONVERT: { label: 'Make a job', icon: Wrench, title: 'Make a job from this call' },
  CHANGE_STATUS: { label: 'Change status', icon: ClipboardCheck, title: 'Mark a step for the technician' },
  MOVE_CALL: { label: 'Change status', icon: ClipboardCheck, title: 'Change the status of this call' },
  RESCHEDULE: { label: 'Change time', icon: CalendarClock, title: 'Move the visit' },
  DECIDE_CANCELLATION: { label: 'Answer cancellation', icon: Ban, title: 'The customer wants to cancel' },
  CANCEL: { label: 'Cancel booking', icon: Ban, title: 'Cancel this booking' },
  REQUEST_CANCELLATION: { label: 'Ask to cancel', icon: Ban, title: 'Ask the manager to cancel' },
  DECIDE_REOPEN: { label: 'Answer visit request', icon: RotateCcw, title: 'The customer wants another visit' },
  REOPEN: { label: 'Send again', icon: RotateCcw, title: 'Send a technician again' },
  HAPPY_CALL: { label: 'Happy call', icon: SmilePlus, title: 'Follow-up call' },
  NOTE: { label: 'Add note', icon: NotebookPen, title: 'Add a note' },
};
const MAIN: RequestAction[] = ['ASSIGN', 'REASSIGN', 'TRACK', 'DECIDE_CANCELLATION', 'DECIDE_REOPEN'];

/** Everything about one request, and everything the office can do with it, beside the list. */
export function RequestSheet({ target, onClose, showHistory = true }: { target: SheetTarget | null; onClose: () => void; showHistory?: boolean }) {
  return (
    <PartnerSheet open={!!target} onClose={onClose} title={target?.row ? `${target.row.customer.name} · ${target.row.number}` : 'Request'} description={target?.row ? [target.row.service, visitText(target.row), placeText(target.row)].filter(Boolean).join(' · ') : undefined}>
      {target && <Body key={`${target.key}:${target.view}`} target={target} onClose={onClose} showHistory={showHistory} />}
    </PartnerSheet>
  );
}

function Body({ target, onClose, showHistory }: { target: SheetTarget; onClose: () => void; showHistory: boolean }) {
  const [key, setKey] = useState(target.key);
  const [view, setView] = useState<SheetView>(target.view);
  const { data: row, isError, error, isLoading, refetch } = useRequestRow(key, target.row);
  const refresh = useRefreshRequest();

  if (isLoading) return <p className="flex items-center gap-2 p-6 text-sm text-gray-500"><Loader2 className="h-4 w-4 animate-spin" />Loading…</p>;
  if (!row) {
    return (
      <div className="p-6 text-center">
        <EmptyNote title="Could not open this request" text={isError ? apiErrorMessage(error, 'Check your connection and try again.') : undefined} />
        <ActionButton tone="outline" onClick={() => void refetch()}>Try again</ActionButton>
      </div>
    );
  }

  // Opened straight for one thing: going back closes the sheet.
  const back = () => (target.view === 'DETAILS' ? setView('DETAILS') : onClose());
  const saved = () => setView('DETAILS');
  const openJob = (jobId: string, next: SheetView) => { setKey(`job:${jobId}`); setView(next); };

  const panel = (): ReactNode => {
    switch (view) {
      case 'DETAILS': return <Details row={row} onAct={setView} showHistory={showHistory} onOpenRequest={(next) => { setKey(next); setView('DETAILS'); }} />;
      case 'STATUS': return <StatusChooser row={row} onPick={setView} />;
      case 'CONVERT': return <ConvertForm row={row} thenAssign={false} onDone={(id) => openJob(id, 'DETAILS')} onCancel={back} />;
      case 'ASSIGN':
        // A call has to be a job first; then the same sheet goes on to the technicians.
        if (row.kind === 'registration') return <ConvertForm row={row} thenAssign onDone={(id) => openJob(id, 'ASSIGN')} onCancel={back} />;
        return <AssignSection row={row} mode="assign" onDone={() => { saved(); void refresh(row.key); }} />;
      case 'REASSIGN': return <AssignSection row={row} mode="reassign" onDone={() => { saved(); void refresh(row.key); }} />;
      case 'REOPEN': return <AssignSection row={row} mode="reopen" onDone={() => { saved(); void refresh(row.key); }} />;
      case 'TRACK': return <TrackPanel serviceRequestId={row.id} />;
      case 'CHANGE_STATUS': return <OfficeStatusForm row={row} onDone={saved} onCancel={back} />;
      case 'MOVE_CALL': return <MoveCallForm row={row} onDone={saved} onCancel={back} />;
      case 'RESCHEDULE': return <RescheduleForm row={row} onDone={saved} onCancel={back} />;
      case 'CANCEL': return <CancelForm row={row} onDone={saved} onCancel={back} />;
      case 'REQUEST_CANCELLATION': return <AskCancellationForm row={row} onDone={saved} onCancel={back} />;
      case 'DECIDE_CANCELLATION': return <DecideCancellationForm row={row} onDone={saved} onCancel={back} />;
      case 'NOTE': return <RequestNoteForm row={row} onDone={saved} onCancel={back} />;
      case 'HAPPY_CALL':
        return row.happyCall && <HappyCallForm id={row.happyCall.id} rating={row.happyCall.rating} remarks={row.happyCall.remarks} onDone={() => { saved(); void refresh(row.key); }} onCancel={back} />;
      case 'DECIDE_REOPEN':
        return row.reopenRequest && (
          <DecideReopenForm requestId={row.reopenRequest.id} jobId={row.id} reason={row.reopenRequest.reason} onCancel={back}
            onDone={(chooseFor) => { void refresh(row.key); if (chooseFor) openJob(chooseFor, 'ASSIGN'); else saved(); }} />
        );
    }
  };

  return (
    <div className="space-y-4 p-4 sm:p-5">
      {view !== 'DETAILS' && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-[#23471d]">{view === 'STATUS' ? 'Change status' : view === 'ASSIGN' && row.kind === 'registration' ? 'Check the booking, then choose who goes' : ACTION[view].title}</h3>
          <button type="button" onClick={() => setView('DETAILS')} className="flex items-center gap-1 text-xs font-bold text-blue-700 hover:underline"><ArrowLeft className="h-3.5 w-3.5" />Request details</button>
        </div>
      )}
      {panel()}
    </div>
  );
}

function AssignSection({ row, mode, onDone }: { row: RequestRow; mode: 'assign' | 'reassign' | 'reopen'; onDone: () => void }) {
  const [chosen, setChosen] = useState('');
  const { data: branches, isLoading } = useBranches({ active: true });
  const branchId = row.branch?.id ?? chosen;
  return (
    <div className="space-y-4">
      {!row.branch && mode !== 'reopen' && (
        <div>
          <label className={LABEL} htmlFor="assign-branch">Branch</label>
          <select id="assign-branch" className={SELECT} style={{ backgroundImage: SELECT_ARROW }} value={chosen} onChange={(e) => setChosen(e.target.value)}>
            <option value="">{isLoading ? 'Loading branches…' : 'Choose a branch…'}</option>
            {branches?.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
          </select>
          <p className="mt-1 text-xs text-gray-500">No branch covers this address by itself. Choose one to see who can go.</p>
        </div>
      )}
      {mode === 'assign' && !branchId && <AutoAssignLine serviceRequestId={row.id} />}
      {(branchId || mode === 'reopen') && <AssignPanel key={`${row.id}:${branchId}`} serviceRequestId={row.id} mode={mode} branchId={branchId || null} hideJob onDone={onDone} />}
    </div>
  );
}

const STATUS_CHOICES: { action: (typeof STATUS_ACTIONS)[number]; label: string; hint: string; icon: LucideIcon; tone: string }[] = [
  { action: 'CHANGE_STATUS', label: 'Mark a step', hint: 'Accepted, on the way, arrived, work started, on hold, work done…', icon: ClipboardCheck, tone: 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:border-emerald-400' },
  { action: 'REOPEN', label: 'Reopen', hint: 'Send a technician again for this job', icon: RotateCcw, tone: 'border-violet-200 bg-violet-50 text-violet-800 hover:border-violet-400' },
  { action: 'CANCEL', label: 'Cancel booking', hint: 'Cancelled by the customer, the partner or the office', icon: Ban, tone: 'border-red-200 bg-red-50 text-red-700 hover:border-red-400' },
  { action: 'REQUEST_CANCELLATION', label: 'Ask to cancel', hint: 'The manager decides', icon: Ban, tone: 'border-red-200 bg-red-50 text-red-700 hover:border-red-400' },
];

/** All Bookings → Change status on a job: the moves it has now. */
function StatusChooser({ row, onPick }: { row: RequestRow; onPick: (view: SheetView) => void }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {STATUS_CHOICES.filter((c) => row.actions.includes(c.action)).map(({ action, label, hint, icon: Icon, tone }) => (
        <button key={action} type="button" onClick={() => onPick(action)} className={`flex items-start gap-2.5 rounded-lg border-2 px-3 py-2.5 text-left transition-colors ${tone}`}>
          <Icon className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            <span className="block text-sm font-bold">{label}</span>
            <span className="block text-xs font-medium opacity-80">{hint}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return <div className="min-w-0"><dt className="text-[11px] font-bold text-gray-500 uppercase">{label}</dt><dd className="mt-0.5 text-sm wrap-break-word text-[#233D4D]">{children}</dd></div>;
}

export function ContactLinks({ phone, name }: { phone: string; name: string }) {
  const link = 'inline-flex h-9 items-center gap-1.5 border-2 px-3 text-sm font-bold';
  return (
    <>
      <a href={telLink(phone)} aria-label={`Call ${name}`} className={`${link} border-[#3e8914] text-[#2f6b0f] hover:bg-[#e8f5e9]`}><Phone className="h-4 w-4" />Call</a>
      <a href={whatsAppLink(phone)} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${name}`} className={`${link} border-[#25a55a] text-[#1a7d42] hover:bg-[#e8f5e9]`}><MessageCircle className="h-4 w-4" />WhatsApp</a>
    </>
  );
}

function Details({ row, onAct, showHistory, onOpenRequest }: { row: RequestRow; onAct: (view: SheetView) => void; showHistory: boolean; onOpenRequest: (key: string) => void }) {
  const actions = row.actions.filter((a): a is Exclude<RequestAction, 'CONTACT'> => a !== 'CONTACT');
  const main = actions.filter((a) => MAIN.includes(a));
  const rest = actions.filter((a) => !MAIN.includes(a));
  const technician = technicianOf(row);
  const happy = row.happyCall && HAPPY_OUTCOME[row.happyCall.status as HappyCallOutcome];
  const button = (action: (typeof actions)[number]) => {
    const { label, icon: Icon } = ACTION[action];
    const tone = action === 'ASSIGN' ? 'green' : action === 'TRACK' ? 'navy' : MAIN.includes(action) ? 'orange' : action === 'CANCEL' || action === 'REQUEST_CANCELLATION' ? 'ghostRed' : 'outline';
    return <ActionButton key={action} tone={tone} icon={<Icon className="h-4 w-4" />} onClick={() => onAct(action)}>{label}</ActionButton>;
  };
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-base font-bold text-[#4B1426]">{row.number}</span>
        <Pill tone={GROUP[row.statusGroup].tone}>{statusWords(row)}</Pill>
        <Pill tone={SOURCE[row.source].tone}>{row.sourceLabel}</Pill>
        {row.reopenCount > 0 && <Pill tone="purple">Repeat visits: {row.reopenCount}</Pill>}
      </div>

      {row.cancellationRequest && <Notice title="Wants to cancel" text={row.cancellationRequest.reason} />}
      {row.reopenRequest && <Notice title="Wants another visit" text={row.reopenRequest.reason} />}
      {row.quitRequest && <Notice title="The technician wants to give the job back" text={row.quitRequest.reason} />}

      {(main.length > 0 || row.statusGroup === 'UNASSIGNED') && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">{main.map(button)}</div>
          {row.kind === 'job' && row.statusGroup === 'UNASSIGNED' && <AutoAssignLine serviceRequestId={row.id} />}
        </div>
      )}

      <dl className="grid gap-4 border-2 border-gray-100 p-4 sm:grid-cols-2">
        <Fact label="Customer">
          {row.customer.code ? <Link href={customerProfilePath(row.customer.code)} className="font-bold text-blue-700 hover:underline">{row.customer.name}</Link> : <b>{row.customer.name}</b>}
          <span className="block text-xs text-gray-500">{row.customer.phone}{row.customer.code ? ` · ${row.customer.code}` : ''}</span>
        </Fact>
        <Fact label="Service">{row.service ?? 'Not chosen'}</Fact>
        <Fact label="Visit">{visitText(row)}{row.scheduled.toConfirm && <span className="block text-xs font-bold text-[#b45309]">Only a wish so far. Agree the time with the customer.</span>}</Fact>
        <Fact label="Address"><span className="inline-flex items-start gap-1"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#DE802B]" />{placeText(row) || 'No address'}</span></Fact>
        <Fact label="Technician">
          {technician ? <><b>{technician.name}</b>{technician.under && <span className="block text-xs text-gray-500">{technician.under}</span>}{technician.phone && <a href={telLink(technician.phone)} className="block text-xs font-bold text-blue-700">{technician.phone}</a>}</> : 'Nobody yet'}
        </Fact>
        <Fact label="Branch">{row.branch?.name ?? 'Not decided'}</Fact>
        {row.payment && <Fact label="Payment">{row.payment.status === 'PAID' ? 'Paid online' : 'Not paid'}{row.payment.amount ? ` · ₹${row.payment.amount.toLocaleString('en-IN')}` : ''}</Fact>}
        {row.happyCall && <Fact label="Happy call">{happy?.label ?? row.happyCall.status}{row.happyCall.rating ? ` · ${row.happyCall.rating} out of 5` : ''}</Fact>}
      </dl>

      <div className="flex flex-wrap gap-2">
        {row.actions.includes('CONTACT') && <ContactLinks phone={row.customer.phone} name={row.customer.name} />}
        {rest.map(button)}
        <Link href={requestPage(row)} className="inline-flex h-9 items-center gap-1.5 border-2 border-gray-300 px-3 text-sm font-bold text-[#334155] hover:border-[#233D4D]"><ExternalLink className="h-4 w-4" />Full page</Link>
      </div>

      {showHistory && (
        <section>
          <h3 className="mb-2 border-b-2 border-gray-200 pb-1 text-sm font-bold text-[#23471d]">History of this customer</h3>
          <Timeline customer={customerKey(row)} onOpenRequest={onOpenRequest} />
        </section>
      )}
    </div>
  );
}

function Notice({ title, text }: { title: string; text: string }) {
  return <div className="border-l-4 border-[#DE802B] bg-[#fef3c7]/60 px-3 py-2 text-sm"><p className="font-bold text-[#b45309]">{title}</p><p className="text-[#334155]">{text}</p></div>;
}
