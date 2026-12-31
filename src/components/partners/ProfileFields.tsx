'use client';

import { useId } from 'react';
import { Award, Plus, Trash2 } from 'lucide-react';
import { ActionButton, INPUT, Pill, SELECT, SELECT_ARROW, type PillTone } from '@/components/admin-kit/AdminKit';
import { useOnboardingOptions, type OnboardingOptions } from '@/lib/hooks/useSkills';
import type { CertificateStatus, PartnerProfile, PartnerProfileInput } from '@/lib/hooks/useOnboarding';
import { AreaFields, chip } from './AreaFields';
import { PaperField, ViewPaper } from './PaperField';
import { Field, FormSection } from './PartnerSheet';

// What a partner can do, where and when. The same fields for an employee, a
// vendor company and a vendor's technician: automatic assignment reads them.

interface CertificateDraft { key: string; _id?: string; skillKey: string; name: string; issuedAt: string; expiresAt: string; fileId?: string; status: CertificateStatus; note: string }

export interface ProfileDraft {
  businessCategories: string[];
  skillKeys: string[];
  certificates: CertificateDraft[];
  preferredPincodes: string[];
  localities: { pincode: string; name: string }[];
  workingDays: number[];
  /** Null = any time. */
  workingHours: { start: string; end: string } | null;
  experienceYears: string;
}

/** The day in India, as a date field wants it. */
const dateOf = (iso?: string) => (iso ? new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) : '');

export function draftOf(profile?: PartnerProfile | null): ProfileDraft {
  return {
    businessCategories: profile?.businessCategories ?? [],
    skillKeys: profile?.skillKeys ?? [],
    certificates: (profile?.certificates ?? []).map((c, i) => ({
      key: c._id ?? `saved-${i}`, _id: c._id, skillKey: c.skillKey ?? '', name: c.name, issuedAt: dateOf(c.issuedAt), expiresAt: dateOf(c.expiresAt), fileId: c.fileId, status: c.status, note: c.note ?? '',
    })),
    preferredPincodes: profile?.preferredPincodes ?? [],
    localities: profile?.localities ?? [],
    workingDays: profile?.workingDays ?? [],
    workingHours: profile?.workingHours ?? null,
    experienceYears: profile?.experienceYears === undefined ? '' : String(profile.experienceYears),
  };
}

export function profileInput(draft: ProfileDraft): PartnerProfileInput {
  return {
    businessCategories: draft.businessCategories,
    skillKeys: draft.skillKeys,
    certificates: draft.certificates.map((c) => ({
      ...(c._id ? { _id: c._id } : {}), ...(c.skillKey ? { skillKey: c.skillKey } : {}), name: c.name.trim(), ...(c.issuedAt ? { issuedAt: c.issuedAt } : {}), ...(c.expiresAt ? { expiresAt: c.expiresAt } : {}),
      ...(c.fileId ? { fileId: c.fileId } : {}), status: c.status, ...(c.note.trim() ? { note: c.note.trim() } : {}),
    })),
    preferredPincodes: draft.preferredPincodes,
    localities: draft.localities,
    workingDays: draft.workingDays,
    workingHours: draft.workingHours,
    ...(draft.experienceYears.trim() ? { experienceYears: Number(draft.experienceYears) } : {}),
  };
}

/** What still stops the form from being saved, or null. */
export function profileProblem(draft: ProfileDraft): string | null {
  if (draft.certificates.some((c) => c.name.trim().length < 2)) return 'Give every certificate a name.';
  if (draft.workingHours && draft.workingHours.start >= draft.workingHours.end) return 'The end time must be after the start time.';
  if (draft.experienceYears.trim() && !/^\d{1,2}$/.test(draft.experienceYears.trim())) return 'Experience is a number of years.';
  return null;
}

const plain = (key: string) => key.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
/** The name of a category or skill, also for one that is switched off by now. */
export const labelOf = (list: { key: string; label: string }[] | undefined, key: string) => list?.find((o) => o.key === key)?.label ?? plain(key);

const DAYS = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']] as const;
const STATUS: Record<CertificateStatus, { label: string; tone: PillTone }> = {
  PENDING: { label: 'To check', tone: 'amber' }, VERIFIED: { label: 'Checked', tone: 'green' }, REJECTED: { label: 'Rejected', tone: 'red' },
};
const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((v) => v !== item) : [...list, item]);

function Certificate({ value, options, skills, onChange, onRemove, papers, disabled }: {
  value: CertificateDraft; options?: OnboardingOptions; skills: string[]; onChange: (patch: Partial<CertificateDraft>) => void; onRemove: () => void; papers: 'VENDOR_DOCUMENT' | 'EMPLOYEE_DOCUMENT'; disabled?: boolean;
}) {
  const id = useId();
  const choices = [...new Set([...skills, ...(value.skillKey ? [value.skillKey] : [])])];
  return (
    <div className="space-y-3 border-2 border-gray-200 p-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Certificate name" required htmlFor={`${id}-name`}><input id={`${id}-name`} className={INPUT} maxLength={120} value={value.name} disabled={disabled} placeholder="e.g. Refrigerant handling" onChange={(e) => onChange({ name: e.target.value })} /></Field>
        <Field label="For which skill" htmlFor={`${id}-skill`}>
          <select id={`${id}-skill`} className={SELECT} style={{ backgroundImage: SELECT_ARROW }} value={value.skillKey} disabled={disabled} onChange={(e) => onChange({ skillKey: e.target.value })}>
            <option value="">Not for one skill</option>
            {choices.map((key) => <option key={key} value={key}>{labelOf(options?.skills, key)}</option>)}
          </select>
        </Field>
        <Field label="Issued on" htmlFor={`${id}-from`}><input id={`${id}-from`} type="date" className={INPUT} value={value.issuedAt} disabled={disabled} onChange={(e) => onChange({ issuedAt: e.target.value })} /></Field>
        <Field label="Valid until" htmlFor={`${id}-to`} hint="Leave empty if it never expires."><input id={`${id}-to`} type="date" className={INPUT} value={value.expiresAt} disabled={disabled} onChange={(e) => onChange({ expiresAt: e.target.value })} /></Field>
      </div>
      <PaperField label="certificate" fileId={value.fileId} category={papers} disabled={disabled} onChange={(fileId) => onChange({ fileId })} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Office check">
          <span className="text-xs font-bold text-gray-600">Office check:</span>
          {(['PENDING', 'VERIFIED', 'REJECTED'] as const).map((s) => <button key={s} type="button" aria-pressed={value.status === s} disabled={disabled} onClick={() => onChange({ status: s })} className={chip(value.status === s)}>{STATUS[s].label}</button>)}
        </div>
        <ActionButton size="sm" tone="ghostRed" icon={<Trash2 className="h-3.5 w-3.5" />} disabled={disabled} onClick={onRemove}>Remove</ActionButton>
      </div>
      {value.status === 'REJECTED' && <input className={INPUT} maxLength={300} value={value.note} disabled={disabled} aria-label="Why it was rejected" placeholder="Why it was rejected" onChange={(e) => onChange({ note: e.target.value })} />}
    </div>
  );
}

/** `papers`: which kind of record the certificates belong to. */
export function ProfileFields({ value, onChange, papers, disabled }: { value: ProfileDraft; onChange: (next: ProfileDraft) => void; papers: 'VENDOR_DOCUMENT' | 'EMPLOYEE_DOCUMENT'; disabled?: boolean }) {
  const { data: options, isError } = useOnboardingOptions();
  const id = useId();
  const set = (patch: Partial<ProfileDraft>) => onChange({ ...value, ...patch });
  // Something already on the person stays visible after it was switched off in Masters.
  const categories = [...new Set([...(options?.businessCategories.map((c) => c.key) ?? []), ...value.businessCategories])];
  const skills = [...new Set([
    ...(options?.skills.filter((s) => s.businessCategories.some((c) => value.businessCategories.includes(c))).map((s) => s.key) ?? []),
    ...value.skillKeys,
  ])];
  const needed = (options?.skills ?? []).filter((s) => s.certificateRequired && value.skillKeys.includes(s.key) && !value.certificates.some((c) => c.skillKey === s.key));
  const add = (skillKey = '', name = '') => set({ certificates: [...value.certificates, { key: crypto.randomUUID(), skillKey, name, issuedAt: '', expiresAt: '', status: 'PENDING', note: '' }] });

  // Leaving a line of work takes its skills along, unless another picked one has them too.
  const pickCategory = (key: string) => {
    const businessCategories = toggle(value.businessCategories, key);
    const keep = (skill: string) => {
      const of = options?.skills.find((s) => s.key === skill)?.businessCategories;
      return !of || !of.includes(key) || of.some((c) => businessCategories.includes(c));
    };
    set({ businessCategories, skillKeys: value.skillKeys.filter(keep) });
  };

  return (
    <>
      <FormSection title="Work they do" hint="Jobs go only to people who have the category and the skill.">
        {isError && <p className="text-xs font-semibold text-red-600">Categories and skills could not be loaded. Close this form and open it again.</p>}
        <Field label="Business categories">
          <div className="flex flex-wrap gap-1.5">{categories.map((key) => <button key={key} type="button" aria-pressed={value.businessCategories.includes(key)} disabled={disabled} onClick={() => pickCategory(key)} className={chip(value.businessCategories.includes(key))}>{labelOf(options?.businessCategories, key)}</button>)}</div>
        </Field>
        <Field label="Skills">
          {skills.length === 0
            ? <p className="text-xs text-gray-500">{value.businessCategories.length ? 'These categories have no skills yet. Add them under Masters → Skills.' : 'Pick a category first.'}</p>
            : <div className="flex flex-wrap gap-1.5">{skills.map((key) => <button key={key} type="button" aria-pressed={value.skillKeys.includes(key)} disabled={disabled} onClick={() => set({ skillKeys: toggle(value.skillKeys, key) })} className={chip(value.skillKeys.includes(key))}>{labelOf(options?.skills, key)}</button>)}</div>}
        </Field>
        <Field label="Experience (years)" htmlFor={`${id}-years`}><input id={`${id}-years`} inputMode="numeric" maxLength={2} className={`${INPUT} max-w-28`} value={value.experienceYears} disabled={disabled} onChange={(e) => set({ experienceYears: e.target.value })} /></Field>
      </FormSection>

      <FormSection title="Certificates" hint="Only the office sees the papers.">
        {needed.map((s) => (
          <div key={s.key} className="flex flex-wrap items-center justify-between gap-2 border-l-4 border-amber-500 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
            {s.label} needs a certificate before its jobs can be given.
            <ActionButton size="sm" tone="outline" disabled={disabled} onClick={() => add(s.key, `${s.label} certificate`)}>Add it</ActionButton>
          </div>
        ))}
        {value.certificates.map((c) => (
          <Certificate key={c.key} value={c} options={options} skills={value.skillKeys} papers={papers} disabled={disabled}
            onChange={(patch) => set({ certificates: value.certificates.map((o) => (o.key === c.key ? { ...o, ...patch } : o)) })}
            onRemove={() => set({ certificates: value.certificates.filter((o) => o.key !== c.key) })} />
        ))}
        <ActionButton size="sm" tone="outline" icon={<Plus className="h-3.5 w-3.5" />} disabled={disabled} onClick={() => add()}>Add certificate</ActionButton>
      </FormSection>

      <FormSection title="Where and when they work">
        <AreaFields value={{ preferredPincodes: value.preferredPincodes, localities: value.localities }} onChange={set} disabled={disabled} />
        <Field label="Working days" hint={value.workingDays.length ? undefined : 'None picked means every day.'}>
          <div className="flex flex-wrap gap-1.5">{DAYS.map(([day, label]) => <button key={day} type="button" aria-pressed={value.workingDays.includes(day)} disabled={disabled} onClick={() => set({ workingDays: toggle(value.workingDays, day) })} className={chip(value.workingDays.includes(day))}>{label}</button>)}</div>
        </Field>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex h-10 cursor-pointer items-center gap-2 text-sm font-semibold text-[#334155]">
            <input type="checkbox" className="h-4 w-4 accent-[#3e8914]" checked={!value.workingHours} disabled={disabled} onChange={(e) => set({ workingHours: e.target.checked ? null : { start: '09:00', end: '18:00' } })} />
            Any time of the day
          </label>
          {value.workingHours && (['start', 'end'] as const).map((side) => (
            <Field key={side} label={side === 'start' ? 'From' : 'To'} htmlFor={`${id}-${side}`}>
              <input id={`${id}-${side}`} type="time" className={INPUT} value={value.workingHours![side]} disabled={disabled} onChange={(e) => { if (e.target.value) set({ workingHours: { ...value.workingHours!, [side]: e.target.value } }); }} />
            </Field>
          ))}
        </div>
      </FormSection>
    </>
  );
}

const hour = (hhmm: string) => new Date(`2000-01-01T${hhmm}`).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });

/** The same block to read. */
export function ProfileView({ profile }: { profile?: PartnerProfile | null }) {
  const { data: options } = useOnboardingOptions();
  if (!profile || (!profile.businessCategories.length && !profile.skillKeys.length && !profile.preferredPincodes.length && !profile.certificates.length)) {
    return <p className="text-sm text-gray-500">Not filled in yet. Without it they get no automatic jobs.</p>;
  }
  const row = (title: string, items: string[], tone: PillTone, none: string) => (
    <div>
      <p className="mb-1 text-xs font-bold text-gray-600">{title}</p>
      {items.length ? <div className="flex flex-wrap gap-1">{items.map((t) => <Pill key={t} tone={tone}>{t}</Pill>)}</div> : <p className="text-xs text-gray-500">{none}</p>}
    </div>
  );
  const area = (pincode: string) => {
    const only = profile.localities.filter((l) => l.pincode === pincode).map((l) => l.name);
    return only.length ? `${pincode}: ${only.join(', ')}` : pincode;
  };
  const days = profile.workingDays.length ? DAYS.filter(([d]) => profile.workingDays.includes(d)).map(([, l]) => l).join(', ') : 'Every day';
  return (
    <div className="space-y-3">
      {!profile.confirmedAt && <p className="border-l-4 border-amber-500 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">Filled in from old data. Open the form, check it and press Save, so automatic assignment can use it.</p>}
      {row('Business categories', profile.businessCategories.map((k) => labelOf(options?.businessCategories, k)), 'navy', 'None')}
      {row('Skills', profile.skillKeys.map((k) => labelOf(options?.skills, k)), 'purple', 'None')}
      {row('Works in', profile.preferredPincodes.map(area), 'blue', 'No pincodes yet')}
      <p className="text-xs text-gray-600"><strong>Works:</strong> {days}, {profile.workingHours ? `${hour(profile.workingHours.start)} to ${hour(profile.workingHours.end)}` : 'any time'}{profile.experienceYears !== undefined ? ` · ${profile.experienceYears} years of experience` : ''}</p>
      {profile.certificates.length > 0 && (
        <ul className="space-y-1.5">
          {profile.certificates.map((c) => {
            const expired = !!c.expiresAt && new Date(c.expiresAt) < new Date();
            return (
              <li key={c._id ?? c.name} className="flex flex-wrap items-center gap-2 text-sm text-[#334155]">
                <Award className="h-4 w-4 shrink-0 text-[#DE802B]" />
                {c.fileId ? <ViewPaper fileId={c.fileId} name={c.name} /> : c.name}
                {expired ? <Pill tone="red">Expired</Pill> : <Pill tone={STATUS[c.status].tone}>{STATUS[c.status].label}</Pill>}
                {c.expiresAt && !expired && <span className="text-[11px] text-gray-500">until {new Date(c.expiresAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })}</span>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
