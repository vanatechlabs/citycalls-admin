'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { CalendarHeart, Check, ExternalLink, Palette, Save, Sparkles } from 'lucide-react';
import { useSaveVendorAppSettings, useVendorAppSettings, type VendorAppSettings, type VendorThemeMode } from '@/lib/hooks/useVendorApp';
import { apiErrorMessage, useStoreThemes, type StoreThemeDoc } from '@/lib/hooks/useStorefront';
import { ActionButton, AdminPage, EmptyNote, Panel, Pill } from '@/components/admin-kit/AdminKit';

// The festival look of the CityCalls Field (partner) app. Themes are
// designed once under Customer App → App Themes; here the admin decides
// whether the partner app follows all of them, only some, or none.

const MODES: { value: VendorThemeMode; title: string; text: string }[] = [
  { value: 'SAME_AS_CUSTOMER', title: 'Same as customer app', text: 'Every festival scheduled for the customer app also dresses up the partner app, on the same days.' },
  { value: 'PICK', title: 'Only festivals I pick', text: 'Choose which scheduled festivals the partner app shows. The rest stay customer-only.' },
  { value: 'OFF', title: 'No festival look', text: 'The partner app always uses its everyday look.' },
];

const fmt = (iso?: string) => (iso ? new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: 'numeric', minute: '2-digit' }) : '');

function windowState(t: StoreThemeDoc, now: number): 'LIVE' | 'UPCOMING' | 'ENDED' {
  const start = t.startsAt ? new Date(t.startsAt).getTime() : 0;
  const end = t.endsAt ? new Date(t.endsAt).getTime() : Infinity;
  if (end <= now) return 'ENDED';
  return start <= now ? 'LIVE' : 'UPCOMING';
}

// A small sketch of the partner app's home header in a theme's colours.
function PartnerHeaderSketch({ theme }: { theme: StoreThemeDoc | null }) {
  const header = theme?.header?.length ? theme.header : ['#0B1220', '#15301C'];
  const bg = header.length > 1 ? `linear-gradient(160deg, ${header.join(', ')})` : header[0];
  return (
    <div className="mx-auto w-full max-w-70 overflow-hidden rounded-[28px] border-4 border-[#0B1220] bg-[#F3F5F8] shadow-lg">
      <div className="px-4 pt-4 pb-5 text-white" style={{ background: bg }}>
        <div className="flex items-center justify-between">
          <span className="rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-extrabold tracking-wide">CityCalls</span>
          <span className="h-6 w-6 rounded-full bg-white/20" />
        </div>
        {theme?.eyebrow && <p className="mt-3 text-[10px] font-bold tracking-wider uppercase opacity-90">{theme.eyebrow.replace('{year}', String(new Date().getFullYear()))}</p>}
        <p className={`${theme?.eyebrow ? 'mt-1' : 'mt-3'} text-[15px] font-extrabold`}>Hi Rohit 👋</p>
        <p className="text-[11px] opacity-80">3 jobs today · 1 new</p>
      </div>
      <div className="space-y-2 p-3">
        <div className="h-12 rounded-2xl bg-white shadow-sm" />
        <div className="h-12 rounded-2xl bg-white shadow-sm" />
        <div className="h-8 rounded-2xl bg-white shadow-sm" />
      </div>
    </div>
  );
}

function ThemesForm({ initial }: { initial: VendorAppSettings }) {
  const save = useSaveVendorAppSettings();
  const themesQ = useStoreThemes();
  const [mode, setMode] = useState<VendorThemeMode>(initial.themeMode ?? 'SAME_AS_CUSTOMER');
  const [picked, setPicked] = useState<Set<string>>(() => new Set(initial.themeKeys ?? []));
  const [dirty, setDirty] = useState(false);
  const [now] = useState(() => Date.now());

  // Festivals = themes with a date window; ended ones are shown last, faded.
  const festivals = useMemo(() => {
    const order = { LIVE: 0, UPCOMING: 1, ENDED: 2 } as const;
    return (themesQ.data ?? [])
      .filter((t) => !t.isDefault && t.active && t.startsAt && t.endsAt)
      .sort((a, b) => order[windowState(a, now)] - order[windowState(b, now)] || new Date(a.startsAt!).getTime() - new Date(b.startsAt!).getTime());
  }, [themesQ.data, now]);

  const shown = festivals.filter((t) => windowState(t, now) !== 'ENDED' && (mode === 'SAME_AS_CUSTOMER' || (mode === 'PICK' && picked.has(t.key))));
  const liveNow = shown.find((t) => windowState(t, now) === 'LIVE') ?? null;
  const next = shown.find((t) => windowState(t, now) === 'UPCOMING') ?? null;

  const toggle = (key: string) => {
    setPicked((s) => { const n = new Set(s); if (n.has(key)) n.delete(key); else n.add(key); return n; });
    setDirty(true);
  };

  const submit = async () => {
    try {
      await save.mutateAsync({ themeMode: mode, themeKeys: [...picked] });
      setDirty(false);
      toast.success('Partner app theme saved. Phones pick it up on next open.');
    } catch (err) { toast.error(apiErrorMessage(err, 'Could not save the theme.')); }
  };

  return (
    <div className="grid grid-cols-1 gap-8 xl:grid-cols-5">
      <div className="space-y-6 xl:col-span-3">
        <Panel title="Festival look" icon={<Palette className="h-5 w-5" />}>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {MODES.map((m) => (
              <button
                key={m.value}
                type="button"
                onClick={() => { setMode(m.value); setDirty(true); }}
                className={`relative border-2 p-4 text-left transition-colors ${mode === m.value ? 'border-[#3e8914] bg-[#3e8914]/5' : 'border-gray-200 hover:border-gray-300'}`}
              >
                {mode === m.value && <span className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#3e8914] text-white"><Check className="h-3 w-3" /></span>}
                <p className="pr-6 font-bold text-[#233D4D]">{m.title}</p>
                <p className="mt-1 text-xs text-gray-500">{m.text}</p>
              </button>
            ))}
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
                  </label>
                );
              })}
            </div>
          )}
        </Panel>

        <div className="flex items-center gap-3">
          <ActionButton tone="orange" icon={<Save className="h-4 w-4" />} loading={save.isPending} disabled={!dirty} onClick={() => void submit()}>{save.isPending ? 'Saving…' : 'Save theme'}</ActionButton>
          {dirty && <span className="text-xs font-semibold text-[#b45309]">Unsaved changes</span>}
        </div>
      </div>

      <Panel className="xl:col-span-2" title="Partner app right now" icon={<Sparkles className="h-5 w-5" />} tone="navy">
        <PartnerHeaderSketch theme={liveNow} />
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
