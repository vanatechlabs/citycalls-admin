'use client';

import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { FilterChips, INPUT, LABEL } from '@/components/admin-kit/AdminKit';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import {
  useAddAdjustment, useApproveInvoices, useMakePayout, usePayoutStep, useRecordPayment, useUploadPaymentProof, useVendorChoices,
  type AdjustmentType, type MoneyTile, type PayoutDetail, type PayoutRow, type PayoutStep,
} from '@/lib/hooks/usePayouts';
import { Notice, PayoutDialog } from './PayoutDialog';
import { RevealAccount } from './RevealAccount';
import { bankWarning, money, owed, today } from './payoutText';

const total = (values: number[]) => Math.round(values.reduce((sum, value) => sum + value, 0) * 100) / 100;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

function byVendor(rows: PayoutRow[]) {
  const groups = new Map<string, { vendor: PayoutRow['vendor']; rows: PayoutRow[] }>();
  for (const row of rows) groups.set(row.vendor.id, { vendor: row.vendor, rows: [...(groups.get(row.vendor.id)?.rows ?? []), row] });
  return [...groups.values()];
}

function VendorTotals({ groups, note }: { groups: ReturnType<typeof byVendor>; note?: (vendorId: string) => string | undefined }) {
  return (
    <ul className="divide-y divide-gray-100 border-2 border-gray-100">
      {groups.map(({ vendor, rows }) => (
        <li key={vendor.id} className="flex items-start justify-between gap-3 px-3 py-2">
          <span className="min-w-0"><b className="block truncate text-[#4B1426]">{vendor.name}</b><span className="text-xs text-gray-500">{plural(rows.length, 'invoice')}{note?.(vendor.id)}</span></span>
          <b className="shrink-0">{owed(total(rows.map((row) => row.amount)))}</b>
        </li>
      ))}
    </ul>
  );
}

// ─── Approve ────────────────────────────────────────────────────────────────

export function ApproveDialog({ rows, onClose, onDone }: { rows: PayoutRow[]; onClose: () => void; onDone: () => void }) {
  const approve = useApproveInvoices();
  const [error, setError] = useState<string | null>(null);
  const sum = total(rows.map((row) => row.amount));

  const save = async () => {
    setError(null);
    try {
      // The server adds the invoices up again and refuses when it isn't this total.
      const { data } = await approve.mutateAsync({ ids: rows.map((row) => row.id), expectedTotal: sum });
      if (data.approved.length) toast.success(`${plural(data.approved.length, 'invoice')} approved`);
      if (!data.failed.length) { onDone(); return; }
      const reasons = [...new Set(data.failed.map((item) => item.reason))];
      setError(`${plural(data.failed.length, 'invoice')} could not be approved: ${reasons.join(' ')}`);
    } catch (err) { setError(apiErrorMessage(err, 'Could not approve. Please try again.')); }
  };

  return (
    <PayoutDialog title={`Approve ${plural(rows.length, 'invoice')}`} confirm={`Approve ${owed(sum)}`} saving={approve.isPending} error={error} onSave={() => void save()} onClose={onClose}>
      <p>You agree that these amounts are right. No money moves yet: someone else records the payment later.</p>
      <VendorTotals groups={byVendor(rows)} />
      <p className="flex justify-between text-base font-bold text-[#233D4D]"><span>Total</span><span>{owed(sum)}</span></p>
    </PayoutDialog>
  );
}

// ─── Make payouts ───────────────────────────────────────────────────────────

/** One payout per vendor from approved invoices. */
export function MakePayoutsDialog({ rows, waiting, onClose, onDone }: {
  rows: PayoutRow[]; waiting: ({ vendorId: string } & MoneyTile)[]; onClose: () => void; onDone: (madeId?: string) => void;
}) {
  const make = useMakePayout();
  const [failed, setFailed] = useState<{ ids: string[]; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const groups = byVendor(rows).filter((group) => !failed || failed.ids.includes(group.vendor.id));
  const extra = (vendorId: string) => waiting.find((entry) => entry.vendorId === vendorId);

  const save = async () => {
    setSaving(true);
    const made: string[] = [];
    const problems: { id: string; text: string }[] = [];
    for (const { vendor, rows: own } of groups) {
      try { made.push((await make.mutateAsync({ vendorId: vendor.id, vendorInvoiceIds: own.map((row) => row.id) })).data._id); }
      catch (err) { problems.push({ id: vendor.id, text: `${vendor.name}: ${apiErrorMessage(err, 'could not make the payout.')}` }); }
    }
    setSaving(false);
    if (made.length) toast.success(`${plural(made.length, 'payout')} ready to pay`);
    if (problems.length) setFailed({ ids: problems.map((item) => item.id), text: problems.map((item) => item.text).join(' ') });
    else onDone(made.length === 1 ? made[0] : undefined);
  };

  return (
    <PayoutDialog title={groups.length === 1 ? 'Make a payout' : `Make ${groups.length} payouts`} confirm={failed ? 'Try again' : 'Make payout'} tone="navy" saving={saving} error={failed?.text} onSave={() => void save()} onClose={onClose}>
      <p>Each vendor gets one payout with the invoices below. Pay it from your bank, then record the payment here.</p>
      <VendorTotals groups={groups} note={(vendorId) => { const entry = extra(vendorId); return entry ? ` · ${plural(entry.count, 'waiting entry').replace('entrys', 'entries')} (${money(entry.amount)}) will be added` : undefined; }} />
    </PayoutDialog>
  );
}

// ─── Steps with a reason or a short yes ─────────────────────────────────────

const STEPS: Record<PayoutStep, { title: string; text: string; field?: 'reason' | 'note'; placeholder?: string; confirm: string; tone: 'green' | 'red' | 'navy' | 'orange'; done: string }> = {
  hold: { title: 'Put on hold', text: 'Nobody can approve or pay this until the hold is taken off.', field: 'reason', placeholder: 'For example: customer says the repair failed, we are checking', confirm: 'Put on hold', tone: 'orange', done: 'Put on hold' },
  release: { title: 'Continue with this', text: 'It goes back to where it was before.', field: 'note', placeholder: 'What was checked (optional)', confirm: 'Take off hold', tone: 'green', done: 'It can go on now' },
  reject: { title: 'Reject', text: 'The vendor is not paid for this. You can bring it back later if this was a mistake.', field: 'reason', placeholder: 'For example: this job was already settled in cash', confirm: 'Reject', tone: 'red', done: 'Rejected' },
  processing: { title: 'Sent to the bank', text: 'Use this when you have started the bank transfer but it is not finished. Record the payment when the bank confirms it.', confirm: 'Yes, it is on its way', tone: 'navy', done: 'Marked as sent to the bank' },
  fail: { title: 'The bank payment failed', text: 'The payout stays open and can be paid again.', field: 'reason', placeholder: 'For example: the bank returned it, account number is wrong', confirm: 'Mark as failed', tone: 'red', done: 'Marked as failed' },
  retry: { title: 'Pay again', text: 'The payout goes back to “Ready to pay”. The failed try stays in its history. Check the bank account first.', confirm: 'Get it ready again', tone: 'green', done: 'Ready to pay again' },
};

export function StepDialog({ step, record, onClose, onDone }: { step: PayoutStep; record: Pick<PayoutRow, 'id' | 'number' | 'state'>; onClose: () => void; onDone: () => void }) {
  const run = usePayoutStep();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const bringBack = step === 'release' && record.state === 'REJECTED';
  const about = bringBack ? { ...STEPS.release, title: 'Bring it back', text: 'It goes back to “To approve” and has to be approved again.', confirm: 'Bring it back' } : STEPS[step];

  const save = async () => {
    setError(null);
    try {
      await run.mutateAsync({ id: record.id, step, ...(about.field ? { [about.field]: text.trim() } : {}) });
      toast.success(`${record.number}: ${about.done}`);
      onDone();
    } catch (err) { setError(apiErrorMessage(err, 'Could not save this. Please try again.')); }
  };

  return (
    <PayoutDialog title={`${about.title}: ${record.number}`} confirm={about.confirm} tone={about.tone} saving={run.isPending} error={error} blocked={about.field === 'reason' && text.trim().length < 3} onSave={() => void save()} onClose={onClose}>
      <p>{about.text}</p>
      {about.field && (
        <div>
          <label className={LABEL} htmlFor="payout-step-text">{about.field === 'reason' ? 'Reason' : 'Note'}</label>
          <textarea id="payout-step-text" rows={3} maxLength={500} className={INPUT} value={text} disabled={run.isPending} placeholder={about.placeholder} onChange={(e) => setText(e.target.value)} />
          {about.field === 'reason' && <p className="mt-1 text-xs text-gray-500">{step === 'hold' ? 'Saved in the history. The vendor does not see these words.' : 'Saved in the history. The vendor can see these words, so keep them plain and polite.'}</p>}
        </div>
      )}
    </PayoutDialog>
  );
}

// ─── Bonus, deduction, correction ───────────────────────────────────────────

const TYPES: Record<AdjustmentType, { label: string; help: string }> = {
  BONUS: { label: 'Bonus', help: 'Extra money for the vendor.' },
  DEDUCTION: { label: 'Deduction', help: 'Money taken off, for example a penalty or a damaged part.' },
  CORRECTION: { label: 'Correction', help: 'Puts a mistake right. Choose which way it goes.' },
};

export function AdjustmentDialog({ detail, onNextPayout, onClose, onDone }: {
  /** Missing: for a vendor picked in the form. */
  detail?: Pick<PayoutDetail, 'id' | 'number' | 'vendor'>;
  onNextPayout: boolean;
  onClose: () => void;
  onDone: () => void;
}) {
  const add = useAddAdjustment();
  const [type, setType] = useState<AdjustmentType>('BONUS');
  const [direction, setDirection] = useState<'MORE' | 'LESS'>('MORE');
  const [amountText, setAmountText] = useState('');
  const [reason, setReason] = useState('');
  const [vendor, setVendor] = useState<{ id: string; name: string } | null>(detail?.vendor ?? null);
  const [error, setError] = useState<string | null>(null);
  // Sending the same entry again (a lost connection, a second click) must not
  // make two; a changed entry is a new one.
  const sent = useRef<{ content: string; key: string } | null>(null);

  const validAmount = /^\d{1,7}(\.\d{1,2})?$/.test(amountText.trim()) && Number(amountText) > 0;
  const amount = validAmount ? Number(amountText) : 0;
  const less = type === 'DEDUCTION' || (type === 'CORRECTION' && direction === 'LESS');

  const save = async () => {
    if (!vendor) return;
    setError(null);
    const body = { type, amount: type === 'CORRECTION' && less ? -amount : amount, reason: reason.trim() };
    const content = JSON.stringify([vendor.id, body]);
    if (sent.current?.content !== content) sent.current = { content, key: crypto.randomUUID() };
    try {
      const { message } = await add.mutateAsync({ ...body, idempotencyKey: sent.current.key, target: detail ? { payoutId: detail.id, onNextPayout } : { vendorId: vendor.id } });
      toast.success(message);
      onDone();
    } catch (err) { setError(apiErrorMessage(err, 'Could not save this. Please try again.')); }
  };

  return (
    <PayoutDialog title={onNextPayout ? 'Entry for the next payout' : `Change the amount: ${detail?.number}`} confirm={validAmount ? `${less ? 'Take off' : 'Add'} ${money(amount)}` : 'Save'} tone={less ? 'red' : 'green'} saving={add.isPending} error={error}
      blocked={!vendor || !validAmount || reason.trim().length < 3} onSave={() => void save()} onClose={onClose}>
      {onNextPayout && <p>{detail ? 'This payout can’t be changed any more.' : 'For something that has no payout yet.'} The entry waits and goes on the vendor’s next payout by itself.</p>}
      {!detail && <VendorPicker value={vendor} onChange={setVendor} />}
      <div>
        <p className={LABEL}>What is it?</p>
        <FilterChips<AdjustmentType> value={type} onChange={setType} options={(Object.keys(TYPES) as AdjustmentType[]).map((value) => ({ value, label: TYPES[value].label }))} />
        <p className="mt-1 text-xs text-gray-500">{TYPES[type].help}</p>
      </div>
      {type === 'CORRECTION' && <FilterChips<'MORE' | 'LESS'> value={direction} onChange={setDirection} options={[{ value: 'MORE', label: 'Vendor gets more' }, { value: 'LESS', label: 'Vendor gets less' }]} />}
      <div>
        <label className={LABEL} htmlFor="payout-amount">Amount in rupees</label>
        <input id="payout-amount" inputMode="decimal" autoComplete="off" className={INPUT} value={amountText} disabled={add.isPending} placeholder="For example 250 or 250.50" onChange={(e) => setAmountText(e.target.value)} />
        {amountText.trim() !== '' && !validAmount && <p className="mt-1 text-xs font-semibold text-[#b91c1c]">Type a plain amount above zero, without a minus or comma.</p>}
      </div>
      <div>
        <label className={LABEL} htmlFor="payout-reason">Reason</label>
        <textarea id="payout-reason" rows={2} maxLength={500} className={INPUT} value={reason} disabled={add.isPending} placeholder="For example: extra travel for job CC-1024" onChange={(e) => setReason(e.target.value)} />
        <p className="mt-1 text-xs text-gray-500">The vendor sees this next to the amount.</p>
      </div>
    </PayoutDialog>
  );
}

function VendorPicker({ value, onChange }: { value: { id: string; name: string } | null; onChange: (vendor: { id: string; name: string } | null) => void }) {
  const [q, setQ] = useState('');
  const choices = useVendorChoices(q.trim());
  if (value) {
    return (
      <div className="flex items-center justify-between gap-3 border-2 border-gray-100 bg-gray-50 px-3 py-2">
        <b className="text-[#4B1426]">{value.name}</b>
        <button type="button" className="text-xs font-bold text-[#2563eb] hover:underline" onClick={() => onChange(null)}>Change</button>
      </div>
    );
  }
  return (
    <div>
      <label className={LABEL} htmlFor="payout-vendor">Vendor</label>
      <input id="payout-vendor" autoComplete="off" className={INPUT} value={q} placeholder="Type the vendor’s name" onChange={(e) => setQ(e.target.value)} />
      <ul className="max-h-40 overflow-y-auto border-2 border-t-0 border-gray-100">
        {choices.isError && <li className="px-3 py-2 text-xs font-semibold text-[#b91c1c]">Could not load the vendors.</li>}
        {choices.data?.length === 0 && <li className="px-3 py-2 text-xs text-gray-500">No vendor with that name.</li>}
        {(choices.data ?? []).map((vendor) => (
          <li key={vendor._id}><button type="button" className="w-full px-3 py-1.5 text-left font-semibold hover:bg-gray-50" onClick={() => onChange({ id: vendor._id, name: vendor.companyName })}>{vendor.companyName}</button></li>
        ))}
      </ul>
    </div>
  );
}

// ─── Record a payment ───────────────────────────────────────────────────────

const PROOF_TYPES = 'application/pdf,image/jpeg,image/png';

/** Writes down a payment that was already made in the bank. Moves no money. */
export function PaymentDialog({ detail, onClose, onDone }: { detail: PayoutDetail; onClose: () => void; onDone: () => void }) {
  const pay = useRecordPayment();
  const upload = useUploadPaymentProof();
  const [reference, setReference] = useState('');
  const [paidAt, setPaidAt] = useState(today);
  const [note, setNote] = useState('');
  const [proof, setProof] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const uploaded = useRef<{ file: File; id: string } | null>(null);
  const fromVendor = detail.amount < 0;
  const warning = fromVendor ? null : bankWarning(detail.bank);
  const saving = pay.isPending || upload.isPending;
  const tooLarge = !!proof && proof.size > 10 * 1024 * 1024;

  const save = async () => {
    setError(null);
    try {
      if (proof && uploaded.current?.file !== proof) uploaded.current = { file: proof, id: await upload.mutateAsync({ id: detail.id, file: proof }) };
      await pay.mutateAsync({ id: detail.id, reference: reference.trim(), paidAt, note: note.trim(), expectedAmount: detail.amount, evidenceFileId: proof ? uploaded.current?.id : undefined });
      toast.success(`${detail.number} recorded as paid`);
      onDone();
    } catch (err) { setError(apiErrorMessage(err, 'Could not record the payment. Please try again.')); }
  };

  return (
    <PayoutDialog title={fromVendor ? `Record money received: ${detail.number}` : `Record the payment: ${detail.number}`} confirm={`Record ${money(Math.abs(detail.amount))}`} saving={saving} error={error}
      blocked={!reference.trim() || !paidAt || tooLarge} onSave={() => void save()} onClose={onClose}>
      <p>{fromVendor ? 'Use this after the vendor has paid us back.' : 'Make the payment in your bank first. This page only writes it down; it does not send money.'} After saving, the payout can’t be changed.</p>
      <div className="flex items-center justify-between border-2 border-gray-100 bg-gray-50 px-3 py-2"><span className="font-semibold">{detail.vendor.name}</span><b className="text-lg text-[#233D4D]">{money(Math.abs(detail.amount))}</b></div>
      {warning && <Notice tone="amber">{warning}</Notice>}
      {!fromVendor && detail.bank?.account && <p className="text-xs text-gray-600">To {detail.bank.holder ?? 'account'} · <RevealAccount id={detail.vendor.id} masked={detail.bank.account} /> · <span className="font-mono">{detail.bank.ifsc}</span></p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={LABEL} htmlFor="pay-reference">Bank reference (UTR)</label>
          <input id="pay-reference" autoComplete="off" maxLength={100} className={INPUT} value={reference} disabled={saving} placeholder={fromVendor ? 'Their UTR or our receipt number' : 'From your bank'} onChange={(e) => setReference(e.target.value)} />
        </div>
        <div>
          <label className={LABEL} htmlFor="pay-date">Paid on</label>
          <input id="pay-date" type="date" max={today()} className={INPUT} value={paidAt} disabled={saving} onChange={(e) => setPaidAt(e.target.value)} />
        </div>
      </div>
      <div>
        <label className={LABEL} htmlFor="pay-proof">Bank slip or screenshot (optional)</label>
        <input id="pay-proof" type="file" accept={PROOF_TYPES} disabled={saving} className="w-full text-xs file:mr-3 file:border-2 file:border-gray-300 file:bg-white file:px-3 file:py-1.5 file:font-bold" onChange={(e) => setProof(e.target.files?.[0] ?? null)} />
        <p className={`mt-1 text-xs ${tooLarge ? 'font-semibold text-[#b91c1c]' : 'text-gray-500'}`}>{tooLarge ? 'This file is larger than 10 MB. Choose a smaller one.' : 'Photo (JPG, PNG) or PDF, up to 10 MB. Only the office can open it.'}</p>
      </div>
      <div>
        <label className={LABEL} htmlFor="pay-note">Note (optional)</label>
        <textarea id="pay-note" rows={2} maxLength={1000} className={INPUT} value={note} disabled={saving} onChange={(e) => setNote(e.target.value)} />
      </div>
    </PayoutDialog>
  );
}
