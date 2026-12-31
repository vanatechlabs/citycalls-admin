'use client';

import { useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { Save, Settings2, Type } from 'lucide-react';
import { useSaveVendorAppSettings, useVendorAppSettings, type VendorAppBanner, type VendorAppSettings } from '@/lib/hooks/useVendorApp';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import { ActionButton, AdminPage, EmptyNote, INPUT, LABEL, Panel, Pill } from '@/components/admin-kit/AdminKit';
import { usePermission } from '@/lib/hooks/useAuth';
import PartnerBanners from '@/components/tips/PartnerBanners';
import { bannerBody, bannerProblem } from '@/lib/partnerBanners';
import PartnerHomeSections from '@/components/tips/PartnerHomeSections';

// What the partner app reads at start: how long a technician has to accept
// a job, the support numbers on the help screen, whether the "Become a
// partner" form is open, and the sections and banners of the home screen.

function SettingsForm({ initial }: { initial: VendorAppSettings }) {
  const save = useSaveVendorAppSettings();
  const [accept, setAccept] = useState(initial.acceptMinutes != null ? String(initial.acceptMinutes) : '');
  const [phone, setPhone] = useState(initial.supportPhone ?? '');
  const [whatsapp, setWhatsapp] = useState(initial.supportWhatsapp ?? '');
  const [signupsOpen, setSignupsOpen] = useState(initial.signupsOpen);
  const [banners, setBanners] = useState<VendorAppBanner[]>(() => [...(initial.banners ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)));
  const [home, setHome] = useState(initial.home);
  const mayOpenTexts = usePermission('marketing', 'view');
  const [dirty, setDirty] = useState(false);
  const touch = () => setDirty(true);

  const submit = async () => {
    const mins = accept.trim() === '' ? null : Number(accept);
    if (mins !== null && (!Number.isInteger(mins) || mins < 1 || mins > 1440)) { toast.error('Accept time must be 1 to 1440 minutes, or empty for the default.'); return; }
    for (const p of [phone, whatsapp]) if (p.trim() && !/^(\+91)?[6-9]\d{9}$/.test(p.trim().replace(/\s/g, ''))) { toast.error('Support numbers must be a 10-digit mobile number (optionally +91).'); return; }
    const problems = banners.map(bannerProblem);
    const bad = problems.findIndex((problem) => problem !== null);
    if (bad >= 0) { toast.error(`Banner ${bad + 1}: ${problems[bad]}`); return; }
    try {
      const saved = await save.mutateAsync({
        acceptMinutes: mins,
        supportPhone: phone.trim().replace(/\s/g, ''),
        supportWhatsapp: whatsapp.trim().replace(/\s/g, ''),
        signupsOpen,
        banners: banners.map(bannerBody),
        home,
      });
      setBanners([...(saved.banners ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)));
      setHome(saved.home);
      setDirty(false);
      toast.success('Partner app settings saved. Apps pick them up on next open.');
    } catch (err) { toast.error(apiErrorMessage(err, 'Could not save the settings.')); }
  };

  return (
    <div className="grid grid-cols-1 gap-8 sm:zoom-[0.75] xl:grid-cols-5">
      <div className="min-w-0 space-y-6 xl:col-span-2">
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
        <PartnerHomeSections home={home} onChange={(next) => { setHome(next); touch(); }} />
        {mayOpenTexts && (
          <Link href="/dashboard/customer-app/tips?view=texts&app=vendor" className="flex items-center gap-2 border-2 border-gray-200 bg-white p-4 text-sm font-semibold text-[#3e8914] hover:border-[#3e8914]"><Type className="h-4 w-4" /> Change the other words in the partner app</Link>
        )}
        <div className={`flex items-center gap-3 ${dirty ? 'fixed right-4 bottom-4 z-30 border-2 border-gray-200 bg-white p-3 shadow-lg' : ''}`}>
          <ActionButton tone="orange" icon={<Save className="h-4 w-4" />} loading={save.isPending} disabled={!dirty} onClick={() => void submit()}>{save.isPending ? 'Saving…' : 'Save settings'}</ActionButton>
          {dirty && <span className="text-xs font-semibold text-[#b45309]">Unsaved changes</span>}
        </div>
      </div>

      <PartnerBanners className="min-w-0 xl:col-span-3" banners={banners} themes={initial.tipThemes} onChange={(next) => { setBanners(next); touch(); }} />
    </div>
  );
}

export default function VendorAppSettingsPage() {
  const q = useVendorAppSettings();
  return (
    <AdminPage title="Partner App Settings" subtitle="Accept time, support numbers, sign-up form and the home screen for the CityCalls Field app." zoom={false}>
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
