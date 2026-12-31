'use client';

import type { ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { ActionButton } from '@/components/admin-kit/AdminKit';
import { apiErrorMessages } from '@/lib/hooks/useOnboarding';

// The side sheet and building blocks of the partner forms (employees, vendors,
// technicians). Full width on a phone, wide enough for two columns elsewhere.

export function PartnerSheet({ open, onClose, title, description, children }: { open: boolean; onClose: () => void; title: string; description?: string; children: ReactNode }) {
  return (
    <Sheet open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <SheetContent className="gap-0 overflow-y-auto bg-white data-[side=right]:w-full data-[side=right]:sm:max-w-2xl">
        <SheetHeader className="border-b-2 border-[#293681] pr-12">
          <SheetTitle className="text-lg font-bold text-[#23471d]">{title}</SheetTitle>
          {description && <SheetDescription>{description}</SheetDescription>}
        </SheetHeader>
        {/* Built again each time it opens, so a form never starts with the last person's answers. */}
        {open && children}
      </SheetContent>
    </Sheet>
  );
}

export function FormSection({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="space-y-3 border-b border-gray-200 px-4 py-5 sm:px-6">
      <div>
        <h3 className="text-sm font-bold text-[#233D4D]">{title}</h3>
        {hint && <p className="mt-0.5 text-xs text-gray-500">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

export function Field({ label, htmlFor, hint, required, children, className = '' }: { label: string; htmlFor?: string; hint?: ReactNode; required?: boolean; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1 block text-xs font-bold text-gray-600">{label}{required && <span className="text-red-600"> *</span>}</label>
      {children}
      {hint && <p className="mt-1 text-[11px] text-gray-500">{hint}</p>}
    </div>
  );
}

/** Save and cancel, always in sight, with everything the server said was wrong. */
export function FormFooter({ error, missing, saving, label, onCancel }: { error?: unknown; missing?: string | null; saving: boolean; label: string; onCancel: () => void }) {
  return (
    <div className="sticky bottom-0 space-y-2 border-t-2 border-gray-200 bg-white px-4 py-3 sm:px-6">
      {!!error && (
        <ul role="alert" className="space-y-1 border-l-4 border-red-600 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">
          {apiErrorMessages(error, 'Could not save. Try again.').map((m) => <li key={m} className="flex gap-2"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{m}</li>)}
        </ul>
      )}
      {missing && !error && <p className="text-xs font-semibold text-gray-500">{missing}</p>}
      <div className="flex gap-2">
        <ActionButton type="submit" className="flex-1" loading={saving} disabled={!!missing}>{saving ? 'Saving…' : label}</ActionButton>
        <ActionButton tone="outline" disabled={saving} onClick={onCancel}>Cancel</ActionButton>
      </div>
    </div>
  );
}
