'use client';

import { MapPin, Plus, Trash2 } from 'lucide-react';

import { FIELD_INPUT } from '@/components/registrations/shared/styles';
import { ItemControls, move } from '@/components/help-now/HelpNowShared';

// Shared by the website footer editors (CityCalls Web → Footer, HiGlow → Footer).

export interface FooterLink {
  label: string;
  href: string;
}

export const LINK_OK = (href: string) => href.startsWith('/') || href.startsWith('#') || /^https?:\/\//i.test(href);

// The first link without a label or a valid URL, or -1.
export const badLinkIndex = (links: FooterLink[]) => links.findIndex((l) => !l.label.trim() || !l.href.trim() || !LINK_OK(l.href));

const ADD_BUTTON = 'flex items-center gap-1.5 border-2 border-dashed border-[#3e8914]/40 px-3 py-1.5 text-[11px] font-bold text-[#3e8914] hover:bg-[#3e8914]/5';

// Label + URL rows with reorder / remove, and "Add Link".
export function LinkEditor({ links, max, onChange, labelPlaceholder, hrefPlaceholder }: {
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
        <button type="button" onClick={() => onChange([...links, { label: '', href: '' }])} className={ADD_BUTTON}>
          <Plus className="h-3.5 w-3.5" /> Add Link
        </button>
      )}
    </div>
  );
}

// Address boxes with remove, and "Add Address".
export function AddressEditor({ addresses, max, onChange, maxLength = 200, placeholder }: {
  addresses: string[];
  max: number;
  onChange: (addresses: string[]) => void;
  maxLength?: number;
  placeholder?: string;
}) {
  return (
    <div className="space-y-2">
      <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Addresses (up to {max})</p>
      {addresses.map((address, index) => (
        <div key={index} className="flex items-start gap-2">
          <MapPin className="mt-2 h-4 w-4 shrink-0 text-[#3e8914]" />
          <textarea
            rows={2}
            value={address}
            maxLength={maxLength}
            onChange={(e) => onChange(addresses.map((a, i) => (i === index ? e.target.value : a)))}
            placeholder={placeholder}
            className={`${FIELD_INPUT} resize-none`}
            aria-label={`Address ${index + 1}`}
          />
          <button
            type="button"
            onClick={() => onChange(addresses.filter((_, i) => i !== index))}
            className="flex h-8 w-8 shrink-0 items-center justify-center border-2 border-red-200 bg-red-50 text-red-600 hover:bg-red-100"
            aria-label={`Remove address ${index + 1}`}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
      {addresses.length < max && (
        <button type="button" onClick={() => onChange([...addresses, ''])} className={ADD_BUTTON}>
          <Plus className="h-3.5 w-3.5" /> Add Address
        </button>
      )}
    </div>
  );
}
