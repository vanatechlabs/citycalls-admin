'use client';

import { useDeferredValue, useState } from 'react';
import Link from 'next/link';
import { FileText, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { EMPLOYEE_PAGE_SIZE, useDeleteEmployee, useEmployee, useEmployeePage, useEmployeePapers, useReviewEmployeePaper, useSaveEmployee, type Employee } from '@/lib/hooks/useEmployees';
import { usePermission } from '@/lib/hooks/useAuth';
import { useBranches } from '@/lib/hooks/useOrganization';
import { useIsSuperAdmin, useOnboardingOptions } from '@/lib/hooks/useSkills';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import { confirmAction } from '@/components/partners/confirmAction';
import { EmployeeForm } from '@/components/partners/EmployeeForm';
import { changeBody, PaperCards, ValidityPill } from '@/components/partners/PaperCards';
import { PartnerSheet } from '@/components/partners/PartnerSheet';
import { PersonPhoto } from '@/components/partners/PhotoField';
import { labelOf } from '@/components/partners/ProfileFields';
import { VendorAppPill } from '@/components/partners/VendorAppStatus';
import {
  ActionButton, AdminPage, FilterChips, NavyPanel, Pagination, Pill, SearchBox, SELECT, SELECT_ARROW, TableState, Th, THEAD_ROW, timeAgo,
} from '@/components/admin-kit/AdminKit';

// CityCalls' own field people. Adding one here also makes their login for the
// Vendor app; each row says whether they can sign in and, if not, why.

type Status = 'ALL' | 'ON' | 'OFF';

function EditEmployee({ id, onClose }: { id: string; onClose: () => void }) {
  const detail = useEmployee(id);
  if (detail.isError) return <p className="p-6 text-sm font-semibold text-red-600">{apiErrorMessage(detail.error, 'Could not open this employee.')}</p>;
  if (!detail.data) return <p className="p-6 text-sm text-gray-500">Loading…</p>;
  return <EmployeeForm employee={detail.data} onClose={onClose} />;
}

/** Papers of one employee, to look at, add and check. */
function EmployeePapers({ id }: { id: string }) {
  const detail = useEmployeePapers(id);
  const save = useSaveEmployee();
  const review = useReviewEmployeePaper(id);
  if (detail.isError) return <p className="p-6 text-sm font-semibold text-red-600">{apiErrorMessage(detail.error, 'Could not open the papers.')}</p>;
  if (!detail.data) return <p className="p-6 text-sm text-gray-500">Loading…</p>;
  return (
    <div className="p-4 sm:p-6">
      <PaperCards papers={detail.data.papers} replaced={detail.data.replacedPapers} category="EMPLOYEE_DOCUMENT" photoEntity="EMPLOYEE_PHOTO"
        save={(change) => save.mutateAsync({ id, body: changeBody(change, { profile: detail.data.partnerProfile }) })} review={review.mutateAsync} />
    </div>
  );
}

export default function EmployeesPage() {
  const canAdd = usePermission('employees', 'create');
  const canEdit = usePermission('employees', 'edit');
  const superAdmin = useIsSuperAdmin();
  const { data: branches } = useBranches();
  const { data: options } = useOnboardingOptions();
  const remove = useDeleteEmployee();
  const [search, setSearch] = useState('');
  const q = useDeferredValue(search.trim());
  const [status, setStatus] = useState<Status>('ALL');
  const [branchId, setBranchId] = useState('');
  const [page, setPage] = useState(1);
  /** 'NEW', an employee to edit, or nothing. */
  const [open, setOpen] = useState<Employee | 'NEW' | null>(null);
  const [papersOf, setPapersOf] = useState<Employee | null>(null);
  const list = useEmployeePage({ page, ...(q ? { q } : {}), ...(branchId ? { branchId } : {}), ...(status === 'ALL' ? {} : { active: status === 'ON' }) });
  const items = list.data?.items ?? [];
  const branchName = new Map((branches ?? []).map((b) => [b._id, b.name]));

  const askDelete = async (e: Employee) => {
    const name = e.userId?.name ?? 'this employee';
    if (!await confirmAction({ title: `Delete ${name}?`, text: 'The employee record is removed for good. Their login stays under Staff & Team Members. Someone with jobs in the history can only be switched off.', confirm: 'Delete' })) return;
    // Both answers are shown by the shared API client.
    remove.mutate(e._id, { onSuccess: () => { if (items.length === 1 && page > 1) setPage(page - 1); } });
  };

  return (
    <AdminPage
      title="Employees"
      subtitle="CityCalls' own technicians and field staff. Everyone added here gets a login for the Vendor app."
      actions={canAdd && <ActionButton icon={<Plus className="h-4 w-4" />} onClick={() => setOpen('NEW')}>Add employee</ActionButton>}
    >
      <p className="mb-5 border-l-4 border-[#293681] bg-[#293681]/5 px-4 py-2.5 text-sm text-[#334155]">
        Office people who only use this panel belong in <Link href="/dashboard/staff" className="font-bold text-[#293681] hover:underline">Staff &amp; Team Members</Link>. Technicians of a partner company belong on that <Link href="/dashboard/vendors" className="font-bold text-[#293681] hover:underline">vendor&apos;s page</Link>. People who applied in the app are under <Link href="/dashboard/vendor-app/signups" className="font-bold text-[#293681] hover:underline">Partner Requests</Link>.
      </p>
      <NavyPanel
        title="All employees" icon={<Users className="h-5 w-5" />}
        actions={
          <>
            <select aria-label="Branch" className={`${SELECT} h-9 w-44 py-0`} style={{ backgroundImage: SELECT_ARROW }} value={branchId} onChange={(e) => { setBranchId(e.target.value); setPage(1); }}>
              <option value="">All branches</option>
              {(branches ?? []).map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
            </select>
            <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Name, mobile or email" className="w-56" />
          </>
        }
        footer={list.data?.meta && <Pagination page={page} totalPages={list.data.meta.totalPages} total={list.data.meta.total} pageSize={EMPLOYEE_PAGE_SIZE} onPage={setPage} />}
      >
        <div className="border-b-2 border-gray-100 px-4 py-3">
          <FilterChips<Status> value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={[{ value: 'ALL', label: 'Everyone' }, { value: 'ON', label: 'Switched on' }, { value: 'OFF', label: 'Switched off' }]} />
        </div>
        <div className={`overflow-x-auto ${list.isPlaceholderData ? 'opacity-60' : ''}`}>
          <table className="w-full border-collapse text-left">
            <thead><tr className={THEAD_ROW}><Th>Employee</Th><Th className="hidden md:table-cell">Branch</Th><Th className="hidden lg:table-cell">Work</Th><Th>Vendor app</Th><Th className="hidden md:table-cell">Status</Th><Th className="text-right">Action</Th></tr></thead>
            <tbody className="divide-y divide-gray-100">
              <TableState colSpan={6} loading={list.isLoading} error={list.isError} empty={!list.isLoading && !list.isError && items.length === 0}
                emptyText={q || branchId || status !== 'ALL' ? 'Nobody matches these filters.' : 'No employees yet. Add the first one.'} errorText={apiErrorMessage(list.error, 'Could not load the employees.')} />
              {items.map((e) => {
                const skills = (e.partnerProfile?.skillKeys ?? []).map((k) => labelOf(options?.skills, k));
                const work = skills.length ? skills : e.skills;
                return (
                  <tr key={e._id} className="align-top hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <PersonPhoto url={e.photoUrl} name={e.userId?.name} />
                        <div className="min-w-0">
                          <p className="font-semibold text-[#4B1426]">{e.userId?.name ?? 'Login removed'}</p>
                          <p className="text-xs text-gray-500">{e.userId?.mobile}{e.userId?.role ? ` · ${e.userId.role.replace(/_/g, ' ').toLowerCase()}` : ''}</p>
                          {e.drivingLicence && <ValidityPill what="Licence" validity={e.drivingLicence.status} until={e.drivingLicence.expiresAt} />}
                          {!e.active && <Pill tone="gray" className="mt-1 md:hidden">Switched off</Pill>}
                        </div>
                      </div>
                    </td>
                    <td className="hidden px-4 py-3 text-sm text-[#334155] md:table-cell">{branchName.get(e.branchId) ?? '—'}</td>
                    <td className="hidden px-4 py-3 text-xs text-gray-600 lg:table-cell">
                      {work.length ? `${work.slice(0, 3).join(', ')}${work.length > 3 ? ` +${work.length - 3}` : ''}` : <span className="text-amber-700">No skills yet</span>}
                      <p className="text-gray-400">{e.dailyCapacity} jobs a day</p>
                      {e.partnerProfile && !e.partnerProfile.confirmedAt && <Pill tone="amber" className="mt-1">Check the profile</Pill>}
                    </td>
                    <td className="px-4 py-3">
                      <VendorAppPill status={e.vendorApp} />
                      {e.vendorApp?.canSignIn && <p className="mt-1 text-[11px] text-gray-500">{e.userId?.lastLoginAt ? `Signed in ${timeAgo(e.userId.lastLoginAt)}` : 'Not signed in yet'}</p>}
                    </td>
                    <td className="hidden px-4 py-3 md:table-cell"><Pill tone={e.active ? 'green' : 'gray'}>{e.active ? 'Switched on' : 'Switched off'}</Pill></td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {canEdit && <ActionButton size="sm" tone="outline" icon={<FileText className="h-3.5 w-3.5" />} onClick={() => setPapersOf(e)}>Papers</ActionButton>}
                        {canEdit && <ActionButton size="sm" tone="outline" icon={<Pencil className="h-3.5 w-3.5" />} onClick={() => setOpen(e)}>Edit</ActionButton>}
                        {superAdmin && <ActionButton size="sm" tone="ghostRed" aria-label={`Delete ${e.userId?.name ?? 'employee'}`} icon={<Trash2 className="h-3.5 w-3.5" />} loading={remove.isPending && remove.variables === e._id} disabled={remove.isPending} onClick={() => void askDelete(e)} />}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </NavyPanel>

      <PartnerSheet
        open={!!open} onClose={() => setOpen(null)}
        title={open === 'NEW' ? 'Add employee' : `Edit ${open?.userId?.name ?? 'employee'}`}
        description={open === 'NEW' ? 'The login for the Vendor app is made together with the employee.' : undefined}
      >
        {open === 'NEW' ? <EmployeeForm onClose={() => setOpen(null)} /> : open && <EditEmployee id={open._id} onClose={() => setOpen(null)} />}
      </PartnerSheet>
      <PartnerSheet open={!!papersOf} onClose={() => setPapersOf(null)} title={`Papers of ${papersOf?.userId?.name ?? 'employee'}`} description="Private. Every document you open is written down with your name.">
        {papersOf && <EmployeePapers id={papersOf._id} />}
      </PartnerSheet>
    </AdminPage>
  );
}
