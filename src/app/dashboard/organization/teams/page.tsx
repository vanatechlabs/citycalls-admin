'use client';

import { useMemo, useState } from 'react';
import Swal from 'sweetalert2';
import { toast } from 'sonner';
import { Crown, Edit, Pencil, Plus, Store, Trash2, User, Users2 } from 'lucide-react';
import { useTeams, useCreateTeam, useUpdateTeam, useDeleteTeam, useBranches, useSubBranches, type Team } from '@/lib/hooks/useOrganization';
import { useEmployees } from '@/lib/hooks/useEmployees';
import { useVendors } from '@/lib/hooks/useVendors';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import {
  ActionButton, AdminPage, INPUT, LABEL, NavyPanel, Pagination, Panel, Pill, SearchBox, SELECT, SELECT_ARROW, StatBox, TableState, THEAD_ROW, Th,
} from '@/components/admin-kit/AdminKit';

// A team mixes the office's own employees (from one branch) with partner
// vendors. Dispatch can give a job to the whole team or to one member.

interface FormState {
  branchId: string;
  subBranchId: string;
  name: string;
  leadId: string;
  memberIds: string[];
  vendorIds: string[];
}
const EMPTY: FormState = { branchId: '', subBranchId: '', name: '', leadId: '', memberIds: [], vendorIds: [] };
const PAGE_SIZE = 10;
const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export default function TeamsPage() {
  const teams = useTeams();
  const { data: branches } = useBranches();
  const employees = useEmployees();
  const vendors = useVendors();
  const createTeam = useCreateTeam();
  const updateTeam = useUpdateTeam();
  const deleteTeam = useDeleteTeam();

  const [form, setForm] = useState<FormState>(EMPTY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [memberSearch, setMemberSearch] = useState('');
  const [vendorSearch, setVendorSearch] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [rowBusy, setRowBusy] = useState<string | null>(null);
  const { data: subBranches } = useSubBranches(form.branchId || undefined);

  const branchName = (id?: string) => branches?.find((b) => b._id === id)?.name ?? '—';
  const userName = useMemo(() => new Map((employees.data ?? []).map((e) => [e.userId?._id, e.userId?.name ?? 'Employee'])), [employees.data]);
  const vendorName = useMemo(() => new Map((vendors.data ?? []).map((v) => [v._id, v.companyName])), [vendors.data]);

  const all = useMemo(() => teams.data ?? [], [teams.data]);
  const filtered = all.filter((t) => !search.trim() || t.name.toLowerCase().includes(search.trim().toLowerCase()) || branchName(t.branchId).toLowerCase().includes(search.trim().toLowerCase()));
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const rows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const branchEmployees = (employees.data ?? [])
    .filter((e) => e.active && e.userId && e.branchId === form.branchId && (!form.subBranchId || e.subBranchId === form.subBranchId))
    .filter((e) => !memberSearch.trim() || e.userId.name.toLowerCase().includes(memberSearch.trim().toLowerCase()) || (e.skills ?? []).some((k) => k.toLowerCase().includes(memberSearch.trim().toLowerCase())));
  const pickableVendors = (vendors.data ?? [])
    .filter((v) => v.active && !v.blacklisted)
    .filter((v) => !vendorSearch.trim() || v.companyName.toLowerCase().includes(vendorSearch.trim().toLowerCase()));
  const teamOfUser = useMemo(() => {
    const m = new Map<string, string>();
    for (const t of all) for (const id of t.memberIds) m.set(id, t.name);
    return m;
  }, [all]);

  const toggle = (key: 'memberIds' | 'vendorIds', id: string) => setForm((f) => {
    const has = f[key].includes(id);
    const next = has ? f[key].filter((x) => x !== id) : [...f[key], id];
    return { ...f, [key]: next, ...(key === 'memberIds' && has && f.leadId === id ? { leadId: '' } : {}) };
  });

  const reset = () => { setForm(EMPTY); setEditingId(null); setMemberSearch(''); setVendorSearch(''); };

  const startEdit = (t: Team) => {
    setEditingId(t._id);
    setForm({ branchId: t.branchId, subBranchId: t.subBranchId ?? '', name: t.name, leadId: t.leadId ?? '', memberIds: [...t.memberIds], vendorIds: [...(t.vendorIds ?? [])] });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const saving = createTeam.isPending || updateTeam.isPending;
  const submit = async () => {
    if (!form.branchId) return void Swal.fire({ icon: 'warning', title: 'Pick a branch', text: 'A team belongs to one branch.', confirmButtonColor: '#3e8914' });
    if (form.name.trim().length < 2) return void Swal.fire({ icon: 'warning', title: 'Team name needed', text: 'Give the team a name of at least 2 letters.', confirmButtonColor: '#3e8914' });
    const body = { branchId: form.branchId, subBranchId: form.subBranchId || undefined, name: form.name.trim(), leadId: form.leadId || undefined, memberIds: form.memberIds, vendorIds: form.vendorIds };
    try {
      if (editingId) {
        await updateTeam.mutateAsync({ id: editingId, ...body, subBranchId: form.subBranchId, leadId: form.leadId });
        toast.success(`${body.name} updated`);
      } else {
        await createTeam.mutateAsync(body);
        toast.success(`${body.name} created`);
      }
      reset();
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not save the team.'));
    }
  };

  const toggleActive = async (t: Team) => {
    setRowBusy(`active:${t._id}`);
    try {
      await updateTeam.mutateAsync({ id: t._id, active: !t.active });
      toast.success(`${t.name} is now ${t.active ? 'inactive' : 'active'}`);
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not change the status.'));
    } finally { setRowBusy(null); }
  };

  const remove = async (t: Team) => {
    const ok = await Swal.fire({
      title: 'Delete this team?',
      html: `<strong>${escapeHtml(t.name)}</strong> will be removed. Its members stay as employees and vendors; jobs already given to the team are not changed.`,
      icon: 'warning', showCancelButton: true, confirmButtonColor: '#dc2626', cancelButtonColor: '#6b7280', confirmButtonText: 'Yes, delete it',
    });
    if (!ok.isConfirmed) return;
    setRowBusy(`delete:${t._id}`);
    try {
      await deleteTeam.mutateAsync(t._id);
      if (editingId === t._id) reset();
      toast.success(`${t.name} deleted`);
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not delete the team.'));
    } finally { setRowBusy(null); }
  };

  const memberCount = all.reduce((n, t) => n + t.memberIds.length, 0);
  const vendorCount = new Set(all.flatMap((t) => t.vendorIds ?? [])).size;

  return (
    <AdminPage title="Teams" subtitle="Group employees and partner vendors into teams. Dispatch can then send a job to the team or straight to one member.">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-1">
          <Panel title="Overview" icon={<Users2 className="h-5 w-5" />}>
            <div className="grid grid-cols-2 gap-2">
              <StatBox label="Teams" value={teams.isLoading ? '–' : all.length} />
              <StatBox label="Active" value={teams.isLoading ? '–' : all.filter((t) => t.active).length} tone="green" />
              <StatBox label="Employees in teams" value={teams.isLoading ? '–' : memberCount} tone="blue" />
              <StatBox label="Vendors in teams" value={teams.isLoading ? '–' : vendorCount} tone="purple" />
            </div>
          </Panel>

          <Panel title={editingId ? `Edit ${form.name || 'team'}` : 'Add New Team'} icon={editingId ? <Edit className="h-5 w-5" /> : <Plus className="h-5 w-5" />} tone="orange">
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={LABEL}>Branch</label>
                  <select className={SELECT} style={{ backgroundImage: SELECT_ARROW }} value={form.branchId} disabled={saving}
                    onChange={(e) => setForm((f) => ({ ...f, branchId: e.target.value, subBranchId: '', memberIds: [], leadId: '' }))}>
                    <option value="">Select…</option>
                    {branches?.filter((b) => b.active).map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className={LABEL}>Sub-branch</label>
                  <select className={SELECT} style={{ backgroundImage: SELECT_ARROW }} value={form.subBranchId} disabled={saving || !form.branchId}
                    onChange={(e) => setForm((f) => ({ ...f, subBranchId: e.target.value }))}>
                    <option value="">Whole branch</option>
                    {subBranches?.filter((sb) => sb.active).map((sb) => <option key={sb._id} value={sb._id}>{sb.name}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className={LABEL}>Team name</label>
                <input className={INPUT} maxLength={60} value={form.name} disabled={saving} placeholder="e.g. AC Squad Noida" onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className={`${LABEL} mb-0`}>Employees ({form.memberIds.length})</label>
                </div>
                {!form.branchId ? <p className="border-2 border-dashed border-gray-200 p-3 text-xs text-gray-500">Pick a branch to see its employees.</p> : (
                  <>
                    <SearchBox value={memberSearch} onChange={setMemberSearch} placeholder="Name or skill…" className="mb-2 w-full" />
                    <div className="max-h-52 divide-y divide-gray-100 overflow-y-auto border-2 border-gray-200">
                      {employees.isLoading ? <p className="p-3 text-xs text-gray-500">Loading employees…</p>
                        : branchEmployees.length === 0 ? <p className="p-3 text-xs text-gray-500">No active employees here.</p>
                        : branchEmployees.map((e) => {
                          const on = form.memberIds.includes(e.userId._id);
                          const other = teamOfUser.get(e.userId._id);
                          return (
                            <label key={e._id} className={`flex cursor-pointer items-center gap-3 px-3 py-2 ${on ? 'bg-[#3e8914]/6' : 'hover:bg-gray-50'}`}>
                              <input type="checkbox" className="h-4 w-4 accent-[#3e8914]" checked={on} disabled={saving} onChange={() => toggle('memberIds', e.userId._id)} />
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-semibold text-[#334155]">{e.userId.name}</p>
                                <p className="truncate text-[11px] text-gray-500">{(e.skills ?? []).slice(0, 3).join(', ') || 'No skills listed'}</p>
                              </div>
                              {other && other !== form.name && !on && <Pill tone="amber">In {other}</Pill>}
                            </label>
                          );
                        })}
                    </div>
                  </>
                )}
              </div>

              <div>
                <label className={LABEL}>Partner vendors ({form.vendorIds.length})</label>
                <SearchBox value={vendorSearch} onChange={setVendorSearch} placeholder="Search vendors…" className="mb-2 w-full" />
                <div className="max-h-44 divide-y divide-gray-100 overflow-y-auto border-2 border-gray-200">
                  {vendors.isLoading ? <p className="p-3 text-xs text-gray-500">Loading vendors…</p>
                    : pickableVendors.length === 0 ? <p className="p-3 text-xs text-gray-500">No active vendors.</p>
                    : pickableVendors.map((v) => {
                      const on = form.vendorIds.includes(v._id);
                      return (
                        <label key={v._id} className={`flex cursor-pointer items-center gap-3 px-3 py-2 ${on ? 'bg-[#233D4D]/6' : 'hover:bg-gray-50'}`}>
                          <input type="checkbox" className="h-4 w-4 accent-[#233D4D]" checked={on} disabled={saving} onChange={() => toggle('vendorIds', v._id)} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-[#334155]">{v.companyName}</p>
                            <p className="truncate text-[11px] text-gray-500">{v.serviceAreas?.pinCodes?.length ?? 0} PIN codes · {(v.skills ?? []).slice(0, 2).join(', ') || 'No skills listed'}</p>
                          </div>
                        </label>
                      );
                    })}
                </div>
              </div>

              <div>
                <label className={LABEL}>Team lead</label>
                <select className={SELECT} style={{ backgroundImage: SELECT_ARROW }} value={form.leadId} disabled={saving || form.memberIds.length === 0} onChange={(e) => setForm((f) => ({ ...f, leadId: e.target.value }))}>
                  <option value="">{form.memberIds.length ? 'No lead' : 'Add employees first'}</option>
                  {form.memberIds.map((id) => <option key={id} value={id}>{userName.get(id) ?? 'Employee'}</option>)}
                </select>
                <p className="mt-1 text-[10px] text-gray-400">The lead is one of the employees above. Team jobs alert every member and each vendor&apos;s owner.</p>
              </div>

              <div className="flex gap-2 pt-2">
                <ActionButton className="flex-1" tone="orange" loading={saving} onClick={() => void submit()}>
                  {saving ? 'Saving…' : editingId ? 'Update Team' : 'Add Team'}
                </ActionButton>
                {editingId && <ActionButton tone="gray" disabled={saving} onClick={reset}>Cancel</ActionButton>}
              </div>
            </div>
          </Panel>
        </div>

        <div className="lg:col-span-2">
          <NavyPanel
            title="Team List"
            icon={<Users2 className="h-5 w-5" />}
            actions={<SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search teams…" />}
            footer={<Pagination page={safePage} totalPages={totalPages} total={filtered.length} pageSize={PAGE_SIZE} onPage={setPage} />}
          >
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className={THEAD_ROW}>
                    <Th>No.</Th><Th>Team</Th><Th>Lead</Th><Th>Employees</Th><Th>Vendors</Th><Th>Status</Th><Th className="text-center">Actions</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  <TableState colSpan={7} loading={teams.isLoading} error={teams.isError} empty={!teams.isLoading && !teams.isError && rows.length === 0} emptyText={search ? 'No teams match.' : 'No teams yet. Add one with the form.'} />
                  {!teams.isLoading && rows.map((t, i) => (
                    <tr key={t._id} className={`align-top transition-colors hover:bg-gray-50 ${editingId === t._id ? 'bg-[#3e8914]/5' : ''}`}>
                      <td className="px-4 py-3 font-bold text-[#3e8914]">{(safePage - 1) * PAGE_SIZE + i + 1}</td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#4B1426]">{t.name}</p>
                        <p className="text-[11px] text-gray-500">{branchName(t.branchId)}{t.subBranchId ? ' · sub-branch' : ''}</p>
                      </td>
                      <td className="px-4 py-3 text-sm">{t.leadId ? <span className="inline-flex items-center gap-1 font-semibold text-[#334155]"><Crown className="h-3.5 w-3.5 text-[#DE802B]" />{userName.get(t.leadId) ?? '—'}</span> : <span className="text-gray-400">—</span>}</td>
                      <td className="px-4 py-3">
                        <div className="flex max-w-60 flex-wrap gap-1">
                          {t.memberIds.length === 0 ? <span className="text-xs text-gray-400">None</span> : t.memberIds.slice(0, 4).map((id) => <Pill key={id} tone="blue"><User className="h-3 w-3" />{userName.get(id) ?? 'Employee'}</Pill>)}
                          {t.memberIds.length > 4 && <Pill>+{t.memberIds.length - 4}</Pill>}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex max-w-60 flex-wrap gap-1">
                          {(t.vendorIds ?? []).length === 0 ? <span className="text-xs text-gray-400">None</span> : (t.vendorIds ?? []).slice(0, 3).map((id) => <Pill key={id} tone="purple"><Store className="h-3 w-3" />{vendorName.get(id) ?? 'Vendor'}</Pill>)}
                          {(t.vendorIds ?? []).length > 3 && <Pill>+{(t.vendorIds ?? []).length - 3}</Pill>}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <ActionButton size="sm" tone={t.active ? 'green' : 'ghostRed'} loading={rowBusy === `active:${t._id}`} disabled={!!rowBusy} onClick={() => void toggleActive(t)} title="Click to switch">
                          {t.active ? 'ACTIVE' : 'INACTIVE'}
                        </ActionButton>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-1.5">
                          <button type="button" onClick={() => startEdit(t)} title="Edit team" disabled={!!rowBusy} className="flex h-6.25 w-6.25 items-center justify-center rounded-[6px] border border-blue-400/30 bg-blue-500/10 text-blue-600 transition-all hover:scale-105 hover:bg-blue-500/20 disabled:opacity-40">
                            <Pencil className="h-3 w-3" />
                          </button>
                          <ActionButton size="sm" tone="ghostRed" className="h-6.25 w-6.25 rounded-[6px] px-0" loading={rowBusy === `delete:${t._id}`} disabled={!!rowBusy} onClick={() => void remove(t)} title="Delete team" icon={<Trash2 className="h-3 w-3" />} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </NavyPanel>
        </div>
      </div>
    </AdminPage>
  );
}
