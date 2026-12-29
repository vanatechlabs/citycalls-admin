'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { isAxiosError } from 'axios';
import { toast } from 'sonner';
import { Box, CalendarHeart, Check, Eye, ExternalLink, Palette, RotateCcw, Save, Sparkles } from 'lucide-react';
import { useSaveVendorAppSettings, useVendorAppSettings, type VendorAppSettings, type VendorGraphicsMode, type VendorThemeMode } from '@/lib/hooks/useVendorApp';
import { apiErrorMessage, useStoreThemes, type StoreEffect, type StoreThemeDoc } from '@/lib/hooks/useStorefront';
import { ActionButton, AdminPage, EmptyNote, Panel, Pill } from '@/components/admin-kit/AdminKit';
import GraphicsEditor from '@/components/theme-scene/GraphicsEditor';
import ThemeScene3D from '@/components/theme-scene/ThemeScene3D';
import { useSceneClips } from '@/lib/hooks/useSceneClips';
import { lookId } from '@/lib/themeScene/clip';
import { sceneYear, type ThemeGraphics, withGraphicsDefaults } from '@/lib/themeScene/graphics';
import { themeLook } from '@/lib/themeScene/themeLook';

// The festival look of the CityCalls Field (partner) app. Themes are
// designed once under Customer App → App Themes; here the admin decides
// whether the partner app follows all of them, only some, or none.

const MODES: { value: VendorThemeMode; title: string; text: string }[] = [
  { value: 'SAME_AS_CUSTOMER', title: 'Same as customer app', text: 'Every festival scheduled for the customer app also dresses up the partner app, on the same days.' },
  { value: 'PICK', title: 'Only festivals I pick', text: 'Choose which scheduled festivals the partner app shows. The rest stay customer-only.' },
  { value: 'OFF', title: 'No festival look', text: 'The partner app always uses its everyday look.' },
];

const GRAPHICS_MODES: { value: VendorGraphicsMode; title: string; text: string }[] = [
  { value: 'SAME_AS_THEME', title: 'Same as each theme', text: 'Every festival keeps the 3D look it was given under Customer App → App Themes.' },
  { value: 'CUSTOM', title: 'Own look for this app', text: 'One 3D look, set below, on all festivals of the partner app. The customer app is not touched.' },
  { value: 'OFF', title: 'No 3D', text: 'Festivals show their colours and effects only. Lightest on older phones.' },
];

const fmt = (iso?: string) => (iso ? new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: 'numeric', minute: '2-digit' }) : '');

function windowState(t: StoreThemeDoc, now: number): 'LIVE' | 'UPCOMING' | 'ENDED' {
  const start = t.startsAt ? new Date(t.startsAt).getTime() : 0;
  const end = t.endsAt ? new Date(t.endsAt).getTime() : Infinity;
  if (end <= now) return 'ENDED';
  return start <= now ? 'LIVE' : 'UPCOMING';
}

const EFFECT_EMOJI: Record<StoreEffect, string> = {
  snow: '❄️', stars: '⭐', fairyLights: '💡', confetti: '🎊', tricolor: '🇮🇳', sparkles: '✨', petals: '🌸', kites: '🪁',
  crescent: '🌙', fireworks: '🎆', diyas: '🪔', balloons: '🎈', hearts: '❤️', lanterns: '🏮', gulal: '🎨', garland: '🌼',
};
// Fixed spots so the preview looks the same on every render.
const SPOTS = [[8, 12], [78, 8], [30, 30], [88, 40], [55, 18], [15, 55], [68, 60], [42, 72], [90, 78], [22, 85]];

// A phone-sized sketch of the partner app's home in a theme's colours,
// greeting, effects and 3D look.
function PartnerHeaderSketch({ theme, graphics: saved }: { theme: StoreThemeDoc | null; graphics?: ThemeGraphics }) {
  const graphics = useMemo(() => withGraphicsDefaults(saved), [saved]);
  const header = theme?.header?.length ? theme.header : ['#060D08', '#15301C'];
  const bg = header.length > 1 ? `linear-gradient(160deg, ${header.join(', ')})` : header[0];
  const c = theme?.colors ?? {};
  const onHeader = c.onHeader || '#FFFFFF';
  const accent = c.accent || '#16A34A';
  const onAccent = c.onAccent || '#FFFFFF';
  const page = c.page || '#F3F5F8';
  const effects = (theme?.effects ?? []).slice(0, 3);
  return (
    <div className="mx-auto w-full max-w-70 overflow-hidden rounded-[30px] border-[5px] border-[#0B1220] shadow-xl" style={{ background: page }}>
      <div className="relative overflow-hidden px-4 pt-3 pb-5" style={{ background: bg, color: onHeader }}>
        {effects.length > 0 && SPOTS.map(([x, y], i) => (
          <span key={i} className="pointer-events-none absolute animate-pulse text-[13px] select-none" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${i * 180}ms`, opacity: 0.85 }}>
            {EFFECT_EMOJI[effects[i % effects.length]]}
          </span>
        ))}
        <div className="relative flex items-center justify-between text-[9px] font-semibold opacity-80"><span>9:41</span><span>5G ▮▮▮</span></div>
        <div className="relative mt-2 flex items-center justify-between">
          <span className="rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-extrabold tracking-wide text-white">CityCalls Field</span>
          <span className="h-6 w-6 rounded-full bg-white/25" />
        </div>
        {theme?.eyebrow && <p className="relative mt-3 text-[10px] font-bold tracking-wider uppercase opacity-90">{theme.eyebrow.replace('{year}', String(sceneYear()))}</p>}
        <p className={`relative ${theme?.eyebrow ? 'mt-1' : 'mt-3'} text-[16px] font-extrabold`}>Hi Rohit 👋</p>
        <p className="relative text-[11px] opacity-80">3 jobs today · 1 new</p>
        <div className="relative mt-3 grid grid-cols-3 gap-1.5">
          {['Today', 'Done', 'Earned'].map((k, i) => (
            <div key={k} className="rounded-xl bg-white/15 px-2 py-1.5 backdrop-blur-sm">
              <p className="text-[12px] font-extrabold">{['3', '12', '₹4.2k'][i]}</p>
              <p className="text-[8px] font-semibold opacity-80">{k}</p>
            </div>
          ))}
        </div>
        {theme && graphics.enabled && (
          <ThemeScene3D {...themeLook(theme, graphics)} className="-mx-4 mt-2 -mb-4 h-34" />
        )}
      </div>
      <div className="space-y-2 p-3">
        <div className="rounded-2xl bg-white p-2.5 shadow-sm">
          <p className="text-[10px] font-extrabold text-[#0B1220]">AC repair · Sector 21</p>
          <p className="text-[9px] text-gray-500">11:00 AM – 1:00 PM</p>
          <span className="mt-2 block rounded-lg py-1.5 text-center text-[10px] font-extrabold" style={{ background: accent, color: onAccent }}>Start drive</span>
        </div>
        <div className="h-10 rounded-2xl bg-white shadow-sm" />
        <div className="h-8 rounded-2xl bg-white shadow-sm" />
      </div>
    </div>
  );
}

function ChoiceCard({ title, text, on, onClick }: { title: string; text: string; on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`relative border-2 p-4 text-left transition-colors ${on ? 'border-[#3e8914] bg-[#3e8914]/5' : 'border-gray-200 hover:border-gray-300'}`}
    >
      {on && <span className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#3e8914] text-white"><Check className="h-3 w-3" /></span>}
      <p className="pr-6 font-bold text-[#233D4D]">{title}</p>
      <p className="mt-1 text-xs text-gray-500">{text}</p>
    </button>
  );
}

function ThemesForm({ initial }: { initial: VendorAppSettings }) {
  const save = useSaveVendorAppSettings();
  const { clipFor, progress } = useSceneClips();
  // "2 of 5" while the own look is made for each festival.
  const [making, setMaking] = useState('');
  const themesQ = useStoreThemes();
  const [mode, setMode] = useState<VendorThemeMode>(initial.themeMode ?? 'SAME_AS_CUSTOMER');
  const [picked, setPicked] = useState<Set<string>>(() => new Set(initial.themeKeys ?? []));
  const [graphicsMode, setGraphicsMode] = useState<VendorGraphicsMode>(initial.graphicsMode ?? 'SAME_AS_THEME');
  const [ownGraphics, setOwnGraphics] = useState<ThemeGraphics>(() => withGraphicsDefaults(initial.graphics ?? { enabled: true }));
  const [dirty, setDirty] = useState(false);
  const [now] = useState(() => Date.now());
  // A festival the admin clicked "Preview" on (null = what the app shows today).
  const [previewKey, setPreviewKey] = useState<string | null>(null);

  // Festivals = themes with a date window; ended ones are shown last, faded.
  const festivals = useMemo(() => {
    const order = { LIVE: 0, UPCOMING: 1, ENDED: 2 } as const;
    return (themesQ.data ?? [])
      .filter((t) => !t.isDefault && t.active && t.startsAt && t.endsAt)
      .sort((a, b) => order[windowState(a, now)] - order[windowState(b, now)] || new Date(a.startsAt!).getTime() - new Date(b.startsAt!).getTime());
  }, [themesQ.data, now]);

  const shown = festivals.filter((t) => windowState(t, now) !== 'ENDED' && (mode === 'SAME_AS_CUSTOMER' || (mode === 'PICK' && picked.has(t.key))));
  const liveNow = shown.find((t) => windowState(t, now) === 'LIVE') ?? null;
  const previewTheme = previewKey ? festivals.find((t) => t.key === previewKey) ?? null : null;
  const sketchTheme = previewTheme ?? liveNow;
  const sketchGraphics = graphicsMode === 'OFF' ? undefined : graphicsMode === 'CUSTOM' ? ownGraphics : sketchTheme?.graphics;
  const next = shown.find((t) => windowState(t, now) === 'UPCOMING') ?? null;

  const toggle = (key: string) => {
    setPicked((s) => { const n = new Set(s); if (n.has(key)) n.delete(key); else n.add(key); return n; });
    setDirty(true);
  };

  const chooseGraphics = (value: VendorGraphicsMode) => {
    setGraphicsMode(value);
    setDirty(true);
    // The 3D look is for festival days, so show one to look at while editing.
    if (value === 'CUSTOM' && !sketchTheme) setPreviewKey(festivals[0]?.key ?? null);
  };

  const ownLook = graphicsMode === 'CUSTOM' && ownGraphics.enabled;
  const clips = initial.graphicsClips ?? [];
  const savedClip = (key: string) => clips.find((clip) => clip.key === key);
  // Festivals scheduled after the own look was saved still need it made.
  const missing = ownLook && !dirty ? shown.filter((t) => savedClip(t.key)?.look !== lookId(themeLook(t, ownGraphics))) : [];

  const submit = async () => {
    try {
      const graphicsClips = [];
      if (ownLook) {
        for (const [i, t] of shown.entries()) {
          setMaking(`${i + 1} of ${shown.length}`);
          graphicsClips.push({ ...(await clipFor(themeLook(t, ownGraphics), savedClip(t.key))), key: t.key });
        }
      }
      await save.mutateAsync({ themeMode: mode, themeKeys: [...picked], graphicsMode, ...(graphicsMode === 'CUSTOM' ? { graphics: ownGraphics, graphicsClips } : {}) });
      setDirty(false);
      toast.success('Partner app theme saved. Phones pick it up on next open.');
    } catch (err) {
      toast.error(apiErrorMessage(err, err instanceof Error && !isAxiosError(err) ? err.message : 'Could not save the theme.'));
    } finally {
      setMaking('');
    }
  };

  return (
    <div className="grid grid-cols-1 gap-8 xl:grid-cols-5">
      <div className="space-y-6 xl:col-span-3">
        <Panel title="Festival look" icon={<Palette className="h-5 w-5" />}>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {MODES.map((m) => <ChoiceCard key={m.value} title={m.title} text={m.text} on={mode === m.value} onClick={() => { setMode(m.value); setDirty(true); }} />)}
          </div>
        </Panel>

        <Panel
          title="Scheduled festivals"
          icon={<CalendarHeart className="h-5 w-5" />}
          tone="orange"
          actions={<Link href="/dashboard/customer-app/themes" className="inline-flex items-center gap-1 text-xs font-bold text-[#2563eb] hover:underline">Design themes in Customer App<ExternalLink className="h-3 w-3" /></Link>}
        >
          {themesQ.isLoading ? (
            <div className="space-y-2">{Array.from({ length: 4 }, (_, i) => <div key={i} className="h-14 animate-pulse bg-gray-100" />)}</div>
          ) : festivals.length === 0 ? (
            <EmptyNote icon={<Sparkles className="h-5 w-5" />} title="No festivals scheduled" text="Schedule a festival under Customer App → App Themes, then choose here if the partner app should show it." />
          ) : (
            <div className="divide-y divide-gray-100 border-2 border-gray-100">
              {festivals.map((t) => {
                const state = windowState(t, now);
                const on = mode === 'SAME_AS_CUSTOMER' || (mode === 'PICK' && picked.has(t.key));
                const header = t.header?.length ? t.header : ['#0B1220'];
                return (
                  <label key={t._id} className={`flex items-center gap-3 px-4 py-3 ${mode === 'PICK' && state !== 'ENDED' ? 'cursor-pointer hover:bg-gray-50' : ''} ${state === 'ENDED' ? 'opacity-50' : ''}`}>
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-[#3e8914]"
                      checked={mode === 'OFF' ? false : on}
                      disabled={mode !== 'PICK' || state === 'ENDED'}
                      onChange={() => toggle(t.key)}
                    />
                    <span className="h-9 w-9 shrink-0 rounded-lg border border-gray-200" style={{ background: header.length > 1 ? `linear-gradient(160deg, ${header.join(', ')})` : header[0] }} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-[#4B1426]">{t.name}</span>
                      <span className="block text-[11px] text-gray-500">{fmt(t.startsAt)} → {fmt(t.endsAt)}</span>
                    </span>
                    <Pill tone={state === 'LIVE' ? 'green' : state === 'UPCOMING' ? 'blue' : 'gray'}>{state === 'LIVE' ? 'Live now' : state === 'UPCOMING' ? 'Upcoming' : 'Ended'}</Pill>
                    {mode !== 'OFF' && state !== 'ENDED' && <Pill tone={on ? 'green' : 'gray'}>{on ? 'In partner app' : 'Customer only'}</Pill>}
                    <ActionButton
                      size="sm"
                      tone={previewKey === t.key ? 'green' : 'outline'}
                      icon={<Eye className="h-3.5 w-3.5" />}
                      onClick={(e) => { e.preventDefault(); setPreviewKey(previewKey === t.key ? null : t.key); }}
                    >
                      {previewKey === t.key ? 'Previewing' : 'Preview'}
                    </ActionButton>
                  </label>
                );
              })}
            </div>
          )}
        </Panel>

        <Panel title="3D look" icon={<Box className="h-5 w-5" />}>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {GRAPHICS_MODES.map((m) => <ChoiceCard key={m.value} title={m.title} text={m.text} on={graphicsMode === m.value} onClick={() => chooseGraphics(m.value)} />)}
          </div>
          {mode === 'OFF' && graphicsMode !== 'OFF' && <p className="mt-3 text-xs font-semibold text-[#b45309]">The festival look is off above, so the partner app shows no 3D look either.</p>}
        </Panel>
        {graphicsMode === 'CUSTOM' && (
          <GraphicsEditor
            title="Own 3D look for the partner app"
            intro="Used on every festival this app shows. On “Match the theme” each festival brings its own scene."
            value={ownGraphics}
            onChange={(value) => { setOwnGraphics(value); setDirty(true); }}
          />
        )}

        <div className="flex items-center gap-3">
          <ActionButton tone="orange" icon={<Save className="h-4 w-4" />} loading={save.isPending || making !== ''} disabled={!dirty && missing.length === 0} onClick={() => void submit()}>{making ? `Making the 3D scenes, ${making}…${progress === null ? '' : ` ${Math.round(progress * 100)}%`}` : save.isPending ? 'Saving…' : 'Save theme'}</ActionButton>
          {making ? <span className="text-xs font-semibold text-gray-500">Keep this page open.</span>
            : dirty ? <span className="text-xs font-semibold text-[#b45309]">Unsaved changes</span>
            : missing.length > 0 ? <span className="text-xs font-semibold text-[#b45309]">{missing.map((t) => t.name).join(', ')}: not in your own 3D look yet. Save to add {missing.length === 1 ? 'it' : 'them'}.</span> : null}
        </div>
      </div>

      <Panel
        className="xl:col-span-2 xl:sticky xl:top-4 xl:self-start"
        title={previewTheme ? `Preview: ${previewTheme.name}` : 'Partner app right now'}
        icon={previewTheme ? <Eye className="h-5 w-5" /> : <Sparkles className="h-5 w-5" />}
        tone="navy"
        actions={previewTheme ? <ActionButton size="sm" tone="outline" icon={<RotateCcw className="h-3.5 w-3.5" />} onClick={() => setPreviewKey(null)}>Back to today</ActionButton> : null}
      >
        {previewTheme && (
          <p className="mb-3 text-[12px] text-gray-500">
            {fmt(previewTheme.startsAt)} → {fmt(previewTheme.endsAt)}
            {mode === 'OFF' || (mode === 'PICK' && !picked.has(previewTheme.key)) ? <span className="ml-1 font-semibold text-[#b45309]">· not shown in the partner app with the current choice</span> : null}
          </p>
        )}
        <PartnerHeaderSketch theme={sketchTheme} graphics={sketchGraphics} />
        <div className="mt-5 space-y-2 text-sm">
          <p className="flex items-center justify-between gap-2"><span className="font-semibold text-gray-500">Today</span><span className="font-bold text-[#233D4D]">{liveNow ? liveNow.name : 'Everyday look'}</span></p>
          <p className="flex items-center justify-between gap-2"><span className="font-semibold text-gray-500">Next festival</span><span className="font-bold text-[#233D4D]">{next ? `${next.name} · ${fmt(next.startsAt)}` : 'None scheduled'}</span></p>
        </div>
        <p className="mt-4 text-[11px] text-gray-500">The sketch uses the theme&apos;s header colours and greeting. Effects (lights, petals, snow…) animate on the phone.</p>
      </Panel>
    </div>
  );
}

export default function VendorAppThemesPage() {
  const q = useVendorAppSettings();
  return (
    <AdminPage title="Partner App Themes" subtitle="Festival looks for the CityCalls Field app — follow the customer app, pick festivals, or keep the everyday look.">
      {q.isLoading ? (
        <div className="grid grid-cols-1 gap-8 xl:grid-cols-5"><div className="h-80 animate-pulse bg-gray-100 xl:col-span-3" /><div className="h-80 animate-pulse bg-gray-100 xl:col-span-2" /></div>
      ) : q.isError || !q.data ? (
        <EmptyNote title="Could not load the settings" text={apiErrorMessage(q.error, 'Try again.')} />
      ) : (
        <ThemesForm key={q.data.updatedAt ?? 'new'} initial={q.data} />
      )}
    </AdminPage>
  );
}
