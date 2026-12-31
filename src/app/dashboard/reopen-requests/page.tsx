'use client';

import { useState } from 'react';
import Link from 'next/link';
import { DataTable } from '@/components/ui/DataTable';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { AlertCircle, CheckCircle2, ExternalLink } from 'lucide-react';

import { DecideReopenForm } from '@/components/customer-workspace/DecideReopenForm';
import { AllCustomersLink, PageNote } from '@/components/customer-workspace/PageNote';
import { RequestSheet, type SheetTarget } from '@/components/customer-workspace/RequestSheet';
import { PartnerSheet } from '@/components/partners/PartnerSheet';
import {
  useReopenRequests,
  ReopenRequest,
} from '@/lib/hooks/useReopenRequests';

function statusCategory(status: string): 'success' | 'warning' | 'error' | 'default' {
  if (status === 'APPROVED') return 'success';
  if (status === 'PENDING') return 'warning';
  if (status === 'REJECTED') return 'error';
  return 'default';
}

export default function ReopenRequestsPage() {
  const [tab, setTab] = useState<'PENDING' | 'ALL'>('PENDING');
  const pending = useReopenRequests({ status: 'PENDING' });
  const all = useReopenRequests();
  const [deciding, setDeciding] = useState<ReopenRequest | null>(null);
  // The new visit somebody still has to be chosen for.
  const [assigning, setAssigning] = useState<SheetTarget | null>(null);

  const active = tab === 'PENDING' ? pending : all;
  const { data: reopenRequests, isLoading, isError } = active;
  const pendingCount = pending.data?.length ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between pb-1 mb-1.5 border-b border-border/50">
        <div>
          <h1 className="text-lg font-medium tracking-tight text-foreground">Reopen Requests</h1>
          <p className="text-[13px] text-muted-foreground">Customers who want another visit after a finished job, and all earlier answers.</p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant={tab === 'PENDING' ? 'default' : 'outline'} onClick={() => setTab('PENDING')}>
            Pending Review{pendingCount > 0 ? ` (${pendingCount})` : ''}
          </Button>
          <Button size="sm" variant={tab === 'ALL' ? 'default' : 'outline'} onClick={() => setTab('ALL')}>
            All History
          </Button>
        </div>
      </div>

      <PageNote>Only customers who asked for another visit. The same requests, with everything else about the customer, are in <AllCustomersLink show="REOPEN_REQUESTS" />.</PageNote>

      <Card className="border-orange-200">
        <CardHeader className="bg-orange-50/50">
          <CardTitle className="text-orange-800 flex items-center gap-2">
            <AlertCircle className="w-5 h-5" /> {tab === 'PENDING' ? 'Pending Reopen Review' : 'Reopen Request History'}
          </CardTitle>
          <CardDescription>
            {tab === 'PENDING'
              ? 'Nothing happens until you answer: send the same technician, send someone else, or say why there is no new visit.'
              : 'Full history of reopen requests, including approved, rejected, and staff-initiated (auto-approved) reopens.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-6">
          {isLoading ? (
            <div className="flex justify-center p-8 text-muted-foreground">Loading reopen requests...</div>
          ) : isError ? (
            <div className="flex justify-center p-8 text-destructive">Failed to load reopen requests.</div>
          ) : tab === 'PENDING' && (reopenRequests?.length ?? 0) === 0 ? (
            <div className="flex justify-center p-8 text-muted-foreground">No reopen requests are pending review.</div>
          ) : (
            <DataTable<ReopenRequest>
              data={reopenRequests || []}
              pageSize={10}
              columns={[
                { key: 'requestNumber', header: 'Service Request', render: (item) => item.requestNumber ?? item.originalServiceRequestId },
                { key: 'customerName', header: 'Customer' },
                {
                  key: 'reason',
                  header: 'Reopen Reason',
                  render: (item) => <span className="text-sm font-medium text-slate-700">{item.reason}</span>,
                },
                {
                  key: 'reopenedAt',
                  header: 'Requested On',
                  render: (item) => new Date(item.reopenedAt).toLocaleDateString(),
                },
                {
                  key: 'status',
                  header: 'Status',
                  render: (item) => (
                    <div className="flex flex-col gap-0.5">
                      <StatusBadge label={item.status} category={statusCategory(item.status)} />
                      {item.status === 'REJECTED' && item.rejectionReason && (
                        <span className="text-xs text-muted-foreground">{item.rejectionReason}</span>
                      )}
                    </div>
                  ),
                },
                {
                  key: 'actions',
                  header: '',
                  render: (item) => (
                    <div className="flex items-center gap-2">
                      {item.status === 'PENDING' ? (
                        <Button size="sm" className="gap-2" onClick={() => setDeciding(item)}><CheckCircle2 className="w-3 h-3" /> Answer</Button>
                      ) : (
                        <Button size="sm" variant="outline" className="gap-2" render={<Link href={`/dashboard/service-requests/${item.originalServiceRequestId}`} />}>
                          <ExternalLink className="w-3 h-3" /> View Service Request
                        </Button>
                      )}
                    </div>
                  ),
                },
              ]}
            />
          )}
        </CardContent>
      </Card>

      <PartnerSheet open={!!deciding} onClose={() => setDeciding(null)} title="The customer wants another visit" description={deciding ? `${deciding.customerName} · ${deciding.requestNumber ?? ''}` : undefined}>
        {deciding && (
          <div className="p-4 sm:p-6">
            <DecideReopenForm requestId={deciding.id} jobId={deciding.originalServiceRequestId} reason={deciding.reason} onCancel={() => setDeciding(null)}
              onDone={(chooseFor) => { setDeciding(null); if (chooseFor) setAssigning({ key: `job:${chooseFor}`, view: 'ASSIGN' }); }} />
          </div>
        )}
      </PartnerSheet>
      <RequestSheet target={assigning} onClose={() => setAssigning(null)} />
    </div>
  );
}
