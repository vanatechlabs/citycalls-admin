'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowDown, ArrowDownWideNarrow, ArrowUp, CalendarDays, ChevronDown, Clock, LockKeyhole, LockKeyholeOpen, Pencil, Plus, Trash2, X } from 'lucide-react';
import { usePermission } from '@/lib/hooks/useAuth';
import { useAllActiveCatalogServices } from '@/lib/hooks/useCatalogServices';
import { useMasters } from '@/lib/hooks/useMasters';
import { useBranches, type Branch } from '@/lib/hooks/useOrganization';
import { useIsSuperAdmin } from '@/lib/hooks/useSkills';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import {
  useBlockTimeSlot, useCreateTimeSlot, useDeleteTimeSlot, useOpenTimeSlot, useSlotUsage, useSortTimeSlots, useTimeSlots, useUpdateTimeSlot,
  type SlotBlock, type SlotReason, type SlotUsage, type TimeSlot, type TimeSlotInput,
} from '@/lib/hooks/useTimeSlots';
import { scheduleInputIndia, scheduleIsoIndia } from '@/lib/campaignForm';
import { confirmAction } from '@/components/partners/confirmAction';
import { ActionButton, EmptyNote, INPUT, LABEL, NavyPanel, Panel, Pill, SELECT, SELECT_ARROW, TableState, Th, THEAD_ROW, type PillTone } from '@/components/admin-kit/AdminKit';

// Masters → Time Slots: the visit times customers can book in the app, on the
// website and in the CRM. Start and end are enough; every rule is optional.
// All days and times are India time, wherever this browser is.

const DAYS = [{ day: 1, name: 'Mon' }, { day: 2, name: 'Tue' }, { day: 3, name: 'Wed' }, { day: 4, name: 'Thu' }, { day: 5, name: 'Fri' }, { day: 6, name: 'Sat' }, { day: 0, name: 'Sun' }];
const CUTOFFS = [0, 15, 30, 60, 90, 120, 180, 240, 360, 720, 1440, 2880];
const CHIP = 'border-2 px-2.5 py-1 text-xs font-bold transition-colors disabled:opacity-50';
const chip = (on: boolean) => `${CHIP} ${on ? 'border-[#3e8914] bg-[#3e8914]/10 text-[#2b6410]' : 'border-gray-200 text-gray-600 hover:border-gray-400'}`;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const indiaToday = () => scheduleInputIndia(new Date().toISOString()).slice(0, 10);
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
function duration(minutes: number) {
  if (!minutes) return 'Until it starts';
  if (minutes % 1440 === 0) return `${plural(minutes / 1440, 'day')} before`;
  return minutes < 60 ? `${minutes} minutes before` : `${minutes / 60} hour${minutes === 60 ? '' : 's'} before`;
}
function dayNames(weekdays: number[]) {
  if (!weekdays.length || weekdays.length === 7) return 'Every day';
  const set = new Set(weekdays);
  if (set.size === 6 && !set.has(0)) return 'Mon to Sat';
  if (set.size === 5 && !set.has(0) && !set.has(6)) return 'Mon to Fri';
  return DAYS.filter(({ day }) => set.has(day)).map(({ name }) => name).join(', ');
}
/** Closed periods that still matter, soonest first. */
const openBlocks = (slot: TimeSlot, now: number) => slot.blocks.filter((b) => new Date(b.endsAt).getTime() > now).sort((a, b) => a.startsAt.localeCompare(b.startsAt));

export default function TimeSlotMaster() {
  const canEdit = usePermission('config', 'manageSettings');
  const list = useTimeSlots();
  const { data: branches = [] } = useBranches();
  const [editing, setEditing] = useState<TimeSlot | null>(null);
  const [formKey, setFormKey] = useState(0);
  const closeForm = () => { setEditing(null); setFormKey((key) => key + 1); };

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
      {canEdit && (
        <div className="lg:col-span-1">
          <Panel title={editing ? `Edit ${editing.label}` : 'Add a time slot'} icon={editing ? <Pencil className="h-5 w-5" /> : <Plus className="h-5 w-5" />} tone="orange">
            <SlotForm key={editing?.id ?? `new-${formKey}`} slot={editing} branches={branches} onDone={closeForm} />
          </Panel>
        </div>
      )}
      <div className={`space-y-6 ${canEdit ? 'lg:col-span-2' : 'lg:col-span-3'}`}>
        <SlotList slots={list.data} loading={list.isLoading} error={list.isError} branches={branches} canEdit={canEdit} editingId={editing?.id}
          onEdit={setEditing} onGone={(id) => { if (editing?.id === id) closeForm(); }} />
        <DayUsage branches={branches} />
      </div>
    </div>
  );
}

// ─── Add / edit ─────────────────────────────────────────────────────────────

function PickMany({ legend, hint, options, value, onChange, disabled }: {
  legend: string; hint: string; options: { id: string; label: string }[]; value: string[]; onChange: (next: string[]) => void; disabled: boolean;
}) {
  const [search, setSearch] = useState('');
  const q = search.trim().toLowerCase();
  const picked = new Set(value);
  // What is picked stays in sight, and long lists show the first few until something is typed.
  const shown = [...options.filter((o) => picked.has(o.id)), ...options.filter((o) => !picked.has(o.id) && (!q || o.label.toLowerCase().includes(q))).slice(0, 12)];
  const gone = value.filter((id) => !options.some((o) => o.id === id)).length;
  return (
    <fieldset disabled={disabled}>
      <legend className={LABEL}>{legend}</legend>
      {options.length > 12 && <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Type to search…" aria-label={`Search ${legend.toLowerCase()}`} className={`${INPUT} mb-2`} />}
      <div className="flex flex-wrap gap-1.5">
        {shown.map((o) => (
          <button key={o.id} type="button" aria-pressed={picked.has(o.id)} className={chip(picked.has(o.id))}
            onClick={() => onChange(picked.has(o.id) ? value.filter((id) => id !== o.id) : [...value, o.id])}>{o.label}</button>
        ))}
      </div>
      <p className="mt-1 text-[11px] text-gray-500">{value.length ? hint : 'None picked = all of them.'}</p>
      {gone > 0 && options.length > 0 && (
        <p className="mt-1 text-[11px] text-amber-700">{plural(gone, 'entry')} switched off since. <button type="button" className="font-bold underline" onClick={() => onChange(value.filter((id) => options.some((o) => o.id === id)))}>Remove</button></p>
      )}
    </fieldset>
  );
}

function SlotForm({ slot, branches, onDone }: { slot: TimeSlot | null; branches: Branch[]; onDone: () => void }) {
  const create = useCreateTimeSlot();
  const update = useUpdateTimeSlot();
  const { data: categories = [] } = useMasters(['BUSINESS_CATEGORY']);
  const { data: services = [] } = useAllActiveCatalogServices();
  const limited = Boolean(slot && (slot.weekdays.length || slot.businessCategories.length || slot.serviceIds.length || slot.branchIds.length || slot.pincodes.length || slot.cutoffMinutes || slot.capacity));
  const [more, setMore] = useState(limited);
  const [startTime, setStart] = useState(slot?.startTime ?? '');
  const [endTime, setEnd] = useState(slot?.endTime ?? '');
  const [label, setLabel] = useState('');
  const [capacity, setCapacity] = useState(slot?.capacity ? String(slot.capacity) : '');
  const [weekdays, setWeekdays] = useState<number[]>(slot?.weekdays ?? []);
  const [businessCategories, setCategories] = useState<string[]>(slot?.businessCategories ?? []);
  const [serviceIds, setServices] = useState<string[]>(slot?.serviceIds ?? []);
  const [branchIds, setBranches] = useState<string[]>(slot?.branchIds ?? []);
  const [pincodes, setPincodes] = useState(slot?.pincodes.join(', ') ?? '');
  const [cutoffMinutes, setCutoff] = useState(slot?.cutoffMinutes ?? 0);
  const [error, setError] = useState('');
  const saving = create.isPending || update.isPending;

  const codes = pincodes.split(/[\s,;]+/).filter(Boolean);
  const places = capacity.trim() === '' ? null : Number(capacity);
  const problem = !startTime || !endTime ? 'Pick a start and an end time.'
    : startTime >= endTime ? 'The end time must be after the start time.'
      : places !== null && (!Number.isInteger(places) || places < 1 || places > 500) ? 'Places must be a whole number from 1 to 500.'
        : codes.some((code) => !/^\d{6}$/.test(code)) ? 'Pincodes have 6 digits. Put a comma between them.' : '';

  async function save() {
    if (problem || saving) return;
    setError('');
    const body: TimeSlotInput = {
      startTime, endTime, capacity: places, weekdays: weekdays.length === 7 ? [] : weekdays, businessCategories, serviceIds, branchIds, pincodes: codes, cutoffMinutes,
      ...(label.trim() ? { label: label.trim() } : {}),
    };
    try {
      if (slot) await update.mutateAsync({ id: slot.id, ...body });
      else await create.mutateAsync(body);
      onDone();
    } catch (e) {
      setError(apiErrorMessage(e, 'Could not save the time slot. Try again.'));
    }
  }

  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={LABEL} htmlFor="slot-start">Starts</label>
          <input id="slot-start" type="time" step={300} required value={startTime} disabled={saving} className={INPUT} onChange={(e) => setStart(e.target.value)} />
        </div>
        <div>
          <label className={LABEL} htmlFor="slot-end">Ends</label>
          <input id="slot-end" type="time" step={300} required value={endTime} disabled={saving} className={INPUT} onChange={(e) => setEnd(e.target.value)} />
        </div>
      </div>

      <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className="flex items-center gap-1 text-sm font-bold text-[#3e8914] hover:underline">
        <ChevronDown className={`h-4 w-4 transition-transform ${more ? 'rotate-180' : ''}`} /> {more ? 'Fewer settings' : 'More settings (optional)'}
      </button>

      {more && (
        <div className="space-y-4 border-l-2 border-gray-100 pl-4">
          <div>
            <label className={LABEL} htmlFor="slot-name">Name customers see</label>
            <input id="slot-name" value={label} maxLength={40} disabled={saving} className={INPUT} placeholder={slot?.label ?? 'Made from the times'} onChange={(e) => setLabel(e.target.value)} />
            {slot && <p className="mt-1 text-[11px] text-gray-500">Left empty, the name stays as it is. Bookings made under the old name still count here.</p>}
          </div>
          <div>
            <label className={LABEL} htmlFor="slot-places">Bookings it can take per branch and day</label>
            <input id="slot-places" type="number" inputMode="numeric" min={1} max={500} value={capacity} disabled={saving} className={INPUT} placeholder="As set for each branch" onChange={(e) => setCapacity(e.target.value)} />
          </div>
          <fieldset disabled={saving}>
            <legend className={LABEL}>Days</legend>
            <div className="flex flex-wrap gap-1.5">
              {DAYS.map(({ day, name }) => (
                <button key={day} type="button" aria-pressed={weekdays.includes(day)} className={chip(weekdays.includes(day))}
                  onClick={() => setWeekdays((days) => (days.includes(day) ? days.filter((d) => d !== day) : [...days, day]))}>{name}</button>
              ))}
            </div>
            <p className="mt-1 text-[11px] text-gray-500">{weekdays.length ? dayNames(weekdays) : 'None picked = every day.'} Branch holidays and closed days always count.</p>
          </fieldset>
          <div>
            <label className={LABEL} htmlFor="slot-cutoff">Can be booked until</label>
            <select id="slot-cutoff" value={cutoffMinutes} disabled={saving} className={SELECT} style={{ backgroundImage: SELECT_ARROW }} onChange={(e) => setCutoff(Number(e.target.value))}>
              {[...new Set([...CUTOFFS, cutoffMinutes])].sort((a, b) => a - b).map((minutes) => <option key={minutes} value={minutes}>{duration(minutes)}</option>)}
            </select>
          </div>
          <PickMany legend="Kinds of work" hint="Only bookings for these see the slot." disabled={saving} value={businessCategories} onChange={setCategories}
            options={categories.filter((c) => c.active || businessCategories.includes(c.key)).map((c) => ({ id: c.key, label: c.label }))} />
          <PickMany legend="Single services" hint="These see the slot as well." disabled={saving} value={serviceIds} onChange={setServices} options={services.map((s) => ({ id: s._id, label: s.name }))} />
          <PickMany legend="Branches" hint="Only these branches offer the slot." disabled={saving} value={branchIds} onChange={setBranches}
            options={branches.filter((b) => b.active || branchIds.includes(b._id)).map((b) => ({ id: b._id, label: b.name }))} />
          <div>
            <label className={LABEL} htmlFor="slot-pincodes">Pincodes</label>
            <textarea id="slot-pincodes" value={pincodes} disabled={saving} className={`${INPUT} min-h-16`} placeholder="Empty = everywhere, e.g. 110001, 110002" onChange={(e) => setPincodes(e.target.value)} />
          </div>
        </div>
      )}

      <div className="flex gap-2 pt-1">
        <ActionButton type="submit" className="flex-1" loading={saving} disabled={Boolean(problem)}>{saving ? 'Saving…' : slot ? 'Save slot' : 'Add slot'}</ActionButton>
        {slot && <ActionButton tone="gray" disabled={saving} onClick={onDone}>Cancel</ActionButton>}
      </div>
      {problem && (startTime || endTime) && <p className="text-xs text-gray-600">{problem}</p>}
      {error && <p role="alert" className="border-2 border-[#fca5a5] bg-[#fee2e2] px-3 py-2 text-xs font-semibold text-[#b91c1c]">{error}</p>}
    </form>
  );
}

// ─── The list ───────────────────────────────────────────────────────────────

function SlotList({ slots, loading, error, branches, canEdit, editingId, onEdit, onGone }: {
  slots?: TimeSlot[]; loading: boolean; error: boolean; branches: Branch[]; canEdit: boolean; editingId?: string; onEdit: (slot: TimeSlot) => void; onGone: (id: string) => void;
}) {
  const superAdmin = useIsSuperAdmin();
  const update = useUpdateTimeSlot();
  const remove = useDeleteTimeSlot();
  const open = useOpenTimeSlot();
  const sort = useSortTimeSlots();
  const [closing, setClosing] = useState<string | null>(null);
  const [now] = useState(() => Date.now());
  const { data: categories = [] } = useMasters(['BUSINESS_CATEGORY']);
  const branchName = useMemo(() => new Map(branches.map((b) => [b._id, b.name])), [branches]);
  const categoryName = useMemo(() => new Map(categories.map((c) => [c.key, c.label])), [categories]);
  const rows = slots ?? [];
  const busy = update.isPending || remove.isPending || open.isPending || sort.isPending;
  const byTime = [...rows].sort((a, b) => (a.startTime ?? '').localeCompare(b.startTime ?? ''));
  const inOrder = byTime.every((slot, i) => slot.id === rows[i].id);
  const names = (ids: string[], map: Map<string, string>) => ids.map((id) => map.get(id) ?? 'switched off').join(', ');

  function move(index: number, by: number) {
    const ids = rows.map((slot) => slot.id);
    const [id] = ids.splice(index, 1);
    ids.splice(index + by, 0, id);
    sort.mutate(ids);
  }
  async function onDelete(slot: TimeSlot) {
    if (!await confirmAction({ title: 'Delete this time slot?', text: `"${slot.label}" will be removed for good. Slots with coming bookings can't be deleted: switch them off instead.`, confirm: 'Delete' })) return;
    remove.mutate(slot.id, { onSuccess: () => onGone(slot.id) });
  }

  return (
    <NavyPanel title="Time slots" icon={<Clock className="h-5 w-5" />}
      actions={canEdit && !inOrder && <ActionButton size="sm" tone="outline" icon={<ArrowDownWideNarrow className="h-3.5 w-3.5" />} loading={sort.isPending} disabled={busy} onClick={() => sort.mutate(byTime.map((slot) => slot.id))}>Sort by time</ActionButton>}>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead><tr className={THEAD_ROW}>{canEdit && <Th>Order</Th>}<Th>Time</Th><Th>Offered</Th><Th>Bookings</Th><Th>Status</Th>{canEdit && <Th className="text-center">Actions</Th>}</tr></thead>
          <tbody className="divide-y divide-gray-100">
            <TableState colSpan={6} loading={loading} error={error} empty={!loading && !error && rows.length === 0} emptyText="No time slots yet. Until you add one, customers get 2-hour times from each branch's opening hours."
              errorText="Could not load the time slots. Refresh the page to try again." />
            {rows.map((slot, index) => {
              const blocks = openBlocks(slot, now);
              const closedNow = blocks.some((b) => new Date(b.startsAt).getTime() <= now);
              return (
                <tr key={slot.id} className={`align-top hover:bg-gray-50 ${editingId === slot.id ? 'bg-[#3e8914]/5' : ''}`}>
                  {canEdit && (
                    <td className="px-4 py-3">
                      <div className="flex gap-0.5">
                        <button type="button" aria-label={`Move ${slot.label} up`} disabled={busy || index === 0} onClick={() => move(index, -1)} className="p-1 disabled:opacity-25"><ArrowUp className="h-4 w-4" /></button>
                        <button type="button" aria-label={`Move ${slot.label} down`} disabled={busy || index === rows.length - 1} onClick={() => move(index, 1)} className="p-1 disabled:opacity-25"><ArrowDown className="h-4 w-4" /></button>
                      </div>
                    </td>
                  )}
                  <td className="px-4 py-3">
                    <p className="font-semibold whitespace-nowrap text-[#4B1426]">{slot.label}</p>
                    {!slot.startTime && <p className="text-[11px] font-bold text-[#b45309]">No times set, so it can&apos;t be booked where opening hours are set. Edit it.</p>}
                    {slot.cutoffMinutes > 0 && <p className="text-xs text-gray-500">Book until {duration(slot.cutoffMinutes).replace(' before', ' before it starts')}</p>}
                  </td>
                  <td className="px-4 py-3 text-sm text-[#334155]">
                    <p className="font-semibold">{dayNames(slot.weekdays)}</p>
                    <p className="text-xs text-gray-500">{[
                      slot.businessCategories.length ? names(slot.businessCategories, categoryName) : '',
                      slot.serviceIds.length ? plural(slot.serviceIds.length, 'single service') : '',
                    ].filter(Boolean).join(' + ') || 'All services'}</p>
                    <p className="text-xs text-gray-500">{slot.branchIds.length ? names(slot.branchIds, branchName) : 'All branches'}{slot.pincodes.length ? ` · ${plural(slot.pincodes.length, 'pincode')}` : ''}</p>
                    {blocks.map((block) => <BlockLine key={block.id} block={block} now={now} branchName={branchName} busy={busy} onOpen={canEdit ? () => open.mutate({ id: slot.id, blockId: block.id }) : undefined} />)}
                    {closing === slot.id && <CloseForm slot={slot} branches={branches} onDone={() => setClosing(null)} />}
                  </td>
                  <td className="px-4 py-3 text-sm font-semibold text-[#334155]">{slot.capacity ?? <span className="text-xs font-medium text-gray-500">As set for<br />the branch</span>}</td>
                  <td className="px-4 py-3">
                    <select aria-label={`Status of ${slot.label}`} value={slot.active ? 'ON' : 'OFF'} disabled={!canEdit || busy} onChange={(e) => update.mutate({ id: slot.id, active: e.target.value === 'ON' })}
                      className={`h-7 cursor-pointer rounded-lg border px-2 text-[11px] font-bold outline-none disabled:cursor-not-allowed ${slot.active ? 'border-[#a5d6a7] bg-[#e8f5e9] text-[#23714a]' : 'border-[#fca5a5] bg-[#fee2e2] text-[#dc2626]'}`}>
                      <option value="ON">On</option><option value="OFF">Off</option>
                    </select>
                    {slot.active && closedNow && <Pill tone="amber" className="mt-1">Closed now</Pill>}
                  </td>
                  {canEdit && (
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center justify-center gap-1.5">
                        <ActionButton size="sm" tone="outline" icon={<Pencil className="h-3 w-3" />} disabled={busy} onClick={() => onEdit(slot)}>Edit</ActionButton>
                        {slot.active && <ActionButton size="sm" tone="outline" icon={<LockKeyhole className="h-3 w-3" />} disabled={busy} onClick={() => setClosing(closing === slot.id ? null : slot.id)}>Close for a while</ActionButton>}
                        {superAdmin && <ActionButton size="sm" tone="ghostRed" icon={<Trash2 className="h-3 w-3" />} disabled={busy} onClick={() => void onDelete(slot)}>Delete</ActionButton>}
                      </div>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </NavyPanel>
  );
}

function BlockLine({ block, now, branchName, busy, onOpen }: { block: SlotBlock; now: number; branchName: Map<string, string>; busy: boolean; onOpen?: () => void }) {
  const started = new Date(block.startsAt).getTime() <= now;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 border-2 border-[#fcd34d] bg-[#fffbeb] px-2 py-1.5 text-xs text-[#92400e]">
      <span className="flex-1">
        <b>{started ? `Closed until ${when(block.endsAt)}` : `Closed ${when(block.startsAt)} to ${when(block.endsAt)}`}</b>
        {block.branchIds.length > 0 && ` at ${block.branchIds.map((id) => branchName.get(id) ?? 'a closed branch').join(', ')}`}: {block.reason}{block.createdBy ? ` (${block.createdBy})` : ''}
      </span>
      {onOpen && <button type="button" disabled={busy} onClick={onOpen} className="flex items-center gap-1 font-bold underline disabled:opacity-50"><LockKeyholeOpen className="h-3.5 w-3.5" />{started ? 'Open again' : 'Cancel this'}</button>}
    </div>
  );
}

function CloseForm({ slot, branches, onDone }: { slot: TimeSlot; branches: Branch[]; onDone: () => void }) {
  const block = useBlockTimeSlot();
  const [reason, setReason] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState(() => `${indiaToday()}T23:59`);
  const [branchIds, setBranchIds] = useState<string[]>([]);
  const [error, setError] = useState('');
  const own = branches.filter((b) => b.active && (!slot.branchIds.length || slot.branchIds.includes(b._id)));
  const wrong = reason.trim().length < 3 || !endsAt || Boolean(startsAt && startsAt >= endsAt);
  async function save() {
    if (wrong || block.isPending) return;
    setError('');
    try {
      await block.mutateAsync({ id: slot.id, reason: reason.trim(), endsAt: scheduleIsoIndia(endsAt), ...(startsAt ? { startsAt: scheduleIsoIndia(startsAt) } : {}), branchIds });
      onDone();
    } catch (e) {
      setError(apiErrorMessage(e, 'Could not close the slot. Try again.'));
    }
  }
  return (
    <form className="mt-3 max-w-lg space-y-3 border-2 border-[#DE802B]/40 bg-white p-3" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <div className="flex items-center justify-between text-sm font-bold text-[#DE802B]">Close for a while <button type="button" aria-label="Close this form" onClick={onDone} className="text-gray-500"><X className="h-4 w-4" /></button></div>
      <input value={reason} maxLength={200} disabled={block.isPending} onChange={(e) => setReason(e.target.value)} placeholder="Why? Only staff see this" aria-label="Reason" className={INPUT} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="text-xs font-bold text-gray-500">FROM (EMPTY = NOW)<input type="datetime-local" value={startsAt} disabled={block.isPending} onChange={(e) => setStartsAt(e.target.value)} className={INPUT} /></label>
        <label className="text-xs font-bold text-gray-500">UNTIL<input type="datetime-local" required value={endsAt} disabled={block.isPending} onChange={(e) => setEndsAt(e.target.value)} className={INPUT} /></label>
      </div>
      {own.length > 1 && <PickMany legend="Branches" hint="Only closed at these branches." options={own.map((b) => ({ id: b._id, label: b.name }))} value={branchIds} onChange={setBranchIds} disabled={block.isPending} />}
      <p className="text-[11px] text-gray-500">No new bookings in that period. Bookings already made stay as they are.</p>
      <ActionButton type="submit" size="sm" loading={block.isPending} disabled={wrong}>Close the slot</ActionButton>
      {error && <p role="alert" className="text-xs font-semibold text-[#b91c1c]">{error}</p>}
    </form>
  );
}

// ─── Booked and free on a day ───────────────────────────────────────────────

const REASON: Record<SlotReason, { text: string; tone: PillTone }> = {
  FULL: { text: 'Full', tone: 'red' }, STARTED: { text: 'Started', tone: 'gray' }, CUTOFF: { text: 'Booking closed', tone: 'gray' }, BLOCKED: { text: 'Closed by office', tone: 'amber' },
};

function DayUsage({ branches }: { branches: Branch[] }) {
  const [date, setDate] = useState(indiaToday);
  const [branchId, setBranchId] = useState('');
  const usage = useSlotUsage(date, branchId || undefined);
  const active = branches.filter((b) => b.active);
  return (
    <NavyPanel title="Booked and free places" icon={<CalendarDays className="h-5 w-5" />}
      actions={(
        <>
          <input type="date" aria-label="Day" value={date} onChange={(e) => setDate(e.target.value)} className="h-9 border-2 border-gray-300 bg-white px-2 text-sm" />
          {active.length > 1 && (
            <select aria-label="Branch" value={branchId} onChange={(e) => setBranchId(e.target.value)} className="h-9 border-2 border-gray-300 bg-white px-2 text-sm">
              <option value="">All branches</option>
              {active.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
            </select>
          )}
        </>
      )}>
      <div className="space-y-6 p-5">
        {!date && <p className="text-sm text-gray-500">Pick a day.</p>}
        {usage.isLoading && <div className="h-24 animate-pulse bg-gray-100" aria-label="Loading" />}
        {usage.isError && <p className="text-sm font-semibold text-red-600">Could not load the bookings. <button type="button" className="underline" onClick={() => void usage.refetch()}>Try again</button></p>}
        {usage.data?.branches.length === 0 && <EmptyNote icon={<CalendarDays className="h-5 w-5" />} title="No active branch" text="Add a branch under Organization → Branches first." />}
        {usage.data?.branches.map((row) => <BranchDay key={row.branch.id} row={row} />)}
        <p className="text-[11px] text-gray-500">App, website and office bookings count together, so the last place can only be sold once.</p>
      </div>
    </NavyPanel>
  );
}

function BranchDay({ row }: { row: SlotUsage['branches'][number] }) {
  return (
    <section>
      <h3 className="mb-2 text-sm font-bold text-[#233D4D]">{row.branch.name}</h3>
      {row.closed && <p className="border-2 border-gray-100 bg-gray-50 px-3 py-2 text-sm text-gray-600">{row.closed === 'HOLIDAY' ? 'Holiday: the branch is closed.' : 'The branch is closed on this day of the week.'}</p>}
      {row.fromHours && (
        <p className="mb-2 border-2 border-[#93c5fd] bg-[#eff6ff] px-3 py-2 text-xs text-[#1e40af]">
          This branch cuts its times from its opening hours, so the list above doesn&apos;t apply to it. To use the list, clear the slot length under <Link href="/dashboard/organization/branches" className="font-bold underline">Branches</Link>.
        </p>
      )}
      {!row.closed && row.slots.length === 0 && <p className="text-sm text-gray-500">No time slot is offered on this day.</p>}
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {row.slots.map((slot) => {
          const share = Math.min(100, Math.round((slot.booked / Math.max(1, slot.capacity)) * 100));
          const from = [[slot.byChannel.APP, 'app'], [slot.byChannel.WEBSITE, 'website'], [slot.byChannel.CRM, 'office']].filter(([n]) => n).map(([n, name]) => `${n} ${name}`).join(' · ');
          return (
            <li key={slot.key} className="border-2 border-gray-100 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-[#334155]">{slot.label}</span>
                {slot.reason ? <Pill tone={REASON[slot.reason].tone}>{REASON[slot.reason].text}</Pill> : <Pill tone="green">{slot.free} free</Pill>}
              </div>
              <div className="mt-2 h-2 bg-gray-100" role="img" aria-label={`${slot.booked} of ${slot.capacity} booked`}><div className={`h-full ${share >= 100 ? 'bg-[#dc2626]' : share >= 70 ? 'bg-[#DE802B]' : 'bg-[#3e8914]'}`} style={{ width: `${share}%` }} /></div>
              <p className="mt-1 text-xs text-gray-500">{slot.booked} of {slot.capacity} booked{from ? ` (${from})` : ''}{slot.blockedFor ? ` · ${slot.blockedFor}` : ''}</p>
            </li>
          );
        })}
      </ul>
      {row.otherBookings > 0 && <p className="mt-2 text-xs font-semibold text-[#b45309]">{plural(row.otherBookings, 'booking')} on this day {row.otherBookings === 1 ? 'has' : 'have'} a time that is in no slot any more.</p>}
    </section>
  );
}
