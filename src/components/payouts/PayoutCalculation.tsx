import type { PayoutCalculation as Figures, PayoutEntry, PayoutLine } from '@/lib/hooks/usePayouts';
import { Notice } from './PayoutDialog';
import { money } from './payoutText';

const ENTRY_TEXT: Record<PayoutEntry['type'], string> = { BONUS: 'Bonus', DEDUCTION: 'Deduction', CORRECTION: 'Correction', REFUND: 'Customer refund', REOPEN: 'Job opened again' };

function Step({ sign, label, value, hint, strong }: { sign?: '−' | '+' | '='; label: string; value: number; hint?: string; strong?: boolean }) {
  return (
    <div className={`flex items-start justify-between gap-4 px-3 py-1.5 ${strong ? 'border-t-2 border-gray-200 bg-gray-50 font-bold text-[#233D4D]' : ''}`}>
      <span className="min-w-0"><span className="inline-block w-4 text-gray-400">{sign}</span>{label}{hint && <span className="block pl-4 text-xs font-normal text-gray-500">{hint}</span>}</span>
      <span className="shrink-0 tabular-nums">{money(value)}</span>
    </div>
  );
}

/** From what the customer paid to what the vendor gets, one line per step. */
export function PayoutCalculation({ figures, lines, entries }: { figures: Figures; lines: PayoutLine[]; entries: PayoutEntry[] }) {
  const showCash = lines.some((line) => line.cashKept !== 0);
  return (
    <div className="space-y-3 text-sm text-[#334155]">
      {!figures.addsUp && <Notice tone="red">These figures do not add up to the saved amount. Do not pay this yet: look under “Check for problems” first.</Notice>}
      {lines.length > 0 && (
        <div className="overflow-x-auto border-2 border-gray-100">
          <table className="w-full border-collapse text-left text-xs">
            <thead><tr className="bg-gray-50 font-bold text-gray-500 uppercase"><th className="px-2 py-2 sm:px-3">Job</th><th className="px-2 py-2 text-right sm:px-3">Customer paid</th><th className="px-2 py-2 text-right sm:px-3">Commission</th>{showCash && <th className="px-2 py-2 text-right sm:px-3">Cash kept</th>}<th className="px-2 py-2 text-right sm:px-3">Vendor gets</th></tr></thead>
            <tbody className="divide-y divide-gray-100 tabular-nums">
              {lines.map((line) => (
                <tr key={`${line.vendorInvoiceNumber}:${line.serviceRequestId}`}>
                  <td className="px-2 py-2 sm:px-3"><a href={`/dashboard/service-requests/${line.serviceRequestId}`} className="font-mono font-bold text-[#4B1426] hover:underline">{line.jobNumber}</a>{line.service && <span className="block text-gray-500">{line.service}</span>}{line.invoiceNumber && <span className="block text-gray-400">Bill {line.invoiceNumber}</span>}</td>
                  <td className="px-2 py-2 text-right sm:px-3">{money(line.jobAmount)}</td>
                  <td className="px-2 py-2 text-right sm:px-3">{money(line.commissionAmount)}<span className="block text-gray-400">{line.commissionRate}%</span></td>
                  {showCash && <td className="px-2 py-2 text-right sm:px-3">{line.cashKept ? money(line.cashKept) : '—'}</td>}
                  <td className="px-2 py-2 text-right sm:px-3 font-bold">{money(line.net)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="border-2 border-gray-100">
        {lines.length > 0 && (
          <>
            <Step label="Customers paid" value={figures.jobAmount} hint={figures.taxes ? `GST of ${money(figures.taxes)} is included` : undefined} />
            <Step sign="−" label={`Our commission (${figures.commissionRate}%)`} value={figures.commissionAmount} />
            <Step sign="=" label="Vendor earned" value={figures.vendorBase} />
            {figures.cashKept !== 0 && <Step sign="−" label="Cash the vendor already took from customers" value={figures.cashKept} />}
          </>
        )}
        {entries.map((entry) => <Step key={entry.id} sign={entry.amount < 0 ? '−' : '+'} label={ENTRY_TEXT[entry.type]} value={Math.abs(entry.amount)} hint={`${entry.reason} · ${entry.by}`} />)}
        <Step sign="=" label={!lines.length ? 'Change to the next payout' : figures.net < 0 ? 'Vendor owes us' : 'To pay the vendor'} value={lines.length ? Math.abs(figures.net) : figures.net} strong />
      </div>
      {lines.some((line) => line.derived) && <p className="text-xs text-gray-500">This invoice is older than job-by-job figures, so the job lines are worked out from the customer’s bill.</p>}
    </div>
  );
}
