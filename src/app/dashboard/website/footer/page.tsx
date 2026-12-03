'use client';

import { useState } from 'react';
import { Download, Info, LayoutGrid, Link2, List, MapPin, Phone, Plus, Trash2, Type } from 'lucide-react';
import Swal from 'sweetalert2';

import { FOOTER_LIMITS, FooterInput, FooterLink, FooterSaved, useCityCallsFooter, useSaveCityCallsFooter } from '@/lib/hooks/useCityCallsFooter';
import { formatDate, formatTime } from '@/lib/registrations/format';
import { Field } from '@/components/registrations/shared/Field';
import { FormCard } from '@/components/registrations/shared/FormCard';
import { PageShell } from '@/components/registrations/shared/PageShell';
import { CARD, CARD_TITLE, FIELD_INPUT } from '@/components/registrations/shared/styles';
import { ItemControls, SaveBar, errorMessage, move, warn } from '@/components/help-now/HelpNowShared';

// Website Section → Footer: everything in the citycalls.in footer — tagline,
// "Need Help?" box, Quick Links, Popular Services, Get In Touch, app badges
// and the bottom bar. (Logo: fixed; social icons: SEO Section → Social Media.)

const LINK_OK = (href: string) => href.startsWith('/') || href.startsWith('#') || /^https?:\/\//i.test(href);
const inputOf = (saved: FooterSaved): FooterInput => ({
  tagline: saved.tagline,
  helpTitle: saved.helpTitle,
  helpPhone: saved.helpPhone,
  helpHours: saved.helpHours,
  quickLinksTitle: saved.quickLinksTitle,
  quickLinks: saved.quickLinks.map((l) => ({ ...l })),
  servicesTitle: saved.servicesTitle,
  services: saved.services.map((l) => ({ ...l })),
  contactTitle: saved.contactTitle,
  phone: saved.phone,
  email: saved.email,
  addresses: [...saved.addresses],
  appTitle: saved.appTitle,
  playStoreUrl: saved.playStoreUrl,
  appStoreUrl: saved.appStoreUrl,
  copyright: saved.copyright,
  bottomLinks: saved.bottomLinks.map((l) => ({ ...l })),
});

type LinkListKey = 'quickLinks' | 'services' | 'bottomLinks';

// Label + URL rows with reorder / remove, and "Add Link".
function LinkEditor({ links, max, onChange, labelPlaceholder, hrefPlaceholder }: {
  links: FooterLink[];
  max: number;
  onChange: (links: FooterLink[]) => void;
  labelPlaceholder: string;
  hrefPlaceholder: string;
}) {
  const update = (index: number, patch: Partial<FooterLink>) => onChange(links.map((l, i) => (i === index ? { ...l, ...patch } : l)));
  return (
    <div className="space-y-2">
      <div className="hidden grid-cols-[24px_minmax(0,1fr)_minmax(0,1fr)_auto] gap-2 px-0.5 text-[10px] font-bold uppercase tracking-wider text-gray-400 sm:grid">
        <span />
        <span>Label</span>
        <span>URL / Path</span>
        <span className="w-[92px]" />
      </div>
      {links.map((link, index) => {
        const badHref = !!link.href && !LINK_OK(link.href);
        return (
          <div key={index} className="grid grid-cols-[24px_minmax(0,1fr)_auto] items-center gap-2 sm:grid-cols-[24px_minmax(0,1fr)_minmax(0,1fr)_auto]">
            <span className="text-center text-[11px] font-bold text-gray-400">{index + 1}</span>
            <input value={link.label} maxLength={60} onChange={(e) => update(index, { label: e.target.value })} placeholder={labelPlaceholder} className={FIELD_INPUT} aria-label={`Link ${index + 1} label`} />
            <input
              value={link.href}
              maxLength={500}
              onChange={(e) => update(index, { href: e.target.value.trim() })}
              placeholder={hrefPlaceholder}
              className={`${FIELD_INPUT} col-span-3 row-start-2 font-mono sm:col-span-1 sm:row-start-auto ${badHref ? 'border-red-400' : ''}`}
              aria-label={`Link ${index + 1} URL`}
            />
            <ItemControls
              index={index}
              count={links.length}
              label={`link ${index + 1}`}
              onMove={(by) => onChange(move(links, index, by))}
              onRemove={() => onChange(links.filter((_, i) => i !== index))}
            />
          </div>
        );
      })}
      {links.length < max && (
        <button
          type="button"
          onClick={() => onChange([...links, { label: '', href: '' }])}
          className="flex items-center gap-1.5 border-2 border-dashed border-[#3e8914]/40 px-3 py-1.5 text-[11px] font-bold text-[#3e8914] hover:bg-[#3e8914]/5"
        >
          <Plus className="h-3.5 w-3.5" /> Add Link
        </button>
      )}
    </div>
  );
}

function FooterForm({ saved }: { saved: FooterSaved }) {
  const [initial, setInitial] = useState(() => inputOf(saved));
  const [form, setForm] = useState(initial);
  const save = useSaveCityCallsFooter();
  const set = <K extends keyof FooterInput>(key: K, value: FooterInput[K]) => setForm((prev) => ({ ...prev, [key]: value }));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const lists: [LinkListKey, string][] = [['quickLinks', 'Quick Links'], ['services', 'Popular Services'], ['bottomLinks', 'Bottom bar links']];
    for (const [key, name] of lists) {
      const bad = form[key].findIndex((l) => !l.label.trim() || !l.href.trim() || !LINK_OK(l.href));
      if (bad >= 0) return warn('Check Links', `${name}: link ${bad + 1} needs a label and a URL starting with /, # or https://`);
    }
    for (const [url, name] of [[form.playStoreUrl, 'Google Play'], [form.appStoreUrl, 'App Store']] as const) {
      if (url && !LINK_OK(url)) return warn('Check App Link', `${name} link must start with /, # or https:// (or leave it empty to hide the badge).`);
    }
    const addresses = form.addresses.map((a) => a.trim()).filter(Boolean);
    try {
      const result = await save.mutateAsync({ ...form, addresses });
      const next = inputOf(result);
      setForm(next);
      setInitial(next);
      void Swal.fire({ icon: 'success', title: 'Updated!', text: 'Footer saved — the website shows it within a minute.', confirmButtonColor: '#3e8914', timer: 1800, showConfirmButton: false });
    } catch (error) {
      void Swal.fire({ icon: 'error', title: 'Could not save footer', text: errorMessage(error), confirmButtonColor: '#3e8914' });
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="grid grid-cols-1 gap-8 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <FormCard icon={Type} title="Brand & Help Box" hint="The line under the logo, and the “Need Help? Call Us” box.">
          <div className="space-y-4">
            <Field label="Tagline">
              <textarea rows={2} value={form.tagline} maxLength={300} onChange={(e) => set('tagline', e.target.value)} className={`${FIELD_INPUT} resize-none`} />
            </Field>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <Field label="Box Title">
                <input value={form.helpTitle} maxLength={60} onChange={(e) => set('helpTitle', e.target.value)} placeholder="Need Help? Call Us" className={FIELD_INPUT} />
              </Field>
              <Field label="Phone" hint="Empty hides the box.">
                <input value={form.helpPhone} maxLength={30} onChange={(e) => set('helpPhone', e.target.value)} placeholder="+91 74288 08884" className={FIELD_INPUT} />
              </Field>
              <Field label="Timings">
                <input value={form.helpHours} maxLength={80} onChange={(e) => set('helpHours', e.target.value)} placeholder="Mon - Sun: 8:00 AM - 8:00 PM" className={FIELD_INPUT} />
              </Field>
            </div>
          </div>
        </FormCard>

        <FormCard icon={Link2} title="Quick Links" hint={`Up to ${FOOTER_LIMITS.links} links, in this order.`}>
          <div className="space-y-3">
            <Field label="Column Heading">
              <input value={form.quickLinksTitle} maxLength={40} onChange={(e) => set('quickLinksTitle', e.target.value)} placeholder="Quick Links" className={`${FIELD_INPUT} md:w-1/2`} />
            </Field>
            <LinkEditor links={form.quickLinks} max={FOOTER_LIMITS.links} onChange={(v) => set('quickLinks', v)} labelPlaceholder="e.g. About Us" hrefPlaceholder="/about" />
          </div>
        </FormCard>

        <FormCard icon={List} title="Popular Services" hint={`Up to ${FOOTER_LIMITS.links} service links, in this order.`}>
          <div className="space-y-3">
            <Field label="Column Heading">
              <input value={form.servicesTitle} maxLength={40} onChange={(e) => set('servicesTitle', e.target.value)} placeholder="Popular Services" className={`${FIELD_INPUT} md:w-1/2`} />
            </Field>
            <LinkEditor links={form.services} max={FOOTER_LIMITS.links} onChange={(v) => set('services', v)} labelPlaceholder="e.g. AC Service" hrefPlaceholder="/services/ac-service" />
          </div>
        </FormCard>

        <FormCard icon={MapPin} title="Get In Touch" hint="Phone, email and office addresses. Empty phone / email are hidden.">
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <Field label="Column Heading">
                <input value={form.contactTitle} maxLength={40} onChange={(e) => set('contactTitle', e.target.value)} placeholder="Get In Touch" className={FIELD_INPUT} />
              </Field>
              <Field label="Phone">
                <input value={form.phone} maxLength={30} onChange={(e) => set('phone', e.target.value)} placeholder="+91 74288 08884" className={FIELD_INPUT} />
              </Field>
              <Field label="Email">
                <input type="email" value={form.email} maxLength={120} onChange={(e) => set('email', e.target.value.trim())} placeholder="support@citycalls.in" className={FIELD_INPUT} />
              </Field>
            </div>
            <div className="space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Addresses (up to {FOOTER_LIMITS.addresses})</p>
              {form.addresses.map((address, index) => (
                <div key={index} className="flex items-start gap-2">
                  <MapPin className="mt-2 h-4 w-4 shrink-0 text-[#3e8914]" />
                  <textarea
                    rows={2}
                    value={address}
                    maxLength={200}
                    onChange={(e) => set('addresses', form.addresses.map((a, i) => (i === index ? e.target.value : a)))}
                    className={`${FIELD_INPUT} resize-none`}
                    aria-label={`Address ${index + 1}`}
                  />
                  <button
                    type="button"
                    onClick={() => set('addresses', form.addresses.filter((_, i) => i !== index))}
                    className="flex h-8 w-8 shrink-0 items-center justify-center border-2 border-red-200 bg-red-50 text-red-600 hover:bg-red-100"
                    aria-label={`Remove address ${index + 1}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              {form.addresses.length < FOOTER_LIMITS.addresses && (
                <button
                  type="button"
                  onClick={() => set('addresses', [...form.addresses, ''])}
                  className="flex items-center gap-1.5 border-2 border-dashed border-[#3e8914]/40 px-3 py-1.5 text-[11px] font-bold text-[#3e8914] hover:bg-[#3e8914]/5"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Address
                </button>
              )}
            </div>
          </div>
        </FormCard>

        <FormCard icon={Download} title="Download Our App" hint="Store badge links. Leave one empty to hide that badge; both empty hide the block.">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <Field label="Heading">
              <input value={form.appTitle} maxLength={40} onChange={(e) => set('appTitle', e.target.value)} placeholder="Download Our App" className={FIELD_INPUT} />
            </Field>
            <Field label="Google Play Link">
              <input value={form.playStoreUrl} maxLength={500} onChange={(e) => set('playStoreUrl', e.target.value.trim())} placeholder="https://play.google.com/store/apps/details?id=…" className={`${FIELD_INPUT} font-mono`} />
            </Field>
            <Field label="App Store Link">
              <input value={form.appStoreUrl} maxLength={500} onChange={(e) => set('appStoreUrl', e.target.value.trim())} placeholder="https://apps.apple.com/…" className={`${FIELD_INPUT} font-mono`} />
            </Field>
          </div>
        </FormCard>

        <FormCard icon={Phone} title="Bottom Bar" hint="“© <current year>” is added in front of the text automatically.">
          <div className="space-y-3">
            <Field label="Copyright Text">
              <input value={form.copyright} maxLength={150} onChange={(e) => set('copyright', e.target.value)} placeholder="Citytimes India Co. All rights reserved." className={FIELD_INPUT} />
            </Field>
            <LinkEditor links={form.bottomLinks} max={FOOTER_LIMITS.bottomLinks} onChange={(v) => set('bottomLinks', v)} labelPlaceholder="e.g. Privacy Policy" hrefPlaceholder="/privacy" />
          </div>
        </FormCard>
      </div>

      <div className="lg:col-span-1">
        <div className="space-y-6 lg:sticky lg:top-4">
          <section className={CARD}>
            <h2 className={`${CARD_TITLE} mb-3`}><LayoutGrid className="h-4 w-4" /> Live Preview</h2>
            <div className="space-y-3 bg-[#030a0c] p-3 text-white/85">
              <p className="text-[8px] leading-snug">{form.tagline}</p>
              {form.helpPhone && (
                <div className="w-max rounded border border-white/10 px-2 py-1">
                  <p className="text-[7px]">{form.helpTitle}</p>
                  <p className="text-[10px] font-semibold text-[#6ebe26]">{form.helpPhone}</p>
                  <p className="text-[6.5px] text-white/60">{form.helpHours}</p>
                </div>
              )}
              <div className="grid grid-cols-3 gap-2">
                {[[form.quickLinksTitle, form.quickLinks], [form.servicesTitle, form.services]].map(([title, links], i) => (
                  <div key={i}>
                    <p className="mb-1 text-[7px] font-bold uppercase text-[#6ebe26]">{title as string}</p>
                    {(links as FooterLink[]).map((l, j) => <p key={j} className="truncate text-[7px]">› {l.label || '—'}</p>)}
                  </div>
                ))}
                <div>
                  <p className="mb-1 text-[7px] font-bold uppercase text-[#6ebe26]">{form.contactTitle}</p>
                  {form.phone && <p className="text-[7px]">{form.phone}</p>}
                  {form.email && <p className="truncate text-[7px]">{form.email}</p>}
                  {form.addresses.filter(Boolean).map((a, k) => <p key={k} className="mt-0.5 text-[6.5px] leading-snug text-white/70">{a}</p>)}
                </div>
              </div>
              <div className="flex items-center justify-between border-t border-white/10 pt-1.5 text-[6.5px]">
                <span>© {new Date().getFullYear()} {form.copyright}</span>
                <span>{form.bottomLinks.map((l) => l.label).join(' | ')}</span>
              </div>
            </div>
            <p className="mt-2 flex items-start gap-1 text-[10px] font-medium text-gray-400">
              <Info className="mt-px h-3 w-3 shrink-0" /> Social icons come from SEO Section → Social Media.
            </p>
          </section>
          <SaveBar saving={save.isPending} label="Save Footer" onUndo={() => setForm(initial)} />
        </div>
      </div>
    </form>
  );
}

export default function CityCallsFooterPage() {
  const { data, isLoading, isError } = useCityCallsFooter();
  let body;
  if (isLoading) body = <div className="flex min-h-[40vh] items-center justify-center"><LayoutGrid className="h-6 w-6 animate-pulse text-gray-300" /></div>;
  else if (isError || !data) body = <div className="flex min-h-[40vh] items-center justify-center text-sm font-bold text-red-600">Could not load the footer.</div>;
  else body = <FooterForm saved={data} />;

  return (
    <PageShell
      title="Footer"
      description={
        <>
          The citycalls.in footer — tagline, help box, Quick Links, Popular Services, Get In Touch, app links and the bottom bar.
          {data?.saved && data.updatedBy && data.updatedAt && (
            <> Last updated by <strong className="text-[#4B1426]">{data.updatedBy.name}</strong>, {formatDate(data.updatedAt)}, {formatTime(data.updatedAt)}.</>
          )}
        </>
      }
    >
      {body}
    </PageShell>
  );
}
