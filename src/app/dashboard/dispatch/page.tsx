'use client';

import { Suspense, useSyncExternalStore } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { AdminPage, FilterChips } from '@/components/admin-kit/AdminKit';
import { DispatchBoard } from '@/components/dispatch/DispatchBoard';
import { DispatchSettingsTab } from '@/components/dispatch/DispatchSettingsTab';
import { WaitingJobs } from '@/components/dispatch/WaitingJobs';
import { usePermission } from '@/lib/hooks/useAuth';
import { useDispatchQueue } from '@/lib/hooks/useDispatch';

const TABS = ['board', 'waiting', 'settings'] as const;
type Tab = (typeof TABS)[number];

const SUBTITLE: Record<Tab, string> = {
  board: 'Pick a job, see who can do it, then give it to the right person or follow them on the map.',
  waiting: 'Jobs nobody has yet. The system gives them out by itself unless you do it first.',
  settings: 'When and how jobs are given out by themselves.',
};

const noChanges = () => () => {};

export default function DispatchPage() {
  return <Suspense fallback={null}><Dispatch /></Suspense>;
}

function Dispatch() {
  const router = useRouter();
  const pathname = usePathname();
  const asked = useSearchParams().get('tab');
  // The server doesn't know who is looking, so the first paint must not either.
  const inBrowser = useSyncExternalStore(noChanges, () => true, () => false);
  const maySet = usePermission('config', 'manageSettings') && inBrowser;
  const queue = useDispatchQueue();
  const tab: Tab = TABS.find((t) => t === asked && (t !== 'settings' || maySet)) ?? 'board';

  return (
    <AdminPage title="Dispatch Board" subtitle={SUBTITLE[tab]}
      actions={(
        <FilterChips<Tab> value={tab} onChange={(next) => router.replace(next === 'board' ? pathname : `${pathname}?tab=${next}`, { scroll: false })} options={[
          { value: 'board', label: 'Board' },
          { value: 'waiting', label: 'Waiting for assignment', count: queue.data?.items.length },
          ...(maySet ? [{ value: 'settings' as const, label: 'Settings' }] : []),
        ]} />
      )}>
      {tab === 'board' && <DispatchBoard />}
      {tab === 'waiting' && <WaitingJobs />}
      {tab === 'settings' && <DispatchSettingsTab />}
    </AdminPage>
  );
}
