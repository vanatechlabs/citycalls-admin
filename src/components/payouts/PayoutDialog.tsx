'use client';

import type { FormEvent, ReactNode } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import { AlertTriangle, X } from 'lucide-react';
import { ActionButton } from '@/components/admin-kit/AdminKit';

/**
 * The box every payout action asks in. It can't be closed while saving, and a
 * refusal is shown here, above the button that was pressed.
 */
export function PayoutDialog({ title, children, error, saving, confirm, tone = 'green', blocked, onSave, onClose }: {
  title: string;
  children: ReactNode;
  error?: string | null;
  saving: boolean;
  confirm: string;
  tone?: 'green' | 'red' | 'navy' | 'orange';
  /** The form is not complete yet. */
  blocked?: boolean;
  onSave: () => void;
  onClose: () => void;
}) {
  const submit = (event: FormEvent) => { event.preventDefault(); if (!saving && !blocked) onSave(); };
  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-60 bg-black/40" />
        <Dialog.Popup className="fixed top-1/2 left-1/2 z-60 flex max-h-[92vh] w-[calc(100%-1.5rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col border-2 border-gray-200 bg-white shadow-xl outline-none">
          <div className="flex items-center justify-between gap-3 bg-[#233D4D] px-4 py-3">
            <Dialog.Title className="text-base font-bold text-white">{title}</Dialog.Title>
            <Dialog.Close disabled={saving} className="text-white/80 hover:text-white disabled:opacity-40" aria-label="Close"><X className="h-5 w-5" /></Dialog.Close>
          </div>
          <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 text-sm text-[#334155]">{children}</div>
            <div className="border-t-2 border-gray-100 p-4">
              {error && <Notice tone="red" className="mb-3">{error}</Notice>}
              <div className="flex flex-wrap justify-end gap-2">
                <ActionButton tone="outline" disabled={saving} onClick={onClose}>Cancel</ActionButton>
                <ActionButton type="submit" tone={tone} loading={saving} disabled={blocked}>{confirm}</ActionButton>
              </div>
            </div>
          </form>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

const NOTICE = { red: 'border-[#fca5a5] bg-[#fee2e2] text-[#b91c1c]', amber: 'border-[#fcd34d] bg-[#fef3c7] text-[#92400e]', blue: 'border-[#93c5fd] bg-[#eff6ff] text-[#1e40af]' } as const;

export function Notice({ tone, children, className = '' }: { tone: keyof typeof NOTICE; children: ReactNode; className?: string }) {
  return (
    <div role={tone === 'red' ? 'alert' : undefined} className={`flex items-start gap-2 border-2 px-3 py-2 text-sm font-semibold ${NOTICE[tone]} ${className}`}>
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /><div className="min-w-0">{children}</div>
    </div>
  );
}
