'use client';

import { useState } from 'react';
import type { AxiosError } from 'axios';
import { Download, Info, LayoutGrid, Link2, List, MapPin, Megaphone, Phone, Plus, Type } from 'lucide-react';
import Swal from 'sweetalert2';

import type { ApiErrorEnvelope } from '@/lib/api/client';
import { HiGlowSection, useHiGlowRefOptions, useSaveHiGlowSection } from '@/lib/hooks/useHiGlowContent';
import { Field } from '@/components/registrations/shared/Field';
import { FormCard } from '@/components/registrations/shared/FormCard';
import { CARD, CARD_TITLE, FIELD_INPUT } from '@/components/registrations/shared/styles';
import { ItemControls, SaveBar, move, warn } from '@/components/help-now/HelpNowShared';
import { AddressEditor, FooterLink, LINK_OK, LinkEditor, badLinkIndex } from '@/components/website/FooterFields';

// HiGlow → Footer, laid out like CityCalls Web → Footer. Saved as the HiGlow
// "settings" section (backend higlowContent.spec.ts); phone, WhatsApp, email,
// addresses and hours also show on the contact page and floating buttons.

const MAX_LINKS = 12;
const MAX_SERVICES = 12;
const MAX_ADDRESSES = 4;

interface HiGlowFooter {
  ctaEyebrow: string;
  ctaHeading: string;
  ctaHighlight: string;
  tagline: string;
  description: string;
  exploreHeading: string;
  exploreLinks: FooterLink[];
  servicesHeading: string;
  services: { service: string }[];
  contactHeading: string;
  phone: string;
  whatsapp: string;
  email: string;
  addresses: string[];
  hours: string;
  instagram: string;
  facebook: string;
  youtube: string;
  showApps: boolean;
  appHeading: string;
  playStoreUrl: string;
  appStoreUrl: string;
  showAreas: boolean;
  areasLabel: string;
  copyright: string;
}

const REQUIRED: [keyof HiGlowFooter, string][] = [
  ['ctaHeading', 'Banner heading'],
  ['tagline', 'Tagline'],
  ['exploreHeading', 'Links column heading'],
  ['servicesHeading', 'Services column heading'],
  ['contactHeading', 'Contact column heading'],
  ['phone', 'Phone'],
  ['whatsapp', 'WhatsApp number'],
  ['email', 'Email'],
  ['hours', 'Opening hours'],
  ['copyright', 'Copyright line'],
];

const formOf = (content: Record<string, unknown>) => structuredClone(content) as unknown as HiGlowFooter;

// Catalog services in the order picked, with reorder / remove and "Add Service".
function ServicePicker({ value, options, onChange }: {
  value: { service: string }[];
  options: { value: string; label: string }[];
  onChange: (value: { service: string }[]) => void;
}) {
  return (
    <div className="space-y-2">
      {value.map((row, index) => (
        <div key={index} className="grid grid-cols-[24px_minmax(0,1fr)_auto] items-center gap-2">
          <span className="text-center text-[11px] font-bold text-gray-400">{index + 1}</span>
          <select
            value={row.service}
            onChange={(e) => onChange(value.map((r, i) => (i === index ? { service: e.target.value } : r)))}
            className={`${FIELD_INPUT} cursor-pointer`}
            aria-label={`Service ${index + 1}`}
          >
            <option value="">Choose a service…</option>
            {row.service && !options.some((o) => o.value === row.service) && <option value={row.service}>{row.service} (not found)</option>}
            {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <ItemControls
            index={index}
            count={value.length}
            label={`service ${index + 1}`}
            onMove={(by) => onChange(move(value, index, by))}
            onRemove={() => onChange(value.filter((_, i) => i !== index))}
          />
        </div>
      ))}
      {value.length < MAX_SERVICES && (
        <button
          type="button"
          onClick={() => onChange([...value, { service: '' }])}
          className="flex items-center gap-1.5 border-2 border-dashed border-[#3e8914]/40 px-3 py-1.5 text-[11px] font-bold text-[#3e8914] hover:bg-[#3e8914]/5"
        >
          <Plus className="h-3.5 w-3.5" /> Add Service
        </button>
      )}
    </div>
  );
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (checked: boolean) => void; label: string }) {
  return (
    <label className="flex w-fit cursor-pointer items-center gap-2 text-xs font-bold text-gray-700">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 accent-[#3e8914]" />
      {label}
    </label>
  );
}

function Highlighted({ text, highlight }: { text: string; highlight: string }) {
  const at = highlight ? text.indexOf(highlight) : -1;
  if (at < 0) return <>{text}</>;
  return <>{text.slice(0, at)}<em className="text-[#e4bda2]">{highlight}</em>{text.slice(at + highlight.length)}</>;
}

export function HiGlowFooterEditor({ section }: { section: HiGlowSection }) {
  const [form, setForm] = useState(() => formOf(section.content));
  const save = useSaveHiGlowSection(section.key);
  const refs = useHiGlowRefOptions(true);
  const set = <K extends keyof HiGlowFooter>(key: K, value: HiGlowFooter[K]) => setForm((prev) => ({ ...prev, [key]: value }));
  const serviceName = (slug: string) => refs.service.find((o) => o.value === slug)?.label.replace(/\s*\([^)]*\)$/, '') ?? slug;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const missing = REQUIRED.find(([key]) => !String(form[key] ?? '').trim());
    if (missing) return warn('Required', `${missing[1]} can't be empty.`);
    const bad = badLinkIndex(form.exploreLinks);
    if (bad >= 0) return warn('Check Links', `Links column: link ${bad + 1} needs a label and a URL starting with /, # or https://`);
    const noService = form.services.findIndex((s) => !s.service);
    if (noService >= 0) return warn('Check Services', `Services column: choose a service for row ${noService + 1}, or remove it.`);
    const addresses = form.addresses.map((a) => a.trim().replace(/\s+/g, ' ')).filter(Boolean);
    if (!addresses.length) return warn('Address Needed', 'Add at least one address.');
    for (const [url, name] of [[form.playStoreUrl, 'Google Play'], [form.appStoreUrl, 'App Store']] as const) {
      if (url && !LINK_OK(url)) return warn('Check App Link', `${name} link must start with /, # or https:// (or leave it empty).`);
    }
    // Only the fields the section has (older saves may carry retired ones).
    const next: Record<string, unknown> = { ...form, addresses, exploreLinks: form.exploreLinks.map((l) => ({ label: l.label.trim(), href: l.href.trim() })) };
    const payload = Object.fromEntries(section.spec.fields.map((f) => [f.key, next[f.key]]));
    try {
      await save.mutateAsync(payload);
      void Swal.fire({ icon: 'success', title: 'Updated!', text: 'Footer saved — the HiGlow website shows it within a minute.', confirmButtonColor: '#3e8914', timer: 1800, showConfirmButton: false });
    } catch (error) {
      const envelope = (error as AxiosError<ApiErrorEnvelope>)?.response?.data;
      const first = envelope?.errors?.[0];
      void Swal.fire({ icon: 'error', title: 'Could not save footer', text: first ? `${first.field}: ${first.message}` : envelope?.message || 'Please try again.', confirmButtonColor: '#3e8914' });
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="grid grid-cols-1 gap-8 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <FormCard icon={Megaphone} title="Banner on Top" hint="The “Book your visit” strip above the footer.">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <Field label="Small Text">
              <input value={form.ctaEyebrow} maxLength={60} onChange={(e) => set('ctaEyebrow', e.target.value)} placeholder="Book Your Visit" className={FIELD_INPUT} />
            </Field>
            <Field label="Heading" required>
              <input value={form.ctaHeading} maxLength={100} onChange={(e) => set('ctaHeading', e.target.value)} placeholder="Ready for your transformation?" className={FIELD_INPUT} />
            </Field>
            <Field label="Highlight" hint="Part of the heading shown in italics.">
              <input value={form.ctaHighlight} maxLength={60} onChange={(e) => set('ctaHighlight', e.target.value)} placeholder="transformation?" className={FIELD_INPUT} />
            </Field>
          </div>
        </FormCard>

        <FormCard icon={Type} title="Brand & Social" hint="The lines under the logo, and the social icons (empty links are hidden).">
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <Field label="Tagline" required className="md:col-span-1">
                <input value={form.tagline} maxLength={120} onChange={(e) => set('tagline', e.target.value)} placeholder="beauty & salon …by CityCalls" className={FIELD_INPUT} />
              </Field>
              <Field label="Text Under the Logo" className="md:col-span-2">
                <textarea rows={2} value={form.description} maxLength={400} onChange={(e) => set('description', e.target.value)} className={`${FIELD_INPUT} resize-none`} />
              </Field>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <Field label="Instagram Link">
                <input value={form.instagram} maxLength={300} onChange={(e) => set('instagram', e.target.value.trim())} placeholder="https://instagram.com/…" className={`${FIELD_INPUT} font-mono`} />
              </Field>
              <Field label="Facebook Link">
                <input value={form.facebook} maxLength={300} onChange={(e) => set('facebook', e.target.value.trim())} placeholder="https://facebook.com/…" className={`${FIELD_INPUT} font-mono`} />
              </Field>
              <Field label="YouTube Link">
                <input value={form.youtube} maxLength={300} onChange={(e) => set('youtube', e.target.value.trim())} placeholder="https://youtube.com/…" className={`${FIELD_INPUT} font-mono`} />
              </Field>
            </div>
          </div>
        </FormCard>

        <FormCard icon={Link2} title="Explore Links" hint={`Up to ${MAX_LINKS} links, in this order.`}>
          <div className="space-y-3">
            <Field label="Column Heading" required>
              <input value={form.exploreHeading} maxLength={40} onChange={(e) => set('exploreHeading', e.target.value)} placeholder="Explore" className={`${FIELD_INPUT} md:w-1/2`} />
            </Field>
            <LinkEditor links={form.exploreLinks} max={MAX_LINKS} onChange={(v) => set('exploreLinks', v)} labelPlaceholder="e.g. Gallery" hrefPlaceholder="/gallery" />
          </div>
        </FormCard>

        <FormCard icon={List} title="Services" hint={`Up to ${MAX_SERVICES} services from Services & Prices, in this order.`}>
          <div className="space-y-3">
            <Field label="Column Heading" required>
              <input value={form.servicesHeading} maxLength={40} onChange={(e) => set('servicesHeading', e.target.value)} placeholder="Services" className={`${FIELD_INPUT} md:w-1/2`} />
            </Field>
            <ServicePicker value={form.services} options={refs.service} onChange={(v) => set('services', v)} />
          </div>
        </FormCard>

        <FormCard icon={MapPin} title="Get In Touch" hint="Phone, WhatsApp, email, salon addresses and hours — also used on the contact page and floating buttons.">
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <Field label="Column Heading" required>
                <input value={form.contactHeading} maxLength={40} onChange={(e) => set('contactHeading', e.target.value)} placeholder="Get In Touch" className={FIELD_INPUT} />
              </Field>
              <Field label="Phone (as shown)" required>
                <input value={form.phone} maxLength={30} onChange={(e) => set('phone', e.target.value)} placeholder="+91 74288 08884" className={FIELD_INPUT} />
              </Field>
              <Field label="WhatsApp Number" required hint="Digits with country code, e.g. 917428808884.">
                <input value={form.whatsapp} maxLength={15} inputMode="numeric" onChange={(e) => set('whatsapp', e.target.value.replace(/[^\d]/g, ''))} placeholder="917428808884" className={FIELD_INPUT} />
              </Field>
              <Field label="Email" required>
                <input type="email" value={form.email} maxLength={120} onChange={(e) => set('email', e.target.value.trim())} placeholder="support@citycalls.in" className={FIELD_INPUT} />
              </Field>
              <Field label="Opening Hours" required className="md:col-span-2">
                <input value={form.hours} maxLength={80} onChange={(e) => set('hours', e.target.value)} placeholder="Mon – Sun | 10:00 AM – 9:00 PM" className={FIELD_INPUT} />
              </Field>
            </div>
            <AddressEditor addresses={form.addresses} max={MAX_ADDRESSES} onChange={(v) => set('addresses', v)} placeholder="e.g. Raj Nagar, Ghaziabad, Uttar Pradesh 201002" />
            <p className="text-[10px] font-medium text-gray-400">The first address is shown on the contact page map.</p>
          </div>
        </FormCard>

        <FormCard icon={Download} title="Download Our App" hint="Store badge links. An empty link shows the badge without a link.">
          <div className="space-y-3">
            <Toggle checked={form.showApps} onChange={(v) => set('showApps', v)} label="Show app download buttons" />
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <Field label="Heading">
                <input value={form.appHeading} maxLength={40} onChange={(e) => set('appHeading', e.target.value)} placeholder="Download Our App" className={FIELD_INPUT} />
              </Field>
              <Field label="Google Play Link">
                <input value={form.playStoreUrl} maxLength={300} onChange={(e) => set('playStoreUrl', e.target.value.trim())} placeholder="https://play.google.com/store/apps/details?id=…" className={`${FIELD_INPUT} font-mono`} />
              </Field>
              <Field label="App Store Link">
                <input value={form.appStoreUrl} maxLength={300} onChange={(e) => set('appStoreUrl', e.target.value.trim())} placeholder="https://apps.apple.com/…" className={`${FIELD_INPUT} font-mono`} />
              </Field>
            </div>
          </div>
        </FormCard>

        <FormCard icon={Phone} title="Bottom Bar" hint="“© <current year> HiGlow — ” is added in front of the copyright text automatically.">
          <div className="space-y-3">
            <Field label="Copyright Text" required>
              <input value={form.copyright} maxLength={160} onChange={(e) => set('copyright', e.target.value)} placeholder="beauty & salon by CityCalls. All rights reserved." className={FIELD_INPUT} />
            </Field>
            <div className="grid grid-cols-1 items-end gap-3 md:grid-cols-2">
              <Toggle checked={form.showAreas} onChange={(v) => set('showAreas', v)} label="Show “Areas we serve” links (from Location Pages)" />
              <Field label="Areas — Label">
                <input value={form.areasLabel} maxLength={40} onChange={(e) => set('areasLabel', e.target.value)} placeholder="Areas we serve:" className={FIELD_INPUT} />
              </Field>
            </div>
          </div>
        </FormCard>
      </div>

      <div className="lg:col-span-1">
        <div className="space-y-6 lg:sticky lg:top-4">
          <section className={CARD}>
            <h2 className={`${CARD_TITLE} mb-3`}><LayoutGrid className="h-4 w-4" /> Live Preview</h2>
            <div className="space-y-3 bg-[#1c1511] p-3 text-[#f5e9e0]/85">
              <div className="border-b border-[#c58d64]/20 pb-2 text-center">
                {form.ctaEyebrow && <p className="text-[6.5px] uppercase tracking-[0.2em] text-[#c58d64]">{form.ctaEyebrow}</p>}
                <p className="font-serif text-[11px] text-[#fffaf6]"><Highlighted text={form.ctaHeading} highlight={form.ctaHighlight} /></p>
              </div>
              <div>
                <p className="text-[8px] font-semibold text-[#e4bda2]">HiGlow · {form.tagline}</p>
                {form.description && <p className="mt-0.5 text-[7px] leading-snug text-[#f5e9e0]/60">{form.description}</p>}
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <p className="mb-1 text-[7px] font-bold uppercase text-[#c58d64]">{form.exploreHeading}</p>
                  {form.exploreLinks.map((l, i) => <p key={i} className="truncate text-[7px]">{l.label || '—'} ↗</p>)}
                </div>
                <div>
                  <p className="mb-1 text-[7px] font-bold uppercase text-[#c58d64]">{form.servicesHeading}</p>
                  {form.services.map((s, i) => <p key={i} className="truncate text-[7px]">{s.service ? serviceName(s.service) : '—'} ↗</p>)}
                </div>
                <div>
                  <p className="mb-1 text-[7px] font-bold uppercase text-[#c58d64]">{form.contactHeading}</p>
                  <p className="text-[7px]">{form.phone}</p>
                  <p className="truncate text-[7px]">{form.email}</p>
                  {form.addresses.filter((a) => a.trim()).map((a, i) => <p key={i} className="mt-0.5 text-[6.5px] leading-snug text-[#f5e9e0]/70">{a}</p>)}
                  <p className="mt-0.5 text-[6.5px] text-[#f5e9e0]/70">{form.hours}</p>
                </div>
              </div>
              {form.showApps && form.appHeading && <p className="text-[7px] font-bold uppercase text-[#c58d64]">{form.appHeading}</p>}
              {form.showAreas && <p className="text-[6.5px] uppercase tracking-[0.15em] text-[#c58d64]">{form.areasLabel} <span className="normal-case tracking-normal text-[#f5e9e0]/60">Salon in Delhi NCR · …</span></p>}
              <p className="border-t border-[#c58d64]/20 pt-1.5 text-[6.5px]">© {new Date().getFullYear()} HiGlow — {form.copyright}</p>
            </div>
            <p className="mt-2 flex items-start gap-1 text-[10px] font-medium text-gray-400">
              <Info className="mt-px h-3 w-3 shrink-0" /> “Areas we serve” links come from HiGlow → Location Pages.
            </p>
          </section>
          <SaveBar saving={save.isPending} label="Save Footer" onUndo={() => setForm(formOf(section.content))} />
        </div>
      </div>
    </form>
  );
}
