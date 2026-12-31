'use client';

import { Suspense, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { Download, Plus } from 'lucide-react';
import { ActionButton, AdminPage, StatBox } from '@/components/admin-kit/AdminKit';
import { BankChanges } from '@/components/payouts/BankChanges';
import { AdjustmentDialog } from '@/components/payouts/PayoutActionDialogs';
import { PayoutCheck } from '@/components/payouts/PayoutCheck';
import { Notice, PayoutDialog } from '@/components/payouts/PayoutDialog';
import { PayoutDrawer } from '@/components/payouts/PayoutDrawer';
import { PayoutList } from '@/components/payouts/PayoutList';
import { StaffCash } from '@/components/payouts/StaffCash';
import { money, today } from '@/components/payouts/payoutText';
import { usePermission } from '@/lib/hooks/useAuth';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import { useCashCollections } from '@/lib/hooks/useVendorApp';
import { downloadPayouts, useBankChanges, usePayoutSummary, useSettlePaidJobs, type MoneyTile, type PayoutFilters, type PayoutState } from '@/lib/hooks/usePayouts';

// All money between us and the field, in one place:
// - partner vendors: an invoice is made by itself for every paid job (cash the
//   vendor kept comes off). Approve it, make a payout, pay it in the bank, and
//   record the bank reference here.
// - our own technicians: cash they collected waits until the office counts it in.
// Filters live in the address, so a view can be bookmarked, shared and reached
// again with the Back button.

const TABS = ['payouts', 'bank', 'check', 'cash'] as const;
type Tab = (typeof TABS)[number];
const STATES: PayoutState[] = ['PENDING', 'APPROVED', 'PROCESSING', 'PAID', 'FAILED', 'ON_HOLD', 'REJECTED'];
const PARAM = { q: 'q', state: 'state', vendorId: 'vendor', businessCategory: 'category', from: 'from', to: 'to', page: 'page' } as const;
const NO_FILTERS = { q: undefined, vendor: undefined, category: undefined, from: undefined, to: undefined, page: undefined };

const noChanges = () => () => {};

export default function VendorPayoutsPage() {
  return <Suspense><Payouts /></Suspense>;
}

function Payouts() {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  // The server doesn't know who is looking, so the first paint must not either
  // (see PermissionGate), or React throws the page away and builds it again.
  const inBrowser = useSyncExternalStore(noChanges, () => true, () => false);
  const mayReviewBank = usePermission('vendors', 'approveBank') && inBrowser;
  const mayCountCash = usePermission('finance', 'view') && inBrowser;

  // A link typed by hand must not break the page.
  const text = (name: string) => params.get(name) || undefined;
  const day = (name: string) => (/^\d{4}-\d{2}-\d{2}$/.test(params.get(name) ?? '') ? params.get(name)! : undefined);
  const recordId = (name: string) => (/^[a-f\d]{24}$/i.test(params.get(name) ?? '') ? params.get(name)! : undefined);
  const allowed: Record<Tab, boolean> = { payouts: true, bank: mayReviewBank, check: true, cash: mayCountCash };
  const tab: Tab = TABS.find((value) => value === params.get('tab') && allowed[value]) ?? 'payouts';
  const filters: PayoutFilters = { q: text('q'), state: STATES.find((value) => value === params.get('state')), vendorId: recordId('vendor'), businessCategory: text('category'), from: day('from'), to: day('to') };
  const page = Math.max(1, Math.floor(Number(params.get('page'))) || 1);
  const openId = recordId('open') ?? null;

  const go = useCallback((changes: Record<string, string | undefined>, back = false) => {
    const next = new URLSearchParams(window.location.search);
    for (const [name, value] of Object.entries(changes)) { if (value) next.set(name, value); else next.delete(name); }
    const query = next.toString();
    // Opening a payout or a tab can be undone with the Back button; typing in a filter can't.
    router[back ? 'push' : 'replace'](query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [pathname, router]);
  const changeFilters = useCallback((change: Partial<Record<keyof typeof PARAM, string | undefined>>) => {
    go({ page: undefined, ...Object.fromEntries(Object.entries(change).map(([key, value]) => [PARAM[key as keyof typeof PARAM], value])) });
  }, [go]);
  const open = useCallback((id: string) => go({ open: id }, true), [go]);

  const summary = usePayoutSummary({ q: filters.q, vendorId: filters.vendorId, businessCategory: filters.businessCategory });
  const cash = useCashCollections('WITH_STAFF', mayCountCash);
  const bank = useBankChanges('PENDING', 1, 20, mayReviewBank);
  const [adding, setAdding] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Paid partner jobs that have no vendor invoice yet (paid before this was
  // automatic) get one when the page opens.
  const { mutate: settle } = useSettlePaidJobs();
  const settled = useRef(false);
  useEffect(() => {
    if (settled.current) return;
    settled.current = true;
    settle(undefined, { onSuccess: ({ data }) => { if (data.created.length) toast.success(`${data.created.length} paid partner job${data.created.length === 1 ? '' : 's'} added to the list`); } });
  }, [settle]);

  const monthStart = `${today().slice(0, 7)}-01`;
  const show = (state: PayoutState, from?: string) => go({ tab: undefined, state, from, to: undefined, page: undefined }, true);
  const active = (state: PayoutState) => tab === 'payouts' && filters.state === state;
  const can = summary.data?.can;
  const tabs: { value: Tab; label: string; count?: number }[] = [
    { value: 'payouts', label: 'Payouts' },
    { value: 'bank', label: 'Bank account changes', count: bank.data?.pending },
    { value: 'check', label: 'Check for problems' },
    { value: 'cash', label: 'Cash with staff', count: cash.data?.summary.withStaffCount },
  ];

  return (
    <AdminPage title="Vendor Payouts" subtitle="Every paid partner job shows up here by itself. Approve it, make a payout, pay it in your bank, then record the bank reference."
      actions={<>
        {can?.approve && <ActionButton tone="outline" icon={<Plus className="h-4 w-4" />} onClick={() => setAdding(true)}>Bonus or deduction</ActionButton>}
        <ActionButton tone="outline" icon={<Download className="h-4 w-4" />} disabled={!summary.data} onClick={() => setExporting(true)}>Excel</ActionButton>
      </>}>
      {summary.isError && <Notice tone="red" className="mb-4">{apiErrorMessage(summary.error, 'Could not load the totals.')} <button type="button" className="underline" onClick={() => void summary.refetch()}>Try again</button></Notice>}
      <div className={`mb-6 grid gap-4 ${mayCountCash ? 'lg:grid-cols-[2fr_3fr_1fr_1fr]' : 'lg:grid-cols-[2fr_3fr_1fr]'}`}>
        <Group title="Earned, not agreed yet" help="Work is done. We have not said yes to the amount.">
          <Tile label="To approve" tone="orange" tile={summary.data?.PENDING} active={active('PENDING')} onClick={() => show('PENDING')} />
          <Tile label="On hold" tone="navy" tile={summary.data?.ON_HOLD} active={active('ON_HOLD')} onClick={() => show('ON_HOLD')} />
        </Group>
        <Group title="We owe vendors" help="Agreed, but the money has not reached them.">
          <Tile label="Approved" tone="blue" tile={summary.data?.APPROVED} extra={summary.data && summary.data.readyToPay.count > 0 ? `${summary.data.readyToPay.count} ready to pay` : undefined} active={active('APPROVED')} onClick={() => show('APPROVED')} />
          <Tile label="Sent to bank" tone="purple" tile={summary.data?.PROCESSING} active={active('PROCESSING')} onClick={() => show('PROCESSING')} />
          <Tile label="Bank failed" tone="red" tile={summary.data?.FAILED} active={active('FAILED')} onClick={() => show('FAILED')} />
        </Group>
        <Group title="Settled" help="Paid and recorded.">
          <Tile label="Paid this month" tone="green" tile={summary.data?.PAID_THIS_MONTH} active={active('PAID')} onClick={() => show('PAID', monthStart)} />
        </Group>
        {mayCountCash && <Group title="Our own staff" help="Cash to count in.">
          <Tile label="Cash with staff" tone="orange" tile={cash.data && { count: cash.data.summary.withStaffCount, amount: cash.data.summary.withStaffAmount }} active={tab === 'cash'} onClick={() => go({ tab: 'cash' }, true)} />
        </Group>}
      </div>

      <div role="tablist" className="mb-4 flex flex-wrap gap-1 border-b-2 border-gray-200">
        {tabs.filter(({ value }) => allowed[value]).map(({ value, label, count }) => (
          <button key={value} type="button" role="tab" aria-selected={tab === value} onClick={() => go({ tab: value === 'payouts' ? undefined : value }, true)}
            className={`-mb-0.5 border-b-2 px-4 py-2 text-sm font-bold ${tab === value ? 'border-[#DE802B] text-[#233D4D]' : 'border-transparent text-gray-500 hover:text-[#233D4D]'}`}>
            {label}{!!count && <span className="ml-1.5 rounded-md bg-[#fef3c7] px-1.5 py-0.5 text-[11px] text-[#92400e]">{count}</span>}
          </button>
        ))}
      </div>

      {tab === 'payouts' && <PayoutList filters={filters} page={page} summary={summary.data} onChange={changeFilters} onOpen={open} onClear={() => go(NO_FILTERS)} />}
      {tab === 'bank' && <BankChanges />}
      {tab === 'check' && <PayoutCheck onOpen={open} />}
      {tab === 'cash' && <StaffCash />}

      <PayoutDrawer id={openId} onClose={() => go({ open: undefined })} onOpen={open} onVendor={(vendor) => go({ ...NO_FILTERS, vendor, tab: undefined, state: undefined, open: undefined }, true)} />
      {adding && <AdjustmentDialog onNextPayout onClose={() => setAdding(false)} onDone={() => setAdding(false)} />}
      {exporting && <ExportDialog filters={filters} mayHaveFull={can?.pay ?? false} onClose={() => setExporting(false)} />}
    </AdminPage>
  );
}

function Group({ title, help, children }: { title: string; help: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col border-2 border-gray-200 p-3">
      <h2 className="text-sm font-bold text-[#233D4D]">{title}</h2>
      <p className="mb-2 text-xs text-gray-500">{help}</p>
      <div className="mt-auto grid auto-cols-fr grid-flow-col gap-2">{children}</div>
    </section>
  );
}

function Tile({ label, tone, tile, extra, active, onClick }: { label: string; tone: 'orange' | 'navy' | 'blue' | 'purple' | 'red' | 'green'; tile?: MoneyTile; extra?: string; active: boolean; onClick: () => void }) {
  return <StatBox label={label} tone={tone} active={active} onClick={onClick} value={tile ? money(tile.amount) : '–'} hint={tile ? [`${tile.count} ${tile.count === 1 ? 'entry' : 'entries'}`, extra].filter(Boolean).join(' · ') : undefined} />;
}

function ExportDialog({ filters, mayHaveFull, onClose }: { filters: PayoutFilters; mayHaveFull: boolean; onClose: () => void }) {
  const [full, setFull] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    setSaving(true);
    setError(null);
    try { await downloadPayouts(filters, full); onClose(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not make the Excel file.'); setSaving(false); }
  };
  return (
    <PayoutDialog title="Download as Excel" confirm="Download" tone="navy" saving={saving} error={error} onSave={() => void save()} onClose={onClose}>
      <p>The file has everything that matches the filters you set on the Payouts tab, with every step of the calculation. Your name and the time are written down.</p>
      {mayHaveFull && (
        <label className="flex items-start gap-2 font-semibold">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#DE802B]" checked={full} disabled={saving} onChange={(e) => setFull(e.target.checked)} />
          <span>Include full bank account numbers<span className="block text-xs font-normal text-gray-500">Only for paying in the bank. Without this only the last 4 digits are shown.</span></span>
        </label>
      )}
      {full && <Notice tone="amber">Keep this file private and delete it after paying.</Notice>}
    </PayoutDialog>
  );
}
