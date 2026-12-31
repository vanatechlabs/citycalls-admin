'use client';

import type { ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';
import { ActionButton, INPUT, LABEL } from '@/components/admin-kit/AdminKit';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';

// Building blocks of the small forms in the request sheet.

export interface FormProps { onDone: () => void; onCancel: () => void }

export function TextArea({ id, label, value, onChange, placeholder, hint, max = 500 }: { id: string; label: string; value: string; onChange: (v: string) => void; placeholder?: string; hint?: string; max?: number }) {
  return (
    <div>
      <label className={LABEL} htmlFor={id}>{label}</label>
      <textarea id={id} rows={3} maxLength={max} className={INPUT} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
      {hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
    </div>
  );
}

/** Big choices, one of them picked. */
export function Choices<T extends string>({ label, value, onChange, options }: { label: string; value: T | ''; onChange: (v: T) => void; options: { value: T; label: string; hint?: string }[] }) {
  return (
    <fieldset>
      <legend className={LABEL}>{label}</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((o) => (
          <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}
            className={`border-2 px-3 py-2 text-left ${value === o.value ? 'border-[#3e8914] bg-[#e8f5e9]' : 'border-gray-300 bg-white hover:border-[#3e8914]'}`}>
            <span className="block text-sm font-bold text-[#233D4D]">{o.label}</span>
            {o.hint && <span className="block text-xs text-gray-500">{o.hint}</span>}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function SaveBar({ label, tone = 'green', saving, disabled, error, onSave, onCancel }: { label: ReactNode; tone?: 'green' | 'red' | 'orange'; saving: boolean; disabled?: boolean; error?: unknown; onSave: () => void; onCancel: () => void }) {
  return (
    <div className="space-y-2 pt-1">
      {!!error && <p role="alert" className="flex items-start gap-2 border-2 border-[#fca5a5] bg-[#fee2e2] px-3 py-2 text-sm font-semibold text-[#b91c1c]"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{apiErrorMessage(error, 'Could not save this. Please try again.')}</p>}
      <div className="flex flex-wrap gap-2">
        <ActionButton tone={tone} loading={saving} disabled={disabled} onClick={onSave}>{label}</ActionButton>
        <ActionButton tone="outline" disabled={saving} onClick={onCancel}>Back</ActionButton>
      </div>
    </div>
  );
}
