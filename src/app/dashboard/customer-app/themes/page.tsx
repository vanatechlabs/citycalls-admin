'use client';

import { useMemo, useRef, useState } from 'react';
import { CalendarClock, CalendarHeart, Check, Copy, Edit, Moon, Palette, Plus, Power, Sparkles, Star, Trash2, TriangleAlert, X } from 'lucide-react';
import { isAxiosError } from 'axios';
import Swal from 'sweetalert2';

import {
  apiErrorMessage, STORE_EFFECTS, StoreEffect, StoreThemeDoc, StoreThemeInput, THEME_COLOR_KEYS, ThemeColors, ThemeItem,
  useDeleteStoreTheme, useSaveStoreTheme, useStorefrontConfig, useStoreThemes,
} from '@/lib/hooks/useStorefront';
import { scheduleInputIndia, scheduleIsoIndia } from '@/lib/campaignForm';
import { hardToReadOn } from '@/lib/storefrontHomeText';
import { sharedDays, winsOver } from '@/lib/storefrontSchedule';
import { useHomePreview } from '@/lib/hooks/useHomePreview';
import { useIsSuperAdmin } from '@/lib/hooks/useSkills';
import { lookId } from '@/lib/themeScene/clip';
import { COLOR_LABELS, EFFECT_HINTS, EFFECT_LABELS, indiaYear, MORE_FESTIVAL_PRESETS, nextWindow, presetFor, THEME_PRESETS, ThemePreset, upcomingFestivals, UpcomingFestival } from '@/lib/storefrontPresets';
import { useSceneClips } from '@/lib/hooks/useSceneClips';
import { graphicsFor, sceneYear, ThemeGraphics, withGraphicsDefaults } from '@/lib/themeScene/graphics';
import { themeLook } from '@/lib/themeScene/themeLook';
import GraphicsEditor from '@/components/theme-scene/GraphicsEditor';
import ThemeItemsEditor from './ThemeItemsEditor';
import ThemePhonePreview from './ThemePhonePreview';

const Toast = Swal.mixin({ toast: true, position: 'top-end', showConfirmButton: false, timer: 3500, timerProgressBar: true, background: '#1e2433', color: '#e2e8f0' });
function showToast(icon: 'success' | 'error' | 'warning', title: string) {
  void Toast.fire({ icon, title, iconColor: icon === 'success' ? '#4ade80' : icon === 'error' ? '#f87171' : '#facc15' });
}

const FIELD = 'w-full px-3 py-2 border-2 border-gray-300 focus:outline-none focus:border-[#3e8914] transition-colors text-sm shadow-sm';
const LABEL = 'block text-xs font-medium text-gray-700 mb-1';

interface FormState {
  key: string;
  name: string;
  base: string;
  header: string[];
  colors: ThemeColors;
  eyebrow: string;
  effects: StoreEffect[];
  items: ThemeItem[];
  graphics: ThemeGraphics;
  festive: boolean;
  isDefault: boolean;
  active: boolean;
  scheduled: boolean;
  startsAt: string;
  endsAt: string;
  priority: number;
}

// Themes start and end by the clock in India, wherever the admin sits.
const IST = 'Asia/Kolkata';
const toInput = (date?: Date | string) => scheduleInputIndia(date instanceof Date ? date.toISOString() : date);
function formatWhen(value?: string) {
  return value ? new Date(value).toLocaleString('en-IN', { timeZone: IST, day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
}
// A problem while filming the 3D look has its own words; the rest is the server's.
function saveError(error: unknown, fallback: string) {
  return error instanceof Error && !isAxiosError(error) ? error.message : apiErrorMessage(error, fallback);
}
function slugify(text: string) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
}

function formFromPreset(preset: ThemePreset): FormState {
  const window = nextWindow(preset);
  const year = window ? indiaYear(window.start) : sceneYear();
  return {
    key: slugify(`${preset.keyedAs ?? preset.id ?? preset.base}-${preset.festive ? year : 'look'}`),
    name: preset.festive ? `${preset.name} ${year}` : preset.name,
    base: preset.base,
    header: [...preset.header],
    colors: { ...preset.colors },
    eyebrow: preset.eyebrow ?? '',
    effects: [...preset.effects],
    items: [],
    graphics: graphicsFor(preset.graphics),
    festive: preset.festive,
    isDefault: false,
    active: true,
    scheduled: preset.festive,
    startsAt: toInput(window?.start),
    endsAt: toInput(window?.end),
    priority: 0,
  };
}

// A festival from the calendar: its preset look on its own dates. Moving
// festivals get priority 1 so they win the odd shared day with a fixed one
// (Raksha Bandhan right after Independence Day).
function formFromFestival(festival: UpcomingFestival): FormState {
  const year = indiaYear(festival.day);
  return {
    ...formFromPreset(festival.preset),
    key: slugify(`${festival.preset.keyedAs ?? festival.name}-${year}`),
    name: `${festival.name} ${year}`,
    eyebrow: festival.eyebrow ?? '',
    scheduled: true,
    startsAt: toInput(festival.start),
    endsAt: toInput(festival.end),
    priority: festival.preset.window ? 0 : 1,
    graphics: graphicsFor(festival.graphics ?? festival.preset.graphics),
  };
}

function inputFromForm(form: FormState): StoreThemeInput {
  return {
    key: form.key,
    name: form.name.trim(),
    base: form.base,
    header: form.header,
    colors: form.colors,
    eyebrow: form.eyebrow.trim() || undefined,
    effects: form.effects,
    items: form.items,
    graphics: form.graphics,
    festive: form.festive,
    isDefault: form.isDefault,
    active: form.isDefault ? true : form.active,
    startsAt: form.scheduled && !form.isDefault ? scheduleIsoIndia(form.startsAt) : null,
    endsAt: form.scheduled && !form.isDefault ? scheduleIsoIndia(form.endsAt) : null,
    priority: form.priority,
  };
}

// The saved theme already covering this festival's dates, if any.
function scheduledFor(festival: UpcomingFestival, themes: StoreThemeDoc[]) {
  const { base, id, wasKeyed } = festival.preset;
  const isIt = (theme: StoreThemeDoc) => (theme.base === base && (!id || theme.key.startsWith(id))) || Boolean(wasKeyed && theme.key.startsWith(wasKeyed));
  return themes.find((theme) => isIt(theme) && theme.startsAt && theme.endsAt
    && new Date(theme.startsAt) <= festival.end && new Date(theme.endsAt) >= festival.start);
}

function formatDay(date: Date) {
  return date.toLocaleDateString('en-IN', { timeZone: IST, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}
function formatShort(date: Date) {
  return date.toLocaleDateString('en-IN', { timeZone: IST, day: 'numeric', month: 'short' });
}

function formFromTheme(theme: StoreThemeDoc): FormState {
  const preset = presetFor(theme.base);
  return {
    key: theme.key,
    name: theme.name,
    base: theme.base,
    header: theme.header?.length ? [...theme.header] : [...preset.header],
    colors: { ...preset.colors, ...theme.colors },
    eyebrow: theme.eyebrow ?? '',
    effects: [...(theme.effects ?? [])],
    items: (theme.items ?? []).map(({ image, spot, motion, size }) => ({ image, spot, motion, size })),
    graphics: withGraphicsDefaults(theme.graphics),
    festive: theme.festive,
    isDefault: theme.isDefault,
    active: theme.active,
    scheduled: Boolean(theme.startsAt),
    startsAt: toInput(theme.startsAt),
    endsAt: toInput(theme.endsAt),
    priority: theme.priority ?? 0,
  };
}

const STATUS_STYLE: Record<string, string> = {
  everyday: 'border-[#a5d6a7] bg-[#e8f5e9] text-[#23714a]',
  live: 'border-[#f9a8d4] bg-[#fdf2f8] text-[#be185d]',
  scheduled: 'border-[#93c5fd] bg-[#eff6ff] text-[#1d4ed8]',
  ended: 'border-gray-300 bg-gray-100 text-gray-500',
  inactive: 'border-[#ef9a9a] bg-[#ffebee] text-[#c62828]',
};

export default function CustomerAppThemesPage() {
  const { data: themes, isLoading, isError } = useStoreThemes();
  const saveTheme = useSaveStoreTheme();
  const deleteTheme = useDeleteStoreTheme();
  const { data: config } = useStorefrontConfig();
  const canDelete = useIsSuperAdmin();
  const homeText = config?.homeText ?? undefined;
  const home = useHomePreview();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [keyTouched, setKeyTouched] = useState(false);
  const savingRef = useRef(false);

  const everyday = themes?.find((theme) => theme.isDefault);
  const liveFestival = useMemo(() => (themes ?? [])
    .filter((theme) => !theme.isDefault && theme.status === 'live' && theme.startsAt)
    .sort((a, b) => (winsOver(a, b) ? -1 : 1))[0], [themes]);
  const showing = liveFestival ?? everyday;
  const upcoming = (themes ?? []).filter((theme) => theme.status === 'scheduled');
  const festivals = useMemo(() => upcomingFestivals(), []);
  const unscheduled = festivals.filter((festival) => !scheduledFor(festival, themes ?? []));
  const [bulkSaving, setBulkSaving] = useState(false);
  const { clipFor, progress: clipProgress } = useSceneClips();
  const saving = saveTheme.isPending || clipProgress !== null;

  function openFestival(festival: UpcomingFestival) {
    setEditingId(null);
    setKeyTouched(true);
    setForm(formFromFestival(festival));
  }

  // Phones play a clip of the 3D look, so it is filmed before the theme is saved.
  async function withClip(input: StoreThemeInput): Promise<StoreThemeInput> {
    if (!input.graphics?.enabled) return input;
    const look = themeLook(input, input.graphics);
    // A copy, or the same festival next year, can play a clip that was already made.
    const id = lookId(look);
    return { ...input, graphicsClip: await clipFor(look, themes?.find((theme) => theme.graphicsClip?.look === id)?.graphicsClip) };
  }

  async function scheduleAll() {
    if (bulkSaving || unscheduled.length === 0) return;
    const result = await Swal.fire({
      title: `Schedule ${unscheduled.length} festival${unscheduled.length === 1 ? '' : 's'}?`,
      html: unscheduled.map((festival) => `${festival.name} — ${formatShort(festival.start)} to ${formatShort(festival.end)}`).join('<br/>'),
      icon: 'question', showCancelButton: true, confirmButtonText: 'Schedule them', confirmButtonColor: '#3e8914', cancelButtonColor: '#6b7280',
    });
    if (!result.isConfirmed) return;
    setBulkSaving(true);
    let done = 0;
    const failed: string[] = [];
    for (const festival of unscheduled) {
      try {
        await saveTheme.mutateAsync(await withClip(inputFromForm(formFromFestival(festival))));
        done += 1;
      } catch (error) {
        failed.push(`${festival.name}: ${saveError(error, 'could not save')}`);
      }
    }
    setBulkSaving(false);
    if (failed.length) {
      void Swal.fire({ title: `${done} scheduled, ${failed.length} skipped`, html: failed.join('<br/>'), icon: 'warning' });
    } else {
      showToast('success', `${done} festival${done === 1 ? '' : 's'} scheduled`);
    }
  }

  function openPreset(preset: ThemePreset) {
    setEditingId(null);
    setKeyTouched(false);
    setForm({ ...formFromPreset(preset), isDefault: !everyday && !preset.festive });
  }
  function openEdit(theme: StoreThemeDoc) {
    setEditingId(theme._id);
    setKeyTouched(true);
    setForm(formFromTheme(theme));
  }
  function openCopy(theme: StoreThemeDoc) {
    const keys = new Set((themes ?? []).map((other) => other.key));
    const base = `${theme.key.slice(0, 32)}-copy`;
    let key = base;
    for (let n = 2; keys.has(key); n += 1) key = `${base}-${n}`;
    setEditingId(null);
    setKeyTouched(true);
    // Without dates, so the copy never fights the original for the same days.
    setForm({ ...formFromTheme(theme), key, name: `${theme.name} copy`.slice(0, 60), isDefault: false, active: true, scheduled: false, startsAt: '', endsAt: '' });
  }
  function toggleTheme(theme: StoreThemeDoc) {
    saveTheme.mutate({ id: theme._id, active: !theme.active }, {
      onSuccess: () => showToast('success', `${theme.name} is ${theme.active ? 'switched off' : 'switched on'}`),
      onError: (error) => showToast('error', apiErrorMessage(error, 'Could not change the theme')),
    });
  }
  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => (current ? { ...current, [key]: value } : current));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form || savingRef.current) return;
    if (form.scheduled && (!form.startsAt || !form.endsAt || form.endsAt <= form.startsAt)) {
      showToast('warning', 'Pick a start and an end, with the end after the start');
      return;
    }
    savingRef.current = true;
    try {
      const input = await withClip(inputFromForm(form));
      await saveTheme.mutateAsync(editingId ? { id: editingId, ...input } : input);
      showToast('success', editingId ? 'Theme saved' : 'Theme created');
      setForm(null);
    } catch (error) {
      showToast('error', saveError(error, 'Could not save the theme'));
    } finally {
      savingRef.current = false;
    }
  }

  async function makeEveryday(theme: StoreThemeDoc) {
    try {
      await saveTheme.mutateAsync({ id: theme._id, isDefault: true, active: true, startsAt: null, endsAt: null });
      showToast('success', `${theme.name} is now the everyday theme`);
    } catch (error) {
      showToast('error', apiErrorMessage(error, 'Could not change the everyday theme'));
    }
  }

  async function handleDelete(theme: StoreThemeDoc) {
    const result = await Swal.fire({
      title: `Delete “${theme.name}”?`, text: 'The app stops showing it right away.', icon: 'warning',
      showCancelButton: true, confirmButtonText: 'Yes, delete it', confirmButtonColor: '#dc2626', cancelButtonColor: '#6b7280',
    });
    if (!result.isConfirmed) return;
    deleteTheme.mutate(theme._id, {
      onSuccess: () => showToast('success', 'Theme deleted'),
      onError: (error) => showToast('error', apiErrorMessage(error, 'Could not delete the theme')),
    });
  }

  const overlaps = form?.active && form.scheduled && !form.isDefault && form.startsAt && form.endsAt
    ? sharedDays({ _id: editingId ?? undefined, name: form.name, startsAt: scheduleIsoIndia(form.startsAt), endsAt: scheduleIsoIndia(form.endsAt), priority: form.priority }, (themes ?? []).filter((theme) => theme.active && !theme.isDefault))
    : [];
  const homeTextHidden = Boolean(form && homeText && [homeText.headline, homeText.supporting].some((line) => hardToReadOn(line, homeText.placement, [{ name: form.name, header: form.header, onHeader: form.colors.onHeader }]).length));

  return (
    <div className="min-h-[calc(100vh-100px)] w-[calc(100%+12px)] -mt-3 -ml-3 bg-white">
      <div className="flex min-h-full flex-col p-6" style={{ zoom: 0.75 }}>
        <div className="mb-5 pb-3 border-b-2 border-black flex items-end justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold text-[#3e8914] uppercase tracking-wide">App Themes</h1>
            <p className="text-base text-gray-600 mt-1">The look of the customer app. One everyday theme runs all year; festival themes take over on their dates.</p>
          </div>
        </div>

        {/* NOW SHOWING + UPCOMING */}
        <div className="grid grid-cols-1 xl:grid-cols-[320px_1fr] gap-6 mb-6">
          <div className="border-2 border-gray-200 bg-[#f8fafc] p-4 shadow-lg">
            <div className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-[#233D4D]"><Sparkles className="h-4 w-4" /> Showing in the app now</div>
            {showing ? (
              <>
                <ThemePhonePreview header={showing.header?.length ? showing.header : presetFor(showing.base).header} colors={{ ...presetFor(showing.base).colors, ...showing.colors }} eyebrow={showing.eyebrow} effects={showing.effects} items={showing.items} base={showing.base} graphics={showing.graphics} endsAt={showing.endsAt} homeText={homeText} {...home} />
                <p className="mt-3 text-center text-sm font-semibold text-gray-800">{showing.name}</p>
                <p className="text-center text-xs text-gray-500">{showing.isDefault ? 'Everyday theme' : `Until ${formatWhen(showing.endsAt)}`}</p>
              </>
            ) : (
              <p className="py-10 text-center text-sm text-gray-500">{isLoading ? 'Loading…' : 'No everyday theme yet — the app uses its built-in CityCalls look. Create one below.'}</p>
            )}
          </div>

          <div className="flex flex-col gap-6">
            <div className="border-2 border-gray-200 bg-white p-4 shadow-lg">
              <div className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-[#233D4D]"><Plus className="h-4 w-4" /> Start a new theme from</div>
              <div className="grid grid-cols-2 md:grid-cols-3 2xl:grid-cols-5 gap-3">
                {[...THEME_PRESETS, ...MORE_FESTIVAL_PRESETS].map((preset) => {
                  const window = nextWindow(preset);
                  return (
                    <button key={preset.id ?? preset.base} type="button" onClick={() => openPreset(preset)}
                      className="group overflow-hidden border-2 border-gray-200 text-left transition hover:-translate-y-0.5 hover:border-[#3e8914] hover:shadow-lg">
                      <div className="h-16 px-3 py-2" style={{ background: `linear-gradient(135deg, ${preset.header.join(', ')})`, color: preset.colors.onHeader }}>
                        <div className="text-[10px] font-bold uppercase tracking-widest" style={{ color: preset.colors.accent }}>{preset.eyebrow?.replace('{year}', '') ?? 'Everyday'}</div>
                        <div className="mt-1 flex gap-1">{[preset.colors.accent, preset.colors.tag, preset.colors.panel].map((c, i) => <span key={i} className="h-3 w-3 rounded-full border border-white/40" style={{ background: c }} />)}</div>
                      </div>
                      <div className="px-3 py-2">
                        <div className="text-sm font-semibold text-gray-900">{preset.name}</div>
                        <div className="text-[11px] text-gray-500">{window ? `${formatShort(window.start)} – ${formatShort(window.end)}` : preset.id ? 'Pick the dates' : preset.festive ? 'Pick dates (lunar calendar)' : 'All year'}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-2 border-gray-200 bg-white p-4 shadow-lg">
              <div className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-[#233D4D]"><CalendarClock className="h-4 w-4" /> Coming up</div>
              {upcoming.length === 0 ? (
                <p className="text-sm text-gray-500">Nothing scheduled. Festivals only appear in the app when they are scheduled here.</p>
              ) : (
                <div className="flex flex-wrap gap-3">
                  {upcoming.map((theme) => (
                    <div key={theme._id} className="flex items-center gap-3 border-2 border-gray-100 px-3 py-2">
                      <span className="h-8 w-8 rounded-full" style={{ background: `linear-gradient(135deg, ${(theme.header?.length ? theme.header : presetFor(theme.base).header).join(', ')})` }} />
                      <div>
                        <div className="text-sm font-semibold text-gray-900">{theme.name}</div>
                        <div className="text-xs text-gray-500">{formatWhen(theme.startsAt)} → {formatWhen(theme.endsAt)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* FESTIVAL CALENDAR */}
        <div className="mb-6 border-2 border-gray-200 bg-white shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-gray-100 px-6 py-4">
            <div>
              <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-[#233D4D]"><CalendarHeart className="h-4 w-4" /> Festival calendar · next 12 months</div>
              <p className="mt-1 text-sm text-gray-500">One click puts a festival on the schedule with its own colours, greeting, effects and dates. You can still change anything before saving. Dates marked <Moon className="inline h-3.5 w-3.5" /> depend on the moon and can move by a day.</p>
            </div>
            <button type="button" onClick={scheduleAll} disabled={bulkSaving || unscheduled.length === 0 || isLoading}
              className="flex items-center gap-2 bg-[#3e8914] px-4 py-2.5 text-sm font-bold uppercase tracking-wider text-white hover:bg-[#347311] disabled:opacity-50">
              {bulkSaving ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" /> : <CalendarClock className="h-4 w-4" />}
              {unscheduled.length ? `Schedule all (${unscheduled.length})` : 'All scheduled'}
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {festivals.map((festival) => {
              const saved = scheduledFor(festival, themes ?? []);
              const live = saved?.status === 'live';
              return (
                <div key={`${festival.name}-${festival.start.toISOString()}`} className="flex overflow-hidden border-2 border-gray-100">
                  <div className="w-2 shrink-0" style={{ background: `linear-gradient(180deg, ${festival.preset.header.join(', ')})` }} />
                  <div className="flex flex-1 flex-col gap-1 px-3 py-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-sm font-semibold text-gray-900">{festival.name}</div>
                      <span className={`shrink-0 rounded-[5px] border px-2 py-0.5 text-[11px] font-bold ${live ? STATUS_STYLE.live : saved ? STATUS_STYLE.scheduled : 'border-amber-300 bg-amber-50 text-amber-700'}`}>
                        {live ? 'Live' : saved ? 'Scheduled' : 'Not scheduled'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 text-xs text-gray-600">
                      {festival.moon && <Moon className="h-3.5 w-3.5 text-gray-400" aria-label="Moon sighting" />}
                      {formatDay(festival.day)}
                    </div>
                    <div className="text-[11px] text-gray-400">Shows {formatShort(festival.start)} → {formatShort(festival.end)}{festival.eyebrow ? ` · “${festival.eyebrow.replace('{year}', String(indiaYear(festival.end)))}”` : ''}</div>
                    <div className="mt-1 flex gap-2">
                      {saved ? (
                        <button type="button" onClick={() => openEdit(saved)} className="text-xs font-semibold text-blue-600 hover:underline">Edit “{saved.name}”</button>
                      ) : (
                        <button type="button" onClick={() => openFestival(festival)} className="text-xs font-semibold text-[#3e8914] hover:underline">Schedule…</button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ALL THEMES */}
        <div className="border-2 border-gray-200 bg-white shadow-lg">
          <div className="px-6 py-4 bg-[#233D4D]">
            <h2 className="text-xl font-semibold text-white">All Themes</h2>
            <p className="text-base text-slate-200 mt-0.5">{isLoading ? 'Loading…' : isError ? 'Could not load themes' : `${themes?.length ?? 0} themes`}</p>
          </div>
          <div className="divide-y divide-gray-100">
            {(themes ?? []).map((theme) => {
              const header = theme.header?.length ? theme.header : presetFor(theme.base).header;
              const status = theme.isDefault ? 'everyday' : theme.status;
              return (
                <div key={theme._id} className="flex flex-wrap items-center gap-4 px-6 py-4 hover:bg-slate-50/80">
                  <div className="h-14 w-24 shrink-0 rounded-md" style={{ background: `linear-gradient(135deg, ${header.join(', ')})` }} />
                  <div className="min-w-50 flex-1">
                    <div className="flex items-center gap-2 text-[16px] font-semibold text-gray-900">{theme.name} <span className="text-xs font-normal text-gray-400">{theme.key}</span></div>
                    <div className="text-sm text-gray-500">
                      {theme.isDefault ? 'Runs all year' : theme.startsAt ? `${formatWhen(theme.startsAt)} → ${formatWhen(theme.endsAt)}` : 'Not scheduled (used as a tab look)'}
                      {theme.effects?.length ? ` · ${theme.effects.map((effect) => EFFECT_LABELS[effect]).join(', ')}` : ''}
                    </div>
                  </div>
                  <span className={`inline-flex h-7.5 items-center rounded-[5px] border px-3 text-[13px] font-bold capitalize ${STATUS_STYLE[status]}`}>{status}</span>
                  <div className="flex items-center gap-2">
                    {!theme.isDefault && !theme.startsAt && (
                      <button type="button" onClick={() => makeEveryday(theme)} title="Make everyday theme" aria-label="Make everyday theme"
                        className="flex h-9.5 items-center gap-1 rounded-[8px] border border-emerald-400/40 bg-emerald-500/10 px-3 text-sm font-semibold text-emerald-700 hover:bg-emerald-500/20">
                        <Star className="h-4 w-4" /> Everyday
                      </button>
                    )}
                    <button type="button" onClick={() => openEdit(theme)} title="Edit theme" aria-label="Edit theme"
                      className="flex h-9.5 w-9.5 items-center justify-center rounded-[8px] border border-blue-400/30 bg-blue-500/10 text-blue-600 hover:bg-blue-500/20">
                      <Edit className="h-4.5 w-4.5" />
                    </button>
                    <button type="button" onClick={() => openCopy(theme)} title="Copy theme" aria-label={`Copy ${theme.name}`}
                      className="flex h-9.5 w-9.5 items-center justify-center rounded-[8px] border border-gray-300 bg-gray-50 text-gray-600 hover:bg-gray-100">
                      <Copy className="h-4.5 w-4.5" />
                    </button>
                    {!theme.isDefault && (
                      <button type="button" onClick={() => toggleTheme(theme)} disabled={saveTheme.isPending} aria-pressed={theme.active} title={theme.active ? 'Switch off' : 'Switch on'} aria-label={`${theme.active ? 'Switch off' : 'Switch on'} ${theme.name}`}
                        className={`flex h-9.5 w-9.5 items-center justify-center rounded-[8px] border disabled:opacity-50 ${theme.active ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-700' : 'border-gray-300 bg-gray-100 text-gray-400'}`}>
                        <Power className="h-4.5 w-4.5" />
                      </button>
                    )}
                    {!theme.isDefault && canDelete && (
                      <button type="button" onClick={() => handleDelete(theme)} title="Delete theme" aria-label="Delete theme"
                        className="flex h-9.5 w-9.5 items-center justify-center rounded-[8px] border border-red-400/30 bg-red-500/10 text-red-600 hover:bg-red-500/20">
                        <Trash2 className="h-4.5 w-4.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            {!isLoading && !themes?.length && <p className="px-6 py-10 text-center text-base text-gray-400">No themes yet. Pick a starting look above.</p>}
          </div>
        </div>
      </div>

      {/* EDITOR */}
      {form && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="theme-editor-title" className="flex max-h-[92vh] w-full max-w-6xl flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b-2 border-gray-100 px-6 py-4">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-[#3e8914]/10"><Palette className="w-4 h-4 text-[#3e8914]" /></div>
                <h2 id="theme-editor-title" className="text-lg font-semibold text-gray-900">{editingId ? `Edit ${form.name}` : 'New theme'}</h2>
              </div>
              <button type="button" onClick={() => setForm(null)} disabled={saving} aria-label="Close" className="p-1 text-gray-500 hover:text-gray-900 disabled:opacity-40"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSave} className="grid flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-[1fr_300px]">
              <div className="space-y-5 p-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className={LABEL}>Name <span className="text-red-500">*</span></label>
                    <input required minLength={2} maxLength={60} value={form.name} className={FIELD}
                      onChange={(e) => { set('name', e.target.value); if (!keyTouched && !editingId) set('key', slugify(e.target.value)); }} />
                  </div>
                  <div>
                    <label className={LABEL}>Key <span className="text-gray-400">(used by the app)</span></label>
                    <input required minLength={2} maxLength={40} value={form.key} disabled={Boolean(editingId)} className={`${FIELD} disabled:bg-gray-100`}
                      onChange={(e) => { setKeyTouched(true); set('key', slugify(e.target.value)); }} />
                  </div>
                  <div>
                    <label className={LABEL}>Greeting <span className="text-gray-400">({'{year}'} = year)</span></label>
                    <input maxLength={60} value={form.eyebrow} placeholder="e.g., Merry Christmas" className={FIELD} onChange={(e) => set('eyebrow', e.target.value)} />
                  </div>
                </div>

                <div className="border-2 border-gray-100 p-4">
                  <div className="mb-3 text-sm font-bold text-gray-800">When it shows</div>
                  <div className="flex flex-wrap gap-4 text-sm">
                    <label className="flex items-center gap-2"><input type="radio" checked={form.isDefault} onChange={() => setForm({ ...form, isDefault: true, scheduled: false })} /> Everyday theme (all year)</label>
                    <label className="flex items-center gap-2"><input type="radio" checked={!form.isDefault && form.scheduled} onChange={() => setForm({ ...form, isDefault: false, scheduled: true })} /> On a schedule (festival)</label>
                    <label className="flex items-center gap-2"><input type="radio" checked={!form.isDefault && !form.scheduled} onChange={() => setForm({ ...form, isDefault: false, scheduled: false })} /> Not scheduled (save for later / tab look)</label>
                  </div>
                  {form.scheduled && !form.isDefault && (
                    <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div><label className={LABEL}>Starts</label><input type="datetime-local" required value={form.startsAt} onChange={(e) => set('startsAt', e.target.value)} className={FIELD} /></div>
                      <div><label className={LABEL}>Ends</label><input type="datetime-local" required value={form.endsAt} onChange={(e) => set('endsAt', e.target.value)} className={FIELD} /></div>
                      <div><label className={LABEL}>Priority <span className="text-gray-400">(wins on overlap)</span></label><input type="number" min={0} max={100} value={form.priority} onChange={(e) => set('priority', Math.max(0, Math.min(100, Number(e.target.value) || 0)))} className={FIELD} /></div>
                      <p className="text-xs text-gray-500 md:col-span-3">India time. It starts and ends by itself; the everyday theme comes back afterwards.</p>
                    </div>
                  )}
                  {overlaps.map(({ theme, from, to, wins, hidden }) => (
                    <p key={theme._id} role="status" className={`mt-2 flex items-start gap-2 border-l-4 p-2 text-xs ${wins ? 'border-blue-400 bg-blue-50 text-blue-900' : 'border-amber-500 bg-amber-50 text-amber-900'}`}>
                      <TriangleAlert className="h-4 w-4 shrink-0" />
                      <span>
                        “{theme.name}” also runs {formatWhen(from.toISOString())} → {formatWhen(to.toISOString())}.{' '}
                        {wins ? 'This theme shows on those days.' : hidden ? `So customers would never see this one: raise its priority above ${theme.priority}.` : `“${theme.name}” shows on those days: raise this theme’s priority above ${theme.priority} to show this one.`}
                      </span>
                    </p>
                  ))}
                  {!form.isDefault && (
                    <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={form.active} onChange={(e) => set('active', e.target.checked)} /> Switched on</label>
                  )}
                </div>

                <div className="border-2 border-gray-100 p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-sm font-bold text-gray-800">Header gradient</span>
                    <div className="flex gap-2">
                      {form.header.length < 3 && <button type="button" onClick={() => set('header', [...form.header, form.header[form.header.length - 1] ?? '#000000'])} className="text-xs font-semibold text-[#3e8914]">+ Add colour</button>}
                      {form.header.length > 1 && <button type="button" onClick={() => set('header', form.header.slice(0, -1))} className="text-xs font-semibold text-red-600">− Remove</button>}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    {form.header.map((color, i) => (
                      <label key={i} className="flex items-center gap-2 border-2 border-gray-200 px-2 py-1 text-xs">
                        <input type="color" value={color.slice(0, 7)} onChange={(e) => set('header', form.header.map((c, j) => (j === i ? e.target.value.toUpperCase() : c)))} className="h-7 w-9 cursor-pointer border-0 bg-transparent p-0" />
                        {color.toUpperCase()}
                      </label>
                    ))}
                  </div>
                </div>

                <div className="border-2 border-gray-100 p-4">
                  <div className="mb-3 text-sm font-bold text-gray-800">Colours</div>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                    {THEME_COLOR_KEYS.map((key) => (
                      <label key={key} className="flex items-center gap-2 border-2 border-gray-200 px-2 py-1.5 text-xs">
                        <input type="color" value={form.colors[key].slice(0, 7)} onChange={(e) => set('colors', { ...form.colors, [key]: e.target.value.toUpperCase() })} className="h-7 w-9 cursor-pointer border-0 bg-transparent p-0" />
                        <span className="flex-1 font-medium text-gray-700">{COLOR_LABELS[key]}</span>
                        <span className="text-gray-400">{form.colors[key].toUpperCase()}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="border-2 border-gray-100 p-4">
                  <div className="mb-1 text-sm font-bold text-gray-800">Effects <span className="font-normal text-gray-400">({form.effects.length} on)</span></div>
                  <p className="mb-3 text-xs text-gray-500">Mix as many as you like. The phone on the right shows them; hover an effect to see where it appears. Two or three usually look best.</p>
                  <div className="flex flex-wrap gap-2">
                    {STORE_EFFECTS.map((effect) => {
                      const on = form.effects.includes(effect);
                      return (
                        <button key={effect} type="button" title={EFFECT_HINTS[effect]} aria-pressed={on} onClick={() => set('effects', on ? form.effects.filter((e) => e !== effect) : [...form.effects, effect])}
                          className={`flex items-center gap-1 border-2 px-3 py-1.5 text-sm font-semibold transition ${on ? 'border-[#3e8914] bg-[#3e8914]/10 text-[#2b6410]' : 'border-gray-200 text-gray-600 hover:border-gray-300'}`}>
                          {on && <Check className="h-3.5 w-3.5" />} {EFFECT_LABELS[effect]}
                        </button>
                      );
                    })}
                  </div>
                  <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={form.festive} onChange={(e) => set('festive', e.target.checked)} /> Festive panel frame (scalloped border, themed section titles)</label>
                  <div className="mt-3 flex items-center gap-2 text-sm">
                    <span className="text-gray-600">Start from preset:</span>
                    <select value={form.base} onChange={(e) => { const preset = presetFor(e.target.value); setForm({ ...form, base: preset.base, header: [...preset.header], colors: { ...preset.colors }, effects: [...preset.effects], eyebrow: form.eyebrow || preset.eyebrow || '', festive: preset.festive }); }} className="border-2 border-gray-300 px-2 py-1 text-sm">
                      {THEME_PRESETS.map((preset) => <option key={preset.base} value={preset.base}>{preset.name}</option>)}
                    </select>
                  </div>
                </div>

                <GraphicsEditor base={form.base} value={form.graphics} onChange={(graphics) => set('graphics', graphics)} />

                <ThemeItemsEditor items={form.items} onError={(message) => showToast('error', message)}
                  onChange={(update) => setForm((current) => (current ? { ...current, items: update(current.items) } : current))} />
              </div>

              <div className="border-l-2 border-gray-100 bg-[#f8fafc] p-5">
                <div className="sticky top-0">
                  <div className="mb-3 text-center text-xs font-bold uppercase tracking-wider text-gray-500">Live preview</div>
                  <ThemePhonePreview header={form.header} colors={form.colors} eyebrow={form.eyebrow} effects={form.effects} items={form.items} base={form.base} graphics={form.graphics} endsAt={form.scheduled ? form.endsAt : undefined} homeText={homeText} {...home} />
                  {homeTextHidden && <p role="status" className="mt-3 flex gap-2 border-l-4 border-amber-500 bg-amber-50 p-2 text-xs text-amber-900"><TriangleAlert className="h-4 w-4 shrink-0" /> Your home text is hard to read on this header. Change the header colours, or the text colour in App Storefront.</p>}
                  <div className="mt-5 flex gap-2">
                    <button type="button" onClick={() => setForm(null)} disabled={saving} className="flex-1 bg-gray-500 px-4 py-3 text-sm font-bold uppercase tracking-wider text-white disabled:opacity-50">Cancel</button>
                    <button type="submit" disabled={saving} className="flex flex-1 items-center justify-center gap-2 bg-[#3e8914] px-4 py-3 text-sm font-bold uppercase tracking-wider text-white hover:bg-[#347311] disabled:opacity-50">
                      {saving ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" /> : <Check className="h-4 w-4" />} {clipProgress === null ? 'Save' : `Making 3D ${Math.round(clipProgress * 100)}%`}
                    </button>
                  </div>
                  <p className="mt-3 text-center text-[11px] text-gray-500">Phones pick up changes within a minute of opening the app.</p>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
