'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Star } from 'lucide-react';
import { INPUT, LABEL } from '@/components/admin-kit/AdminKit';
import { HAPPY_OUTCOME, useRecordHappyCallOutcome, type HappyCallOutcome } from '@/lib/hooks/useHappyCalls';
import { Choices, SaveBar, TextArea, type FormProps } from './FormBits';
import { indiaDay } from './requestText';

type Outcome = Exclude<HappyCallOutcome, 'PENDING'>;
const HINT: Record<Outcome, string> = {
  SUCCESSFUL: 'Work is fine, nothing more to do',
  CUSTOMER_DISSATISFIED: 'The office gets an alert',
  FOLLOW_UP_REQUIRED: 'Something is still open, call again',
  SCHEDULED: 'The customer asked for a call at another time',
  ATTEMPTED: 'Nobody picked up, we try again',
  UNREACHABLE: 'Tried enough, stop calling',
};
const ORDER: Outcome[] = ['SUCCESSFUL', 'CUSTOMER_DISSATISFIED', 'FOLLOW_UP_REQUIRED', 'SCHEDULED', 'ATTEMPTED', 'UNREACHABLE'];
const SPOKE: Outcome[] = ['SUCCESSFUL', 'CUSTOMER_DISSATISFIED', 'FOLLOW_UP_REQUIRED'];
const AGAIN: Outcome[] = ['FOLLOW_UP_REQUIRED', 'SCHEDULED'];

/** Writing down one follow-up call. It never changes the finished job. */
export function HappyCallForm({ id, rating: known, remarks: said, onDone, onCancel }: FormProps & { id: string; rating?: number; remarks?: string }) {
  const save = useRecordHappyCallOutcome(id);
  const [outcome, setOutcome] = useState<Outcome | ''>('');
  const [rating, setRating] = useState(known ?? 0);
  const [remarks, setRemarks] = useState(said ?? '');
  const [next, setNext] = useState('');
  const spoke = outcome !== '' && SPOKE.includes(outcome);
  const again = outcome !== '' && AGAIN.includes(outcome);
  const missing = !outcome || (again && !next) || (outcome === 'CUSTOMER_DISSATISFIED' && !remarks.trim());
  const submit = () => {
    if (!outcome || missing) return;
    save.mutate({ outcomeStatus: outcome, remarks: remarks.trim() || undefined, ...(spoke && rating ? { customerSatisfaction: rating } : {}), ...(again ? { nextFollowUpDate: next } : {}) }, {
      onSuccess: () => { toast.success(`Saved: ${HAPPY_OUTCOME[outcome].label}`); onDone(); },
    });
  };
  return (
    <div className="space-y-4">
      {!!known && <p className="border-l-4 border-[#2563eb] bg-[#dbeafe]/50 px-3 py-2 text-sm text-[#1d4ed8]">The customer already gave {known} out of 5 in the app{said ? `: “${said}”` : ''}.</p>}
      <Choices<Outcome> label="How did the call go?" value={outcome} onChange={setOutcome} options={ORDER.map((value) => ({ value, label: HAPPY_OUTCOME[value].label, hint: HINT[value] }))} />
      {spoke && (
        <div>
          <p className={LABEL}>Rating from the customer</p>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <button key={star} type="button" aria-label={`${star} out of 5`} aria-pressed={rating === star} onClick={() => setRating(star)} className="p-1">
                <Star className={`h-7 w-7 ${rating >= star ? 'fill-yellow-400 text-yellow-400' : 'text-gray-300'}`} />
              </button>
            ))}
          </div>
        </div>
      )}
      {again && (
        <div className="max-w-xs">
          <label className={LABEL} htmlFor="next-call">Call again on</label>
          <input id="next-call" type="date" className={INPUT} min={indiaDay()} value={next} onChange={(e) => setNext(e.target.value)} />
        </div>
      )}
      <TextArea id="happy-remarks" label={outcome === 'CUSTOMER_DISSATISFIED' ? 'What went wrong?' : 'What did the customer say?'} value={remarks} onChange={setRemarks} max={1000} />
      {outcome === 'CUSTOMER_DISSATISFIED' && <p className="text-xs text-gray-500">If someone has to go again, use “Send again” on the job after saving this.</p>}
      <SaveBar label="Save call" saving={save.isPending} disabled={missing} error={save.error} onSave={submit} onCancel={onCancel} />
    </div>
  );
}
