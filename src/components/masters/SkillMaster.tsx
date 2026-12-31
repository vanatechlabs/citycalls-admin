'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Archive, ArchiveRestore, Layers, Pencil, Plus, ShieldCheck, Trash2, Users, Wrench, X } from 'lucide-react';
import { usePermission } from '@/lib/hooks/useAuth';
import { useCreateMaster, useMasters, useUpdateMaster, type Master } from '@/lib/hooks/useMasters';
import {
  useArchiveSkill, useCreateSkill, useDeleteSkill, useIsSuperAdmin, useSkillPartners, useSkills, useUpdateSkill, type Skill,
} from '@/lib/hooks/useSkills';
import { confirmAction } from '@/components/partners/confirmAction';
import {
  ActionButton, EmptyNote, FilterChips, INPUT, LABEL, NavyPanel, Pagination, Panel, Pill, SearchBox, SELECT, SELECT_ARROW, StatBox, TableState, Th, THEAD_ROW,
} from '@/components/admin-kit/AdminKit';

// Masters → Skills and Business Categories. A business category is a line of
// work (HiGlow, Pest Control…); a skill is something a partner can do in it.
// Jobs go only to partners who have the right ones.

type View = 'SKILL' | 'BUSINESS_CATEGORY';
const PAGE_SIZE = 15;
const KIND_LABEL = { EMPLOYEE: 'CityCalls employee', VENDOR_TECHNICIAN: 'Vendor technician', VENDOR: 'Vendor' } as const;

export default function SkillMaster({ initialView = 'SKILL' }: { initialView?: View }) {
  const [view, setView] = useState<View>(initialView);
  return (
    <div className="space-y-6">
      <FilterChips<View> value={view} onChange={setView} options={[{ value: 'SKILL', label: 'Skills' }, { value: 'BUSINESS_CATEGORY', label: 'Business categories' }]} />
      {view === 'SKILL' ? <Skills /> : <BusinessCategories />}
    </div>
  );
}

// ─── Skills ─────────────────────────────────────────────────────────────────

function SkillForm({ skill, categories, onDone }: { skill: Skill | null; categories: Master[]; onDone: () => void }) {
  const create = useCreateSkill();
  const update = useUpdateSkill();
  const [label, setLabel] = useState(skill?.label ?? '');
  const [picked, setPicked] = useState<string[]>(skill?.businessCategories ?? []);
  const [certificate, setCertificate] = useState(skill?.certificateRequired ?? false);
  const saving = create.isPending || update.isPending;
  const missing = label.trim().length < 2 ? 'Enter the skill name.' : picked.length === 0 ? 'Pick at least one category.' : null;
  // A category already on the skill stays visible even after it is switched off.
  const shown = categories.filter((c) => c.active || picked.includes(c.key));

  async function save() {
    if (missing) return;
    const body = { label: label.trim(), businessCategories: picked, certificateRequired: certificate };
    try {
      if (skill) await update.mutateAsync({ id: skill.id, ...body });
      else await create.mutateAsync(body);
      onDone();
    } catch {
      // The message from the server is already on screen.
    }
  }

  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <div>
        <label className={LABEL} htmlFor="skill-name">Skill name</label>
        <input id="skill-name" className={INPUT} value={label} maxLength={80} disabled={saving} placeholder="e.g. AC Gas Charging" onChange={(e) => setLabel(e.target.value)} />
      </div>
      <fieldset>
        <legend className={LABEL}>Categories it belongs to</legend>
        <div className="space-y-1.5">
          {shown.map((c) => (
            <label key={c.key} className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-[#334155]">
              <input
                type="checkbox" className="h-4 w-4 accent-[#3e8914]" checked={picked.includes(c.key)} disabled={saving}
                onChange={(e) => setPicked((p) => (e.target.checked ? [...p, c.key] : p.filter((k) => k !== c.key)))}
              />
              {c.label}
            </label>
          ))}
          {shown.length === 0 && <p className="text-xs text-gray-500">Add a business category first.</p>}
        </div>
      </fieldset>
      <label className="flex cursor-pointer items-start gap-2 text-sm font-semibold text-[#334155]">
        <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#3e8914]" checked={certificate} disabled={saving} onChange={(e) => setCertificate(e.target.checked)} />
        <span>Certificate needed<span className="block text-xs font-medium text-gray-500">Only partners with a checked, unexpired certificate for this skill get its jobs.</span></span>
      </label>
      <div className="flex gap-2 pt-1">
        <ActionButton type="submit" className="flex-1" loading={saving} disabled={!!missing}>{saving ? 'Saving…' : skill ? 'Save skill' : 'Add skill'}</ActionButton>
        {skill && <ActionButton tone="gray" disabled={saving} onClick={onDone}>Cancel</ActionButton>}
      </div>
      {missing && <p className="text-xs text-gray-500">{missing}</p>}
    </form>
  );
}

function SkillPartners({ skill, onClose }: { skill: Skill; onClose: () => void }) {
  const list = useSkillPartners(skill.id);
  const hrefOf = (p: { kind: keyof typeof KIND_LABEL; id: string; vendorId?: string }) => (p.kind === 'EMPLOYEE' ? '/dashboard/employees' : `/dashboard/vendors/${p.vendorId ?? p.id}`);
  return (
    <Panel
      title={`Who can do ${skill.label}`} icon={<Users className="h-5 w-5" />} tone="navy"
      actions={<button type="button" onClick={onClose} aria-label="Close" className="p-1 text-gray-500 hover:text-[#dc2626]"><X className="h-5 w-5" /></button>}
    >
      {list.isLoading && <p className="py-6 text-center text-sm text-gray-500">Loading…</p>}
      {list.isError && <p className="py-6 text-center text-sm font-semibold text-red-600">Could not load the list. Try again.</p>}
      {list.data?.length === 0 && <EmptyNote icon={<Users className="h-5 w-5" />} title="Nobody has this skill yet" text="Add it on the employee or vendor page." />}
      <ul className="divide-y divide-gray-100">
        {list.data?.map((p) => (
          <li key={`${p.kind}-${p.id}`} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <div>
              <Link href={hrefOf(p)} className="text-sm font-bold text-[#4B1426] hover:underline">{p.name}</Link>
              <p className="text-xs text-gray-500">{KIND_LABEL[p.kind]}{p.vendorName ? ` · ${p.vendorName}` : ''}{p.mobile ? ` · ${p.mobile}` : ''}</p>
            </div>
            <div className="flex flex-wrap gap-1">
              {!p.active && <Pill tone="gray">Switched off</Pill>}
              {p.certificate && (p.certificate.expired
                ? <Pill tone="red">Certificate expired</Pill>
                : <Pill tone={p.certificate.status === 'VERIFIED' ? 'green' : p.certificate.status === 'REJECTED' ? 'red' : 'amber'}>Certificate {p.certificate.status === 'VERIFIED' ? 'checked' : p.certificate.status === 'REJECTED' ? 'rejected' : 'to check'}</Pill>)}
              {!p.certificate && skill.certificateRequired && <Pill tone="amber">No certificate</Pill>}
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function Skills() {
  const canEdit = usePermission('config', 'edit');
  const superAdmin = useIsSuperAdmin();
  const list = useSkills();
  const { data: categories = [] } = useMasters(['BUSINESS_CATEGORY']);
  const update = useUpdateSkill();
  const archive = useArchiveSkill();
  const remove = useDeleteSkill();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState<'LIVE' | 'ARCHIVED'>('LIVE');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Skill | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [viewing, setViewing] = useState<Skill | null>(null);
  const busy = update.isPending || archive.isPending || remove.isPending;

  const skills = useMemo(() => list.data ?? [], [list.data]);
  const nameOf = useMemo(() => new Map(categories.map((c) => [c.key, c.label])), [categories]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return skills
      .filter((s) => s.archived === (status === 'ARCHIVED'))
      .filter((s) => !category || s.businessCategories.includes(category))
      .filter((s) => !q || s.label.toLowerCase().includes(q));
  }, [skills, search, category, status]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const rows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const live = skills.filter((s) => !s.archived);

  const closeForm = () => { setEditing(null); setFormKey((k) => k + 1); };

  async function onArchive(s: Skill) {
    if (!s.archived && !await confirmAction({ title: 'Archive this skill?', text: `"${s.label}" can't be picked any more. ${s.partners ? `The ${s.partners} partner${s.partners === 1 ? '' : 's'} who have it keep it.` : 'Nobody has it right now.'} You can restore it later.`, confirm: 'Archive' })) return;
    archive.mutate({ id: s.id, archived: !s.archived });
  }
  async function onDelete(s: Skill) {
    if (!await confirmAction({ title: 'Delete this skill?', text: `"${s.label}" will be removed for good. If a partner, service or job uses it, it can't be deleted: archive it instead.`, confirm: 'Delete' })) return;
    remove.mutate(s.id, { onSuccess: () => { if (editing?.id === s.id) closeForm(); if (viewing?.id === s.id) setViewing(null); } });
  }

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-1">
        <div className="grid grid-cols-3 gap-2">
          <StatBox label="Skills" value={list.isLoading ? '–' : live.length} />
          <StatBox label="Switched on" value={list.isLoading ? '–' : live.filter((s) => s.active).length} tone="green" />
          <StatBox label="Nobody has it" value={list.isLoading ? '–' : live.filter((s) => s.active && s.partners === 0).length} tone="orange" />
        </div>
        {canEdit && (
          <Panel title={editing ? `Edit ${editing.label}` : 'Add a skill'} icon={editing ? <Pencil className="h-5 w-5" /> : <Plus className="h-5 w-5" />} tone="orange">
            <SkillForm key={editing?.id ?? `new-${formKey}`} skill={editing} categories={categories} onDone={closeForm} />
          </Panel>
        )}
        {viewing && <SkillPartners key={viewing.id} skill={viewing} onClose={() => setViewing(null)} />}
      </div>

      <div className="lg:col-span-2">
        <NavyPanel
          title="Skills" icon={<Wrench className="h-5 w-5" />}
          actions={<SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search a skill…" />}
          footer={<Pagination page={safePage} totalPages={totalPages} total={filtered.length} pageSize={PAGE_SIZE} onPage={setPage} />}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-gray-100 px-4 py-3">
            <FilterChips value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={[{ value: 'LIVE', label: 'In use' }, { value: 'ARCHIVED', label: 'Archived', count: skills.length - live.length }]} />
            <select aria-label="Category" value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }} className={`${SELECT} h-9 w-full py-1 sm:w-64`} style={{ backgroundImage: SELECT_ARROW }}>
              <option value="">All categories</option>
              {categories.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead><tr className={THEAD_ROW}><Th>Skill</Th><Th>Categories</Th><Th>Who has it</Th><Th>Status</Th><Th className="text-center">Actions</Th></tr></thead>
              <tbody className="divide-y divide-gray-100">
                <TableState
                  colSpan={5} loading={list.isLoading} error={list.isError} empty={!list.isLoading && !list.isError && rows.length === 0}
                  emptyText={status === 'ARCHIVED' ? 'No archived skills.' : search || category ? 'No skill matches. Clear the search or pick another category.' : 'No skills yet. Add the first one in the form.'}
                  errorText="Could not load the skills. Refresh the page to try again."
                />
                {!list.isLoading && rows.map((s) => (
                  <tr key={s.id} className={`hover:bg-gray-50 ${editing?.id === s.id ? 'bg-[#3e8914]/5' : ''}`}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#4B1426]">{s.label}</p>
                      {s.certificateRequired && <p className="mt-0.5 flex items-center gap-1 text-[11px] font-bold text-[#b45309]"><ShieldCheck className="h-3 w-3" />Certificate needed</p>}
                    </td>
                    <td className="px-4 py-3"><div className="flex flex-wrap gap-1">{s.businessCategories.map((k) => <Pill key={k} tone="purple">{nameOf.get(k) ?? k}</Pill>)}</div></td>
                    <td className="px-4 py-3">
                      <button type="button" onClick={() => setViewing(s)} className="text-sm font-bold text-[#1d4ed8] hover:underline">{s.partners === 0 ? 'Nobody' : `${s.partners} partner${s.partners === 1 ? '' : 's'}`}</button>
                    </td>
                    <td className="px-4 py-3">
                      {s.archived ? <Pill>Archived</Pill> : (
                        <select
                          aria-label={`Status of ${s.label}`} value={s.active ? 'ON' : 'OFF'} disabled={!canEdit || busy}
                          onChange={(e) => update.mutate({ id: s.id, active: e.target.value === 'ON' })}
                          className={`h-7 cursor-pointer rounded-lg border px-2 text-[11px] font-bold outline-none disabled:cursor-not-allowed ${s.active ? 'border-[#a5d6a7] bg-[#e8f5e9] text-[#23714a]' : 'border-[#fca5a5] bg-[#fee2e2] text-[#dc2626]'}`}
                        >
                          <option value="ON">On</option>
                          <option value="OFF">Off</option>
                        </select>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-center gap-1.5">
                        {canEdit && !s.archived && <ActionButton size="sm" tone="outline" icon={<Pencil className="h-3 w-3" />} disabled={busy} onClick={() => setEditing(s)}>Edit</ActionButton>}
                        {superAdmin && (
                          <>
                            <ActionButton size="sm" tone="outline" icon={s.archived ? <ArchiveRestore className="h-3 w-3" /> : <Archive className="h-3 w-3" />} disabled={busy} onClick={() => void onArchive(s)}>{s.archived ? 'Restore' : 'Archive'}</ActionButton>
                            <ActionButton size="sm" tone="ghostRed" icon={<Trash2 className="h-3 w-3" />} disabled={busy} onClick={() => void onDelete(s)}>Delete</ActionButton>
                          </>
                        )}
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
  );
}

// ─── Business categories ────────────────────────────────────────────────────

const toKey = (label: string) => label.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60);

function CategoryForm({ category, onDone }: { category: Master | null; onDone: () => void }) {
  const create = useCreateMaster();
  const update = useUpdateMaster();
  const [label, setLabel] = useState(category?.label ?? '');
  const [description, setDescription] = useState(typeof category?.meta?.description === 'string' ? category.meta.description : '');
  const saving = create.isPending || update.isPending;
  const invalid = label.trim().length < 2 || !toKey(label);

  async function save() {
    if (invalid) return;
    const meta = { ...(category?.meta ?? {}), description: description.trim() };
    try {
      if (category) await update.mutateAsync({ masterType: 'BUSINESS_CATEGORY', id: category._id, label: label.trim(), meta });
      else await create.mutateAsync({ masterType: 'BUSINESS_CATEGORY', key: toKey(label), label: label.trim(), meta });
      onDone();
    } catch {
      // The message from the server is already on screen.
    }
  }

  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <div>
        <label className={LABEL} htmlFor="category-name">Category name</label>
        <input id="category-name" className={INPUT} value={label} maxLength={80} disabled={saving} placeholder="e.g. Home Appliances" onChange={(e) => setLabel(e.target.value)} />
      </div>
      <div>
        <label className={LABEL} htmlFor="category-about">Short description</label>
        <textarea id="category-about" className={`${INPUT} min-h-18`} value={description} maxLength={160} disabled={saving} placeholder="Shown to people who apply to join" onChange={(e) => setDescription(e.target.value)} />
      </div>
      <div className="flex gap-2">
        <ActionButton type="submit" className="flex-1" loading={saving} disabled={invalid}>{saving ? 'Saving…' : category ? 'Save category' : 'Add category'}</ActionButton>
        {category && <ActionButton tone="gray" disabled={saving} onClick={onDone}>Cancel</ActionButton>}
      </div>
    </form>
  );
}

function BusinessCategories() {
  const canEdit = usePermission('config', 'manageSettings');
  const list = useMasters(['BUSINESS_CATEGORY']);
  const services = useMasters(['SERVICE_CATEGORY']);
  const { data: skills = [] } = useSkills();
  const update = useUpdateMaster();
  const [editing, setEditing] = useState<Master | null>(null);
  const [formKey, setFormKey] = useState(0);
  const items = list.data ?? [];
  const closeForm = () => { setEditing(null); setFormKey((k) => k + 1); };
  const linkedTo = (key: string) => (services.data ?? []).filter((s) => s.meta?.businessCategory === key);

  async function toggle(c: Master) {
    if (c.active && !await confirmAction({ title: `Switch off ${c.label}?`, text: 'New partners can\'t pick it any more. Partners who already have it keep it.', confirm: 'Switch off' })) return;
    update.mutate({ masterType: 'BUSINESS_CATEGORY', id: c._id, active: !c.active });
  }

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
      {canEdit && (
        <div className="lg:col-span-1">
          <Panel title={editing ? `Edit ${editing.label}` : 'Add a category'} icon={<Layers className="h-5 w-5" />} tone="orange">
            <CategoryForm key={editing?._id ?? `new-${formKey}`} category={editing} onDone={closeForm} />
          </Panel>
        </div>
      )}
      <div className={`space-y-6 ${canEdit ? 'lg:col-span-2' : 'lg:col-span-3'}`}>
        <NavyPanel title="Business categories" icon={<Layers className="h-5 w-5" />}>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead><tr className={THEAD_ROW}><Th>Category</Th><Th>Service categories in it</Th><Th>Skills</Th><Th>Status</Th><Th className="text-center">Actions</Th></tr></thead>
              <tbody className="divide-y divide-gray-100">
                <TableState colSpan={5} loading={list.isLoading} error={list.isError} empty={!list.isLoading && !list.isError && items.length === 0} emptyText="No business categories yet." />
                {items.map((c) => (
                  <tr key={c._id} className="hover:bg-gray-50">
                    <td className="px-4 py-3"><p className="font-semibold text-[#4B1426]">{c.label}</p>{typeof c.meta?.description === 'string' && <p className="text-xs text-gray-500">{c.meta.description}</p>}</td>
                    <td className="px-4 py-3"><div className="flex flex-wrap gap-1">{linkedTo(c.key).map((s) => <Pill key={s._id} tone={s.active ? 'blue' : 'gray'}>{s.label}</Pill>)}{linkedTo(c.key).length === 0 && <span className="text-xs text-gray-400">None</span>}</div></td>
                    <td className="px-4 py-3 text-sm font-semibold text-[#334155]">{skills.filter((s) => !s.archived && s.businessCategories.includes(c.key)).length}</td>
                    <td className="px-4 py-3"><Pill tone={c.active ? 'green' : 'red'}>{c.active ? 'On' : 'Off'}</Pill></td>
                    <td className="px-4 py-3">
                      {canEdit && (
                        <div className="flex justify-center gap-1.5">
                          <ActionButton size="sm" tone="outline" icon={<Pencil className="h-3 w-3" />} disabled={update.isPending} onClick={() => setEditing(c)}>Edit</ActionButton>
                          <ActionButton size="sm" tone={c.active ? 'ghostRed' : 'green'} disabled={update.isPending} onClick={() => void toggle(c)}>{c.active ? 'Switch off' : 'Switch on'}</ActionButton>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </NavyPanel>
        <Panel title="Which work belongs where" icon={<Wrench className="h-5 w-5" />} tone="navy">
          <p className="mb-3 text-sm text-gray-600">Every service category belongs to one business category. A job goes only to partners approved for that business category.</p>
          {services.isLoading && <p className="text-sm text-gray-500">Loading…</p>}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(services.data ?? []).map((s) => (
              <div key={s._id}>
                <label className={LABEL} htmlFor={`link-${s._id}`}>{s.label}{s.active ? '' : ' (off)'}</label>
                <select
                  id={`link-${s._id}`} className={SELECT} style={{ backgroundImage: SELECT_ARROW }} disabled={!canEdit || update.isPending}
                  value={typeof s.meta?.businessCategory === 'string' ? s.meta.businessCategory : ''}
                  onChange={(e) => update.mutate({ masterType: 'SERVICE_CATEGORY', id: s._id, meta: { ...(s.meta ?? {}), businessCategory: e.target.value } })}
                >
                  <option value="" disabled>Not set</option>
                  {items.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
                </select>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}
