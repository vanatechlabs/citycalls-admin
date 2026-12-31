'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowDown, ArrowUp, Copy, GripVertical, Lightbulb, Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { ActionButton, EmptyNote, INPUT, LABEL, Panel, Pill, type PillTone } from '@/components/admin-kit/AdminKit';
import { confirmAction } from '@/components/partners/confirmAction';
import { usePermission } from '@/lib/hooks/useAuth';
import { type AppTip, type TipSettings, type TipTheme, useDeleteTip, useReorderTips, useSaveTip, useSaveTipSettings } from '@/lib/hooks/useAppContent';
import { useIsSuperAdmin } from '@/lib/hooks/useSkills';
import { apiErrorMessage, useAppCategories, useStorefrontConfig } from '@/lib/hooks/useStorefront';
import { indiaDateTime } from '@/lib/tips';
import TipCardView from './TipCardView';
import TipEditor from './TipEditor';
import TipsPhonePreview from './TipsPhonePreview';

const MODES: { value: TipSettings['mode']; label: string; text: string }[] = [
  { value: 'FEATURED', label: 'Featured only', text: 'As the app is today. Your tips stay hidden.' },
  { value: 'TIPS', label: 'Tips only', text: 'Your tips take the place of the featured cards.' },
  { value: 'BOTH', label: 'Both', text: 'Featured cards and your tips, one under the other.' },
];
const STATES: Record<AppTip['state'], { label: string; tone: PillTone }> = {
  LIVE: { label: 'On', tone: 'green' }, OFF: { label: 'Off', tone: 'gray' }, SCHEDULED: { label: 'Starts later', tone: 'blue' }, ENDED: { label: 'Ended', tone: 'amber' },
};
const BUILT_IN_TABS = [{ id: 'all', label: 'All' }, { id: 'clappro', label: 'ClapPro' }, { id: 'higlow', label: 'HiGlow' }];

/** The tabs of the app's home page, as its own code numbers them. */
function useAppTabs() {
  const { data: config } = useStorefrontConfig();
  const { data: categories } = useAppCategories();
  return useMemo(() => {
    const names = new Map(BUILT_IN_TABS.map((tab) => [tab.id, tab.label]));
    for (const tab of config?.tabs ?? []) if (tab.hidden) names.delete(tab.id); else names.set(tab.id, tab.label || names.get(tab.id) || tab.id);
    // HiGlow's and ClapPro's own categories have no tab of their own.
    if (config?.autoCategoryTabs !== false) for (const c of categories ?? []) if (c.active && !/higlow|clap ?pro|help|salon|saloon|bliss|beauty/i.test(c.label)) names.set(`cat:${c.id}`, c.label);
    return [...names].map(([id, label]) => ({ id, label }));
  }, [config, categories]);
}

export default function TipsView({ settings: saved, tips, themes }: { settings: TipSettings; tips: AppTip[]; themes: TipTheme[] }) {
  const mayEdit = usePermission('marketing', 'edit');
  const mayCreate = usePermission('marketing', 'create');
  const isSuperAdmin = useIsSuperAdmin();
  const tabs = useAppTabs();
  const saveSettings = useSaveTipSettings();
  const saveTip = useSaveTip();
  const reorder = useReorderTips();
  const remove = useDeleteTip();
  const [draft, setDraft] = useState<TipSettings>(saved);
  const [editing, setEditing] = useState<{ tip: AppTip | null; copy?: boolean } | null>(null);
  const [dragged, setDragged] = useState<string | null>(null);
  const dirty = (Object.keys(saved) as (keyof TipSettings)[]).some((key) => draft[key] !== saved[key]);
  const live = tips.filter((tip) => tip.state === 'LIVE');

  if (editing) return <TipEditor tip={editing.tip} copy={editing.copy} themes={themes} tabs={tabs} settings={draft} onClose={() => setEditing(null)} />;

  async function submit() {
    if (!draft.title.trim()) { toast.error('Write a heading for the tips'); return; }
    try {
      await saveSettings.mutateAsync(draft);
      toast.success('Saved. Phones update within a minute or two.');
    } catch (error) { toast.error(apiErrorMessage(error, 'Could not save. Try again.')); }
  }
  /** Puts one tip in the place of another. */
  function place(id: string, index: number) {
    const ids = tips.map((tip) => tip._id).filter((other) => other !== id);
    ids.splice(index, 0, id);
    if (ids.some((other, i) => other !== tips[i]._id)) reorder.mutate(ids, { onError: (error) => toast.error(apiErrorMessage(error, 'Could not save the order. Try again.')) });
  }
  async function toggle(tip: AppTip) {
    try {
      const next = await saveTip.mutateAsync({ id: tip._id, active: !tip.active });
      toast.success(next.state === 'LIVE' ? 'Tip switched on' : next.state === 'OFF' ? 'Tip switched off' : 'Tip switched on. Its dates decide when it shows.');
    } catch (error) { toast.error(apiErrorMessage(error, 'Could not change the tip. Try again.')); }
  }
  async function erase(tip: AppTip) {
    if (!(await confirmAction({ title: 'Delete this tip?', text: `“${tip.title}” is gone for good. Switch it off instead if you may need it again.`, confirm: 'Delete' }))) return;
    try { await remove.mutateAsync(tip._id); toast.success('Tip deleted'); } catch (error) { toast.error(apiErrorMessage(error, 'Could not delete the tip.')); }
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0 space-y-6">
        <Panel title="What the home page shows" bodyClassName="p-4 sm:p-6">
          <fieldset disabled={!mayEdit} className="space-y-4">
            <div role="radiogroup" aria-label="What the home page shows" className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {MODES.map((mode) => (
                <label key={mode.value} className={`flex cursor-pointer gap-2 border-2 p-3 ${draft.mode === mode.value ? 'border-[#3e8914] bg-[#f0fdf4]' : 'border-gray-200'}`}>
                  <input type="radio" name="tip-mode" checked={draft.mode === mode.value} onChange={() => setDraft({ ...draft, mode: mode.value })} className="mt-1 accent-[#3e8914]" />
                  <span><span className="block text-sm font-bold text-gray-900">{mode.label}</span><span className="block text-xs text-gray-600">{mode.text}</span></span>
                </label>
              ))}
            </div>
            {draft.mode !== 'FEATURED' && (
              <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2">
                <label className="block"><span className={LABEL}>Heading above the tips</span><input value={draft.title} maxLength={40} onChange={(e) => setDraft({ ...draft, title: e.target.value })} className={INPUT} /></label>
                {draft.mode === 'BOTH' && (
                  <div><span className={LABEL}>Which comes first</span>
                    <div className="flex">
                      {([['FEATURED_FIRST', 'Featured'], ['TIPS_FIRST', 'Tips']] as const).map(([order, label]) => (
                        <button key={order} type="button" aria-pressed={draft.order === order} onClick={() => setDraft({ ...draft, order })} className={`-ml-0.5 flex-1 border-2 py-2 text-sm font-bold first:ml-0 ${draft.order === order ? 'relative border-[#3e8914] bg-[#f0fdf4] text-[#2b6410]' : 'border-gray-300 text-gray-600'}`}>{label}</button>
                      ))}
                    </div>
                  </div>
                )}
                <label className="flex items-center gap-2 text-sm font-semibold text-gray-800"><input type="checkbox" checked={draft.autoplay} onChange={(e) => setDraft({ ...draft, autoplay: e.target.checked })} className="h-4 w-4 accent-[#3e8914]" /> Move to the next tip by itself</label>
              </div>
            )}
            {draft.mode !== 'FEATURED' && live.length === 0 && <p role="status" className="border-2 border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">{draft.mode === 'TIPS' ? 'No tip is on right now, so this place on the home page would stay empty. Switch on a tip below.' : 'No tip is on right now, so customers only see the featured cards. Switch on a tip below.'}</p>}
            <div className="flex flex-wrap items-center gap-3">
              {mayEdit && <ActionButton tone="green" icon={<Save className="h-4 w-4" />} disabled={!dirty} loading={saveSettings.isPending} onClick={() => void submit()}>{saveSettings.isPending ? 'Saving…' : 'Save'}</ActionButton>}
              {dirty && <span className="text-xs font-semibold text-[#b45309]">Not saved yet</span>}
              <Link href="/dashboard/customer-app/storefront" className="text-sm font-semibold text-[#3e8914] hover:underline">Change the featured cards in App Storefront</Link>
            </div>
          </fieldset>
        </Panel>

        <Panel title={`Tips (${tips.length})`} icon={<Lightbulb className="h-5 w-5" />} tone="orange" bodyClassName="p-4 sm:p-6"
          actions={mayCreate && <ActionButton size="sm" tone="navy" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => setEditing({ tip: null })}>New tip</ActionButton>}>
          {tips.length === 0 ? (
            <EmptyNote icon={<Lightbulb className="h-5 w-5" />} title="No tips yet" text={isSuperAdmin ? 'Make your first one with “New tip”. Ready-made tips can be loaded with the setup button on the Dashboard.' : 'Make your first one with “New tip”.'} />
          ) : (
            <ul className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {tips.map((tip, i) => (
                <li key={tip._id} onDragOver={(e) => { if (dragged) e.preventDefault(); }} onDrop={(e) => { e.preventDefault(); if (dragged) place(dragged, i); setDragged(null); }}
                  className={`min-w-0 border-2 p-3 ${dragged === tip._id ? 'border-dashed border-[#3e8914] opacity-60' : 'border-gray-200'} ${tip.state === 'LIVE' ? '' : 'bg-gray-50'}`}>
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    {mayEdit && <span draggable title="Drag to another place" onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', tip._id); setDragged(tip._id); }} onDragEnd={() => setDragged(null)} className="hidden cursor-grab text-gray-400 sm:block"><GripVertical className="h-5 w-5" /></span>}
                    <span className="text-sm font-bold text-[#233D4D]">{i + 1}</span>
                    <Pill tone={STATES[tip.state].tone}>{STATES[tip.state].label}</Pill>
                    <span className="min-w-0 flex-1 truncate text-xs text-gray-500">{tip.tabs.length === 0 ? 'Every tab' : tip.tabs.map((id) => tabs.find((tab) => tab.id === id)?.label ?? 'Old tab').join(', ')}</span>
                    {mayEdit && (
                      <button type="button" role="switch" aria-checked={tip.active} aria-label={`${tip.title}: switched on`} disabled={saveTip.isPending} onClick={() => void toggle(tip)} className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-60 ${tip.active ? 'bg-[#3e8914]' : 'bg-gray-300'}`}>
                        <span className={`absolute top-1 h-4 w-4 rounded-full bg-white shadow transition-all ${tip.active ? 'left-6' : 'left-1'}`} />
                      </button>
                    )}
                  </div>
                  <TipCardView card={tip} style={tip.finishedStyle} />
                  {(tip.startsAt || tip.endsAt) && <p className="mt-2 text-xs text-gray-600">{tip.startsAt && `From ${indiaDateTime(tip.startsAt)}`}{tip.startsAt && tip.endsAt && ' '}{tip.endsAt && `until ${indiaDateTime(tip.endsAt)}`}</p>}
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {mayEdit && <ActionButton size="sm" tone="outline" icon={<Pencil className="h-3.5 w-3.5" />} onClick={() => setEditing({ tip })}>Change</ActionButton>}
                    {mayCreate && <ActionButton size="sm" tone="outline" icon={<Copy className="h-3.5 w-3.5" />} onClick={() => setEditing({ tip, copy: true })}>Copy</ActionButton>}
                    {mayEdit && <ActionButton size="sm" tone="outline" aria-label={`Move ${tip.title} up`} disabled={i === 0} icon={<ArrowUp className="h-3.5 w-3.5" />} onClick={() => place(tip._id, i - 1)} />}
                    {mayEdit && <ActionButton size="sm" tone="outline" aria-label={`Move ${tip.title} down`} disabled={i === tips.length - 1} icon={<ArrowDown className="h-3.5 w-3.5" />} onClick={() => place(tip._id, i + 1)} />}
                    {isSuperAdmin && <ActionButton size="sm" tone="ghostRed" aria-label={`Delete ${tip.title}`} disabled={remove.isPending} icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => void erase(tip)} />}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
      <div className="h-fit border-2 border-gray-200 bg-[#f8fafc] p-4">
        <p className="mb-3 text-center text-xs font-bold tracking-wider text-gray-500 uppercase">{dirty ? 'Preview, not saved yet' : 'In the app now'}</p>
        <TipsPhonePreview settings={draft} cards={live.filter((tip) => tip.tabs.length === 0 || tip.tabs.includes('all')).map((tip) => ({ id: tip._id, card: tip, style: tip.finishedStyle }))} />
        <p className="mt-3 text-center text-[11px] text-gray-500">The All tab, with the tips that are on.</p>
      </div>
    </div>
  );
}
