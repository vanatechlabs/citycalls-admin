'use client';

import { useMemo, useState } from 'react';
import { RotateCcw, Save, Type } from 'lucide-react';
import { toast } from 'sonner';
import { ActionButton, EmptyNote, FilterChips, INPUT, Panel, Pill, SearchBox } from '@/components/admin-kit/AdminKit';
import { confirmAction } from '@/components/partners/confirmAction';
import { usePermission } from '@/lib/hooks/useAuth';
import { type AppText, type TextApp, useAppTexts, useSaveAppTexts } from '@/lib/hooks/useAppContent';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';

const APPS: { value: TextApp; label: string }[] = [{ value: 'customer', label: 'Customer app' }, { value: 'vendor', label: 'Partner app' }];
const ELSEWHERE: Record<TextApp, string> = {
  customer: 'The home page’s headline and sections are in App Storefront, support numbers in Website Section → SEO → Social Media.',
  vendor: 'Support numbers and the headings of the home sections are in Vendor App → App Settings.',
};

/** One text with its length, a "changed" mark and the way back to the app's own. */
function TextRow({ text, value, disabled, onChange }: { text: AppText; value: string; disabled: boolean; onChange: (value: string) => void }) {
  const changed = value !== text.builtIn;
  const Field = text.kind === 'line' && text.maxLength <= 80 ? 'input' : 'textarea';
  return (
    <li className="p-3">
      <div className="mb-1 flex flex-wrap items-center gap-2">
        <label htmlFor={`text-${text.key}`} className="text-sm font-semibold text-gray-800">{text.label}</label>
        {changed && <Pill tone="amber">Changed</Pill>}
        <span className="ml-auto text-[11px] text-gray-500">{value.length}/{text.maxLength}</span>
      </div>
      <Field id={`text-${text.key}`} value={value} maxLength={text.maxLength} disabled={disabled} onChange={(e) => onChange(e.target.value)} className={INPUT}
        rows={Field === 'textarea' ? Math.min(8, Math.max(2, value.split('\n').length, Math.ceil(value.length / 45))) : undefined} />
      {text.kind === 'list' && <p className="mt-1 text-[11px] text-gray-500">One choice per line. “Other” is added by the app where it has one.</p>}
      {changed && (
        <div className="mt-1 flex flex-wrap items-start gap-x-3 gap-y-1 text-xs text-gray-600">
          <span className="min-w-0 flex-1 whitespace-pre-line">Built-in text: {text.builtIn}</span>
          {!disabled && <button type="button" onClick={() => onChange(text.builtIn)} className="inline-flex items-center gap-1 font-bold text-[#3e8914] hover:underline"><RotateCcw className="h-3 w-3" /> Use the built-in text</button>}
        </div>
      )}
    </li>
  );
}

function AppTexts({ app, texts, onDirty }: { app: TextApp; texts: AppText[]; onDirty: (dirty: boolean) => void }) {
  const mayEdit = usePermission('marketing', 'edit');
  const save = useSaveAppTexts(app);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [search, setSearch] = useState('');
  const [show, setShow] = useState<'ALL' | 'CHANGED'>('ALL');
  const saved = (text: AppText) => text.value ?? text.builtIn;
  const current = (text: AppText) => drafts[text.key] ?? saved(text);
  const waiting = texts.filter((text) => current(text) !== saved(text));
  const changed = texts.filter((text) => current(text) !== text.builtIn);

  const screens = useMemo(() => {
    const words = search.trim().toLowerCase();
    // Only by saved texts, so a row doesn't disappear while someone types in it.
    const found = texts.filter((text) => (show === 'ALL' || text.value !== null || text.key in drafts)
      && (!words || [text.screen, text.label, text.builtIn, text.value ?? ''].some((part) => part.toLowerCase().includes(words))));
    const groups = new Map<string, AppText[]>();
    for (const text of found) groups.set(text.screen, [...(groups.get(text.screen) ?? []), text]);
    return [...groups];
  }, [texts, search, show, drafts]);

  function change(text: AppText, value: string) {
    const next = { ...drafts, [text.key]: value };
    setDrafts(next);
    onDirty(texts.some((t) => (next[t.key] ?? saved(t)) !== saved(t)));
  }
  async function submit() {
    const empty = waiting.find((text) => !current(text).trim());
    if (empty) { toast.error(`“${empty.label}” is empty. Write a text, or use the built-in one.`); return; }
    try {
      await save.mutateAsync(Object.fromEntries(waiting.map((text) => [text.key, current(text) === text.builtIn ? null : current(text)])));
      setDrafts({});
      onDirty(false);
      toast.success('Texts saved. Phones show them the next time the app opens.');
    } catch (error) { toast.error(apiErrorMessage(error, 'Could not save the texts. Try again.')); }
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchBox value={search} onChange={setSearch} placeholder="Search a text or a screen" className="w-full sm:w-72" />
        <FilterChips value={show} onChange={setShow} options={[{ value: 'ALL', label: 'All', count: texts.length }, { value: 'CHANGED', label: 'Changed', count: changed.length }]} />
      </div>
      {screens.length === 0 ? (
        <EmptyNote icon={<Type className="h-5 w-5" />} title={search ? 'Nothing found' : 'No text is changed'} text={search ? 'Try another word.' : 'The app shows its built-in texts.'} />
      ) : screens.map(([screen, rows]) => (
        <details key={screen} open className="mb-3 border-2 border-gray-200">
          <summary className="cursor-pointer bg-gray-50 px-3 py-2 text-sm font-bold text-[#233D4D]">{screen} <span className="font-normal text-gray-500">({rows.length})</span></summary>
          <ul className="divide-y-2 divide-gray-100">{rows.map((text) => <TextRow key={text.key} text={text} value={current(text)} disabled={!mayEdit || save.isPending} onChange={(value) => change(text, value)} />)}</ul>
        </details>
      ))}
      {mayEdit && waiting.length > 0 && (
        <div className="fixed right-4 bottom-4 z-30 flex items-center gap-3 border-2 border-gray-200 bg-white p-3 shadow-lg">
          <ActionButton tone="green" icon={<Save className="h-4 w-4" />} loading={save.isPending} onClick={() => void submit()}>{save.isPending ? 'Saving…' : waiting.length === 1 ? 'Save 1 text' : `Save ${waiting.length} texts`}</ActionButton>
          <ActionButton tone="outline" disabled={save.isPending} onClick={() => { setDrafts({}); onDirty(false); }}>Undo</ActionButton>
        </div>
      )}
    </>
  );
}

/** The fixed texts of both phone apps, by screen. */
export default function TextsEditor({ app, onApp }: { app: TextApp; onApp: (app: TextApp) => void }) {
  const { data: texts, isError, error, refetch } = useAppTexts(app);
  const [dirty, setDirty] = useState(false);
  async function choose(next: TextApp) {
    if (next === app || (dirty && !(await confirmAction({ title: 'Leave without saving?', text: 'Your changed texts are lost.', confirm: 'Leave' })))) return;
    setDirty(false);
    onApp(next);
  }
  return (
    <Panel title="App texts" icon={<Type className="h-5 w-5" />} bodyClassName="p-4 sm:p-6" actions={<FilterChips value={app} onChange={(next) => void choose(next)} options={APPS} />}>
      <p className="mb-4 text-sm text-gray-600">Change the words in the app without a new app version. {ELSEWHERE[app]} Legal, safety and error messages are fixed.</p>
      {texts ? <AppTexts key={app} app={app} texts={texts} onDirty={setDirty} />
        : isError ? <EmptyNote title="Could not load the texts" text={apiErrorMessage(error, 'Check the connection.')} />
          : <div className="space-y-3" aria-label="Loading">{[0, 1, 2, 3].map((i) => <div key={i} className="h-16 animate-pulse bg-gray-100" />)}</div>}
      {isError && !texts && <div className="text-center"><ActionButton tone="outline" onClick={() => void refetch()}>Try again</ActionButton></div>}
    </Panel>
  );
}
