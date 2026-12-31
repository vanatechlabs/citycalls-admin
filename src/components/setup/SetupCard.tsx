'use client';

import { AlertTriangle, Loader2, PackagePlus } from 'lucide-react';
import { toast } from 'sonner';
import { ActionButton } from '@/components/admin-kit/AdminKit';
import { useMe } from '@/lib/hooks/useAuth';
import { useRunSetup, useSetupStatus } from '@/lib/hooks/useSetup';

/**
 * One button in place of seed scripts. A Super Admin sees it only while
 * something is left to load; after that this renders nothing.
 */
export function SetupCard() {
  const { data: me } = useMe();
  const isSuperAdmin = me?.role === 'SUPER_ADMIN';
  const { data } = useSetupStatus(isSuperAdmin);
  const run = useRunSetup();
  const steps = data?.steps ?? [];
  if (!isSuperAdmin || steps.length === 0) return null;

  const failed = steps.some((step) => step.state === 'FAILED');
  const busy = run.isPending || steps.some((step) => step.state === 'RUNNING');

  const start = () => run.mutate(undefined, {
    onSuccess: (result) => {
      if (result.steps.length === 0) toast.success('Setup is complete.');
      else if (result.steps.some((step) => step.state === 'FAILED')) toast.error('One step did not finish. Nothing was lost, you can try again.');
      else toast.info('Still working. This card goes away when it is done.');
    },
  });

  return (
    <section aria-label="Setup" className="mb-3 flex flex-wrap items-center gap-3 border border-amber-300 bg-amber-50 px-4 py-3">
      <PackagePlus className="h-6 w-6 shrink-0 text-amber-700" />
      <div className="min-w-0 flex-1 basis-64">
        <p className="text-sm font-bold text-amber-950">Finish the setup</p>
        <ul className="mt-1 space-y-0.5 text-[13px] text-amber-900">
          {steps.map((step) => (
            <li key={step.id} className="flex items-center gap-1.5">
              {step.state === 'RUNNING' && <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />}
              {step.state === 'FAILED' && <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-red-600" />}
              <span>{step.title}{step.state === 'FAILED' ? ' (did not finish)' : ''}</span>
            </li>
          ))}
        </ul>
      </div>
      <ActionButton loading={busy} onClick={start}>{busy ? 'Setting up…' : failed ? 'Try again' : 'Complete setup'}</ActionButton>
    </section>
  );
}
