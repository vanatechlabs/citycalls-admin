'use client';
import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Archive } from 'lucide-react';
import { apiClient } from '@/lib/api/client';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import { useMe } from '@/lib/hooks/useAuth';
import { ActionButton } from '@/components/admin-kit/AdminKit';
import type { ServiceRequest } from '@/lib/hooks/useServiceRequests';
import { CLOSABLE, CLOSERS } from './CloseJobPanel';

const DAY_MS = 24 * 60 * 60 * 1000;
const AGES = [3, 7, 14, 30];

/** Tick old open jobs (test bookings, abandoned jobs) and close them together. */
export function CloseOldJobsPanel({ tickets }: { tickets: ServiceRequest[] }) {
  const { data: me } = useMe();
  const client = useQueryClient();
  const [openedAt, setOpenedAt] = useState<number | null>(null);
  const [days, setDays] = useState(7);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [tellCustomer, setTellCustomer] = useState(false);
  const [running, setRunning] = useState(false);

  const candidates = useMemo(() => {
    if (openedAt == null) return [];
    return tickets
      .filter((t) => CLOSABLE.has(t.status) && openedAt - new Date(t.createdAt).getTime() >= days * DAY_MS)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }, [tickets, openedAt, days]);

  if (!me || !CLOSERS.has(me.role)) return null;

  const start = () => {
    setOpenedAt(Date.now());
    setPicked(new Set());
  };
  const toggle = (id: string) => setPicked((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  const closeSelected = async () => {
    setRunning(true);
    let done = 0;
    const failed: string[] = [];
    for (const t of candidates.filter((c) => picked.has(c._id))) {
      try {
        await apiClient.post(`/service-requests/${t._id}/cancel`, { reason: 'Old / test job', notifyCustomer: tellCustomer });
        done += 1;
      } catch (err) {
        failed.push(`${t.number}: ${apiErrorMessage(err, 'failed')}`);
      }
    }
    setRunning(false);
    setPicked(new Set());
    void client.invalidateQueries({ queryKey: ['service-requests'] });
    if (done) toast.success(`${done} old job${done === 1 ? '' : 's'} closed.`);
    if (failed.length) toast.error(`Could not close ${failed.length}: ${failed.slice(0, 3).join('; ')}`);
    if (!failed.length) setOpenedAt(null);
  };

  if (openedAt == null) {
    return (
      <ActionButton tone="outline" size="sm" icon={<Archive className="h-3.5 w-3.5" />} onClick={start}>Close old jobs</ActionButton>
    );
  }

  const allPicked = candidates.length > 0 && candidates.every((c) => picked.has(c._id));
  return (
    <section className="border-2 border-gray-200 bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h3 className="mr-auto flex items-center gap-2 text-sm font-bold text-[#233D4D]"><Archive className="h-4 w-4" />Close old open jobs</h3>
        <span className="text-xs font-semibold text-gray-500">Older than</span>
        {AGES.map((d) => (
          <button key={d} type="button" onClick={() => { setDays(d); setPicked(new Set()); }}
            className={`border-2 px-2.5 py-1 text-xs font-bold ${days === d ? 'border-[#233D4D] text-[#233D4D]' : 'border-gray-200 text-gray-500'}`}>
            {d} days
          </button>
        ))}
      </div>
      {candidates.length === 0 ? (
        <p className="py-4 text-center text-sm text-gray-500">No open job is older than {days} days in the latest 100 requests.</p>
      ) : (
        <div className="max-h-72 overflow-y-auto border border-gray-100">
          <label className="flex items-center gap-3 border-b border-gray-100 bg-gray-50 px-3 py-2 text-xs font-bold text-gray-600">
            <input type="checkbox" checked={allPicked} onChange={() => setPicked(allPicked ? new Set() : new Set(candidates.map((c) => c._id)))} />
            Select all ({candidates.length})
          </label>
          {candidates.map((t) => (
            <label key={t._id} className="flex items-center gap-3 border-b border-gray-50 px-3 py-2 text-sm hover:bg-gray-50">
              <input type="checkbox" checked={picked.has(t._id)} onChange={() => toggle(t._id)} />
              <span className="w-36 shrink-0 font-mono font-semibold text-[#233D4D]">{t.number}</span>
              <span className="min-w-0 flex-1 truncate">{t.customer?.name ?? 'Unknown'} · {t.assignee?.name ?? 'Unassigned'}</span>
              <span className="shrink-0 text-xs text-gray-500">{t.status.replace(/_/g, ' ').toLowerCase()}</span>
              <span className="w-24 shrink-0 text-right text-xs text-gray-500">{new Date(t.createdAt).toLocaleDateString('en-IN')}</span>
            </label>
          ))}
        </div>
      )}
      <label className="mt-3 flex items-center gap-2 text-sm font-semibold text-gray-700">
        <input type="checkbox" checked={tellCustomer} onChange={(e) => setTellCustomer(e.target.checked)} />
        Send each customer a &ldquo;booking cancelled&rdquo; message
      </label>
      <div className="mt-3 flex justify-end gap-2">
        <ActionButton tone="outline" size="sm" disabled={running} onClick={() => setOpenedAt(null)}>Done</ActionButton>
        <ActionButton tone="red" size="sm" loading={running} disabled={picked.size === 0} onClick={() => void closeSelected()}>
          Close {picked.size || ''} selected
        </ActionButton>
      </div>
    </section>
  );
}
