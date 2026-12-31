'use client';

import { useRef, useState } from 'react';
import { ImagePlus, MapPin, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { ActionButton, EmptyNote, INPUT, LABEL, Panel } from '@/components/admin-kit/AdminKit';
import { WebsiteNotConnected } from '@/components/settings/WebsiteNotConnected';
import { newDraftId } from '@/lib/draftId';
import { usePermission } from '@/lib/hooks/useAuth';
import { footerInput, useCityCallsFooter, useSaveCityCallsFooter } from '@/lib/hooks/useCityCallsFooter';
import { resolveFileUrl, useUploadFile } from '@/lib/hooks/useFiles';
import { type Office, type SiteSettingsResponse, useSiteSettings, useUpdateSiteSettings } from '@/lib/hooks/useSiteSettings';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';

const LOGO_TYPES = ['image/png', 'image/webp', 'image/jpeg'];
const MAX_OFFICES = 6;
const FOOTER_ADDRESSES = 4;

export function LogoCard() {
  const { data } = useSiteSettings();
  const update = useUpdateSiteSettings();
  const canEdit = usePermission('config', 'manageSettings');
  const [draftId] = useState(newDraftId);
  const upload = useUploadFile('WebsiteSettings', draftId, { skipGlobalToast: true });
  const input = useRef<HTMLInputElement>(null);

  async function save(logoUrl: string) {
    await update.mutateAsync({ logoUrl });
    toast.success(logoUrl ? 'New logo saved.' : 'The original logo is back.');
  }
  async function pick(file: File) {
    if (!LOGO_TYPES.includes(file.type)) return void toast.error('Choose a PNG, WebP or JPG picture.');
    if (file.size > 1024 * 1024) return void toast.error('Keep the logo under 1 MB, so every page opens fast.');
    try {
      const url = resolveFileUrl(await upload.upload(file, 'MARKETING_MEDIA'));
      await save(url);
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Could not save the logo. Please try again.'));
    }
  }

  const busy = upload.isPending || update.isPending;
  return (
    <Panel title="Website logo" icon={<ImagePlus className="h-5 w-5" />}>
      <WebsiteNotConnected />
      <div className="flex h-28 items-center justify-center bg-[#14181c] p-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {data?.logoUrl ? <img src={data.logoUrl} alt="Website logo" className="max-h-full max-w-full object-contain" /> : <span className="text-sm font-semibold text-white/70">The original CityCalls logo is used</span>}
      </div>
      <p className="my-3 text-xs text-gray-500">Header and footer of the website, on a black background. Best: a wide PNG or WebP without background, about 400 × 120.</p>
      <div className="flex flex-wrap gap-2">
        <ActionButton tone="navy" loading={busy} disabled={!canEdit || !data} onClick={() => input.current?.click()}>{data?.logoUrl ? 'Change logo' : 'Upload logo'}</ActionButton>
        {data?.logoUrl && <ActionButton tone="ghostRed" disabled={!canEdit || busy} onClick={() => void save('').catch((error) => toast.error(apiErrorMessage(error, 'Could not change it.')))}>Use the original</ActionButton>}
      </div>
      <input ref={input} type="file" hidden accept={LOGO_TYPES.join(',')} aria-label="Logo file" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void pick(file); }} />
    </Panel>
  );
}

export function OfficesCard() {
  const { data, isError, error } = useSiteSettings();
  if (isError) return <Panel title="Offices" icon={<MapPin className="h-5 w-5" />}><EmptyNote title="Could not load the offices" text={apiErrorMessage(error, 'Please try again.')} /></Panel>;
  if (!data) return <div className="h-60 animate-pulse bg-gray-100" aria-busy />;
  return <OfficesForm saved={data} />;
}

/** Google gives a whole <iframe …>; only its address is needed. */
const mapAddress = (pasted: string) => (pasted.match(/src=["']([^"']+)["']/)?.[1] ?? pasted).replaceAll('&amp;', '&').trim();

function OfficesForm({ saved }: { saved: SiteSettingsResponse }) {
  const update = useUpdateSiteSettings();
  const footer = useCityCallsFooter();
  const saveFooter = useSaveCityCallsFooter();
  const canEdit = usePermission('config', 'manageSettings');
  const canEditFooter = usePermission('marketing', 'edit') && !!footer.data;
  const [offices, setOffices] = useState<Office[]>(saved.offices);
  const [inFooter, setInFooter] = useState(true);
  const [error, setError] = useState('');
  const pending = update.isPending || saveFooter.isPending;
  const change = (index: number, patch: Partial<Office>) => setOffices((list) => list.map((office, i) => (i === index ? { ...office, ...patch } : office)));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    try {
      await update.mutateAsync({ offices });
      if (inFooter && canEditFooter) {
        await saveFooter.mutateAsync({ ...footerInput(footer.data!), addresses: offices.slice(0, FOOTER_ADDRESSES).map((office) => office.address.trim()) });
      }
      toast.success('Offices saved.');
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not save. Please try again.'));
    }
  };

  return (
    <Panel title="Offices" icon={<MapPin className="h-5 w-5" />} actions={<ActionButton size="sm" tone="navy" icon={<Plus className="h-3.5 w-3.5" />} disabled={!canEdit || pending || offices.length >= MAX_OFFICES} onClick={() => setOffices([...offices, { title: '', address: '', mapEmbed: '', directions: '' }])}>Add office</ActionButton>}>
      <form className="space-y-4" onSubmit={(event) => void submit(event)}>
        <WebsiteNotConnected />
        <p className="text-sm text-[#475569]">Addresses and maps for the contact page. The addresses in the footer do change at once.</p>
        {offices.length === 0 && <EmptyNote title="No office" text="The contact page shows no address and no map." />}
        {offices.map((office, index) => (
          <fieldset key={index} disabled={!canEdit || pending} className="grid gap-3 border-2 border-gray-200 p-3 sm:grid-cols-2">
            <div><label className={LABEL} htmlFor={`office-title-${index}`}>Name</label><input id={`office-title-${index}`} required maxLength={60} className={INPUT} value={office.title} placeholder="Noida Office" onChange={(e) => change(index, { title: e.target.value })} /></div>
            <div><label className={LABEL} htmlFor={`office-way-${index}`}>Directions link (optional)</label><input id={`office-way-${index}`} maxLength={1000} className={INPUT} value={office.directions} placeholder="https://maps.app.goo.gl/…" onChange={(e) => change(index, { directions: e.target.value.trim() })} /></div>
            <div className="sm:col-span-2"><label className={LABEL} htmlFor={`office-address-${index}`}>Address</label><input id={`office-address-${index}`} required maxLength={200} className={INPUT} value={office.address} onChange={(e) => change(index, { address: e.target.value })} /></div>
            <div className="sm:col-span-2"><label className={LABEL} htmlFor={`office-map-${index}`}>Map (optional)</label><input id={`office-map-${index}`} className={INPUT} value={office.mapEmbed} onChange={(e) => change(index, { mapEmbed: mapAddress(e.target.value) })} /><p className="mt-1 text-xs text-gray-500">In Google Maps: Share → Embed a map → Copy HTML. Paste it here.</p></div>
            <div className="sm:col-span-2"><ActionButton size="sm" tone="ghostRed" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => setOffices(offices.filter((_, i) => i !== index))}>Remove</ActionButton></div>
          </fieldset>
        ))}
        {canEditFooter && <label className="flex items-center gap-2 text-sm font-semibold text-[#334155]"><input type="checkbox" className="h-4 w-4 accent-[#3e8914]" checked={inFooter} onChange={(e) => setInFooter(e.target.checked)} />Show these addresses in the footer too (the first {FOOTER_ADDRESSES})</label>}
        {error && <p role="alert" className="text-sm font-semibold text-[#b91c1c]">{error}</p>}
        <ActionButton type="submit" tone="green" loading={pending} disabled={!canEdit}>Save offices</ActionButton>
      </form>
    </Panel>
  );
}
