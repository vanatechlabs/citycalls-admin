'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { AlertTriangle, CalendarClock, ChevronDown, ChevronRight, MapPin, RefreshCw, RotateCcw, Users2, Wrench } from 'lucide-react';
import { ActionButton, EmptyNote, FilterChips, INPUT, LABEL, Pill, SearchBox } from '@/components/admin-kit/AdminKit';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import { blockersFromError, candidateKey, useAssignJob, useRecommendations, useReopenJob, type AssignBlocker, type AssignCandidate } from '@/lib/hooks/useDispatch';
import { AutoAssignLine } from './AutoAssignLine';
import { CandidateCard } from './CandidateCard';

export interface AssignPanelProps {
  serviceRequestId: string;
  mode: 'assign' | 'reassign' | 'reopen';
  onDone: () => void;
  /** Only for a job that has no branch yet: the branch it should go to. */
  branchId?: string | null;
  /** Show only this sub-branch's employees, and give them the job in its name. */
  subBranch?: { id: string; employeeIds: string[] };
  /** The sheet around it already names the job. */
  hideJob?: boolean;
}

type Who = 'ALL' | 'EMPLOYEE' | 'VENDOR';
type Billing = 'NO_CHARGE' | 'CHARGEABLE';
const FIRST_SHOWN = 6;

const slotText = (date: string | null, slot: string | null) =>
  date ? `${new Date(date).toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', timeZone: 'Asia/Kolkata' })}${slot ? ` · ${slot}` : ''}` : 'No day chosen yet';

/**
 * "Who should do this job": people who qualify first, best one on top, and
 * the rest folded away with the reason they don't. Used by the Dispatch Board
 * and All Customers, for a first assignment, a change of technician and a
 * repeat visit.
 */
export function AssignPanel({ serviceRequestId, mode, onDone, branchId, subBranch, hideJob }: AssignPanelProps) {
  const recs = useRecommendations(serviceRequestId, branchId);
  const assign = useAssignJob(mode === 'reassign' ? 'reassign' : 'assign');
  const reopen = useReopenJob();

  const [reason, setReason] = useState('');
  const [billing, setBilling] = useState<Billing>('NO_CHARGE');
  const [who, setWho] = useState<Who>('ALL');
  const [search, setSearch] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [showIneligible, setShowIneligible] = useState(false);
  // The person whose soft problems are being overridden, waiting for a reason.
  const [overriding, setOverriding] = useState<string | null>(null);
  const [overrideReason, setOverrideReason] = useState('');
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<{ text: string; blockers: AssignBlocker[] } | null>(null);

  const data = recs.data;
  const needsReason = mode !== 'assign';
  const missingReason = needsReason && reason.trim().length < 3;

  const wanted = search.trim().toLowerCase();
  const matches = (c: AssignCandidate) => (who === 'ALL' || c.assigneeType === who)
    && (!subBranch || c.assigneeType !== 'EMPLOYEE' || subBranch.employeeIds.includes(c.assigneeId))
    && (!wanted || [c.name, c.vendorName, c.mobile].some((v) => v?.toLowerCase().includes(wanted)));
  const eligible = (data?.eligible ?? []).filter(matches);
  const ineligible = (data?.ineligible ?? []).filter(matches);
  const shown = showAll ? eligible : eligible.slice(0, FIRST_SHOWN);

  const save = async (key: string, run: () => Promise<unknown>, done: string) => {
    if (saving) return;
    setSaving(key);
    setError(null);
    try {
      await run();
      toast.success(done);
      setOverriding(null);
      onDone();
    } catch (err) {
      setError({ text: apiErrorMessage(err, 'Could not save this. Please try again.'), blockers: blockersFromError(err) });
      // Someone else may have changed the job, or the person's day filled up.
      void recs.refetch();
    } finally {
      setSaving(null);
    }
  };

  const pick = (c: AssignCandidate, override = false) => {
    const person = { assigneeType: c.assigneeType, assigneeId: c.assigneeId, technicianUserId: c.technicianUserId };
    const why = [reason.trim(), override ? overrideReason.trim() : ''].filter(Boolean).join(' · ');
    if (mode === 'reopen') {
      return save(candidateKey(c), () => reopen.mutateAsync({ serviceRequestId, reason: why, technician: c.current ? 'SAME' : 'DIFFERENT', ...person, billing, ...(override ? { override } : {}) }), `Repeat visit created and given to ${c.name}`);
    }
    return save(candidateKey(c), () => assign.mutateAsync({
      serviceRequestId, ...person, branchId: data?.job.branchId ?? branchId ?? c.branchId, reason: why || undefined,
      ...(subBranch && c.assigneeType === 'EMPLOYEE' ? { subBranchId: subBranch.id } : {}),
      ...(override ? { override } : { recommended: true }),
    }), `Job given to ${c.name}`);
  };

  const reopenWithoutPerson = () => save('NOBODY', () => reopen.mutateAsync({ serviceRequestId, reason: reason.trim(), technician: 'LATER', billing }), 'Repeat visit created. It is waiting for a technician.');

  const actionLabel = mode === 'reopen' ? 'Send again' : mode === 'reassign' ? 'Move here' : 'Assign';

  if (recs.isLoading) return <div className="space-y-2" aria-busy>{Array.from({ length: 4 }, (_, i) => <div key={i} className="h-20 animate-pulse bg-gray-100" />)}</div>;
  if (!data) {
    return (
      <div className="border-2 border-gray-100">
        <EmptyNote icon={<AlertTriangle className="h-5 w-5" />} title="Could not work out who can do this job" text={apiErrorMessage(recs.error, 'Check your connection and try again.')} />
        <div className="flex justify-center pb-6"><ActionButton tone="outline" size="sm" icon={<RefreshCw className="h-3.5 w-3.5" />} loading={recs.isFetching} onClick={() => void recs.refetch()}>Try again</ActionButton></div>
      </div>
    );
  }
  const { job } = data;

  return (
    <div className="space-y-4">
      {(!hideJob || job.assignee) && <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-2 border-gray-100 bg-gray-50 px-3 py-2 text-xs text-[#475569]">
        {!hideJob && <>
        <span className="font-mono font-bold text-[#233D4D]">#{job.number}</span>
        <span className="inline-flex items-center gap-1 font-semibold"><Wrench className="h-3 w-3" />{job.service ?? 'Service'}</span>
        <span className="inline-flex items-center gap-1"><CalendarClock className="h-3 w-3" />{slotText(job.scheduledDate, job.scheduledSlot)}</span>
        {job.pincode && <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{job.pincode}</span>}
        {job.businessCategoryLabel && <Pill tone="purple">{job.businessCategoryLabel}</Pill>}
        </>}
        {job.assignee && <Pill tone="blue">{mode === 'reopen' ? 'Done by' : 'Now with'}: {job.assignee.name ?? 'someone'}</Pill>}
      </div>}

      {mode !== 'reopen' && <AutoAssignLine serviceRequestId={serviceRequestId} />}

      {needsReason && (
        <div>
          <label className={LABEL} htmlFor="assign-reason">{mode === 'reopen' ? 'What is still wrong?' : 'Why is the job being moved?'}</label>
          <textarea id="assign-reason" rows={2} maxLength={500} className={INPUT} value={reason} disabled={!!saving} onChange={(e) => setReason(e.target.value)}
            placeholder={mode === 'reopen' ? 'For example: AC is leaking again after yesterday’s service' : 'For example: technician is unwell today'} />
          {missingReason && <p className="mt-1 text-xs font-semibold text-[#b45309]">Write a reason first. It is saved in the job’s history.</p>}
        </div>
      )}

      {mode === 'reopen' && (
        <div>
          <p className={LABEL}>Does the customer pay for this visit?</p>
          <FilterChips<Billing> value={billing} onChange={setBilling} options={[{ value: 'NO_CHARGE', label: 'No, it is free' }, { value: 'CHARGEABLE', label: 'Yes, charge as usual' }]} />
          <p className="mt-1 text-xs text-gray-500">{billing === 'NO_CHARGE' ? 'No bill for the customer and no payout for the partner. The job closes when the work is done.' : 'Works like a new job: estimate or price, bill, payment and payout.'}</p>
        </div>
      )}

      {error && (
        <div role="alert" className="border-2 border-[#fca5a5] bg-[#fee2e2] px-3 py-2 text-sm font-semibold text-[#b91c1c]">
          <p className="flex items-start gap-2"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{error.text}</p>
          {error.blockers.length > 0 && <ul className="mt-1 list-disc pl-9 text-xs">{error.blockers.map((b) => <li key={b.code}>{b.message}</li>)}</ul>}
        </div>
      )}
      {data.notes.map((n) => <p key={n} className="text-xs font-semibold text-[#b45309]">{n}</p>)}

      <div className="flex flex-wrap items-center gap-2">
        <FilterChips<Who> value={who} onChange={setWho} options={[{ value: 'ALL', label: 'Everyone' }, { value: 'EMPLOYEE', label: 'Employees' }, { value: 'VENDOR', label: 'Partners' }]} />
        <SearchBox value={search} onChange={setSearch} placeholder="Name or mobile" className="w-full sm:w-52" />
        <ActionButton tone="outline" size="sm" icon={<RefreshCw className="h-3.5 w-3.5" />} loading={recs.isFetching} onClick={() => void recs.refetch()}>Refresh</ActionButton>
      </div>

      <div>
        <p className={LABEL}>Can do this job ({eligible.length})</p>
        {eligible.length === 0 && (
          <div className="border-2 border-gray-100">
            <EmptyNote icon={<Users2 className="h-5 w-5" />} title={wanted ? 'Nobody here matches your search' : 'Nobody qualifies for this job right now'} text={wanted ? undefined : 'Open the list below to see what is missing for each person. Most reasons are fixed in their profile.'} />
          </div>
        )}
        {shown.map((c, i) => (
          <CandidateCard key={candidateKey(c)} candidate={c} best={i === 0 && !wanted && !c.declinedReason}>
            {c.current && mode !== 'reopen'
              ? null
              : <ActionButton size="sm" tone="green" loading={saving === candidateKey(c)} disabled={!!saving || missingReason} onClick={() => void pick(c)}>{actionLabel}</ActionButton>}
          </CandidateCard>
        ))}
        {eligible.length > FIRST_SHOWN && (
          <ActionButton tone="outline" size="sm" onClick={() => setShowAll((v) => !v)}>{showAll ? 'Show fewer' : `Show all ${eligible.length}`}</ActionButton>
        )}
      </div>

      {mode === 'reopen' && (
        <ActionButton tone="outline" size="sm" icon={<RotateCcw className="h-3.5 w-3.5" />} loading={saving === 'NOBODY'} disabled={!!saving || missingReason} onClick={() => void reopenWithoutPerson()}>
          Create the visit and choose the technician later
        </ActionButton>
      )}

      {ineligible.length > 0 && (
        <div className="border-t-2 border-gray-100 pt-3">
          <button type="button" aria-expanded={showIneligible} onClick={() => setShowIneligible((v) => !v)} className="flex items-center gap-1 text-sm font-bold text-[#334155]">
            {showIneligible ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}Not eligible ({ineligible.length})
          </button>
          {showIneligible && (
            <div className="mt-2 space-y-2">
              {ineligible.map((c) => {
                const key = candidateKey(c);
                const canPick = data.settings.canOverride && c.blockers.every((b) => !b.hard) && !(c.current && mode !== 'reopen');
                return (
                  <div key={key}>
                    <CandidateCard candidate={c}>
                      {canPick && overriding !== key && (
                        <ActionButton size="sm" tone="outline" disabled={!!saving} onClick={() => { setOverriding(key); setOverrideReason(''); }}>Assign anyway</ActionButton>
                      )}
                    </CandidateCard>
                    {canPick && overriding === key && (
                      <div className="border-2 border-t-0 border-[#fcd34d] bg-[#fef3c7]/50 px-3 py-3">
                        <label className={LABEL} htmlFor={`override-${key}`}>Why is it fine to send {c.name}?</label>
                        <input id={`override-${key}`} className={INPUT} maxLength={300} value={overrideReason} disabled={!!saving} onChange={(e) => setOverrideReason(e.target.value)} placeholder="For example: spoke to him, he will take one extra job" />
                        <div className="mt-2 flex flex-wrap gap-2">
                          <ActionButton size="sm" tone="orange" loading={saving === key} disabled={!!saving || missingReason || overrideReason.trim().length < 3} onClick={() => void pick(c, true)}>{actionLabel} anyway</ActionButton>
                          <ActionButton size="sm" tone="outline" disabled={!!saving} onClick={() => setOverriding(null)}>Cancel</ActionButton>
                        </div>
                        <p className="mt-1.5 text-xs text-gray-500">Your name and this reason are saved in the job’s history.</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
