'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { ArrowDown, ArrowUp, Eye, EyeOff, Images, Plus, Save, Settings2, Trash2 } from 'lucide-react';
import { useSaveVendorAppSettings, useVendorAppSettings, type VendorAppBanner, type VendorAppSettings } from '@/lib/hooks/useVendorApp';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import { ActionButton, AdminPage, EmptyNote, INPUT, LABEL, Panel, Pill } from '@/components/admin-kit/AdminKit';

// What the partner app reads at start: how long a technician has to accept
// a job, the support numbers on the help screen, whether the "Become a
// partner" form is open, and the banners on the home screen.

const MAX_BANNERS = 8;
const blankBanner = (): VendorAppBanner => ({ tag: 'Tip', title: '', body: '', imageUrl: '', active: true });

function SettingsForm({ initial }: { initial: VendorAppSettings }) {
  const save = useSaveVendorAppSettings();
  const [accept, setAccept] = useState(initial.acceptMinutes != null ? String(initial.acceptMinutes) : '');
  const [phone, setPhone] = useState(initial.supportPhone ?? '');
  const [whatsapp, setWhatsapp] = useState(initial.supportWhatsapp ?? '');
  const [signupsOpen, setSignupsOpen] = useState(initial.signupsOpen);
  const [banners, setBanners] = useState<VendorAppBanner[]>(() => [...(initial.banners ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)));
  const [dirty, setDirty] = useState(false);
  const touch = () => setDirty(true);

  const edit = (i: number, patch: Partial<VendorAppBanner>) => { setBanners((b) => b.map((x, j) => (j === i ? { ...x, ...patch } : x))); touch(); };
  const move = (i: number, dir: -1 | 1) => { setBanners((b) => { const n = [...b]; const t = n[i + dir]; if (!t) return b; n[i + dir] = n[i]; n[i] = t; return n; }); touch(); };
  const remove = (i: number) => { setBanners((b) => b.filter((_, j) => j !== i)); touch(); };

  const submit = async () => {
    const mins = accept.trim() === '' ? null : Number(accept);
    if (mins !== null && (!Number.isInteger(mins) || mins < 1 || mins > 1440)) { toast.error('Accept time must be 1 to 1440 minutes, or empty for the default.'); return; }
    for (const p of [phone, whatsapp]) if (p.trim() && !/^(\+91)?[6-9]\d{9}$/.test(p.trim().replace(/\s/g, ''))) { toast.error('Support numbers must be a 10-digit mobile number (optionally +91).'); return; }
    const bad = banners.findIndex((b) => !b.title.trim() || !b.body.trim());
    if (bad >= 0) { toast.error(`Banner ${bad + 1} needs a title and a line of text.`); return; }
    try {
      const saved = await save.mutateAsync({
        acceptMinutes: mins,
        supportPhone: phone.trim().replace(/\s/g, ''),
        supportWhatsapp: whatsapp.trim().replace(/\s/g, ''),
        signupsOpen,
        banners: banners.map((b, i) => ({ tag: b.tag.trim() || 'Tip', title: b.title.trim(), body: b.body.trim(), imageUrl: b.imageUrl?.trim() || undefined, active: b.active, order: i })),
      });
      setBanners([...(saved.banners ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)));
      setDirty(false);
      toast.success('Partner app settings saved. Apps pick them up on next open.');
    } catch (err) { toast.error(apiErrorMessage(err, 'Could not save the settings.')); }
  };

  return (
    <div className="grid grid-cols-1 gap-8 xl:grid-cols-5">
      <div className="space-y-6 xl:col-span-2">
        <Panel title="Jobs & support" icon={<Settings2 className="h-5 w-5" />}>
          <div className="space-y-4">
            <div>
              <label className={LABEL} htmlFor="accept">Time to accept a new job (minutes)</label>
              <input id="accept" className={INPUT} inputMode="numeric" placeholder="Default (15)" value={accept} onChange={(e) => { setAccept(e.target.value.replace(/\D/g, '').slice(0, 3)); touch(); }} />
              <p className="mt-1 text-[11px] text-gray-500">After this, an unaccepted job goes back to the office to re-assign. Leave empty for the server default.</p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className={LABEL} htmlFor="phone">Support phone</label>
                <input id="phone" className={INPUT} inputMode="tel" placeholder="+91…" value={phone} onChange={(e) => { setPhone(e.target.value); touch(); }} />
              </div>
              <div>
                <label className={LABEL} htmlFor="wa">Support WhatsApp</label>
                <input id="wa" className={INPUT} inputMode="tel" placeholder="+91…" value={whatsapp} onChange={(e) => { setWhatsapp(e.target.value); touch(); }} />
              </div>
            </div>
          </div>
        </Panel>
        <Panel title="Partner sign-up" tone="orange">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="font-semibold text-[#334155]">“Become a partner” form</p>
              <p className="mt-1 text-xs text-gray-500">When on, new vendors can apply from the partner app login screen. Requests land in Partner Requests for approval.</p>
            </div>
            <button type="button" role="switch" aria-checked={signupsOpen} onClick={() => { setSignupsOpen((v) => !v); touch(); }} className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${signupsOpen ? 'bg-[#3e8914]' : 'bg-gray-300'}`}>
              <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${signupsOpen ? 'left-6' : 'left-1'}`} />
            </button>
          </div>
          <div className="mt-3"><Pill tone={signupsOpen ? 'green' : 'gray'}>{signupsOpen ? 'Open' : 'Closed'}</Pill></div>
        </Panel>
        <div className="flex items-center gap-3">
          <ActionButton tone="orange" icon={<Save className="h-4 w-4" />} loading={save.isPending} disabled={!dirty} onClick={() => void submit()}>{save.isPending ? 'Saving…' : 'Save settings'}</ActionButton>
          {dirty && <span className="text-xs font-semibold text-[#b45309]">Unsaved changes</span>}
        </div>
      </div>

      <Panel
        className="xl:col-span-3"
        title={`Home banners (${banners.length}/${MAX_BANNERS})`}
        icon={<Images className="h-5 w-5" />}
        tone="orange"
        actions={<ActionButton size="sm" tone="navy" icon={<Plus className="h-3.5 w-3.5" />} disabled={banners.length >= MAX_BANNERS} onClick={() => { setBanners((b) => [...b, blankBanner()]); touch(); }}>Add banner</ActionButton>}
      >
        {banners.length === 0 ? (
          <EmptyNote icon={<Images className="h-5 w-5" />} title="No banners" text="The app shows its built-in tips until you add your own." />
        ) : (
          <div className="space-y-3">
            {banners.map((b, i) => (
              <div key={b._id ?? `new-${i}`} className={`border-2 p-4 ${b.active ? 'border-gray-200' : 'border-dashed border-gray-200 bg-gray-50 opacity-80'}`}>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-[#233D4D]">Banner {i + 1}{!b.active && <span className="ml-2 text-xs font-semibold text-gray-400">hidden</span>}</p>
                  <div className="flex items-center gap-1">
                    <ActionButton size="sm" tone="gray" className="h-7 w-7 px-0" title="Move up" disabled={i === 0} onClick={() => move(i, -1)} icon={<ArrowUp className="h-3.5 w-3.5" />} />
                    <ActionButton size="sm" tone="gray" className="h-7 w-7 px-0" title="Move down" disabled={i === banners.length - 1} onClick={() => move(i, 1)} icon={<ArrowDown className="h-3.5 w-3.5" />} />
                    <ActionButton size="sm" tone="gray" className="h-7 w-7 px-0" title={b.active ? 'Hide' : 'Show'} onClick={() => edit(i, { active: !b.active })} icon={b.active ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />} />
                    <ActionButton size="sm" tone="ghostRed" className="h-7 w-7 px-0" title="Remove" onClick={() => remove(i)} icon={<Trash2 className="h-3.5 w-3.5" />} />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
                  <div>
                    <label className={LABEL}>Tag</label>
                    <input className={INPUT} maxLength={20} value={b.tag} onChange={(e) => edit(i, { tag: e.target.value })} />
                  </div>
                  <div className="md:col-span-3">
                    <label className={LABEL}>Title</label>
                    <input className={INPUT} maxLength={60} placeholder="e.g. Finish 5 jobs, earn a bonus" value={b.title} onChange={(e) => edit(i, { title: e.target.value })} />
                  </div>
                  <div className="md:col-span-4">
                    <label className={LABEL}>Text</label>
                    <input className={INPUT} maxLength={140} placeholder="One short line" value={b.body} onChange={(e) => edit(i, { body: e.target.value })} />
                  </div>
                  <div className="md:col-span-4">
                    <label className={LABEL}>Image URL (optional)</label>
                    <input className={INPUT} maxLength={500} placeholder="https://…" value={b.imageUrl ?? ''} onChange={(e) => edit(i, { imageUrl: e.target.value })} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}

export default function VendorAppSettingsPage() {
  const q = useVendorAppSettings();
  return (
    <AdminPage title="Partner App Settings" subtitle="Accept time, support numbers, sign-up form and home banners for the CityCalls Field app.">
      {q.isLoading ? (
        <div className="grid grid-cols-1 gap-8 xl:grid-cols-5"><div className="h-72 animate-pulse bg-gray-100 xl:col-span-2" /><div className="h-72 animate-pulse bg-gray-100 xl:col-span-3" /></div>
      ) : q.isError || !q.data ? (
        <EmptyNote title="Could not load the settings" text={apiErrorMessage(q.error, 'Try again.')} />
      ) : (
        <SettingsForm key={q.data.updatedAt ?? 'new'} initial={q.data} />
      )}
    </AdminPage>
  );
}
