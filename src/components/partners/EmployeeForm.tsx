'use client';

import { useId, useState } from 'react';
import { INPUT, SELECT, SELECT_ARROW } from '@/components/admin-kit/AdminKit';
import { useEmployees, useSaveEmployee, type EmployeeDetail, type EmployeeInput } from '@/lib/hooks/useEmployees';
import { useBranches, useSubBranches, useTeams } from '@/lib/hooks/useOrganization';
import { useUsers } from '@/lib/hooks/useUsers';
import { AddressFields, chip, type AddressDraft } from './AreaFields';
import { IdentityFields, identityDraft, identityInput, licenceProblem } from './IdentityFields';
import { Field, FormFooter, FormSection } from './PartnerSheet';
import { PhotoField } from './PhotoField';
import { draftOf, ProfileFields, profileInput, profileProblem } from './ProfileFields';
import { VendorAppPill } from './VendorAppStatus';

// One form for a CityCalls employee: the person, their login for the Vendor
// app and what they can do. Saving makes the login and the employee together.

const FIELD_ROLES = ['TECHNICIAN', 'EMPLOYEE'];
const NOT_FOR_EMPLOYEES = ['CUSTOMER', 'BUSINESS_CUSTOMER', 'VENDOR_OWNER', 'VENDOR_MANAGER', 'VENDOR_TECHNICIAN', 'OUTSOURCED_PARTNER'];
const roleName = (role: string) => role.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

/** Logins that have no employee record yet. */
function LoginPicker({ id, value, onChange, disabled }: { id: string; value: string; onChange: (userId: string) => void; disabled?: boolean }) {
  const users = useUsers();
  const employees = useEmployees();
  const taken = new Set((employees.data ?? []).map((e) => e.userId?._id));
  const free = (users.data ?? []).filter((u) => u.status === 'ACTIVE' && !NOT_FOR_EMPLOYEES.includes(u.role) && !taken.has(u._id));
  const loading = users.isLoading || employees.isLoading;
  return (
    <Field label="Login" htmlFor={id} required hint={!loading && free.length === 0 ? 'Every staff login already has an employee record.' : 'A technician login opens the Vendor app. An office login keeps its role and opens only this panel.'}>
      <select id={id} className={SELECT} style={{ backgroundImage: SELECT_ARROW }} value={value} disabled={disabled || loading} onChange={(e) => onChange(e.target.value)}>
        <option value="">{loading ? 'Loading…' : 'Pick a login'}</option>
        {free.map((u) => <option key={u._id} value={u._id}>{u.name} · {u.mobile} · {roleName(u.role)}</option>)}
      </select>
    </Field>
  );
}

export function EmployeeForm({ employee, onClose }: { employee?: EmployeeDetail; onClose: () => void }) {
  const id = useId();
  const save = useSaveEmployee();
  const saving = save.isPending;
  const login = employee?.userId;
  const officeRole = !!login?.role && !FIELD_ROLES.includes(login.role);

  const [linkLogin, setLinkLogin] = useState(false);
  const [person, setPerson] = useState({ userId: '', name: login?.name ?? '', mobile: login?.mobile ?? '', email: login?.email ?? '', role: login?.role ?? 'TECHNICIAN' });
  const [place, setPlace] = useState({ branchId: employee?.branchId ?? '', subBranchId: employee?.subBranchId ?? '', teamId: employee?.teamId ?? '' });
  const [capacity, setCapacity] = useState(String(employee?.dailyCapacity ?? 5));
  const [active, setActive] = useState(employee?.active ?? true);
  const [photo, setPhoto] = useState<{ fileId?: string; url?: string | null }>({ url: employee?.photoUrl });
  const [address, setAddress] = useState<AddressDraft>({ exactAddress: employee?.exactAddress ?? '', pincode: employee?.pincode ?? '', city: employee?.city ?? '', state: employee?.state ?? '' });
  const [identity, setIdentity] = useState(() => identityDraft(employee?.identity));
  const [profile, setProfile] = useState(() => draftOf(employee?.partnerProfile));

  const { data: branches } = useBranches();
  const { data: subBranches } = useSubBranches(place.branchId || undefined);
  const { data: teams } = useTeams();
  const branchTeams = (teams ?? []).filter((t) => t.branchId === place.branchId && (t.active || t._id === place.teamId));
  const setP = (patch: Partial<typeof person>) => setPerson((now) => ({ ...now, ...patch }));

  const jobs = Number(capacity);
  const missing = linkLogin && !person.userId ? 'Pick the login.'
    : !linkLogin && person.name.trim().length < 2 ? 'Enter the full name.'
      : !linkLogin && person.mobile.replace(/\D/g, '').length < 10 ? 'Enter the 10-digit mobile number.'
        : !place.branchId ? 'Pick the branch.'
          : !Number.isInteger(jobs) || jobs < 1 || jobs > 50 ? 'Jobs a day is a number from 1 to 50.'
            : profileProblem(profile) ?? licenceProblem(identity);

  const submit = async () => {
    if (missing) return;
    const filled = Object.fromEntries(Object.entries(address).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v));
    const body: EmployeeInput = {
      ...(linkLogin ? { userId: person.userId } : {
        name: person.name.trim(), mobile: person.mobile.trim(), ...(person.email.trim() ? { email: person.email.trim() } : {}),
        ...(officeRole ? {} : { role: person.role as 'TECHNICIAN' | 'EMPLOYEE' }),
      }),
      branchId: place.branchId,
      // Null takes them out of the sub-branch or team; a new employee simply has none.
      ...(employee ? { subBranchId: place.subBranchId || null, teamId: place.teamId || null } : { ...(place.subBranchId ? { subBranchId: place.subBranchId } : {}), ...(place.teamId ? { teamId: place.teamId } : {}) }),
      dailyCapacity: jobs,
      active,
      ...(photo.fileId ? { profilePhotoFileId: photo.fileId } : {}),
      ...filled,
      identity: identityInput(identity, employee?.identity),
      partnerProfile: profileInput(profile),
    };
    try {
      await save.mutateAsync({ id: employee?._id, body });
      onClose();
    } catch {
      // The form shows what the server said.
    }
  };

  return (
    <form onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      <FormSection title="Person" hint={employee ? undefined : 'They get a login for the Vendor app with this number and sign in with an OTP. No password is needed.'}>
        {employee && <VendorAppPill status={employee.vendorApp} />}
        {!employee && (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Who is it">
            <button type="button" aria-pressed={!linkLogin} disabled={saving} onClick={() => setLinkLogin(false)} className={chip(!linkLogin)}>New person</button>
            <button type="button" aria-pressed={linkLogin} disabled={saving} onClick={() => setLinkLogin(true)} className={chip(linkLogin)}>Has a staff login already</button>
          </div>
        )}
        <PhotoField entityType="EMPLOYEE_PHOTO" url={photo.url} disabled={saving} onChange={setPhoto} />
        {linkLogin ? <LoginPicker id={`${id}-login`} value={person.userId} disabled={saving} onChange={(userId) => setP({ userId })} /> : (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Full name" required htmlFor={`${id}-name`}><input id={`${id}-name`} className={INPUT} maxLength={80} value={person.name} disabled={saving} onChange={(e) => setP({ name: e.target.value })} /></Field>
            <Field label="Mobile number" required htmlFor={`${id}-mobile`} hint="They sign in with this number."><input id={`${id}-mobile`} type="tel" inputMode="tel" maxLength={16} className={INPUT} value={person.mobile} disabled={saving} onChange={(e) => setP({ mobile: e.target.value })} /></Field>
            <Field label="Email" htmlFor={`${id}-email`}><input id={`${id}-email`} type="email" maxLength={120} className={INPUT} value={person.email} disabled={saving} onChange={(e) => setP({ email: e.target.value })} /></Field>
            <Field label="Role" htmlFor={`${id}-role`} hint={officeRole ? 'An office role. Change it in Staff & Team Members.' : 'Both open the Vendor app.'}>
              {officeRole ? <p className="py-2 text-sm font-semibold text-[#334155]">{roleName(person.role)}</p> : (
                <select id={`${id}-role`} className={SELECT} style={{ backgroundImage: SELECT_ARROW }} value={person.role} disabled={saving} onChange={(e) => setP({ role: e.target.value })}>
                  <option value="TECHNICIAN">Technician</option>
                  <option value="EMPLOYEE">Employee</option>
                </select>
              )}
            </Field>
          </div>
        )}
      </FormSection>

      <FormSection title="Branch and team">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Branch" required htmlFor={`${id}-branch`}>
            <select id={`${id}-branch`} className={SELECT} style={{ backgroundImage: SELECT_ARROW }} value={place.branchId} disabled={saving} onChange={(e) => setPlace({ branchId: e.target.value, subBranchId: '', teamId: '' })}>
              <option value="">Pick a branch</option>
              {(branches ?? []).filter((b) => b.active || b._id === place.branchId).map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
            </select>
          </Field>
          <Field label="Sub-branch" htmlFor={`${id}-sub`}>
            <select id={`${id}-sub`} className={SELECT} style={{ backgroundImage: SELECT_ARROW }} value={place.subBranchId} disabled={saving || !place.branchId} onChange={(e) => setPlace({ ...place, subBranchId: e.target.value })}>
              <option value="">None</option>
              {place.branchId && (subBranches ?? []).filter((b) => b.active || b._id === place.subBranchId).map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
            </select>
          </Field>
          <Field label="Team" htmlFor={`${id}-team`}>
            <select id={`${id}-team`} className={SELECT} style={{ backgroundImage: SELECT_ARROW }} value={place.teamId} disabled={saving || !place.branchId} onChange={(e) => setPlace({ ...place, teamId: e.target.value })}>
              <option value="">None</option>
              {branchTeams.map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}
            </select>
          </Field>
          <Field label="Jobs a day" required htmlFor={`${id}-jobs`} hint="Automatic assignment gives no more than this."><input id={`${id}-jobs`} type="number" min={1} max={50} className={INPUT} value={capacity} disabled={saving} onChange={(e) => setCapacity(e.target.value)} /></Field>
        </div>
        <label className="flex cursor-pointer items-start gap-2 text-sm font-semibold text-[#334155]">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#3e8914]" checked={active} disabled={saving} onChange={(e) => setActive(e.target.checked)} />
          <span>Switched on<span className="block text-xs font-medium text-gray-500">Off means: no new jobs, and signed out of the Vendor app.</span></span>
        </label>
      </FormSection>

      <ProfileFields value={profile} onChange={setProfile} papers="EMPLOYEE_DOCUMENT" disabled={saving} />

      <FormSection title="Home address"><AddressFields value={address} onChange={setAddress} disabled={saving} /></FormSection>
      <FormSection title="ID proof" hint="Kept private. Of the Aadhaar only the last 4 digits are stored: upload a copy with the first 8 covered.">
        <IdentityFields value={identity} onChange={setIdentity} saved={employee?.identity} disabled={saving} />
      </FormSection>

      <FormFooter error={save.error} missing={missing} saving={saving} label={employee ? 'Save changes' : 'Add employee'} onCancel={onClose} />
    </form>
  );
}
