'use client';

import { CheckCircle2, RefreshCw, ShieldCheck } from 'lucide-react';
import { ActionButton, EmptyNote, NavyPanel, Pill } from '@/components/admin-kit/AdminKit';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import { usePayoutCheck } from '@/lib/hooks/usePayouts';
import { Notice } from './PayoutDialog';
import { dayText, money, timeText } from './payoutText';

/** Compares jobs, bills, invoices and payouts, and lists what doesn't match. It only reports. */
export function PayoutCheck({ onOpen }: { onOpen: (id: string) => void }) {
  const check = usePayoutCheck(true);
  const groups = check.data?.groups ?? [];
  return (
    <NavyPanel title="Check for problems" icon={<ShieldCheck className="h-5 w-5" />}
      actions={<ActionButton size="sm" tone="orange" icon={<RefreshCw className="h-3.5 w-3.5" />} loading={check.isFetching} onClick={() => void check.refetch()}>Check again</ActionButton>}>
      <div className="space-y-4 p-4">
        <p className="text-sm text-[#475569]">Compares finished jobs, customer bills, vendor invoices and payouts with each other. It only shows what does not match; nothing is changed by itself.{check.data && ` Checked ${timeText(check.data.checkedAt)}.`}</p>
        {check.isLoading && Array.from({ length: 4 }, (_, i) => <div key={i} className="h-14 animate-pulse bg-gray-100" aria-busy />)}
        {check.isError && <Notice tone="red">{apiErrorMessage(check.error, 'The check did not finish. Please try again.')}</Notice>}
        {check.data?.total === 0 && <EmptyNote icon={<CheckCircle2 className="h-6 w-6 text-[#3e8914]" />} title="Everything matches" text="No missing payouts, wrong amounts or double payments were found." />}
        {groups.filter((group) => group.count > 0).map((group) => (
          <details key={group.code} open={groups.filter((other) => other.count > 0).length <= 2} className="border-2 border-gray-200">
            <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 bg-gray-50 px-4 py-3">
              <span><b className="text-sm text-[#233D4D]">{group.title}</b><span className="block text-xs text-gray-500">{group.help}</span></span>
              <Pill tone={group.code === 'NO_PAYOUT' ? 'amber' : 'red'}>{group.count}</Pill>
            </summary>
            <ul className="divide-y divide-gray-100">
              {group.items.map((item, i) => (
                <li key={`${item.recordId ?? item.number ?? ''}:${i}`} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-sm text-[#334155]">
                  <div className="min-w-0">
                    <p>{item.text}</p>
                    <p className="text-xs text-gray-500">{[item.vendor, item.number, item.jobNumber && `Job ${item.jobNumber}`, item.since && `since ${dayText(item.since)}`].filter(Boolean).join(' · ')}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    {item.amount !== undefined && <b className="tabular-nums">{money(item.amount)}</b>}
                    {item.recordId && <ActionButton size="sm" tone="outline" onClick={() => onOpen(item.recordId!)}>Open</ActionButton>}
                  </div>
                </li>
              ))}
              {group.count > group.items.length && <li className="px-4 py-2 text-xs font-semibold text-gray-500">Showing the first {group.items.length} of {group.count}.</li>}
            </ul>
          </details>
        ))}
      </div>
    </NavyPanel>
  );
}
