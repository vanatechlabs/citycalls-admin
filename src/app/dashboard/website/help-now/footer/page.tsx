'use client';

import { useState } from 'react';
import {
  AtSign, Building2, Camera, Globe, LayoutGrid, Link2, ListChecks, MapPin, MessageCircle, PanelBottom, Phone, PlayCircle, Plus, Smartphone, Users,
  Type, type LucideIcon,
} from 'lucide-react';

import {
  FOOTER_SOCIALS, FooterLink, FooterSocial, HELP_NOW_HOME_LIMITS, HelpNowHomeInputs, HelpNowHomeSaved, useSaveHelpNowHomeSection,
} from '@/lib/hooks/useHelpNowHome';
import { Field } from '@/components/registrations/shared/Field';
import { FormCard } from '@/components/registrations/shared/FormCard';
import { CARD, CARD_TITLE, FIELD_INPUT } from '@/components/registrations/shared/styles';
import { HelpNowSectionPage, ItemControls, SaveBar, move, saveSection, warn } from '@/components/help-now/HelpNowShared';

// Website Section → Help Now → Footer: the footer on every page of
// helpnow.citycalls.in — brand text, socials, the "Need Help?" box, the link
// columns, contact details, app links and the bottom bar.

type FooterInput = HelpNowHomeInputs['footer'];
type LinkList = 'quickLinks' | 'services' | 'bottomLinks';

// (this lucide-react has no brand logos, so a plain icon for each)
const SOCIAL_ICONS: Record<FooterSocial, LucideIcon> = { facebook: Users, instagram: Camera, twitter: MessageCircle, youtube: PlayCircle, linkedin: Globe };
const SOCIAL_LABELS: Record<FooterSocial, string> = { facebook: 'Facebook', instagram: 'Instagram', twitter: 'Twitter / X', youtube: 'YouTube', linkedin: 'LinkedIn' };
const LINK_RULE = /^(\/|#|https?:\/\/)/i;
const ADD_BUTTON = 'flex items-center gap-1.5 border-2 border-dashed border-[#3e8914]/40 px-3 py-1.5 text-[11px] font-bold text-[#3e8914] hover:bg-[#3e8914]/5';

const copy = (saved: HelpNowHomeSaved<'footer'>): FooterInput => ({
  brandName: saved.brandName,
  brandBadge: saved.brandBadge,
  description: saved.description,
  socials: { ...saved.socials },
  helpTitle: saved.helpTitle,
  phone: saved.phone,
  hours: saved.hours,
  quickLinksHeading: saved.quickLinksHeading,
  quickLinks: saved.quickLinks.map((l) => ({ ...l })),
  servicesHeading: saved.servicesHeading,
  services: saved.services.map((l) => ({ ...l })),
  contactHeading: saved.contactHeading,
  email: saved.email,
  addresses: saved.addresses.map((a) => ({ ...a })),
  showApps: saved.showApps,
  appsHeading: saved.appsHeading,
  playStoreUrl: saved.playStoreUrl,
  appStoreUrl: saved.appStoreUrl,
  wordmark: saved.wordmark,
  copyright: saved.copyright,
  bottomLinks: saved.bottomLinks.map((l) => ({ ...l })),
});

// Text + link rows for one link column.
function LinkRows({ links, max, onChange, what }: { links: FooterLink[]; max: number; onChange: (links: FooterLink[]) => void; what: string }) {
  const update = (index: number, patch: Partial<FooterLink>) => onChange(links.map((l, i) => (i === index ? { ...l, ...patch } : l)));
  return (
    <div className="space-y-2">
      {links.map((link, index) => (
        <div key={index} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_auto]">
          <input value={link.label} maxLength={40} onChange={(e) => update(index, { label: e.target.value })} placeholder="Text, e.g. About Us" className={FIELD_INPUT} aria-label={`${what} ${index + 1} text`} />
          <input value={link.href} maxLength={500} onChange={(e) => update(index, { href: e.target.value })} placeholder="/about, #about or https://…" className={`${FIELD_INPUT} col-span-2 row-start-2 font-mono text-[11px] sm:col-span-1 sm:row-start-auto`} aria-label={`${what} ${index + 1} link`} />
          <ItemControls
            index={index}
            count={links.length}
            label={`${what.toLowerCase()} ${index + 1}`}
            onMove={(by) => onChange(move(links, index, by))}
            onRemove={() => onChange(links.filter((_, i) => i !== index))}
          />
        </div>
      ))}
      {links.length < max && (
        <button type="button" onClick={() => onChange([...links, { label: '', href: '' }])} className={ADD_BUTTON}>
          <Plus className="h-3.5 w-3.5" /> Add {what}
        </button>
      )}
    </div>
  );
}

function FooterForm({ saved }: { saved: HelpNowHomeSaved<'footer'> }) {
  const [initial] = useState<FooterInput>(() => copy(saved));
  const [form, setForm] = useState(initial);
  const save = useSaveHelpNowHomeSection('footer');
  const set = (patch: Partial<FooterInput>) => setForm((prev) => ({ ...prev, ...patch }));
  const setLinks = (key: LinkList) => (links: FooterLink[]) => set({ [key]: links } as Partial<FooterInput>);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.brandName.trim()) return warn('Missing Brand Name', 'Please enter the brand name shown in the copyright line.');
    if (!form.phone.trim()) return warn('Missing Phone', 'Please enter the phone number.');
    for (const [key, title] of [['quickLinksHeading', 'Quick Links'], ['servicesHeading', 'Services'], ['contactHeading', 'Contact']] as const) {
      if (!form[key].trim()) return warn('Missing Heading', `Please enter the ${title} column heading.`);
    }
    for (const [key, title] of [['quickLinks', 'Quick link'], ['services', 'Service link'], ['bottomLinks', 'Bottom link']] as const) {
      const bad = form[key].findIndex((l) => !l.label.trim() || !LINK_RULE.test(l.href.trim()));
      if (bad >= 0) return warn(`Check ${title} ${bad + 1}`, 'Each link needs a text and a link starting with /, # or http(s)://.');
    }
    const badSocial = FOOTER_SOCIALS.find((s) => form.socials[s].trim() && !LINK_RULE.test(form.socials[s].trim()));
    if (badSocial) return warn('Check Social Link', `${SOCIAL_LABELS[badSocial]} must start with https://, / or # — or leave it empty to hide it.`);
    if (form.addresses.some((a) => !a.address.trim())) return warn('Empty Address', 'Fill in or remove the empty address.');
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return warn('Check Email', 'Please enter a valid email address.');
    await saveSection(save, form, 'Footer');
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="grid grid-cols-1 gap-8 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <FormCard icon={Type} title="Brand" hint="The badge next to the logo, the line under it and the name in the copyright line.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Brand Name" required>
              <input value={form.brandName} maxLength={40} onChange={(e) => set({ brandName: e.target.value })} placeholder="HelpNow" className={FIELD_INPUT} />
            </Field>
            <Field label="Badge Next to the Logo">
              <input value={form.brandBadge} maxLength={30} onChange={(e) => set({ brandBadge: e.target.value })} placeholder="HelpNow" className={FIELD_INPUT} />
            </Field>
            <Field label="Text Under the Logo" className="sm:col-span-2">
              <textarea value={form.description} maxLength={300} rows={2} onChange={(e) => set({ description: e.target.value })} className={`${FIELD_INPUT} h-auto py-2`} />
            </Field>
            <Field label="Big Faded Word at the Bottom" hint="Moves sideways as the page scrolls. Leave empty to hide it.">
              <input value={form.wordmark} maxLength={20} onChange={(e) => set({ wordmark: e.target.value })} placeholder="helpnow" className={FIELD_INPUT} />
            </Field>
          </div>
        </FormCard>

        <FormCard icon={AtSign} title="Social Links" hint="Leave a link empty to hide that icon.">
          <div className="grid gap-3 sm:grid-cols-2">
            {FOOTER_SOCIALS.map((social) => {
              const Icon = SOCIAL_ICONS[social];
              return (
                <Field key={social} label={SOCIAL_LABELS[social]}>
                  <div className="relative">
                    <Icon className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#b5730f]" />
                    <input
                      value={form.socials[social]}
                      maxLength={500}
                      onChange={(e) => set({ socials: { ...form.socials, [social]: e.target.value } })}
                      placeholder="https://…"
                      className={`${FIELD_INPUT} pl-8 font-mono text-[11px]`}
                    />
                  </div>
                </Field>
              );
            })}
          </div>
        </FormCard>

        <FormCard icon={Phone} title='"Need Help?" Box & Contact' hint="The call box under the logo and the Get In Touch column.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Box Title">
              <input value={form.helpTitle} maxLength={60} onChange={(e) => set({ helpTitle: e.target.value })} placeholder="Need Help? Call Us" className={FIELD_INPUT} />
            </Field>
            <Field label="Phone" required hint="Shown in the box and the contact column; tapping it calls.">
              <input value={form.phone} maxLength={30} onChange={(e) => set({ phone: e.target.value })} placeholder="+91 74288 08884" className={FIELD_INPUT} />
            </Field>
            <Field label="Timings">
              <input value={form.hours} maxLength={80} onChange={(e) => set({ hours: e.target.value })} placeholder="Mon - Sun: 8:00 AM - 8:00 PM" className={FIELD_INPUT} />
            </Field>
            <Field label="Contact Column Heading" required>
              <input value={form.contactHeading} maxLength={40} onChange={(e) => set({ contactHeading: e.target.value })} placeholder="Get In Touch" className={FIELD_INPUT} />
            </Field>
            <Field label="Email" className="sm:col-span-2">
              <input type="email" value={form.email} maxLength={120} onChange={(e) => set({ email: e.target.value })} placeholder="hello@citycalls.in" className={FIELD_INPUT} />
            </Field>
          </div>
          <div className="mt-4">
            <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-gray-600"><MapPin className="h-3.5 w-3.5 text-[#3e8914]" /> Addresses</p>
            <div className="space-y-2">
              {form.addresses.map((a, index) => (
                <div key={index} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                  <input
                    value={a.address}
                    maxLength={200}
                    onChange={(e) => set({ addresses: form.addresses.map((x, i) => (i === index ? { address: e.target.value } : x)) })}
                    placeholder="Full address"
                    className={FIELD_INPUT}
                    aria-label={`Address ${index + 1}`}
                  />
                  <ItemControls
                    index={index}
                    count={form.addresses.length}
                    label={`address ${index + 1}`}
                    onMove={(by) => set({ addresses: move(form.addresses, index, by) })}
                    onRemove={() => set({ addresses: form.addresses.filter((_, i) => i !== index) })}
                  />
                </div>
              ))}
              {form.addresses.length < HELP_NOW_HOME_LIMITS.footerAddresses && (
                <button type="button" onClick={() => set({ addresses: [...form.addresses, { address: '' }] })} className={ADD_BUTTON}>
                  <Plus className="h-3.5 w-3.5" /> Add Address
                </button>
              )}
            </div>
          </div>
        </FormCard>

        <FormCard icon={Link2} title="Quick Links Column" hint={`Up to ${HELP_NOW_HOME_LIMITS.footerLinks} links.`}>
          <Field label="Column Heading" required className="mb-3">
            <input value={form.quickLinksHeading} maxLength={40} onChange={(e) => set({ quickLinksHeading: e.target.value })} placeholder="Quick Links" className={FIELD_INPUT} />
          </Field>
          <LinkRows links={form.quickLinks} max={HELP_NOW_HOME_LIMITS.footerLinks} onChange={setLinks('quickLinks')} what="Link" />
        </FormCard>

        <FormCard icon={ListChecks} title="Popular Services Column" hint="Links to the service pages, e.g. /services/house-cleaning.">
          <Field label="Column Heading" required className="mb-3">
            <input value={form.servicesHeading} maxLength={40} onChange={(e) => set({ servicesHeading: e.target.value })} placeholder="Popular Services" className={FIELD_INPUT} />
          </Field>
          <LinkRows links={form.services} max={HELP_NOW_HOME_LIMITS.footerLinks} onChange={setLinks('services')} what="Service" />
        </FormCard>

        <FormCard icon={Smartphone} title="Download Our App">
          <label className="mb-3 flex cursor-pointer items-center gap-2 text-[12px] font-bold text-gray-700">
            <input type="checkbox" checked={form.showApps} onChange={(e) => set({ showApps: e.target.checked })} className="h-4 w-4 accent-[#3e8914]" />
            Show the Google Play / App Store buttons
          </label>
          <div className={`grid gap-4 sm:grid-cols-3 ${form.showApps ? '' : 'pointer-events-none opacity-50'}`}>
            <Field label="Heading">
              <input value={form.appsHeading} maxLength={40} onChange={(e) => set({ appsHeading: e.target.value })} placeholder="Download Our App" className={FIELD_INPUT} />
            </Field>
            <Field label="Google Play Link">
              <input value={form.playStoreUrl} maxLength={500} onChange={(e) => set({ playStoreUrl: e.target.value })} placeholder="https://play.google.com/…" className={`${FIELD_INPUT} font-mono text-[11px]`} />
            </Field>
            <Field label="App Store Link">
              <input value={form.appStoreUrl} maxLength={500} onChange={(e) => set({ appStoreUrl: e.target.value })} placeholder="https://apps.apple.com/…" className={`${FIELD_INPUT} font-mono text-[11px]`} />
            </Field>
          </div>
        </FormCard>

        <FormCard icon={Building2} title="Bottom Bar" hint={`"© ${new Date().getFullYear()} ${form.brandName || 'HelpNow'} — " comes before the copyright text.`}>
          <Field label="Copyright Text" className="mb-3">
            <input value={form.copyright} maxLength={160} onChange={(e) => set({ copyright: e.target.value })} placeholder="A Part of CityCalls. All rights reserved." className={FIELD_INPUT} />
          </Field>
          <LinkRows links={form.bottomLinks} max={HELP_NOW_HOME_LIMITS.footerBottomLinks} onChange={setLinks('bottomLinks')} what="Bottom Link" />
        </FormCard>
      </div>

      <div className="lg:col-span-1">
        <div className="space-y-6 lg:sticky lg:top-4">
          <section className={CARD}>
            <h2 className={`${CARD_TITLE} mb-3`}><LayoutGrid className="h-4 w-4" /> Live Preview</h2>
            <div className="overflow-hidden bg-[#0f1115] p-3 text-white/80">
              <div className="mb-2 h-0.5 bg-gradient-to-r from-[#f5a623] via-[#fbbf24] to-[#d97706]" />
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-black text-white">CityCalls</span>
                {form.brandBadge && <span className="rounded-full border border-[#f5a623]/30 bg-[#f5a623]/15 px-1.5 text-[7px] font-extrabold uppercase tracking-widest text-[#f5a623]">{form.brandBadge}</span>}
              </div>
              {form.description && <p className="mt-1.5 text-[8px] leading-relaxed">{form.description}</p>}
              <div className="mt-2 rounded border border-white/10 bg-white/[0.03] p-1.5">
                <p className="text-[7.5px] font-semibold text-white">{form.helpTitle}</p>
                <p className="text-[10px] font-bold text-[#f5a623]">{form.phone}</p>
                <p className="text-[7px] text-white/60">{form.hours}</p>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {[
                  [form.quickLinksHeading, form.quickLinks],
                  [form.servicesHeading, form.services],
                ].map(([heading, links]) => (
                  <div key={heading as string}>
                    <p className="mb-1 text-[7.5px] font-bold uppercase text-white">{heading as string}</p>
                    {(links as FooterLink[]).slice(0, 6).map((l, i) => <p key={i} className="truncate text-[7px]">› {l.label || '—'}</p>)}
                  </div>
                ))}
              </div>
              <p className="mt-2 text-[7.5px] font-bold uppercase text-white">{form.contactHeading}</p>
              <p className="text-[7px]">{form.phone} · {form.email}</p>
              {form.addresses.map((a, i) => <p key={i} className="truncate text-[7px] text-white/60">{a.address}</p>)}
              <div className="mt-2 flex flex-wrap items-center justify-between gap-1 border-t border-white/10 pt-1.5 text-[6.5px] text-white/60">
                <span>© {new Date().getFullYear()} <b className="text-white">{form.brandName}</b> — {form.copyright}</span>
                <span>{form.bottomLinks.map((l) => l.label).join(' | ')}</span>
              </div>
            </div>
            <p className="mt-2 flex items-center gap-1 text-[10px] text-gray-500"><PanelBottom className="h-3 w-3" /> Shown at the bottom of every Help Now page.</p>
          </section>
          <SaveBar saving={save.isPending} label="Save Footer" onUndo={() => setForm(initial)} />
        </div>
      </div>
    </form>
  );
}

export default function HelpNowFooterPage() {
  return (
    <HelpNowSectionPage
      section="footer"
      title="Footer"
      description="The footer on every page of the Help Now website — brand text, social links, phone, link columns, addresses, app links and the copyright line."
    >
      {(saved) => <FooterForm saved={saved} />}
    </HelpNowSectionPage>
  );
}
