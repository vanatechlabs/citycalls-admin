'use client';

import { useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { Banknote, FileText, History, Landmark } from 'lucide-react';
import { ActionButton, Pill } from '@/components/admin-kit/AdminKit';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import { paymentProofLink, usePayoutDetail, type PayoutAction, type PayoutDetail, type PayoutStep } from '@/lib/hooks/usePayouts';
import { AdjustmentDialog, ApproveDialog, MakePayoutsDialog, PaymentDialog, StepDialog } from './PayoutActionDialogs';
import { PayoutCalculation } from './PayoutCalculation';
import { Notice } from './PayoutDialog';
import { RevealAccount } from './RevealAccount';
import { STATE_TONE, bankWarning, dayText, money, owed, stateText, timeText } from './payoutText';

const BUTTONS: Record<PayoutAction, { label: string; tone: 'green' | 'navy' | 'outline' | 'ghostRed' }> = {
  approve: { label: 'Approve', tone: 'green' },
  createPayout: { label: 'Make payout', tone: 'navy' },
  pay: { label: 'Record payment', tone: 'green' },
  retry: { label: 'Pay again', tone: 'green' },
  release: { label: 'Take off hold', tone: 'green' },
  process: { label: 'Sent to the bank', tone: 'outline' },
  adjust: { label: 'Bonus or deduction', tone: 'outline' },
  nextPayout: { label: 'Entry for next payout', tone: 'outline' },
  hold: { label: 'Put on hold', tone: 'outline' },
  fail: { label: 'Bank payment failed', tone: 'ghostRed' },
  reject: { label: 'Reject', tone: 'ghostRed' },
};
const ORDER = Object.keys(BUTTONS) as PayoutAction[];
const STEP_OF: Partial<Record<PayoutAction, PayoutStep>> = { hold: 'hold', release: 'release', reject: 'reject', process: 'processing', fail: 'fail', retry: 'retry' };

export function PayoutDrawer({ id, onClose, onOpen, onVendor }: { id: string | null; onClose: () => void; onOpen: (id: string) => void; onVendor: (vendorId: string) => void }) {
  const detail = usePayoutDetail(id);
  return (
    <Sheet open={!!id} onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent className="gap-0 overflow-y-auto bg-white data-[side=right]:w-full data-[side=right]:sm:max-w-2xl">
        {detail.data
          ? <Body key={detail.data.id} detail={detail.data} onOpen={onOpen} onVendor={onVendor} />
          : (
            <div className="space-y-3 p-6">
              <SheetTitle>Payout</SheetTitle>
              {detail.isError
                ? <><Notice tone="red">{apiErrorMessage(detail.error, 'Could not load this payout.')}</Notice><ActionButton tone="outline" loading={detail.isFetching} onClick={() => void detail.refetch()}>Try again</ActionButton></>
                : Array.from({ length: 5 }, (_, i) => <div key={i} className="h-14 animate-pulse bg-gray-100" aria-busy />)}
            </div>
          )}
      </SheetContent>
    </Sheet>
  );
}

function Section({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return <section className="border-t-2 border-gray-100 px-4 py-4 sm:px-6"><h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-[#233D4D]">{icon}{title}</h3>{children}</section>;
}

function Body({ detail, onOpen, onVendor }: { detail: PayoutDetail; onOpen: (id: string) => void; onVendor: (vendorId: string) => void }) {
  const [asking, setAsking] = useState<PayoutAction | null>(null);
  const [opening, setOpening] = useState(false);
  const close = () => setAsking(null);
  const open = ['PENDING', 'APPROVED', 'PROCESSING', 'FAILED', 'ON_HOLD'].includes(detail.state);
  const warning = open && detail.type !== 'ADJUSTMENT' && detail.amount > 0 ? bankWarning(detail.bank) : null;
  const step = asking && STEP_OF[asking];
  const actions = ORDER.filter((action) => detail.actions.includes(action));

  const openProof = async () => {
    setOpening(true);
    try {
      const link = document.createElement('a');
      link.href = await paymentProofLink(detail.id);
      link.target = '_blank';
      link.click();
      // Long enough for the new tab to read it.
      setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
    } catch (err) { toast.error(err instanceof Error ? err.message : 'Could not open the payment proof.'); } finally { setOpening(false); }
  };

  return (
    <>
      <header className="space-y-3 p-4 pr-12 sm:p-6 sm:pr-14">
        <div className="flex flex-wrap items-center gap-2">
          <SheetTitle className="font-mono text-base font-bold text-[#233D4D]">{detail.number}</SheetTitle>
          <Pill tone={STATE_TONE[detail.state]}>{stateText(detail)}</Pill>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <Link href={`/dashboard/vendors/${detail.vendor.id}`} className="text-lg font-bold text-[#4B1426] hover:underline">{detail.vendor.name}</Link>
            <button type="button" className="block text-xs font-bold text-[#2563eb] hover:underline" onClick={() => onVendor(detail.vendor.id)}>Show only this vendor</button>
          </div>
          <p className={`text-2xl font-bold tabular-nums ${detail.amount < 0 ? 'text-[#b91c1c]' : 'text-[#233D4D]'}`}>{detail.type === 'ADJUSTMENT' ? money(detail.amount) : owed(detail.amount)}</p>
        </div>

        {detail.hold && <Notice tone="amber">On hold since {dayText(detail.hold.at)}: {detail.hold.reason}</Notice>}
        {detail.state === 'FAILED' && detail.failure && <Notice tone="red">The bank payment failed on {dayText(detail.failure.at)}: {detail.failure.reason}</Notice>}
        {detail.state === 'REJECTED' && detail.reason && <Notice tone="red">Rejected: {detail.reason}</Notice>}
        {warning && <Notice tone="amber">{warning}</Notice>}
        {detail.payBlockedReason && <Notice tone="blue">{detail.payBlockedReason}</Notice>}

        {actions.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {actions.map((action) => (
              <ActionButton key={action} size="sm" tone={BUTTONS[action].tone} disabled={action === 'pay' && !!detail.payBlockedReason} onClick={() => setAsking(action)}>
                {action === 'release' && detail.state === 'REJECTED' ? 'Bring it back' : action === 'pay' && detail.amount < 0 ? 'Record money received' : BUTTONS[action].label}
              </ActionButton>
            ))}
          </div>
        )}
      </header>

      <Section title="How the amount is made" icon={<FileText className="h-4 w-4" />}>
        <PayoutCalculation figures={detail.calculation} lines={detail.lines} entries={detail.adjustmentEntries} />
        {open && detail.waitingForNextPayout.length > 0 && (
          <div className="mt-3 border-2 border-[#93c5fd] bg-[#eff6ff] px-3 py-2 text-xs text-[#1e40af]">
            <p className="font-bold">Waiting for this vendor’s next payout. These are added when the payout is made:</p>
            <ul className="mt-1 list-disc pl-4">{detail.waitingForNextPayout.map((entry) => <li key={entry.id}>{money(entry.amount)} · {entry.reason}</li>)}</ul>
          </div>
        )}
      </Section>

      {detail.state === 'PAID' ? (
        <Section title="Payment" icon={<Banknote className="h-4 w-4" />}>
          <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
            <Fact label="Paid on" value={dayText(detail.paidAt)} />
            <Fact label="Bank reference" value={detail.reference ?? '—'} mono />
            <Fact label="Recorded by" value={`${detail.paidBy ?? '—'}${detail.sameApprover ? ' (also approved it, as Super Admin)' : ''}`} />
            {detail.note && <Fact label="Note" value={detail.note} />}
          </dl>
          {detail.evidence && <ActionButton className="mt-3" size="sm" tone="outline" loading={opening} onClick={() => void openProof()}>Open bank slip</ActionButton>}
        </Section>
      ) : detail.type !== 'ADJUSTMENT' && (
        <Section title="Bank account" icon={<Landmark className="h-4 w-4" />}>
          {detail.bank?.account
            ? <p className="text-sm text-[#334155]">{detail.bank.holder ?? 'Name not given'}<span className="block text-xs text-gray-600"><RevealAccount id={detail.vendor.id} masked={detail.bank.account} /> · <span className="font-mono">{detail.bank.ifsc ?? 'IFSC missing'}</span></span></p>
            : <p className="text-sm text-gray-500">No bank account saved for this vendor.</p>}
          {detail.bank?.state === 'VERIFIED' && !detail.bank.changePending && <Pill tone="green" className="mt-2">Verified</Pill>}
        </Section>
      )}

      <Section title="History" icon={<History className="h-4 w-4" />}>
        {detail.history.length === 0 && <p className="text-sm text-gray-500">Nothing recorded yet.</p>}
        <ol className="space-y-3 border-l-2 border-gray-200 pl-4">
          {[...detail.history].reverse().map((item) => (
            <li key={item.id} className="relative text-sm text-[#334155]">
              <span className="absolute top-1.5 -left-[21px] h-2 w-2 rounded-full bg-[#233D4D]" />
              <p className="font-bold">{item.text}{item.amount !== undefined && <span className="font-semibold text-gray-600"> · {money(item.amount)}</span>}{item.about && item.about !== detail.number && <span className="font-mono text-xs font-normal text-gray-500"> {item.about}</span>}</p>
              {item.reason && <p>{item.reason}</p>}
              {item.note && <p className="text-xs font-semibold text-[#92400e]">{item.note}</p>}
              <p className="text-xs text-gray-500">{item.by.name} · {timeText(item.at)}</p>
            </li>
          ))}
        </ol>
      </Section>

      {asking === 'approve' && <ApproveDialog rows={[detail]} onClose={close} onDone={close} />}
      {asking === 'createPayout' && <MakePayoutsDialog rows={[detail]} waiting={waitingTile(detail)} onClose={close} onDone={(madeId) => { close(); if (madeId) onOpen(madeId); }} />}
      {asking === 'pay' && <PaymentDialog detail={detail} onClose={close} onDone={close} />}
      {(asking === 'adjust' || asking === 'nextPayout') && <AdjustmentDialog detail={detail} onNextPayout={asking === 'nextPayout'} onClose={close} onDone={close} />}
      {step && <StepDialog step={step} record={detail} onClose={close} onDone={close} />}
    </>
  );
}

const waitingTile = (detail: PayoutDetail) => (detail.waitingForNextPayout.length
  ? [{ vendorId: detail.vendor.id, count: detail.waitingForNextPayout.length, amount: Math.round(detail.waitingForNextPayout.reduce((sum, entry) => sum + entry.amount, 0) * 100) / 100 }]
  : []);

function Fact({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return <div className="min-w-0"><dt className="text-xs font-bold text-gray-500 uppercase">{label}</dt><dd className={`break-words text-[#334155] ${mono ? 'font-mono' : 'font-semibold'}`}>{value}</dd></div>;
}
