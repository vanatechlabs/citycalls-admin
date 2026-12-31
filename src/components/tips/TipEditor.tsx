'use client';

import { useState } from 'react';
import { ArrowLeft, Save } from 'lucide-react';
import { toast } from 'sonner';
import { ActionButton, INPUT, LABEL, Panel } from '@/components/admin-kit/AdminKit';
import { confirmAction } from '@/components/partners/confirmAction';
import { scheduleInputIndia, scheduleIsoIndia } from '@/lib/campaignForm';
import { type AppTip, type TipSettings, type TipTheme, useSaveTip } from '@/lib/hooks/useAppContent';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import { cardProblem, DEFAULT_TIP_STYLE, type TipCard } from '@/lib/tips';
import CustomerActionFields, { customerActionNeeds } from './CustomerActionFields';
import TipCardFields from './TipCardFields';
import TipCardView from './TipCardView';
import TipsPhonePreview from './TipsPhonePreview';

type Draft = TipCard & { tabs: string[]; active: boolean; startsAt: string; endsAt: string };
const EMPTY: Draft = { tag: '', title: '', body: '', image: null, imagePosition: 'right', layout: 'wide', themeId: null, style: null, button: null, tabs: [], active: false, startsAt: '', endsAt: '' };

function draftOf(tip: AppTip | null, copy: boolean): Draft {
  if (!tip) return EMPTY;
  const { tag, title, body, image, imagePosition, layout, themeId, style, button, tabs, active } = tip;
  return { tag, title, body, image, imagePosition, layout, themeId, style, button, tabs, active: active && !copy, startsAt: scheduleInputIndia(tip.startsAt ?? undefined), endsAt: scheduleInputIndia(tip.endsAt ?? undefined) };
}

/** Makes or changes one tip, with the phone next to it. */
export default function TipEditor({ tip, copy = false, themes, tabs, settings, onClose }: {
  tip: AppTip | null;
  /** Start a new tip from this one. */
  copy?: boolean;
  themes: TipTheme[];
  tabs: { id: string; label: string }[];
  settings: TipSettings;
  onClose: () => void;
}) {
  const [start] = useState(() => draftOf(tip, copy));
  const [draft, setDraft] = useState(start);
  const save = useSaveTip();
  const change = (next: Partial<Draft>) => setDraft((d) => ({ ...d, ...next }));
  const dirty = copy || JSON.stringify(draft) !== JSON.stringify(start);
  const style = draft.style ?? themes.find((t) => t._id === draft.themeId)?.style ?? DEFAULT_TIP_STYLE;

  async function submit() {
    const problem = cardProblem(draft, customerActionNeeds) ?? (draft.startsAt && draft.endsAt && draft.endsAt <= draft.startsAt ? 'The end must be after the start' : null);
    if (problem) { toast.error(problem); return; }
    try {
      await save.mutateAsync({
        ...draft,
        startsAt: draft.startsAt ? scheduleIsoIndia(draft.startsAt) : null,
        endsAt: draft.endsAt ? scheduleIsoIndia(draft.endsAt) : null,
        ...(tip && !copy ? { id: tip._id } : {}),
      });
      toast.success(draft.active ? 'Tip saved. Phones show it within a minute or two.' : 'Tip saved. It is switched off for now.');
      onClose();
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Could not save the tip. Try again.'));
    }
  }
  async function leave() {
    if (dirty && !(await confirmAction({ title: 'Leave without saving?', text: 'Your changes to this tip are lost.', confirm: 'Leave' }))) return;
    onClose();
  }

  // A tab whose category is gone stays visible, so it can be unticked.
  const allTabs = [...tabs, ...draft.tabs.filter((id) => !tabs.some((tab) => tab.id === id)).map((id) => ({ id, label: 'Tab no longer in the app' }))];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
      <Panel title={tip && !copy ? 'Change tip' : 'New tip'} bodyClassName="p-4 sm:p-6" actions={<ActionButton size="sm" tone="outline" icon={<ArrowLeft className="h-3.5 w-3.5" />} onClick={() => void leave()}>All tips</ActionButton>}>
        <TipCardFields card={draft} onChange={change} themes={themes} preview={<TipCardView card={draft} style={style} />} defaultLook="CityCalls green" defaultStyle={DEFAULT_TIP_STYLE} firstAction={{ type: 'browse' }}
          pictures={{ entityType: 'APP_TIP', category: 'APP_STOREFRONT_IMAGE' }}
          renderAction={(action, onAction) => <CustomerActionFields action={action} tabs={tabs} onChange={onAction} />} />

        <fieldset className="mt-5 border-2 border-gray-200 p-3">
          <legend className="px-1 text-sm font-bold text-[#233D4D]">When and where</legend>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block"><span className={LABEL}>Show from (optional)</span><input type="datetime-local" value={draft.startsAt} onChange={(e) => change({ startsAt: e.target.value })} className={INPUT} /></label>
            <label className="block"><span className={LABEL}>Show until (optional)</span><input type="datetime-local" value={draft.endsAt} onChange={(e) => change({ endsAt: e.target.value })} className={INPUT} /></label>
          </div>
          <p className="mt-1 text-[11px] text-gray-500">India time. Leave both empty to show it until you switch it off.</p>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
            <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={draft.tabs.length === 0} onChange={(e) => change({ tabs: e.target.checked ? [] : [tabs[0]?.id ?? 'all'] })} className="h-4 w-4 accent-[#3e8914]" /> On every tab</label>
            {draft.tabs.length > 0 && allTabs.map((tab) => (
              <label key={tab.id} className="flex items-center gap-2"><input type="checkbox" checked={draft.tabs.includes(tab.id)} onChange={(e) => change({ tabs: e.target.checked ? [...draft.tabs, tab.id] : draft.tabs.filter((id) => id !== tab.id) })} className="h-4 w-4 accent-[#3e8914]" /> {tab.label}</label>
            ))}
          </div>
        </fieldset>

        <div className="mt-5 flex flex-wrap items-center gap-4 border-t-2 border-gray-100 pt-4">
          <label className="flex items-center gap-2 text-sm font-bold text-gray-800"><input type="checkbox" checked={draft.active} onChange={(e) => change({ active: e.target.checked })} className="h-4 w-4 accent-[#3e8914]" /> Switched on</label>
          <ActionButton tone="green" icon={<Save className="h-4 w-4" />} loading={save.isPending} disabled={!dirty} onClick={() => void submit()}>{save.isPending ? 'Saving…' : 'Save tip'}</ActionButton>
        </div>
      </Panel>
      <div className="h-fit border-2 border-gray-200 bg-[#f8fafc] p-4">
        <p className="mb-3 text-center text-xs font-bold tracking-wider text-gray-500 uppercase">Live preview</p>
        {/* While a tip is being made it shows on its own, also when tips are off. */}
        <TipsPhonePreview settings={{ ...settings, mode: settings.mode === 'FEATURED' ? 'TIPS' : settings.mode }} cards={[{ id: 'draft', card: draft, style }]} />
      </div>
    </div>
  );
}
