'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { ChevronDown, ChevronRight, Users2 } from 'lucide-react';
import { ActionButton, INPUT, LABEL, Pill } from '@/components/admin-kit/AdminKit';
import { useAssignJob } from '@/lib/hooks/useDispatch';
import { useTeams } from '@/lib/hooks/useOrganization';
import type { ServiceRequest } from '@/lib/hooks/useServiceRequests';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';

/** Giving a job to a whole team, whose lead then picks somebody. Folded away: most jobs go to one person. */
export function TeamAssign({ job, mode, branchId, onDone }: { job: ServiceRequest; mode: 'assign' | 'reassign'; branchId: string; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState('');
  const teams = useTeams();
  const assign = useAssignJob(mode);
  const inBranch = (teams.data ?? []).filter((t) => t.active && t.branchId === branchId);
  if (!inBranch.length) return null;
  const missingReason = mode === 'reassign' && reason.trim().length < 3;

  const give = async (id: string, name: string) => {
    if (saving) return;
    setSaving(id);
    setError('');
    try {
      await assign.mutateAsync({ serviceRequestId: job._id, assigneeType: 'TEAM', assigneeId: id, branchId, reason: reason.trim() || undefined });
      toast.success(`Job given to ${name}`);
      onDone();
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not save this. Please try again.'));
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className="mt-4 border-t-2 border-gray-100 pt-3">
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="flex items-center gap-1 text-sm font-bold text-[#334155]">
        {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}Give it to a team ({inBranch.length})
      </button>
      {open && (
        <div className="mt-2 space-y-2">
          <p className="text-xs text-gray-500">The team decides who goes. Jobs given to a team are not assigned automatically.</p>
          {mode === 'reassign' && (
            <div>
              <label className={LABEL} htmlFor="team-reason">Why is the job being moved?</label>
              <input id="team-reason" className={INPUT} maxLength={500} value={reason} disabled={!!saving} onChange={(e) => setReason(e.target.value)} />
            </div>
          )}
          {error && <p role="alert" className="border-2 border-[#fca5a5] bg-[#fee2e2] px-3 py-2 text-sm font-semibold text-[#b91c1c]">{error}</p>}
          {inBranch.map((t) => (
            <div key={t._id} className="flex items-center justify-between gap-3 border-2 border-gray-100 bg-white px-3 py-2">
              <div className="min-w-0">
                <p className="truncate font-bold text-[#4B1426]"><Users2 className="mr-1.5 inline h-4 w-4 text-[#3e8914]" />{t.name}</p>
                <p className="text-xs text-gray-500">{t.memberIds.length} members{t.vendorIds?.length ? ` · ${t.vendorIds.length} partner companies` : ''}</p>
              </div>
              {job.assigneeType === 'TEAM' && job.assigneeId === t._id
                ? <Pill tone="green">Has this job now</Pill>
                : <ActionButton size="sm" tone="green" loading={saving === t._id} disabled={!!saving || missingReason} onClick={() => void give(t._id, t.name)}>Give to team</ActionButton>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
