'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { useApproveReopenRequest, useRejectReopenRequest } from '@/lib/hooks/useReopenRequests';
import { ActionButton, EmptyNote, LABEL } from '@/components/admin-kit/AdminKit';
import { CandidateCard } from '@/components/dispatch/CandidateCard';
import { candidateKey, useRecommendations, type AssignCandidate } from '@/lib/hooks/useDispatch';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import { Choices, SaveBar, TextArea } from './FormBits';

type Decision = 'SAME' | 'DIFFERENT' | 'REJECT';

/**
 * Answers a customer who asked for another visit from the app. "Someone else"
 * is picked here, before the visit is made. When nobody could be given the
 * visit, `onDone` gets its id, to choose who goes.
 */
export function DecideReopenForm({ requestId, jobId, reason, onDone, onCancel }: { requestId: string; /** The finished job the customer is asking about. */ jobId: string; reason: string; onDone: (chooseFor?: string) => void; onCancel: () => void }) {
  const approve = useApproveReopenRequest();
  const reject = useRejectReopenRequest();
  const [decision, setDecision] = useState<Decision | ''>('');
  const [billing, setBilling] = useState<'NO_CHARGE' | 'CHARGEABLE'>('NO_CHARGE');
  const [why, setWhy] = useState('');
  const [person, setPerson] = useState<AssignCandidate | null>(null);
  const submit = () => {
    if (!decision) return;
    if (decision === 'REJECT') {
      reject.mutate({ id: requestId, reason: why.trim() }, { onSuccess: () => { toast.success('The customer is told that there is no new visit'); onDone(); } });
      return;
    }
    const chosen = decision === 'DIFFERENT' && person ? { assigneeType: person.assigneeType, assigneeId: person.assigneeId, technicianUserId: person.technicianUserId } : {};
    approve.mutate({ id: requestId, technician: decision, billing, ...chosen }, {
      onSuccess: ({ newServiceRequest, assigned, note }) => {
        if (assigned) toast.success(`Repeat visit ${newServiceRequest.number} given to ${decision === 'DIFFERENT' && person ? person.name : 'the same technician'}`);
        else toast.warning(note ?? `Repeat visit ${newServiceRequest.number} made. Choose who goes.`);
        onDone(assigned ? undefined : newServiceRequest._id);
      },
    });
  };
  return (
    <div className="space-y-4">
      <blockquote className="border-l-4 border-[#DE802B] bg-[#fef3c7]/50 px-3 py-2 text-sm font-semibold text-[#334155]">“{reason}”</blockquote>
      <Choices<Decision> label="Your decision" value={decision} onChange={setDecision} options={[
        { value: 'SAME', label: 'Send the same technician', hint: 'A repeat visit is made and given to them' },
        { value: 'DIFFERENT', label: 'Send someone else', hint: 'You choose who goes' },
        { value: 'REJECT', label: 'No new visit', hint: 'The customer gets your reason' },
      ]} />
      {decision && decision !== 'REJECT' && (
        <Choices<'NO_CHARGE' | 'CHARGEABLE'> label="Does the customer pay for this visit?" value={billing} onChange={setBilling} options={[
          { value: 'NO_CHARGE', label: 'No, it is free', hint: 'No bill, and no payout for the partner' }, { value: 'CHARGEABLE', label: 'Yes, charge as usual' },
        ]} />
      )}
      {decision === 'DIFFERENT' && <PickSomeoneElse jobId={jobId} chosen={person} onPick={setPerson} disabled={approve.isPending} />}
      {decision === 'REJECT' && <TextArea id="reopen-why" label="Reason for the customer" value={why} onChange={setWhy} />}
      <SaveBar tone={decision === 'REJECT' ? 'red' : 'green'} label={decision === 'DIFFERENT' && person ? `Send ${person.name}` : 'Save decision'} saving={approve.isPending || reject.isPending} disabled={!decision || (decision === 'DIFFERENT' && !person) || (decision === 'REJECT' && why.trim().length < 3)}
        error={approve.error ?? reject.error} onSave={submit} onCancel={onCancel} />
    </div>
  );
}

function PickSomeoneElse({ jobId, chosen, onPick, disabled }: { jobId: string; chosen: AssignCandidate | null; onPick: (c: AssignCandidate) => void; disabled: boolean }) {
  const { data, isLoading, error, refetch } = useRecommendations(jobId);
  if (isLoading) return <div className="h-20 animate-pulse bg-gray-100" aria-busy />;
  if (!data) {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3 text-sm font-semibold text-[#b91c1c]">
        {apiErrorMessage(error, 'Could not work out who can go.')}
        <ActionButton tone="outline" size="sm" onClick={() => void refetch()}>Try again</ActionButton>
      </div>
    );
  }
  const people = data.eligible.filter((c) => !c.current);
  return (
    <div className="space-y-2">
      <p className={LABEL}>Who should go? ({people.length})</p>
      {people.length === 0 && <div className="border-2 border-gray-100"><EmptyNote title="Nobody else qualifies for this job right now" text="Send the same technician, or fix what is missing in someone’s profile." /></div>}
      <div className="max-h-[28rem] space-y-2 overflow-y-auto">
        {people.map((c, i) => {
          const picked = !!chosen && candidateKey(chosen) === candidateKey(c);
          return (
            <CandidateCard key={candidateKey(c)} candidate={c} best={i === 0 && !c.declinedReason}>
              <ActionButton size="sm" tone={picked ? 'green' : 'outline'} disabled={disabled} onClick={() => onPick(c)}>{picked ? 'Chosen' : 'Choose'}</ActionButton>
            </CandidateCard>
          );
        })}
      </div>
    </div>
  );
}
