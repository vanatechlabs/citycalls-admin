'use client';

import { useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { ArrowRight, Landmark } from 'lucide-react';
import { ActionButton, EmptyNote, FilterChips, INPUT, LABEL, NavyPanel, Pagination, Pill, type PillTone } from '@/components/admin-kit/AdminKit';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import { useBankChanges, useReviewBankChange, type BankAccount, type BankChange, type BankChangeStatus } from '@/lib/hooks/usePayouts';
import { Notice, PayoutDialog } from './PayoutDialog';
import { RevealAccount } from './RevealAccount';
import { timeText } from './payoutText';

const PAGE_SIZE = 20;
const STATUS: Record<BankChangeStatus, { label: string; tone: PillTone }> = {
  PENDING: { label: 'Waiting for you', tone: 'amber' }, APPROVED: { label: 'Approved', tone: 'green' }, REJECTED: { label: 'Rejected', tone: 'red' }, REPLACED: { label: 'Replaced by a newer one', tone: 'gray' },
};
const FILTERS: { value: BankChangeStatus | 'ALL'; label: string }[] = [{ value: 'PENDING', label: 'Waiting' }, { value: 'APPROVED', label: 'Approved' }, { value: 'REJECTED', label: 'Rejected' }, { value: 'ALL', label: 'All' }];

function Account({ title, account, revealId, changed }: { title: string; account: BankAccount | null; revealId?: string; changed?: Partial<Record<keyof BankAccount, boolean>> }) {
  const mark = (key: keyof BankAccount) => (changed?.[key] ? 'bg-[#fef3c7]' : '');
  return (
    <div className="min-w-0 flex-1 border-2 border-gray-100 bg-gray-50 px-3 py-2 text-sm text-[#334155]">
      <p className="text-xs font-bold text-gray-500 uppercase">{title}</p>
      {account ? (
        <>
          <p className={`font-semibold ${mark('accountHolderName')}`}>{account.accountHolderName || 'No name'}</p>
          <p className={mark('accountNumber')}>{revealId ? <RevealAccount id={revealId} masked={account.accountNumber} /> : <span className="font-mono">{account.accountNumber}</span>}</p>
          <p className={`font-mono text-xs ${mark('ifsc')}`}>{account.ifsc}</p>
        </>
      ) : <p className="text-gray-500">None saved</p>}
    </div>
  );
}

/** Vendors asking to be paid into another account. The old one stays in use until someone here approves. */
export function BankChanges() {
  const [status, setStatus] = useState<BankChangeStatus | 'ALL'>('PENDING');
  const [page, setPage] = useState(1);
  const [asking, setAsking] = useState<{ change: BankChange; decision: 'approve' | 'reject' } | null>(null);
  const changes = useBankChanges(status === 'ALL' ? undefined : status, page, PAGE_SIZE, true);
  const rows = changes.data?.rows ?? [];

  return (
    <NavyPanel title="Bank account changes" icon={<Landmark className="h-5 w-5" />} footer={<Pagination page={page} totalPages={changes.data?.totalPages ?? 1} total={changes.data?.total ?? 0} pageSize={PAGE_SIZE} onPage={setPage} />}>
      <div className="space-y-3 p-4">
        <p className="text-sm text-[#475569]">Money keeps going to the old account until you approve the new one. Call the vendor on the number you already have before you approve.</p>
        <FilterChips value={status} onChange={(value) => { setStatus(value); setPage(1); }} options={FILTERS.map((option) => (option.value === 'PENDING' ? { ...option, count: changes.data?.pending } : option))} />
        {changes.isLoading && Array.from({ length: 3 }, (_, i) => <div key={i} className="h-28 animate-pulse bg-gray-100" aria-busy />)}
        {changes.isError && <><Notice tone="red">{apiErrorMessage(changes.error, 'Could not load the bank changes.')}</Notice><ActionButton tone="outline" loading={changes.isFetching} onClick={() => void changes.refetch()}>Try again</ActionButton></>}
        {changes.isSuccess && rows.length === 0 && <EmptyNote icon={<Landmark className="h-5 w-5" />} title={status === 'PENDING' ? 'No bank change is waiting' : 'Nothing here'} text={status === 'PENDING' ? 'When a vendor asks for a new bank account in the Vendor app, it shows up here.' : undefined} />}
        {rows.map((change) => (
          <article key={change._id} className="space-y-3 border-2 border-gray-200 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {change.vendor ? <Link href={`/dashboard/vendors/${change.vendor._id}`} className="font-bold text-[#4B1426] hover:underline">{change.vendor.companyName}</Link> : <b>Vendor removed</b>}
              <Pill tone={STATUS[change.status].tone}>{STATUS[change.status].label}</Pill>
            </div>
            <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
              <Account title="Old account" account={change.previous} />
              <ArrowRight className="mx-auto h-5 w-5 shrink-0 rotate-90 text-gray-400 sm:rotate-0" aria-hidden />
              <Account title="New account" account={change} revealId={change._id} changed={change.previous ? { accountHolderName: change.previous.accountHolderName !== change.accountHolderName, accountNumber: change.previous.accountNumber !== change.accountNumber, ifsc: change.previous.ifsc !== change.ifsc } : undefined} />
            </div>
            <p className="text-xs text-gray-500">
              Asked by {change.requestedBy?.name ?? 'someone'} {change.source === 'PARTNER' ? 'in the Vendor app' : 'from the office'} · {timeText(change.requestedAt)}
              {change.reviewedAt && <> · {change.status === 'REJECTED' ? 'Rejected' : 'Approved'} by {change.reviewedBy?.name ?? 'someone'} · {timeText(change.reviewedAt)}</>}
            </p>
            {change.note && <p className="text-sm text-[#334155]">Note: {change.note}</p>}
            {change.status === 'PENDING' && (
              <div className="flex flex-wrap gap-2">
                <ActionButton size="sm" tone="green" onClick={() => setAsking({ change, decision: 'approve' })}>Approve new account</ActionButton>
                <ActionButton size="sm" tone="ghostRed" onClick={() => setAsking({ change, decision: 'reject' })}>Reject</ActionButton>
              </div>
            )}
          </article>
        ))}
      </div>
      {asking && <ReviewDialog {...asking} onClose={() => setAsking(null)} />}
    </NavyPanel>
  );
}

function ReviewDialog({ change, decision, onClose }: { change: BankChange; decision: 'approve' | 'reject'; onClose: () => void }) {
  const review = useReviewBankChange();
  const [note, setNote] = useState('');
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const approve = decision === 'approve';

  const save = async () => {
    setError(null);
    try {
      toast.success((await review.mutateAsync({ id: change._id, decision, note: note.trim() })).message);
      onClose();
    } catch (err) { setError(apiErrorMessage(err, 'Could not save this. Please try again.')); }
  };

  return (
    <PayoutDialog title={approve ? 'Approve the new account' : 'Reject the new account'} confirm={approve ? 'Approve' : 'Reject'} tone={approve ? 'green' : 'red'} saving={review.isPending} error={error} blocked={approve ? !checked : note.trim().length < 3} onSave={() => void save()} onClose={onClose}>
      <p><b>{change.vendor?.companyName ?? 'Vendor'}</b>{approve ? ': the next payments go to this account.' : ': payments stay on the old account.'}</p>
      <Account title="New account" account={change} revealId={change._id} />
      {approve && (
        <label className="flex items-start gap-2 font-semibold">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#3e8914]" checked={checked} disabled={review.isPending} onChange={(e) => setChecked(e.target.checked)} />
          I spoke to the vendor on the number we already had, and this account is theirs.
        </label>
      )}
      <div>
        <label className={LABEL} htmlFor="bank-note">{approve ? 'Note (optional)' : 'Reason'}</label>
        <textarea id="bank-note" rows={2} maxLength={300} className={INPUT} value={note} disabled={review.isPending} placeholder={approve ? 'For example: confirmed by phone' : 'For example: the name does not match the company'} onChange={(e) => setNote(e.target.value)} />
        {!approve && <p className="mt-1 text-xs text-gray-500">The vendor sees this in the app.</p>}
      </div>
    </PayoutDialog>
  );
}
