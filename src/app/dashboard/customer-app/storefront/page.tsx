'use client';

import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Check, CreditCard, Eye, EyeOff, Image as ImageIcon, LayoutTemplate, Plus, Save, Search, Trash2, X } from 'lucide-react';
import Swal from 'sweetalert2';

import { useUploadFile } from '@/lib/hooks/useFiles';
import {
  apiErrorMessage, StoreActionType, StoreItem, StoreSection, StoreTab, StorefrontConfig,
  useSaveStorefrontConfig, useStoreThemes, useStorefrontConfig,
} from '@/lib/hooks/useStorefront';
import { THEME_PRESETS } from '@/lib/storefrontPresets';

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
  { id: 'all', label: 'All', icon: 'all', kind: 'all', themeId: 'classic', headline: 'Experts at your door', sections: [] },
  { id: 'clappro', label: 'ClapPro', icon: 'clappro', kind: 'brand', themeId: 'clappro', headline: 'Helpers by the hour', badge: 'NEW', sections: [] },
  { id: 'higlow', label: 'HiGlow', icon: 'higlow', kind: 'brand', themeId: 'higlow', headline: 'Salon at home', sections: [] },
];

const SECTION_TYPES: { type: string; label: string; items: boolean }[] = [
  { type: 'hero', label: 'Hero banner carousel', items: true },
  { type: 'promoChips', label: 'Trust chips', items: true },
  { type: 'offerTiles', label: 'Offer tiles (bento)', items: true },
  { type: 'spotlight', label: 'Spotlight card', items: true },
  { type: 'serviceRail', label: 'Service rail (panel)', items: false },
  { type: 'topPicks', label: 'Top picks', items: false },
  { type: 'recentlyViewed', label: 'Continue browsing', items: false },
  { type: 'featured', label: 'Featured cards', items: true },
  { type: 'categoryGrid', label: 'All categories grid', items: false },
  { type: 'stores', label: 'Stores in spotlight', items: true },
  { type: 'adCarousel', label: 'Ad carousel', items: true },
  { type: 'offers', label: 'Offers strip', items: true },
  { type: 'serviceGrid', label: 'Service grid (paged)', items: false },
  { type: 'footer', label: 'Footer', items: false },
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

type Draft = Pick<StorefrontConfig, 'tabs' | 'searchHints' | 'autoCategoryTabs' | 'checkout'> & { navBubble?: StoreItem | null };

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
  const save = useSaveStorefrontConfig();
  const [draft, setDraft] = useState<Draft>(() => draftFrom(config));
  const [hint, setHint] = useState('');
  const upload = useUploadFile('APP_STOREFRONT', config._id, { skipGlobalToast: true });

  const dirty = useMemo(() => JSON.stringify(clean({ ...draft })) !== JSON.stringify(clean(draftFrom(config))), [config, draft]);

  const tab = draft.tabs[tabIndex] ?? draft.tabs[0];

  function patch(next: Partial<Draft>) { setDraft((d) => ({ ...d, ...next })); }
  function patchTab(next: Partial<StoreTab>) { patch({ tabs: draft.tabs.map((t, i) => (i === tabIndex ? { ...t, ...next } : t)) }); }
  function patchSection(index: number, next: Partial<StoreSection>) { patchTab({ sections: tab.sections.map((s, i) => (i === index ? { ...s, ...next } : s)) }); }
  function moveSection(index: number, by: number) {
    const sections = [...tab.sections];
    const [moved] = sections.splice(index, 1);
    sections.splice(Math.max(0, Math.min(sections.length, index + by)), 0, moved);
    patchTab({ sections });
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
    const body = clean({
      version: config.version,
      tabs: draft.tabs,
      searchHints: draft.searchHints,
      autoCategoryTabs: draft.autoCategoryTabs,
      checkout: draft.checkout,
    });
    try {
      await save.mutateAsync({ ...body, navBubble: draft.navBubble ? clean(draft.navBubble) : null });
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
          <button type="button" onClick={handleSave} disabled={!dirty || save.isPending}
            className="flex items-center gap-2 bg-[#3e8914] px-6 py-3 text-sm font-bold uppercase tracking-wider text-white shadow-lg hover:bg-[#347311] disabled:opacity-40">
            {save.isPending ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" /> : <Save className="h-4 w-4" />}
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
              <div className="xl:col-span-2"><label className={LABEL}>Headline</label><input value={tab.headline ?? ''} maxLength={60} onChange={(e) => patchTab({ headline: e.target.value })} className={FIELD} /></div>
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

            <div className="mt-6 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-gray-900">Sections</h3>
                <p className="text-sm text-gray-500">{tab.sections.length ? 'The app shows exactly these sections, top to bottom.' : 'Using the app’s built-in sections. Add one to take over this tab’s page.'}</p>
              </div>
              <div className="flex gap-2">
                {tab.sections.length > 0 && <button type="button" onClick={() => patchTab({ sections: [] })} className="border-2 border-gray-300 px-3 py-2 text-sm font-semibold text-gray-700">Use built-in sections</button>}
                <select value="" onChange={(e) => { if (e.target.value) patchTab({ sections: [...tab.sections, { type: e.target.value, items: [] }] }); }} className="border-2 border-[#3e8914] px-3 py-2 text-sm font-semibold text-[#3e8914]">
                  <option value="">+ Add section</option>
                  {SECTION_TYPES.map((s) => <option key={s.type} value={s.type}>{s.label}</option>)}
                </select>
              </div>
            </div>

            <div className="mt-4 space-y-4">
              {tab.sections.map((section, si) => {
                const meta = SECTION_TYPES.find((s) => s.type === section.type);
                return (
                  <div key={si} className="border-2 border-gray-200">
                    <div className="flex flex-wrap items-center gap-3 border-b-2 border-gray-100 bg-gray-50 px-4 py-2">
                      <span className="text-sm font-bold text-[#233D4D]">{si + 1}. {meta?.label ?? section.type}</span>
                      <div className="ml-auto flex gap-1">
                        <button type="button" aria-label="Move up" disabled={si === 0} onClick={() => moveSection(si, -1)} className="p-1.5 disabled:opacity-30"><ArrowUp className="h-4 w-4" /></button>
                        <button type="button" aria-label="Move down" disabled={si === tab.sections.length - 1} onClick={() => moveSection(si, 1)} className="p-1.5 disabled:opacity-30"><ArrowDown className="h-4 w-4" /></button>
                        <button type="button" aria-label="Remove section" onClick={() => patchTab({ sections: tab.sections.filter((_, i) => i !== si) })} className="p-1.5 text-red-600"><Trash2 className="h-4 w-4" /></button>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-4">
                      <div><label className={LABEL}>Title</label><input value={section.title ?? ''} maxLength={80} onChange={(e) => patchSection(si, { title: e.target.value })} className={FIELD} /></div>
                      <div><label className={LABEL}>Subtitle</label><input value={section.subtitle ?? ''} maxLength={160} onChange={(e) => patchSection(si, { subtitle: e.target.value })} className={FIELD} /></div>
                      <div>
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
                    </div>
                    {meta?.items && (
                      <div className="px-4 pb-4">
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                          {(section.items ?? []).map((item, ii) => {
                            const action = ACTIONS.find((a) => a.type === (item.action?.type ?? 'none'));
                            return (
                              <div key={ii} className="flex gap-3 border-2 border-gray-100 p-3">
                                <label className="relative flex h-24 w-24 shrink-0 cursor-pointer items-center justify-center overflow-hidden border-2 border-dashed border-gray-300 bg-gray-50">
                                  {imageSrc(item.image)
                                    // eslint-disable-next-line @next/next/no-img-element
                                    ? <img src={imageSrc(item.image)} alt="" className="h-full w-full object-cover" />
                                    : <span className="flex flex-col items-center text-[10px] text-gray-400"><ImageIcon className="h-5 w-5" />{item.image ? 'App image' : 'Add image'}</span>}
                                  <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadImage(f, (url) => patchItem(si, ii, { image: url })); e.target.value = ''; }} />
                                </label>
                                <div className="grid flex-1 grid-cols-2 gap-2">
                                  <input value={item.eyebrow ?? ''} maxLength={40} placeholder="Small label" onChange={(e) => patchItem(si, ii, { eyebrow: e.target.value })} className={FIELD} />
                                  <input value={item.badge ?? ''} maxLength={30} placeholder="Badge ({price} = cheapest)" onChange={(e) => patchItem(si, ii, { badge: e.target.value })} className={FIELD} />
                                  <input value={item.title ?? ''} maxLength={80} placeholder="Title" onChange={(e) => patchItem(si, ii, { title: e.target.value })} className={`${FIELD} col-span-2`} />
                                  <input value={item.subtitle ?? ''} maxLength={160} placeholder="Subtitle" onChange={(e) => patchItem(si, ii, { subtitle: e.target.value })} className={FIELD} />
                                  <input value={item.cta ?? ''} maxLength={30} placeholder="Button text" onChange={(e) => patchItem(si, ii, { cta: e.target.value })} className={FIELD} />
                                  <select value={item.action?.type ?? 'none'} onChange={(e) => patchItem(si, ii, { action: { type: e.target.value as StoreActionType } })} className={FIELD}>
                                    {ACTIONS.map((a) => <option key={a.type} value={a.type}>{a.label}</option>)}
                                  </select>
                                  <input value={item.action?.value ?? ''} disabled={!action?.hint} placeholder={action?.hint ?? '—'} onChange={(e) => patchItem(si, ii, { action: { type: item.action?.type ?? 'none', value: e.target.value } })} className={`${FIELD} disabled:bg-gray-100`} />
                                </div>
                                <button type="button" aria-label="Remove item" onClick={() => patchSection(si, { items: (section.items ?? []).filter((_, i) => i !== ii) })} className="self-start p-1 text-red-600"><Trash2 className="h-4 w-4" /></button>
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
            {upload.isPending && <p className="mt-3 flex items-center gap-2 text-sm text-gray-500"><span className="h-3 w-3 animate-spin rounded-full border-2 border-gray-400 border-t-transparent" /> Uploading image…</p>}
            {dirty && <p className="mt-4 flex items-center gap-2 text-sm font-semibold text-amber-700"><Check className="h-4 w-4" /> You have unsaved changes.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
