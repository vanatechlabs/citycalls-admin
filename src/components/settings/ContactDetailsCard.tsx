'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Phone } from 'lucide-react';
import { toast } from 'sonner';
import { ActionButton, EmptyNote, INPUT, LABEL, Panel } from '@/components/admin-kit/AdminKit';
import { usePermission } from '@/lib/hooks/useAuth';
import { type FooterSaved, footerInput, useCityCallsFooter, useSaveCityCallsFooter } from '@/lib/hooks/useCityCallsFooter';
import { type SocialLinks, useSaveSocialLinks, useSocialLinks } from '@/lib/hooks/useSocialLinks';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';

const digits = (value: string) => value.replace(/\D/g, '');
const EMPTY_LINKS = { facebook: '', instagram: '', twitter: '', linkedin: '', youtube: '', whatsappNumber: '', whatsappMessage: '', callNumber: '' };

/** One place for the phone, WhatsApp, email and hours of the website's footer and buttons, and the customer app. */
export function ContactDetailsCard() {
  const footer = useCityCallsFooter();
  const links = useSocialLinks();
  if (footer.isError || links.isError) {
    return (
      <Panel title="Contact details" icon={<Phone className="h-5 w-5" />}>
        <EmptyNote title="Could not load the contact details" text={apiErrorMessage(footer.error ?? links.error, 'Please try again.')} />
      </Panel>
    );
  }
  if (!footer.data || links.data === undefined) return <div className="h-60 animate-pulse bg-gray-100" aria-busy />;
  return <ContactForm footer={footer.data} links={links.data} />;
}

function ContactForm({ footer, links }: { footer: FooterSaved; links: SocialLinks | null }) {
  const saveFooter = useSaveCityCallsFooter();
  const saveLinks = useSaveSocialLinks();
  const canEdit = usePermission('marketing', 'edit');
  const initial = { phone: footer.phone || footer.helpPhone, whatsapp: links?.whatsappNumber || digits(footer.phone), email: footer.email, hours: footer.helpHours };
  const [form, setForm] = useState(initial);
  const [error, setError] = useState('');
  const pending = saveFooter.isPending || saveLinks.isPending;
  const different = !!links?.callNumber && digits(links.callNumber) !== digits(initial.phone);
  const dirty = different || Object.keys(form).some((key) => form[key as keyof typeof form] !== initial[key as keyof typeof form]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const phone = form.phone.trim();
    if (!/^(91)?\d{10}$/.test(digits(phone))) return setError('Enter a 10-digit phone number.');
    if (!/^(91)?\d{10}$/.test(digits(form.whatsapp))) return setError('Enter a 10-digit WhatsApp number.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return setError('Enter a correct email address.');
    setError('');
    try {
      const { facebook, instagram, twitter, linkedin, youtube, whatsappMessage } = { ...EMPTY_LINKS, ...links };
      // The links first: they refuse more, and saving both again does no harm.
      const savedLinks = await saveLinks.mutateAsync({ facebook, instagram, twitter, linkedin, youtube, whatsappMessage, whatsappNumber: digits(form.whatsapp), callNumber: digits(phone) });
      await saveFooter.mutateAsync({ ...footerInput(footer), phone, helpPhone: phone, email: form.email.trim(), helpHours: form.hours.trim() });
      setForm({ phone, whatsapp: savedLinks.whatsappNumber ?? '', email: form.email.trim(), hours: form.hours.trim() });
      toast.success('Contact details saved. The website shows them within a minute.');
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not save everything. Please try again.'));
    }
  };
  const box = (key: keyof typeof form, label: string, extra: React.InputHTMLAttributes<HTMLInputElement>) => (
    <div>
      <label className={LABEL} htmlFor={`contact-${key}`}>{label}</label>
      <input id={`contact-${key}`} className={INPUT} disabled={!canEdit || pending} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} {...extra} />
    </div>
  );

  return (
    <Panel title="Contact details" icon={<Phone className="h-5 w-5" />}>
      <form className="space-y-4" onSubmit={(event) => void submit(event)}>
        <p className="text-sm text-[#475569]">Used in the website’s footer and its call and WhatsApp buttons, and for calls and WhatsApp in the customer app. The contact, service and legal pages of the website still have their own fixed number; its developer has to change those.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {box('phone', 'Phone number', { maxLength: 20, inputMode: 'tel', placeholder: '+91 …' })}
          {box('whatsapp', 'WhatsApp number', { maxLength: 20, inputMode: 'tel', placeholder: '91…' })}
          {box('email', 'Email', { maxLength: 120, type: 'email' })}
          {box('hours', 'Hours', { maxLength: 80, placeholder: 'Mon - Sun: 8:00 AM - 8:00 PM' })}
        </div>
        {different && <p className="text-xs font-semibold text-[#92400e]">The call button uses another number now (…{digits(links!.callNumber!).slice(-4)}). Saving here makes them the same.</p>}
        {error && <p role="alert" className="text-sm font-semibold text-[#b91c1c]">{error}</p>}
        <div className="flex flex-wrap items-center gap-3">
          <ActionButton type="submit" tone="green" loading={pending} disabled={!canEdit || !dirty}>Save</ActionButton>
          {!canEdit && <span className="text-xs text-gray-500">You can see these but not change them.</span>}
        </div>
        <p className="border-t border-gray-100 pt-3 text-xs text-gray-500">
          More: <Link className="font-bold text-[#3e8914] hover:underline" href="/dashboard/website/footer">footer links and app badges</Link>, <Link className="font-bold text-[#3e8914] hover:underline" href="/dashboard/seo/social-media">Facebook, Instagram and the WhatsApp message</Link>.
        </p>
      </form>
    </Panel>
  );
}
