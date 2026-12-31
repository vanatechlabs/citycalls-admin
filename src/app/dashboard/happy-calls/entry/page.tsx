'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { EmptyNote } from '@/components/admin-kit/AdminKit';
import { HappyCallForm } from '@/components/customer-workspace/HappyCallForm';
import { PageShell } from '@/components/registrations/shared/PageShell';
import { happyOutcome, serviceRequestNumber, useHappyCall } from '@/lib/hooks/useHappyCalls';

const LIST = '/dashboard/happy-calls';

export default function HappyCallEntryPage() {
  return <Suspense><Entry /></Suspense>;
}

function Entry() {
  const router = useRouter();
  const id = useSearchParams().get('id') ?? '';
  const { data: call, isLoading } = useHappyCall(id);
  const back = () => router.push(LIST);
  return (
    <PageShell title="Happy call" description={call ? `Request ${serviceRequestNumber(call)}` : 'Write down how the follow-up call went'}>
      {isLoading ? <p className="flex items-center gap-2 text-sm text-gray-500"><Loader2 className="h-4 w-4 animate-spin" />Loading…</p>
        : !call ? <div><EmptyNote title="This call was not found" /><p className="text-center"><Link href={LIST} className="text-sm font-bold text-blue-700 hover:underline">Back to all happy calls</Link></p></div>
        : happyOutcome(call) === 'SUCCESSFUL' ? <div><EmptyNote title="This call is already done" text={call.remarks} /><p className="text-center"><Link href={LIST} className="text-sm font-bold text-blue-700 hover:underline">Back to all happy calls</Link></p></div>
        : <div className="max-w-2xl"><HappyCallForm id={id} rating={call.customerSatisfaction} remarks={call.remarks} onDone={back} onCancel={back} /></div>}
    </PageShell>
  );
}
