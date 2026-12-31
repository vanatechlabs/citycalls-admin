'use client';

import { useState } from 'react';
import Link from 'next/link';
import { IndianRupee } from 'lucide-react';
import { askReason } from '@/components/partners/confirmAction';
import { AppFormField } from '@/components/ui/AppFormField';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { FormSheet } from '@/components/ui/FormSheet';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useServiceRequests } from '@/lib/hooks/useServiceRequests';
import {
  useApproveVendorInvoice, useCreateVendorInvoice, useCreateVendorPayout, useMarkPayoutPaid, useVendorInvoices, useVendorPayouts,
} from '@/lib/hooks/useVendorFinance';

function CreateVendorInvoiceForm({ vendorId, onClose }: { vendorId: string; onClose: () => void }) {
  const { data: requests } = useServiceRequests({ assigneeId: vendorId, limit: 100 });
  const createInvoice = useCreateVendorInvoice();
  const [selected, setSelected] = useState<string[]>([]);
  const [grossAmount, setGrossAmount] = useState('');

  const toggle = (id: string) => setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const onSubmit = () => {
    const amount = Number(grossAmount);
    if (selected.length === 0 || !amount || amount <= 0) return;
    createInvoice.mutate({ vendorId, serviceRequestIds: selected, grossAmount: amount }, { onSuccess: onClose });
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label className="text-sm font-medium">Service Requests to Bill</label>
        <div className="max-h-48 overflow-y-auto border rounded-md p-2 space-y-1">
          {(requests || []).map((r) => (
            <label key={r._id} className="flex items-center gap-2 text-sm py-1">
              <input type="checkbox" checked={selected.includes(r._id)} onChange={() => toggle(r._id)} />
              {r.number} <span className="text-muted-foreground text-xs">({r.status})</span>
            </label>
          ))}
          {(!requests || requests.length === 0) && <p className="text-xs text-muted-foreground">No service requests assigned to this vendor yet.</p>}
        </div>
      </div>
      <AppFormField label="Gross Amount (₹)" type="number" value={grossAmount} onChange={(e) => setGrossAmount(e.target.value)} />
      {createInvoice.isError && <p className="text-sm text-destructive">{createInvoice.error.response?.data?.message ?? 'Failed to create invoice.'}</p>}
      <Button className="w-full" onClick={onSubmit} disabled={createInvoice.isPending || selected.length === 0 || !grossAmount}>
        {createInvoice.isPending ? 'Creating...' : 'Create Invoice'}
      </Button>
    </div>
  );
}

/** Bills and payouts of one vendor. Holding, adjusting and approving them is on the Payouts page. */
export function VendorMoney({ vendorId }: { vendorId: string }) {
  const { data: invoices } = useVendorInvoices(vendorId);
  const { data: payouts } = useVendorPayouts(vendorId);
  const approveInvoice = useApproveVendorInvoice();
  const createPayout = useCreateVendorPayout();
  const markPaid = useMarkPayoutPaid();

  const approvedUnpaidInvoices = (invoices || []).filter((i) => i.status === 'APPROVED');

  const handleCreatePayout = () => {
    if (approvedUnpaidInvoices.length === 0) return;
    createPayout.mutate({ vendorId, vendorInvoiceIds: approvedUnpaidInvoices.map((i) => i._id) });
  };

  const handleMarkPaid = async (payoutId: string) => {
    const reference = await askReason({ title: 'Payment reference', text: 'The UTR or transaction number from the bank.', placeholder: 'e.g. HDFCN52026123100012345', confirm: 'Mark paid', tone: 'normal' });
    if (reference) markPaid.mutate({ id: payoutId, vendorId, reference });
  };

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-2">
        <CardTitle className="flex items-center gap-2">
          <IndianRupee className="w-4 h-4 text-primary" /> Invoices &amp; Payouts
        </CardTitle>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/dashboard/vendor-app/payouts?vendor=${vendorId}`} className="text-sm font-semibold text-[#2563eb] hover:underline">Open in Payouts</Link>
          <FormSheet
            triggerLabel="Bill Service Requests"
            title="Create Vendor Invoice"
            description="Bill this vendor's completed service requests to compute their net payable amount."
          >
            {(close) => <CreateVendorInvoiceForm vendorId={vendorId} onClose={close} />}
          </FormSheet>
          <Button size="sm" onClick={handleCreatePayout} disabled={approvedUnpaidInvoices.length === 0 || createPayout.isPending}>
            {createPayout.isPending ? 'Creating...' : `Create Payout (${approvedUnpaidInvoices.length} approved)`}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div>
          <p className="text-xs font-semibold text-muted-foreground mb-2">Invoices</p>
          {(!invoices || invoices.length === 0) ? (
            <p className="text-sm text-muted-foreground">No invoices billed yet.</p>
          ) : (
            <div className="space-y-2">
              {invoices.map((inv) => (
                <div key={inv._id} className="flex items-center justify-between border-b pb-2 text-sm">
                  <div>
                    <p className="font-medium">{inv.number}</p>
                    <p className="text-xs text-muted-foreground">
                      Gross ₹{inv.commissionBreakup.grossAmount.toLocaleString('en-IN')} − {inv.commissionBreakup.commissionRate}% commission = Net ₹{inv.amount.toLocaleString('en-IN')}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge label={inv.status} category={inv.status === 'PAID' ? 'success' : inv.status === 'DISPUTED' ? 'error' : 'warning'} />
                    {inv.status === 'PENDING' && (
                      <Button size="sm" variant="outline" onClick={() => approveInvoice.mutate({ id: inv._id, vendorId })} disabled={approveInvoice.isPending}>
                        Approve
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        <div>
          <p className="text-xs font-semibold text-muted-foreground mb-2">Payouts</p>
          {(!payouts || payouts.length === 0) ? (
            <p className="text-sm text-muted-foreground">No payouts created yet.</p>
          ) : (
            <div className="space-y-2">
              {payouts.map((p) => (
                <div key={p._id} className="flex items-center justify-between border-b pb-2 text-sm">
                  <div>
                    <p className="font-medium">{p.number}</p>
                    <p className="text-xs text-muted-foreground">₹{p.amount.toLocaleString('en-IN')}{p.reference ? ` · ${p.reference}` : ''}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge label={p.status} category={p.status === 'PAID' ? 'success' : p.status === 'FAILED' ? 'error' : 'warning'} />
                    {p.status !== 'PAID' && (
                      <Button size="sm" variant="outline" onClick={() => void handleMarkPaid(p._id)} disabled={markPaid.isPending}>
                        Mark Paid
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
