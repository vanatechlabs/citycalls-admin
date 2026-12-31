'use client';

import { useState, useSyncExternalStore } from 'react';
import { toast } from 'sonner';
import { Hourglass, Pause, Play, Zap } from 'lucide-react';
import { ActionButton } from '@/components/admin-kit/AdminKit';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import { useAutoAssign, useQueueAction, type QueueRow } from '@/lib/hooks/useDispatch';

// One shared clock for every countdown on the page, ticking only while one is shown.
let now = Date.now();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;
function subscribe(notify: () => void) {
  listeners.add(notify);
  now = Date.now();
  timer ??= setInterval(() => { now = Date.now(); listeners.forEach((l) => l()); }, 1000);
  return () => {
    listeners.delete(notify);
    if (!listeners.size && timer) { clearInterval(timer); timer = null; }
  };
}
export const useNow = () => useSyncExternalStore(subscribe, () => now, () => 0);

/** "6 min", "45 s", "3 h 10 min". */
export function durationText(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s} s`;
  const min = Math.round(s / 60);
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}`;
}

const clock = (iso: string) => new Date(iso).toLocaleString('en-IN', { weekday: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });

/** What happens next with a waiting job, in one sentence. */
export function autoAssignText(row: Pick<QueueRow, 'status' | 'dueAt' | 'working'>, opensAt: string | null, at: number) {
  if (row.status === 'PAUSED') return 'Automatic assignment is paused for this job';
  if (row.status === 'EXHAUSTED') return 'Automatic assignment stopped trying. Please assign this job';
  if (row.working) return 'Looking for someone right now…';
  const wait = new Date(row.dueAt).getTime() - at;
  if (opensAt && new Date(row.dueAt).getTime() < new Date(opensAt).getTime()) return `Assigns automatically when the day starts (${clock(opensAt)})`;
  return wait <= 0 ? 'Assigns automatically in a few seconds' : `Assigns automatically in ${durationText(wait)}`;
}

/** Run now, pause and resume, with the button that was pressed showing it works. */
export function QueueButtons({ row }: { row: Pick<QueueRow, 'serviceRequestId' | 'status' | 'working'> }) {
  const action = useQueueAction();
  const [pressed, setPressed] = useState<'run' | 'pause' | 'resume' | null>(null);
  const press = async (kind: 'run' | 'pause' | 'resume') => {
    if (pressed) return;
    setPressed(kind);
    try {
      const result = await action.mutateAsync({ serviceRequestId: row.serviceRequestId, action: kind });
      if (kind === 'run' && !result.assigned) toast.warning(result.message);
      else toast.success(result.message);
    } catch (error) {
      toast.error(apiErrorMessage(error, 'That did not work. Please try again.'));
    } finally {
      setPressed(null);
    }
  };
  return (
    <span className="flex flex-wrap gap-1.5">
      <ActionButton size="sm" tone="green" icon={<Zap className="h-3.5 w-3.5" />} loading={pressed === 'run'} disabled={!!pressed || row.working} onClick={() => void press('run')}>Assign now</ActionButton>
      {row.status === 'WAITING'
        ? <ActionButton size="sm" tone="outline" icon={<Pause className="h-3.5 w-3.5" />} loading={pressed === 'pause'} disabled={!!pressed || row.working} onClick={() => void press('pause')}>Pause</ActionButton>
        : <ActionButton size="sm" tone="outline" icon={<Play className="h-3.5 w-3.5" />} loading={pressed === 'resume'} disabled={!!pressed} onClick={() => void press('resume')}>{row.status === 'PAUSED' ? 'Resume' : 'Keep trying'}</ActionButton>}
    </span>
  );
}

/** The "assigns automatically in 6 min" line of one job. Nothing when the job isn't waiting for it. */
export function AutoAssignLine({ serviceRequestId }: { serviceRequestId: string }) {
  const { data } = useAutoAssign(serviceRequestId);
  const at = useNow();
  if (!data?.row) return null;
  const { row, opensAt } = data;
  return (
    <div className="flex flex-col gap-2 border-2 border-[#93c5fd] bg-[#dbeafe]/40 px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="flex items-center gap-1.5 text-sm font-bold text-[#1d4ed8]"><Hourglass className="h-4 w-4 shrink-0" />{autoAssignText(row, opensAt, at)}</p>
        <p className="mt-0.5 text-xs text-[#475569]">
          {row.waitingBecause}{row.attempts > 0 ? ` · tried ${row.attempts} of ${row.maxAttempts} times` : ''}{row.lastReason ? ` · ${row.lastReason}` : ''}
        </p>
      </div>
      <QueueButtons row={row} />
    </div>
  );
}
