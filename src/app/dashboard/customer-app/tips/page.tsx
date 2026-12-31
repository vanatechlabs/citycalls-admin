'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ActionButton, AdminPage, EmptyNote, FilterChips } from '@/components/admin-kit/AdminKit';
import TextsEditor from '@/components/tips/TextsEditor';
import ThemesView from '@/components/tips/ThemesView';
import TipsView from '@/components/tips/TipsView';
import { type TextApp, useTips, useTipSettings, useTipThemes } from '@/lib/hooks/useAppContent';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';

type View = 'tips' | 'themes' | 'texts';
const VIEWS: { value: View; label: string }[] = [{ value: 'tips', label: 'Tips' }, { value: 'themes', label: 'Themes' }, { value: 'texts', label: 'App texts' }];

// Customer App → App Tips: the office's own cards on the home page, their
// looks, and the fixed texts of both phone apps (?view=texts&app=vendor).
function AppTips() {
  const params = useSearchParams();
  const asked = params.get('view');
  const [view, setView] = useState<View>(asked === 'texts' || asked === 'themes' ? asked : 'tips');
  // Read only once somebody asks for them; from then on they stay, so half-written texts aren't lost.
  const [textsOpened, setTextsOpened] = useState(view === 'texts');
  const [app, setApp] = useState<TextApp>(params.get('app') === 'vendor' ? 'vendor' : 'customer');
  const settings = useTipSettings();
  const tips = useTips();
  const themes = useTipThemes();
  const failed = [settings, tips, themes].find((query) => query.isError && !query.data);

  return (
    <>
      <div className="mb-5"><FilterChips value={view} onChange={(next) => { setView(next); if (next === 'texts') setTextsOpened(true); }} options={VIEWS} /></div>
      {textsOpened && <div hidden={view !== 'texts'}><TextsEditor app={app} onApp={setApp} /></div>}
      {view !== 'texts' && (failed ? (
        <div className="text-center">
          <EmptyNote title="Could not load the tips" text={apiErrorMessage(failed.error, 'Check the connection.')} />
          <ActionButton tone="outline" onClick={() => { void settings.refetch(); void tips.refetch(); void themes.refetch(); }}>Try again</ActionButton>
        </div>
      ) : !settings.data || !tips.data || !themes.data ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_300px]" aria-label="Loading"><div className="h-96 animate-pulse bg-gray-100" /><div className="h-96 animate-pulse bg-gray-100" /></div>
      ) : view === 'tips' ? <TipsView settings={settings.data} tips={tips.data} themes={themes.data} /> : <ThemesView themes={themes.data} />)}
    </>
  );
}

export default function AppTipsPage() {
  return (
    <AdminPage title="App Tips" subtitle="Your own cards on the customer app’s home page, their looks, and the texts of both apps." zoom={false}>
      <div className="sm:[zoom:0.75]"><Suspense><AppTips /></Suspense></div>
    </AdminPage>
  );
}
