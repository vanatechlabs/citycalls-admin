'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { AlertTriangle, Clock, Info, Plus, Save, Scale, Settings2, Trash2, Wrench } from 'lucide-react';
import { ActionButton, EmptyNote, FilterChips, INPUT, LABEL, Panel, SELECT, SELECT_ARROW, timeAgo } from '@/components/admin-kit/AdminKit';
import { useAllActiveCatalogServices } from '@/lib/hooks/useCatalogServices';
import { useDispatchSettings, useSaveDispatchSettings, type DispatchMode, type DispatchOverride, type DispatchSettings, type DispatchWeights } from '@/lib/hooks/useDispatch';
import { useOnboardingOptions } from '@/lib/hooks/useSkills';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';

const MODES: { value: DispatchMode; label: string }[] = [
  { value: 'HYBRID', label: 'Office first, then automatic' },
  { value: 'AUTO', label: 'Automatic at once' },
  { value: 'MANUAL', label: 'Only the office' },
];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEIGHTS: { key: keyof DispatchWeights; label: string; text: string }[] = [
  { key: 'skill', label: 'Skill', text: 'Has the skills and certificate, offers exactly this service' },
  { key: 'location', label: 'Distance', text: 'Is close right now, or works in this area' },
  { key: 'availability', label: 'Free at that time', text: 'No other job in the booked slot' },
  { key: 'workload', label: 'Few jobs that day', text: 'Spreads the work over everyone' },
  { key: 'performance', label: 'Good work', text: 'Customer ratings, finished jobs, few repeat visits' },
];

// Numbers stay text while somebody types, so a field can be empty for a moment.
interface Exception { id: number; on: 'category' | 'service'; target: string; mode: DispatchMode | ''; delay: string }
interface Draft {
  mode: DispatchMode; delay: string; retry: string; maxAttempts: string; escalate: string;
  hours: { enabled: boolean; start: string; end: string; days: number[] };
  weights: Record<keyof DispatchWeights, string>;
  exceptions: Exception[];
}

let nextId = 0;
const toDraft = (s: DispatchSettings): Draft => ({
  mode: s.mode, delay: String(s.delayMinutes), retry: String(s.retryMinutes), maxAttempts: String(s.maxAttempts), escalate: String(s.escalateAfterAttempts),
  hours: { enabled: s.workingHours.enabled, start: s.workingHours.start, end: s.workingHours.end, days: s.workingHours.days },
  weights: Object.fromEntries(WEIGHTS.map(({ key }) => [key, String(s.weights[key])])) as Draft['weights'],
  exceptions: s.serviceOverrides.map((o) => ({ id: ++nextId, on: o.serviceId ? 'service' : 'category', target: o.serviceId ?? o.businessCategory ?? '', mode: o.mode ?? '', delay: o.delayMinutes === undefined ? '' : String(o.delayMinutes) })),
});

const whole = (text: string, min: number, max: number) => (/^\d+$/.test(text.trim()) && Number(text) >= min && Number(text) <= max ? Number(text) : null);
const DAY_MINUTES = 24 * 60;

/** What is wrong with the form, in words; null when it can be saved. */
function problemOf(d: Draft): string | null {
  if (whole(d.delay, 0, DAY_MINUTES) === null) return 'The wait must be between 0 and 1440 minutes.';
  if (whole(d.retry, 1, DAY_MINUTES) === null) return 'Try again after 1 to 1440 minutes.';
  if (whole(d.maxAttempts, 1, 500) === null) return 'The number of tries must be between 1 and 500.';
  if (whole(d.escalate, 1, Number(d.maxAttempts)) === null) return 'Tell the office after at least 1 try, and not later than the last one.';
  if (!d.hours.start || !d.hours.end || d.hours.start >= d.hours.end) return 'The day must end later than it starts.';
  if (WEIGHTS.some(({ key }) => whole(d.weights[key], 0, 100) === null)) return 'What counts must be numbers from 0 to 100.';
  if (WEIGHTS.every(({ key }) => Number(d.weights[key]) === 0)) return 'At least one point must count for something.';
  if (d.exceptions.some((e) => !e.target)) return 'Choose a service or category for every exception.';
  if (d.exceptions.some((e) => !e.mode && !e.delay.trim())) return 'Say what is different for every exception.';
  if (d.exceptions.some((e) => e.delay.trim() && whole(e.delay, 0, DAY_MINUTES) === null)) return 'The wait of an exception must be between 0 and 1440 minutes.';
  if (new Set(d.exceptions.map((e) => e.target)).size < d.exceptions.length) return 'There are two exceptions for the same service or category.';
  return null;
}

const toInput = (d: Draft, version: number) => ({
  mode: d.mode, delayMinutes: Number(d.delay), retryMinutes: Number(d.retry), maxAttempts: Number(d.maxAttempts), escalateAfterAttempts: Number(d.escalate),
  // All seven days ticked is the same as none: every day.
  workingHours: { ...d.hours, days: d.hours.days.length === 7 ? [] : [...d.hours.days].sort() },
  weights: Object.fromEntries(WEIGHTS.map(({ key }) => [key, Number(d.weights[key])])) as unknown as DispatchWeights,
  serviceOverrides: d.exceptions.map((e): DispatchOverride => ({ ...(e.on === 'service' ? { serviceId: e.target } : { businessCategory: e.target }), ...(e.mode ? { mode: e.mode } : {}), ...(e.delay.trim() ? { delayMinutes: Number(e.delay) } : {}) })),
  version,
});

const minutes = (text: string) => `${text} minute${text === '1' ? '' : 's'}`;
const clock = (hhmm: string) => new Date(`2000-01-01T${hhmm}:00`).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });

function explain(d: Draft): string[] {
  const automaticElsewhere = d.exceptions.some((e) => e.mode && e.mode !== 'MANUAL');
  if (d.mode === 'MANUAL' && !automaticElsewhere) return ['Nothing is assigned by itself. Every job waits until the office gives it to somebody.'];
  return [
    d.mode === 'MANUAL' ? 'Jobs wait for the office, except for the services listed under Exceptions.'
      : d.mode === 'AUTO' || d.delay === '0' ? 'New jobs are given to the best suitable person at once.'
        : `New jobs wait ${minutes(d.delay)} for manual assignment, then the best suitable person gets them automatically.`,
    'Only people with a checked profile, the right work, skills, certificate and area who are free at that time are considered.',
    `When nobody can go, the system tries again every ${minutes(d.retry)}, up to ${d.maxAttempts} times. The office is told once, after ${d.escalate === '1' ? 'the first try' : `${d.escalate} tries`}.`,
    d.hours.enabled ? `This happens from ${clock(d.hours.start)} to ${clock(d.hours.end)}${d.hours.days.length && d.hours.days.length < 7 ? ` on ${[...d.hours.days].sort().map((n) => DAYS[n]).join(', ')}` : ' every day'}. A job that comes in later waits for the next opening.` : 'This happens day and night.',
  ];
}

export function DispatchSettingsTab() {
  const { data, error, isFetching, refetch } = useDispatchSettings();
  if (data) return <SettingsForm saved={data} />;
  if (!error) return <div className="space-y-3" aria-busy>{Array.from({ length: 4 }, (_, i) => <div key={i} className="h-28 animate-pulse bg-gray-100" />)}</div>;
  return (
    <div className="border-2 border-gray-100">
      <EmptyNote icon={<AlertTriangle className="h-5 w-5" />} title="Could not load the settings" text={apiErrorMessage(error, 'Check your connection and try again.')} />
      <div className="flex justify-center pb-6"><ActionButton tone="outline" size="sm" loading={isFetching} onClick={() => void refetch()}>Try again</ActionButton></div>
    </div>
  );
}

function NumberField({ id, label, unit, value, onChange }: { id: string; label: string; unit: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className={LABEL} htmlFor={id}>{label}</label>
      <div className="flex items-center gap-2">
        <input id={id} inputMode="numeric" className={`${INPUT} max-w-28`} value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 4))} />
        <span className="text-sm text-gray-500">{unit}</span>
      </div>
    </div>
  );
}

function SettingsForm({ saved }: { saved: DispatchSettings }) {
  // The version being edited: a change by somebody else must not wipe what is typed here.
  const [base, setBase] = useState(saved);
  const [draft, setDraft] = useState(() => toDraft(saved));
  const save = useSaveDispatchSettings();
  const options = useOnboardingOptions();
  const services = useAllActiveCatalogServices();

  const set = (change: Partial<Draft>) => setDraft((d) => ({ ...d, ...change }));
  const load = (next: DispatchSettings) => { setBase(next); setDraft(toDraft(next)); };
  const problem = problemOf(draft);
  const changed = useMemo(() => JSON.stringify(toInput(draft, 0)) !== JSON.stringify(toInput(toDraft(base), 0)), [draft, base]);
  const newer = saved.version > base.version;
  const weightTotal = WEIGHTS.reduce((sum, { key }) => sum + Number(draft.weights[key] || 0), 0);
  const setException = (id: number, change: Partial<Exception>) => set({ exceptions: draft.exceptions.map((e) => (e.id === id ? { ...e, ...change } : e)) });

  const submit = async () => {
    if (problem || save.isPending) return;
    try {
      load(await save.mutateAsync(toInput(draft, base.version)));
      toast.success('Settings saved. Waiting jobs follow them from now on.');
    } catch { /* the shared api client shows why */ }
  };

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
      <div className="space-y-6 xl:col-span-2">
        {newer && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-2 border-2 border-[#fcd34d] bg-[#fef3c7]/60 px-3 py-2 text-sm font-semibold text-[#92400e]">
            <span>{saved.updatedByName ?? 'Someone else'} changed these settings while you were here.</span>
            <ActionButton size="sm" tone="outline" onClick={() => load(saved)}>Show their version</ActionButton>
          </div>
        )}

        <Panel title="Who gives out new jobs" icon={<Settings2 className="h-5 w-5" />}>
          <FilterChips<DispatchMode> value={draft.mode} onChange={(mode) => set({ mode })} options={MODES} />
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {draft.mode === 'HYBRID' && <NumberField id="ds-delay" label="The office has" unit="minutes" value={draft.delay} onChange={(delay) => set({ delay })} />}
            <NumberField id="ds-retry" label="Nobody free: try again after" unit="minutes" value={draft.retry} onChange={(retry) => set({ retry })} />
            <NumberField id="ds-max" label="Stop after" unit="tries" value={draft.maxAttempts} onChange={(maxAttempts) => set({ maxAttempts })} />
            <NumberField id="ds-escalate" label="Tell the office after" unit="tries" value={draft.escalate} onChange={(escalate) => set({ escalate })} />
          </div>
        </Panel>

        <Panel title="Working hours" icon={<Clock className="h-5 w-5" />}>
          <label className="flex items-center gap-2 text-sm font-semibold text-[#334155]">
            <input type="checkbox" className="h-4 w-4 accent-[#3e8914]" checked={draft.hours.enabled} onChange={(e) => set({ hours: { ...draft.hours, enabled: e.target.checked } })} />
            Assign automatically only during these hours (India time)
          </label>
          {draft.hours.enabled && (
            <div className="mt-3 flex flex-wrap items-end gap-4">
              {(['start', 'end'] as const).map((edge) => (
                <div key={edge}>
                  <label className={LABEL} htmlFor={`ds-${edge}`}>{edge === 'start' ? 'From' : 'To'}</label>
                  <input id={`ds-${edge}`} type="time" className={INPUT} value={draft.hours[edge]} onChange={(e) => set({ hours: { ...draft.hours, [edge]: e.target.value } })} />
                </div>
              ))}
              <div role="group" aria-label="Days">
                <p className={LABEL}>Days</p>
                <div className="flex flex-wrap gap-1.5">
                  {DAYS.map((day, n) => {
                    const { days } = draft.hours;
                    const on = !days.length || days.includes(n);
                    const next = !days.length ? [0, 1, 2, 3, 4, 5, 6].filter((x) => x !== n) : on ? days.filter((x) => x !== n) : [...days, n];
                    // The last day can't be taken away: no day at all would mean every day.
                    return <button key={day} type="button" aria-pressed={on} disabled={on && days.length === 1} onClick={() => set({ hours: { ...draft.hours, days: next.length === 7 ? [] : next } })}
                      className={`h-9 rounded-lg border px-3 text-[12px] font-bold disabled:cursor-not-allowed ${on ? 'border-[#233D4D] bg-[#233D4D] text-white' : 'border-[#d8dce2] bg-white text-[#334155]'}`}>{day}</button>;
                  })}
                </div>
              </div>
            </div>
          )}
        </Panel>

        <Panel title="What counts when choosing" icon={<Scale className="h-5 w-5" />}>
          <p className="mb-3 text-sm text-gray-600">This only puts suitable people in order. Nobody gets a job they are not suited for, whatever the numbers say.</p>
          <div className="space-y-3">
            {WEIGHTS.map(({ key, label, text }) => (
              <div key={key} className="grid grid-cols-[1fr_auto] items-center gap-3 sm:grid-cols-[14rem_1fr_5rem]">
                <label htmlFor={`ds-w-${key}`} className="text-sm"><span className="block font-bold text-[#233D4D]">{label}</span><span className="text-xs text-gray-500">{text}</span></label>
                <input id={`ds-w-${key}`} type="range" min={0} max={100} step={5} className="col-span-2 w-full accent-[#3e8914] sm:col-span-1" value={Number(draft.weights[key] || 0)} onChange={(e) => set({ weights: { ...draft.weights, [key]: e.target.value } })} />
                <span className="col-start-2 row-start-1 text-right text-sm font-bold text-[#23714a] sm:col-start-auto sm:row-start-auto">{weightTotal ? Math.round((Number(draft.weights[key] || 0) / weightTotal) * 100) : 0}%</span>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Exceptions" icon={<Wrench className="h-5 w-5" />}
          actions={<ActionButton size="sm" tone="outline" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => set({ exceptions: [...draft.exceptions, { id: ++nextId, on: 'category', target: '', mode: '', delay: '' }] })}>Add exception</ActionButton>}>
          {draft.exceptions.length === 0 ? <p className="text-sm text-gray-500">Every service follows the rules above.</p> : (
            <div className="space-y-3">
              {draft.exceptions.map((e) => {
                const choices = e.on === 'service' ? (services.data ?? []).map((s) => ({ value: s._id, label: s.name })) : (options.data?.businessCategories ?? []).map((c) => ({ value: c.key, label: c.label }));
                const known = !e.target || choices.some((c) => c.value === e.target);
                const loading = e.on === 'service' ? services.isLoading : options.isLoading;
                return (
                  <div key={e.id} className="grid grid-cols-1 gap-2 border-2 border-gray-100 p-3 sm:grid-cols-[8rem_1fr_13rem_9rem_auto] sm:items-center">
                    <select aria-label="Exception for" className={SELECT} style={{ backgroundImage: SELECT_ARROW }} value={e.on} onChange={(ev) => setException(e.id, { on: ev.target.value as Exception['on'], target: '' })}>
                      <option value="category">Category</option><option value="service">Service</option>
                    </select>
                    <select aria-label={e.on === 'service' ? 'Service' : 'Category'} className={SELECT} style={{ backgroundImage: SELECT_ARROW }} value={e.target} onChange={(ev) => setException(e.id, { target: ev.target.value })}>
                      <option value="">{loading ? 'Loading…' : 'Choose…'}</option>
                      {!known && <option value={e.target}>{loading ? 'Loading…' : 'No longer offered'}</option>}
                      {choices.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                    </select>
                    <select aria-label="Who gives it out" className={SELECT} style={{ backgroundImage: SELECT_ARROW }} value={e.mode} onChange={(ev) => setException(e.id, { mode: ev.target.value as Exception['mode'], ...(ev.target.value === 'AUTO' || ev.target.value === 'MANUAL' ? { delay: '' } : {}) })}>
                      <option value="">As above</option>
                      {MODES.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                    </select>
                    <input aria-label="Minutes to wait" inputMode="numeric" className={INPUT} placeholder="Wait (min)" disabled={e.mode === 'AUTO' || e.mode === 'MANUAL'} value={e.delay} onChange={(ev) => setException(e.id, { delay: ev.target.value.replace(/\D/g, '').slice(0, 4) })} />
                    <ActionButton size="sm" tone="ghostRed" aria-label="Remove exception" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => set({ exceptions: draft.exceptions.filter((x) => x.id !== e.id) })} />
                  </div>
                );
              })}
              <p className="text-xs text-gray-500">An exception for one service counts before the one for its category.</p>
            </div>
          )}
        </Panel>
      </div>

      <div className="space-y-6">
        <Panel title="What will happen" icon={<Info className="h-5 w-5" />} tone="navy" className="xl:sticky xl:top-4">
          <div aria-live="polite">
            {problem ? <p className="flex items-start gap-2 text-sm font-semibold text-[#b91c1c]"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{problem}</p>
              : <ul className="list-disc space-y-2 pl-5 text-sm text-[#334155]">{explain(draft).map((line) => <li key={line}>{line}</li>)}</ul>}
          </div>
          <p className="mt-4 border-t-2 border-gray-100 pt-3 text-sm text-gray-600">
            {saved.acceptMinutes ? <>The technician then has <strong>{minutes(String(saved.acceptMinutes))}</strong> to accept; after that somebody else is chosen.</> : 'The technician has no time limit to accept.'}{' '}
            <Link href="/dashboard/vendor-app/settings" className="font-bold text-[#1d4ed8] underline">Change it in Vendor App settings</Link>
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <ActionButton tone="green" icon={<Save className="h-4 w-4" />} loading={save.isPending} disabled={!changed || !!problem || newer} onClick={() => void submit()}>Save settings</ActionButton>
            {changed && !save.isPending && <ActionButton tone="outline" onClick={() => load(saved)}>Undo changes</ActionButton>}
          </div>
          {saved.updatedAt && saved.updatedByName && <p className="mt-3 text-xs text-gray-500">Last saved by {saved.updatedByName}, {timeAgo(saved.updatedAt)}</p>}
        </Panel>
      </div>
    </div>
  );
}
