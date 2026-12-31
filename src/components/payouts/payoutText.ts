import type { PillTone } from '@/components/admin-kit/AdminKit';
import type { PayoutBank, PayoutRow, PayoutState } from '@/lib/hooks/usePayouts';

// How payout figures and states are written on every payout screen.

/** With paise when there are any: what is shown must be what is paid. */
export function money(value: number): string {
  const text = Math.abs(value).toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(value) ? 0 : 2, maximumFractionDigits: 2 });
  return `${value < 0 ? '−' : ''}₹${text}`;
}
export const owed = (value: number) => (value < 0 ? `Owes us ${money(-value)}` : money(value));

const IST = { timeZone: 'Asia/Kolkata' } as const;
export const dayText = (iso?: string) => (iso ? new Date(iso).toLocaleDateString('en-IN', { ...IST, day: '2-digit', month: 'short', year: 'numeric' }) : '—');
export const timeText = (iso?: string) => (iso ? new Date(iso).toLocaleString('en-IN', { ...IST, day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—');
/** Today in India as YYYY-MM-DD, whatever the computer's clock is set to. */
export const today = () => new Date().toLocaleDateString('en-CA', IST);

export const STATE_TONE: Record<PayoutState, PillTone> = { PENDING: 'amber', APPROVED: 'blue', PROCESSING: 'purple', PAID: 'green', FAILED: 'red', ON_HOLD: 'gray', REJECTED: 'red' };
const STATE_TEXT: Record<PayoutState, string> = { PENDING: 'To approve', APPROVED: 'Approved', PROCESSING: 'Sent to bank', PAID: 'Paid', FAILED: 'Bank payment failed', ON_HOLD: 'On hold', REJECTED: 'Rejected' };

export function stateText(row: Pick<PayoutRow, 'state' | 'type'>): string {
  if (row.state !== 'APPROVED') return STATE_TEXT[row.state];
  return { JOBS: 'Approved, no payout yet', ADJUSTMENT: 'Waits for next payout', PAYOUT: 'Ready to pay' }[row.type];
}

export const jobsText = (row: Pick<PayoutRow, 'jobNumbers' | 'type'>) => {
  if (row.type === 'ADJUSTMENT' && !row.jobNumbers.length) return 'Extra entry, no job';
  const [first, ...rest] = row.jobNumbers;
  return first ? `${first}${rest.length ? ` and ${rest.length} more` : ''}` : 'No job';
};

/** What to say before money goes to this account; null when all is well. */
export function bankWarning(bank: PayoutBank | null): string | null {
  if (!bank || bank.state === 'MISSING') return 'This vendor has not given a bank account yet.';
  if (bank.state === 'REJECTED') return 'This vendor’s bank account was rejected in the document check. Ask for the right details first.';
  if (bank.changePending) return 'The vendor asked for a different bank account. The old one below stays in use until the change is approved.';
  return bank.state === 'NOT_VERIFIED' ? 'This bank account has not been verified yet.' : null;
}
