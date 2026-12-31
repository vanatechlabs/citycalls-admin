'use client';

import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Check, Copy, CreditCard, Eye, EyeOff, Image as ImageIcon, LayoutTemplate, Plus, RotateCcw, Save, Search, Trash2, Wand2, X } from 'lucide-react';
import Swal from 'sweetalert2';

import { useUploadFile } from '@/lib/hooks/useFiles';
import {
  apiErrorMessage, AppCategory, StoreActionType, StoreItem, StoreSection, StoreTab, StorefrontConfig,
  useAppCategories, useSaveAppCategories, useSaveStorefrontConfig, useStoreThemes, useStorefrontConfig,
} from '@/lib/hooks/useStorefront';
import AppCategoryEditor from '@/components/customer-app/AppCategoryEditor';
import HomeTextEditor from '@/components/customer-app/HomeTextEditor';
import { BUILT_IN_HEADLINE, builtInHomeText, CategoryLayout, DEFAULT_CATEGORY_LAYOUT, HomeText, homeTextProblem } from '@/lib/storefrontHomeText';
import { useAppTexts } from '@/lib/hooks/useAppContent';
import { brandLooks } from '@/lib/storefrontBrands';
import { presetFor, THEME_PRESETS } from '@/lib/storefrontPresets';
import { BANNER_SOURCES, builtInSections } from '@/lib/storefrontDefaults';
import ThemePhonePreview from '../themes/ThemePhonePreview';
import { ICON_OPTIONS, ItemField, SectionGallery, SectionSetting, SectionThumb, sectionKind } from './SectionGallery';

const Toast = Swal.mixin({ toast: true, position: 'top-end', showConfirmButton: false, timer: 3500, timerProgressBar: true, background: '#1e2433', color: '#e2e8f0' });
function showToast(icon: 'success' | 'error' | 'warning', title: string) {
  void Toast.fire({ icon, title, iconColor: icon === 'success' ? '#4ade80' : icon === 'error' ? '#f87171' : '#facc15' });
}

const FIELD = 'w-full px-3 py-2 border-2 border-gray-300 focus:outline-none focus:border-[#3e8914] transition-colors text-sm shadow-sm';
const LABEL = 'block text-xs font-medium text-gray-700 mb-1';
const CARD = 'border-2 border-gray-200 bg-white shadow-lg';
const API_ORIGIN = (process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:4000/api/v1').replace(/\/api\/v1\/?$/, '');
const imageSrc = (url?: string) => (!url ? '' : /^https?:\/\//.test(url) ? url : url.startsWith('/') ? `${API_ORIGIN}${url}` : '');

// The app's built-in tabs (customer-mobile store_defaults.dart). Saved tabs
// override these field by field; empty sections keep the app's own sections.
const BUILT_IN_TABS: StoreTab[] = [
  { id: 'all', label: 'All', icon: 'all', kind: 'all', themeId: 'classic', headline: BUILT_IN_HEADLINE, sections: [] },
  { id: 'clappro', label: 'ClapPro', icon: 'clappro', kind: 'brand', themeId: 'clappro', headline: 'Helpers by the hour', badge: 'NEW', sections: [] },
  { id: 'higlow', label: 'HiGlow', icon: 'higlow', kind: 'brand', themeId: 'higlow', headline: 'Salon at home', sections: [] },
];

const ACTIONS: { type: StoreActionType; label: string; hint?: string }[] = [
  { type: 'none', label: 'Nothing' },
  { type: 'category', label: 'Open category', hint: 'Keywords, e.g. ac,air condition' },
  { type: 'tab', label: 'Switch tab', hint: 'Tab id, e.g. clappro' },
  { type: 'service', label: 'Open service', hint: 'Service id' },
  { type: 'search', label: 'Search', hint: 'Search text' },
  { type: 'browse', label: 'All categories' },
  { type: 'bookings', label: 'My bookings' },
  { type: 'support', label: 'Help & support' },
  { type: 'url', label: 'Web link', hint: 'https://…' },
];

type Draft = Pick<StorefrontConfig, 'tabs' | 'searchHints' | 'autoCategoryTabs' | 'checkout'> & {
  navBubble?: StoreItem | null;
  /** null = the app's own line. */
  homeText: HomeText | null;
  categoryLayout: CategoryLayout;
  allTabCategories: boolean;
};

function mergeTabs(saved: StoreTab[]): StoreTab[] {
  const byId = new Map(saved.map((tab) => [tab.id, tab]));
  const merged = BUILT_IN_TABS.map((tab) => ({ ...tab, ...(byId.get(tab.id) ?? {}) }));
  return [...merged, ...saved.filter((tab) => !BUILT_IN_TABS.some((builtIn) => builtIn.id === tab.id))];
}

function clean<T extends object>(value: T): T {
  // Drop empty strings so the app falls back to its defaults.
  return JSON.parse(JSON.stringify(value, (_key, v) => (v === '' ? undefined : v)));
}

function draftFrom(config: StorefrontConfig): Draft {
  return {
    tabs: mergeTabs(config.tabs ?? []),
    searchHints: config.searchHints ?? [],
    autoCategoryTabs: config.autoCategoryTabs ?? true,
    checkout: config.checkout ?? { onlinePayment: true, payAfterService: true },
    navBubble: config.navBubble ?? null,
    homeText: config.homeText ?? null,
    categoryLayout: config.categoryLayout ?? DEFAULT_CATEGORY_LAYOUT,
    allTabCategories: config.allTabCategories ?? true,
  };
}

export default function CustomerAppStorefrontPage() {
  const { data: config, isLoading, isError, refetch } = useStorefrontConfig();
  const [tabIndex, setTabIndex] = useState(0);
  if (isLoading || !config) {
    return <div className="p-10 text-center text-gray-500">{isError ? 'Could not load the storefront.' : 'Loading storefront…'}</div>;
  }
  // A new version (saved here or elsewhere) starts a fresh draft.
  return <StorefrontEditor key={config.version} config={config} tabIndex={tabIndex} setTabIndex={setTabIndex} onStale={() => void refetch()} />;
}

function StorefrontEditor({ config, tabIndex, setTabIndex, onStale }: { config: StorefrontConfig; tabIndex: number; setTabIndex: (i: number) => void; onStale: () => void }) {
  const { data: themes } = useStoreThemes();
  const { data: texts } = useAppTexts('customer');
  const brands = useMemo(() => brandLooks(themes, texts), [themes, texts]);
  const save = useSaveStorefrontConfig();
  const [draft, setDraft] = useState<Draft>(() => draftFrom(config));
  const [hint, setHint] = useState('');
  const [galleryOpen, setGalleryOpen] = useState(false);
  const upload = useUploadFile('APP_STOREFRONT', config._id, { skipGlobalToast: true });

  const { data: savedCategories, isError: categoriesFailed } = useAppCategories();
  const saveCategories = useSaveAppCategories();
  // null until something is changed, so a category added in Masters meanwhile still shows up.
  const [categoryDraft, setCategoryDraft] = useState<AppCategory[] | null>(null);
  const categories = categoryDraft ?? savedCategories ?? [];
  const [previewKey, setPreviewKey] = useState('');

  const configDirty = useMemo(() => JSON.stringify(clean({ ...draft })) !== JSON.stringify(clean(draftFrom(config))), [config, draft]);
  const dirty = configDirty || categoryDraft !== null;
  const saving = save.isPending || saveCategories.isPending;

  const tab = draft.tabs[tabIndex] ?? draft.tabs[0];

  // Every look customers will see the home page in: the everyday one and the festivals to come.
  const looks = useMemo(() => {
    const list = (themes ?? []).filter((theme) => theme.isDefault || (theme.startsAt && (theme.status === 'live' || theme.status === 'scheduled')));
    const everyday = list.some((theme) => theme.isDefault) ? [] : [{ key: '', name: 'the everyday look', base: 'classic' as string, header: [] as string[], colors: {}, eyebrow: undefined, effects: [], items: undefined, graphics: undefined, endsAt: undefined, status: 'live' as const, isDefault: true, priority: 0 }];
    return [...everyday, ...list].map((theme) => {
      const preset = presetFor(theme.base);
      return { ...theme, header: theme.header?.length ? theme.header : preset.header, colors: { ...preset.colors, ...theme.colors } };
    });
  }, [themes]);
  const showingNow = [...looks].sort((a, b) => b.priority - a.priority).find((look) => look.status === 'live' && !look.isDefault) ?? looks.find((look) => look.isDefault) ?? looks[0];
  const previewLook = looks.find((look) => look.key === previewKey) ?? showingNow;
  const homeText = draft.homeText ?? builtInHomeText(draft.tabs.find((t) => t.id === 'all')?.headline || BUILT_IN_HEADLINE);

  function resetHomeText() {
    // The All tab may still carry a headline from before; clear it too.
    patch({ homeText: null, tabs: draft.tabs.map((t) => (t.id === 'all' ? { ...t, headline: BUILT_IN_HEADLINE } : t)) });
  }

  function patch(next: Partial<Draft>) { setDraft((d) => ({ ...d, ...next })); }
  function patchTab(next: Partial<StoreTab>) { patch({ tabs: draft.tabs.map((t, i) => (i === tabIndex ? { ...t, ...next } : t)) }); }
  function patchSection(index: number, next: Partial<StoreSection>) { patchTab({ sections: tab.sections.map((s, i) => (i === index ? { ...s, ...next } : s)) }); }
  function moveSection(index: number, by: number) {
    const sections = [...tab.sections];
    const [moved] = sections.splice(index, 1);
    sections.splice(Math.max(0, Math.min(sections.length, index + by)), 0, moved);
    patchTab({ sections });
  }
  function patchProp(index: number, key: string, value: string | number | boolean | undefined) {
    const props = { ...(tab.sections[index].props ?? {}) };
    if (value === undefined || value === '') delete props[key];
    else props[key] = value;
    patchSection(index, { props: Object.keys(props).length ? props : undefined });
  }
  function duplicateSection(index: number) {
    if (tab.sections.length >= 30) { showToast('warning', 'A tab can have up to 30 sections'); return; }
    const sections = [...tab.sections];
    sections.splice(index + 1, 0, JSON.parse(JSON.stringify(tab.sections[index])) as StoreSection);
    patchTab({ sections });
  }
  function addSection(type: string) {
    setGalleryOpen(false);
    if (tab.sections.length >= 30) { showToast('warning', 'A tab can have up to 30 sections'); return; }
    const kind = sectionKind(type);
    const items = kind?.items ? Array.from({ length: kind.items.suggested }, () => ({ action: { type: 'none' as StoreActionType } })) : undefined;
    patchTab({ sections: [...tab.sections, { type, items }] });
    showToast('success', `${kind?.label ?? 'Section'} added at the bottom`);
  }
  function startFromApp() {
    patchTab({ sections: builtInSections(tab.id, tab.keywords?.join(', ')) });
    showToast('success', 'Copied the app’s current page — change anything, then save');
  }
  async function resetToBuiltIn() {
    const result = await Swal.fire({
      title: 'Go back to the built-in page?', text: 'Your sections for this tab are removed when you save; the app shows its own page again.', icon: 'warning',
      showCancelButton: true, confirmButtonText: 'Yes, reset', confirmButtonColor: '#dc2626', cancelButtonColor: '#6b7280',
    });
    if (result.isConfirmed) patchTab({ sections: [] });
  }
  function patchItem(sectionIndex: number, itemIndex: number, next: Partial<StoreItem>) {
    const section = tab.sections[sectionIndex];
    patchSection(sectionIndex, { items: (section.items ?? []).map((item, i) => (i === itemIndex ? { ...item, ...next } : item)) });
  }

  async function uploadImage(file: File, apply: (url: string) => void) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) {
      showToast('error', 'Choose a JPG, PNG or WebP image up to 10 MB');
      return;
    }
    try {
      const uploaded = await upload.upload(file, 'APP_STOREFRONT_IMAGE', config._id);
      apply(uploaded.url);
    } catch {
      showToast('error', 'Image upload failed');
    }
  }

  async function handleSave() {
    const problem = draft.homeText && homeTextProblem(draft.homeText);
    if (problem) { showToast('warning', problem); return; }
    const unfinished = categoryDraft?.find((row) => row.action && ACTIONS.find((a) => a.type === row.action?.type)?.hint && !row.action.value?.trim());
    if (unfinished) { showToast('warning', `${unfinished.label}: say what a tap should open`); return; }
    if (categoryDraft) {
      try {
        await saveCategories.mutateAsync(categoryDraft.map(({ id, visible, icon, layout, action }) => ({ id, visible, icon, layout, action })));
        setCategoryDraft(null);
        if (!configDirty) { showToast('success', 'Categories saved — phones update within a minute'); return; }
      } catch (error) {
        showToast('error', apiErrorMessage(error, 'Could not save the categories'));
        return;
      }
    }
    const body = clean({
      version: config.version,
      tabs: draft.tabs,
      searchHints: draft.searchHints,
      autoCategoryTabs: draft.autoCategoryTabs,
      checkout: draft.checkout,
      categoryLayout: draft.categoryLayout,
      allTabCategories: draft.allTabCategories,
    });
    try {
      await save.mutateAsync({ ...body, navBubble: draft.navBubble ? clean(draft.navBubble) : null, homeText: draft.homeText && clean(draft.homeText) });
      showToast('success', 'Storefront saved — phones update within a minute');
    } catch (error) {
      const message = apiErrorMessage(error, 'Could not save the storefront');
      showToast('error', message);
      if (message.includes('Reload')) onStale();
    }
  }

  return (
    <div className="min-h-[calc(100vh-100px)] w-[calc(100%+12px)] -mt-3 -ml-3 bg-white">
      <div className="flex min-h-full flex-col p-6" style={{ zoom: 0.75 }}>
        <div className="sticky top-0 z-20 mb-5 flex flex-wrap items-end justify-between gap-4 border-b-2 border-black bg-white pb-3 pt-1">
          <div>
            <h1 className="text-2xl font-bold text-[#3e8914] uppercase tracking-wide">App Storefront</h1>
            <p className="text-base text-gray-600 mt-1">Tabs, sections, search and payment options of the customer app. Customers cannot change any of this.</p>
          </div>
          <button type="button" onClick={handleSave} disabled={!dirty || saving}
            className="flex items-center gap-2 bg-[#3e8914] px-6 py-3 text-sm font-bold uppercase tracking-wider text-white shadow-lg hover:bg-[#347311] disabled:opacity-40">
            {saving ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" /> : <Save className="h-4 w-4" />}
            {dirty ? 'Save changes' : 'Saved'}
          </button>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mb-6">
          {/* PAYMENTS */}
          <div className={`${CARD} p-5`}>
            <div className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-[#233D4D]"><CreditCard className="h-4 w-4" /> Fixed-price payments</div>
            <p className="mb-3 text-sm text-gray-500">Pest control, beauty & salon and ClapPro have fixed prices. Appliance repairs are always paid after the visit (service charge + parts).</p>
            {([['onlinePayment', 'Pay online with Razorpay while booking'], ['payAfterService', 'Allow pay after service']] as const).map(([key, label]) => (
              <label key={key} className="mb-2 flex items-center gap-3 text-sm font-medium text-gray-800">
                <input type="checkbox" checked={draft.checkout[key]} onChange={(e) => {
                  const checkout = { ...draft.checkout, [key]: e.target.checked };
                  if (!checkout.onlinePayment && !checkout.payAfterService) { showToast('warning', 'Keep at least one way to pay'); return; }
                  patch({ checkout });
                }} className="h-4 w-4 accent-[#3e8914]" />
                {label}
              </label>
            ))}
          </div>

          {/* SEARCH */}
          <div className={`${CARD} p-5`}>
            <div className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-[#233D4D]"><Search className="h-4 w-4" /> Search bar hints</div>
            <div className="mb-3 flex flex-wrap gap-2">
              {draft.searchHints.map((h, i) => (
                <span key={`${h}-${i}`} className="flex items-center gap-1 border-2 border-gray-200 bg-gray-50 px-2 py-1 text-sm">
                  {h}
                  <button type="button" aria-label={`Remove ${h}`} onClick={() => patch({ searchHints: draft.searchHints.filter((_, j) => j !== i) })}><X className="h-3.5 w-3.5 text-gray-500" /></button>
                </span>
              ))}
              {!draft.searchHints.length && <span className="text-sm text-gray-400">Using the app&apos;s built-in hints.</span>}
            </div>
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const value = hint.trim(); if (value && draft.searchHints.length < 20) { patch({ searchHints: [...draft.searchHints, value] }); setHint(''); } }}>
              <input value={hint} maxLength={60} onChange={(e) => setHint(e.target.value)} placeholder='e.g., "AC repair"' className={FIELD} />
              <button type="submit" className="bg-[#233D4D] px-3 text-white"><Plus className="h-4 w-4" /></button>
            </form>
          </div>

          {/* TABS SETTINGS */}
          <div className={`${CARD} p-5`}>
            <div className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-[#233D4D]"><LayoutTemplate className="h-4 w-4" /> Tabs</div>
            <label className="mb-3 flex items-center gap-3 text-sm font-medium text-gray-800">
              <input type="checkbox" checked={draft.autoCategoryTabs} onChange={(e) => patch({ autoCategoryTabs: e.target.checked })} className="h-4 w-4 accent-[#3e8914]" />
              Add a tab for every service category (AC, Cleaning…)
            </label>
            <div className="text-xs font-medium text-gray-700 mb-1">Floating help button</div>
            <div className="grid grid-cols-2 gap-2">
              <input value={draft.navBubble?.title ?? ''} maxLength={20} placeholder="Help" onChange={(e) => patch({ navBubble: { ...(draft.navBubble ?? { action: { type: 'support' } }), title: e.target.value } })} className={FIELD} />
              <select value={draft.navBubble?.action?.type ?? 'support'} onChange={(e) => patch({ navBubble: { ...(draft.navBubble ?? {}), action: { type: e.target.value as StoreActionType } } })} className={FIELD}>
                {ACTIONS.filter((a) => ['support', 'bookings', 'browse', 'search'].includes(a.type)).map((a) => <option key={a.type} value={a.type}>{a.label}</option>)}
              </select>
            </div>
          </div>
        </div>

        {/* HOME TEXT + CATEGORIES */}
        <div className="mb-6 grid grid-cols-1 gap-6 xl:grid-cols-[1fr_320px]">
          <div className="space-y-6">
            <div className={`${CARD} p-5`}>
              <HomeTextEditor value={homeText} saved={draft.homeText !== null} themes={looks.map(({ name, header, colors }) => ({ name, header, onHeader: colors.onHeader }))}
                onChange={(next) => patch({ homeText: next })} onReset={resetHomeText} />
            </div>
            <div className={`${CARD} p-5`}>
              {categoriesFailed
                ? <p className="text-sm text-red-600">Could not load the categories. Reload the page to try again.</p>
                : (
                  <AppCategoryEditor rows={categories} onChange={(update) => setCategoryDraft((current) => update(current ?? savedCategories ?? []))}
                    layout={draft.categoryLayout} onLayout={(categoryLayout) => patch({ categoryLayout })}
                    onAllTab={draft.allTabCategories} onAllTabChange={(allTabCategories) => patch({ allTabCategories })}
                    actions={ACTIONS} icons={ICON_OPTIONS} onError={(message) => showToast('error', message)} />
                )}
            </div>
          </div>
          <div className={`${CARD} h-fit bg-[#f8fafc] p-4 xl:sticky xl:top-24`}>
            <label className="mb-3 block text-center text-xs font-bold uppercase tracking-wider text-gray-500">Live preview
              <select value={previewLook.key} onChange={(e) => setPreviewKey(e.target.value)} className="mt-2 block w-full border-2 border-gray-300 px-2 py-1 text-sm font-medium normal-case tracking-normal text-gray-800">
                {looks.map((look) => <option key={look.key} value={look.key}>{look.isDefault ? 'Everyday theme' : look.name}{look === showingNow ? ' (now)' : ''}</option>)}
              </select>
            </label>
            <ThemePhonePreview header={previewLook.header} colors={previewLook.colors} eyebrow={previewLook.eyebrow} effects={previewLook.effects} items={previewLook.items} base={previewLook.base} graphics={previewLook.graphics} endsAt={previewLook.endsAt}
              homeText={homeText} categories={categories.filter((row) => row.active && row.visible && row.services > 0)} categoryLayout={draft.categoryLayout} brands={brands} categoriesFirst={draft.allTabCategories} />
            <p className="mt-3 text-center text-[11px] text-gray-500">{draft.allTabCategories ? 'The categories stand below the banner.' : 'Scroll inside the phone to see the categories.'}</p>
          </div>
        </div>

        {/* TAB EDITOR */}
        <div className={CARD}>
          <div className="flex flex-wrap gap-1 bg-[#233D4D] px-4 pt-3">
            {draft.tabs.map((t, i) => (
              <button key={t.id} type="button" onClick={() => setTabIndex(i)}
                className={`flex items-center gap-2 px-4 py-2.5 text-sm font-bold ${i === tabIndex ? 'bg-white text-[#233D4D]' : 'text-white/80 hover:text-white'}`}>
                {t.hidden && <EyeOff className="h-3.5 w-3.5" />} {t.label || t.id}
              </button>
            ))}
          </div>
          <div className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-6 gap-4">
              <div><label className={LABEL}>Tab label</label><input value={tab.label} maxLength={24} onChange={(e) => patchTab({ label: e.target.value })} className={FIELD} /></div>
              {tab.id === 'all'
                ? <div className="xl:col-span-2"><span className={LABEL}>Headline</span><p className="py-2 text-sm text-gray-500">“{homeText.headline.text}” — change it in Home text above.</p></div>
                : <div className="xl:col-span-2"><label className={LABEL}>Headline</label><input value={tab.headline ?? ''} maxLength={60} onChange={(e) => patchTab({ headline: e.target.value })} className={FIELD} /></div>}
              <div><label className={LABEL}>Badge</label><input value={tab.badge ?? ''} maxLength={12} placeholder="NEW" onChange={(e) => patchTab({ badge: e.target.value })} className={FIELD} /></div>
              <div>
                <label className={LABEL}>Look</label>
                <select value={tab.themeId ?? ''} onChange={(e) => patchTab({ themeId: e.target.value || undefined })} className={FIELD}>
                  <option value="">{tab.id === 'all' ? 'Everyday theme' : 'Built-in'}</option>
                  {(themes ?? []).filter((t) => !t.startsAt).map((t) => <option key={t.key} value={t.key}>{t.name}</option>)}
                  {['classic', 'clappro', 'higlow'].map((id) => <option key={id} value={id}>Built-in: {id}</option>)}
                </select>
              </div>
            </div>
            {tab.id !== 'all' && (
              <button type="button" onClick={() => patchTab({ hidden: !tab.hidden })} className="mt-3 flex items-center gap-2 text-sm font-semibold text-gray-700">
                {tab.hidden ? <><Eye className="h-4 w-4" /> Show this tab in the app</> : <><EyeOff className="h-4 w-4" /> Hide this tab</>}
              </button>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-gray-900">Sections</h3>
                <p className="text-sm text-gray-500">{tab.sections.length ? `${tab.sections.length} sections — the app shows exactly these, top to bottom.` : 'Using the app’s built-in page for this tab.'}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {tab.sections.length > 0 && (
                  <button type="button" onClick={resetToBuiltIn} className="flex items-center gap-2 border-2 border-gray-300 px-3 py-2 text-sm font-semibold text-gray-700 hover:border-gray-400">
                    <RotateCcw className="h-4 w-4" /> Reset to built-in page
                  </button>
                )}
                <button type="button" onClick={() => setGalleryOpen(true)} className="flex items-center gap-2 border-2 border-[#3e8914] px-3 py-2 text-sm font-semibold text-[#3e8914] hover:bg-[#f0fdf4]">
                  <Plus className="h-4 w-4" /> Add section
                </button>
              </div>
            </div>

            {tab.sections.length === 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-4 border-2 border-dashed border-[#3e8914]/40 bg-[#f0fdf4] p-5">
                <Wand2 className="h-8 w-8 shrink-0 text-[#3e8914]" />
                <div className="min-w-60 flex-1">
                  <div className="text-base font-bold text-gray-900">Make your own design for “{tab.label || tab.id}”</div>
                  <p className="text-sm text-gray-600">Start from what customers see today and change it — swap photos and text, reorder blocks, add offers or festival cards. Or add blocks one by one from the gallery.</p>
                </div>
                <button type="button" onClick={startFromApp} className="flex items-center gap-2 bg-[#3e8914] px-4 py-2.5 text-sm font-bold uppercase tracking-wider text-white hover:bg-[#347311]">
                  <Copy className="h-4 w-4" /> Start from the app’s current page
                </button>
              </div>
            )}

            <div className="mt-4 space-y-4">
              {tab.sections.map((section, si) => {
                const kind = sectionKind(section.type);
                const fields = kind?.items?.fields ?? [];
                const has = (field: ItemField) => fields.includes(field);
                const setting = (name: SectionSetting) => Boolean(kind?.settings?.includes(name));
                const props = section.props ?? {};
                return (
                  <div key={si} className="border-2 border-gray-200">
                    <div className="flex flex-wrap items-center gap-3 border-b-2 border-gray-100 bg-gray-50 px-4 py-2">
                      <SectionThumb type={section.type} className="h-12! w-18!" />
                      <div className="min-w-50 flex-1">
                        <div className="text-sm font-bold text-[#233D4D]">{si + 1}. {kind?.label ?? section.type}{section.onlyThemes?.length ? <span className="ml-2 rounded bg-pink-50 px-1.5 py-0.5 text-[11px] font-semibold text-pink-700">festival only</span> : null}</div>
                        <div className="text-xs text-gray-500">{kind?.description}</div>
                      </div>
                      <div className="flex gap-1">
                        <button type="button" aria-label="Move up" title="Move up" disabled={si === 0} onClick={() => moveSection(si, -1)} className="p-1.5 disabled:opacity-30"><ArrowUp className="h-4 w-4" /></button>
                        <button type="button" aria-label="Move down" title="Move down" disabled={si === tab.sections.length - 1} onClick={() => moveSection(si, 1)} className="p-1.5 disabled:opacity-30"><ArrowDown className="h-4 w-4" /></button>
                        <button type="button" aria-label="Duplicate section" title="Duplicate" onClick={() => duplicateSection(si)} className="p-1.5 text-blue-600"><Copy className="h-4 w-4" /></button>
                        <button type="button" aria-label="Remove section" title="Remove" onClick={() => patchTab({ sections: tab.sections.filter((_, i) => i !== si) })} className="p-1.5 text-red-600"><Trash2 className="h-4 w-4" /></button>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-4">
                      {kind?.hasTitle !== false && (
                        <>
                          <div><label className={LABEL}>Title</label><input value={section.title ?? ''} maxLength={80} onChange={(e) => patchSection(si, { title: e.target.value })} className={FIELD} /></div>
                          <div><label className={LABEL}>Subtitle</label><input value={section.subtitle ?? ''} maxLength={160} onChange={(e) => patchSection(si, { subtitle: e.target.value })} className={FIELD} /></div>
                        </>
                      )}
                      <div className={kind?.hasTitle === false ? 'md:col-span-3' : ''}>
                        <label className={LABEL}>Show only during</label>
                        <select multiple value={section.onlyThemes ?? []} onChange={(e) => patchSection(si, { onlyThemes: Array.from(e.target.selectedOptions).map((o) => o.value) })} className={`${FIELD} h-24`}>
                          {/* A festival base matches every theme built on it, every year (diwali → diwali-2027, diwali-2028…). */}
                          <optgroup label="Every year">
                            {THEME_PRESETS.filter((preset) => preset.festive).map((preset) => <option key={preset.base} value={preset.base}>{preset.name} (every year)</option>)}
                          </optgroup>
                          {(themes ?? []).some((t) => t.startsAt) && (
                            <optgroup label="Only this scheduled theme">
                              {(themes ?? []).filter((t) => t.startsAt).map((t) => <option key={t.key} value={t.key}>{t.name}</option>)}
                            </optgroup>
                          )}
                        </select>
                        <p className="mt-1 text-[11px] text-gray-400">Ctrl/⌘-click to pick several. Empty = always.</p>
                      </div>
                      {section.themedTitles && Object.keys(section.themedTitles).length > 0 && (
                        <p className="md:col-span-3 text-xs text-gray-500">Festival titles kept: {Object.entries(section.themedTitles).map(([key, title]) => `${key} → “${title}”`).join(' · ')}</p>
                      )}
                    </div>

                    {kind?.settings?.length ? (
                      <div className="grid grid-cols-1 gap-3 px-4 pb-4 md:grid-cols-4">
                        {setting('bannerPath') && (
                          <div className="md:col-span-2">
                            <label className={LABEL}>Banner photos from</label>
                            <select value={String(props.bannerPath ?? '')} onChange={(e) => patchProp(si, 'bannerPath', e.target.value)} className={FIELD}>
                              {BANNER_SOURCES.map((source) => <option key={source.value} value={source.value}>{source.label}</option>)}
                            </select>
                          </div>
                        )}
                        {setting('keywords') && (
                          <div className="md:col-span-2">
                            <label className={LABEL}>Services matching <span className="text-gray-400">(category / name words, comma-separated)</span></label>
                            <input value={String(props.keywords ?? '')} maxLength={300} placeholder="e.g., ac, air condition — empty = all" onChange={(e) => patchProp(si, 'keywords', e.target.value)} className={FIELD} />
                          </div>
                        )}
                        {setting('badge') && (
                          <div><label className={LABEL}>Card badge</label><input value={String(props.badge ?? '')} maxLength={20} placeholder="Popular" onChange={(e) => patchProp(si, 'badge', e.target.value)} className={FIELD} /></div>
                        )}
                        {setting('limit') && (
                          <div><label className={LABEL}>How many</label><input type="number" min={1} max={24} value={props.limit === undefined ? '' : Number(props.limit)} placeholder="Auto" onChange={(e) => patchProp(si, 'limit', e.target.value ? Math.max(1, Math.min(24, Number(e.target.value))) : undefined)} className={FIELD} /></div>
                        )}
                        {setting('brand') && (
                          <div>
                            <label className={LABEL}>Sign-off</label>
                            <select value={String(props.brand ?? '')} onChange={(e) => patchProp(si, 'brand', e.target.value)} className={FIELD}>
                              <option value="">CityCalls</option><option value="clappro">ClapPro</option><option value="higlow">HiGlow</option>
                            </select>
                          </div>
                        )}
                        {setting('panel') && (
                          <label className="flex items-center gap-2 self-end pb-2 text-sm font-medium text-gray-800">
                            <input type="checkbox" checked={Boolean(props.panel)} onChange={(e) => patchProp(si, 'panel', e.target.checked || undefined)} className="h-4 w-4 accent-[#3e8914]" />
                            Framed panel (festive frame during festivals)
                          </label>
                        )}
                      </div>
                    ) : null}

                    {kind?.items && (
                      <div className="px-4 pb-4">
                        <p className="mb-2 text-xs text-gray-500">{kind.items.hint}</p>
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                          {(section.items ?? []).map((item, ii) => {
                            const action = ACTIONS.find((a) => a.type === (item.action?.type ?? 'none'));
                            return (
                              <div key={ii} className="flex gap-3 border-2 border-gray-100 p-3">
                                {has('image') && (
                                  <label className="relative flex h-24 w-24 shrink-0 cursor-pointer items-center justify-center overflow-hidden border-2 border-dashed border-gray-300 bg-gray-50">
                                    {imageSrc(item.image)
                                      // eslint-disable-next-line @next/next/no-img-element
                                      ? <img src={imageSrc(item.image)} alt="" className="h-full w-full object-cover" />
                                      : <span className="flex flex-col items-center text-[10px] text-gray-400"><ImageIcon className="h-5 w-5" />{item.image ? 'App image' : 'Add image'}</span>}
                                    <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadImage(f, (url) => patchItem(si, ii, { image: url })); e.target.value = ''; }} />
                                  </label>
                                )}
                                <div className="grid flex-1 grid-cols-2 gap-2">
                                  {has('eyebrow') && <input value={item.eyebrow ?? ''} maxLength={40} placeholder="Small label" onChange={(e) => patchItem(si, ii, { eyebrow: e.target.value })} className={FIELD} />}
                                  {has('badge') && <input value={item.badge ?? ''} maxLength={30} placeholder="Badge ({price} = cheapest)" onChange={(e) => patchItem(si, ii, { badge: e.target.value })} className={FIELD} />}
                                  {has('title') && <input value={item.title ?? ''} maxLength={80} placeholder="Title" onChange={(e) => patchItem(si, ii, { title: e.target.value })} className={`${FIELD} col-span-2`} />}
                                  {has('subtitle') && <input value={item.subtitle ?? ''} maxLength={160} placeholder="Subtitle" onChange={(e) => patchItem(si, ii, { subtitle: e.target.value })} className={FIELD} />}
                                  {has('cta') && <input value={item.cta ?? ''} maxLength={30} placeholder="Button text" onChange={(e) => patchItem(si, ii, { cta: e.target.value })} className={FIELD} />}
                                  {has('icon') && (
                                    <select value={item.icon ?? ''} onChange={(e) => patchItem(si, ii, { icon: e.target.value })} className={FIELD} aria-label="Icon">
                                      <option value="">No icon</option>
                                      {ICON_OPTIONS.map((icon) => <option key={icon} value={icon}>Icon: {icon}</option>)}
                                    </select>
                                  )}
                                  {has('color') && (
                                    <label className="flex items-center gap-2 border-2 border-gray-300 px-2 text-xs text-gray-600">
                                      <input type="color" value={(item.color ?? '#16A34A').slice(0, 7)} onChange={(e) => patchItem(si, ii, { color: e.target.value.toUpperCase() })} className="h-7 w-9 cursor-pointer border-0 bg-transparent p-0" />
                                      {item.color ? item.color.toUpperCase() : 'Card colour'}
                                      {item.color && <button type="button" onClick={() => patchItem(si, ii, { color: undefined })} className="ml-auto text-gray-400 hover:text-gray-700" aria-label="Clear colour"><X className="h-3.5 w-3.5" /></button>}
                                    </label>
                                  )}
                                  <select value={item.action?.type ?? 'none'} onChange={(e) => patchItem(si, ii, { action: { type: e.target.value as StoreActionType } })} className={FIELD} aria-label="On tap">
                                    {ACTIONS.map((a) => <option key={a.type} value={a.type}>On tap: {a.label}</option>)}
                                  </select>
                                  <input value={item.action?.value ?? ''} disabled={!action?.hint} placeholder={action?.hint ?? '—'} onChange={(e) => patchItem(si, ii, { action: { type: item.action?.type ?? 'none', value: e.target.value } })} className={`${FIELD} disabled:bg-gray-100`} />
                                </div>
                                <div className="flex flex-col gap-1 self-start">
                                  <button type="button" aria-label="Copy card" title="Copy card" disabled={(section.items?.length ?? 0) >= 24} onClick={() => { const items = [...(section.items ?? [])]; items.splice(ii + 1, 0, { ...item }); patchSection(si, { items }); }} className="p-1 text-blue-600 disabled:opacity-30"><Copy className="h-4 w-4" /></button>
                                  <button type="button" aria-label="Remove card" title="Remove card" onClick={() => patchSection(si, { items: (section.items ?? []).filter((_, i) => i !== ii) })} className="p-1 text-red-600"><Trash2 className="h-4 w-4" /></button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                        {(section.items?.length ?? 0) < 24 && (
                          <button type="button" onClick={() => patchSection(si, { items: [...(section.items ?? []), { action: { type: 'none' } }] })} className="mt-3 flex items-center gap-1 text-sm font-semibold text-[#3e8914]"><Plus className="h-4 w-4" /> Add card</button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            {tab.sections.length > 0 && (
              <button type="button" onClick={() => setGalleryOpen(true)} className="mt-4 flex w-full items-center justify-center gap-2 border-2 border-dashed border-gray-300 py-3 text-sm font-semibold text-gray-600 hover:border-[#3e8914] hover:text-[#3e8914]">
                <Plus className="h-4 w-4" /> Add another section
              </button>
            )}
            {upload.isPending && <p className="mt-3 flex items-center gap-2 text-sm text-gray-500"><span className="h-3 w-3 animate-spin rounded-full border-2 border-gray-400 border-t-transparent" /> Uploading image…</p>}
            {dirty && <p className="mt-4 flex items-center gap-2 text-sm font-semibold text-amber-700"><Check className="h-4 w-4" /> You have unsaved changes.</p>}
          </div>
        </div>
      </div>
      {galleryOpen && <SectionGallery onPick={addSection} onClose={() => setGalleryOpen(false)} />}
    </div>
  );
}
