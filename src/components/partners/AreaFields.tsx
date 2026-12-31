'use client';

import { useState, type Dispatch, type SetStateAction } from 'react';
import { Loader2, MapPin, Plus, X } from 'lucide-react';
import { INPUT, ActionButton } from '@/components/admin-kit/AdminKit';
import { isPincode, useLookUpPincode, usePincodeInfo } from '@/lib/hooks/useOnboarding';
import { Field } from './PartnerSheet';

export interface Areas { preferredPincodes: string[]; localities: { pincode: string; name: string }[] }

const CHIP = 'inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-semibold transition-colors disabled:opacity-60';
export const chip = (on: boolean) => `${CHIP} ${on ? 'border-[#3e8914] bg-[#3e8914] text-white' : 'border-gray-300 bg-white text-[#334155] hover:border-[#3e8914]'}`;

function PincodeCard({ pincode, areas, onChange, disabled }: { pincode: string; areas: Areas; onChange: (next: Areas) => void; disabled?: boolean }) {
  const info = usePincodeInfo(pincode);
  const picked = areas.localities.filter((l) => l.pincode === pincode).map((l) => l.name);
  // Names saved before the postal list changed stay visible.
  const names = [...new Set([...picked, ...(info.data?.localities ?? [])])].sort();
  const near = (info.data?.nearby ?? []).filter((n) => !areas.preferredPincodes.includes(n.pincode)).slice(0, 6);
  const toggle = (name: string) => onChange({
    ...areas,
    localities: picked.includes(name) ? areas.localities.filter((l) => !(l.pincode === pincode && l.name === name)) : [...areas.localities, { pincode, name }],
  });
  const place = [info.data?.city, info.data?.state].filter(Boolean).join(', ');

  return (
    <div className="border-2 border-gray-200 p-3">
      <div className="flex items-start justify-between gap-2">
        <p className="flex flex-wrap items-center gap-x-2 text-sm font-bold text-[#233D4D]">
          <MapPin className="h-4 w-4 text-[#DE802B]" />{pincode}
          <span className="text-xs font-medium text-gray-500">{info.isLoading ? 'Looking it up…' : place || 'Area name not found'}</span>
        </p>
        <button type="button" disabled={disabled} aria-label={`Remove ${pincode}`} className="p-1 text-gray-400 hover:text-red-600"
          onClick={() => onChange({ preferredPincodes: areas.preferredPincodes.filter((p) => p !== pincode), localities: areas.localities.filter((l) => l.pincode !== pincode) })}><X className="h-4 w-4" /></button>
      </div>
      {names.length > 0 && (
        <div className="mt-2">
          <p className="mb-1.5 text-[11px] text-gray-500">{picked.length ? `Only ${picked.length} of ${names.length} localities` : 'The whole pincode. Pick localities to limit it.'}</p>
          <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto">
            {names.map((name) => <button key={name} type="button" aria-pressed={picked.includes(name)} disabled={disabled} onClick={() => toggle(name)} className={chip(picked.includes(name))}>{name}</button>)}
          </div>
        </div>
      )}
      {near.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-gray-500">
          Nearby:
          {near.map((n) => (
            <button key={n.pincode} type="button" disabled={disabled} className={chip(false)} onClick={() => onChange({ ...areas, preferredPincodes: [...areas.preferredPincodes, n.pincode] })}>
              <Plus className="h-3 w-3" />{n.pincode}{n.city ? ` ${n.city}` : ''}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const MANY = 8;

/** Pincodes someone works in, each with an optional choice of localities. */
export function AreaFields({ value, onChange, disabled }: { value: Areas; onChange: (next: Areas) => void; disabled?: boolean }) {
  const [typed, setTyped] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [all, setAll] = useState(false);

  // One pincode, or a pasted list.
  const add = () => {
    const parts = typed.split(/[\s,;]+/).filter(Boolean);
    const good = parts.filter(isPincode);
    const bad = parts.filter((p) => !isPincode(p));
    if (good.length) onChange({ ...value, preferredPincodes: [...new Set([...value.preferredPincodes, ...good])] });
    setTyped(bad.join(' '));
    setProblem(bad.length ? `${bad.join(', ')} ${bad.length === 1 ? 'is not a pincode' : 'are not pincodes'}. A pincode has 6 digits.` : null);
  };
  const shown = all ? value.preferredPincodes : value.preferredPincodes.slice(0, MANY);

  return (
    <div className="space-y-3">
      <Field label="Pincodes they work in" htmlFor="area-pincode" hint="Type one and press Enter, or paste a list.">
        <div className="flex gap-2">
          <input id="area-pincode" inputMode="numeric" className={INPUT} value={typed} disabled={disabled} placeholder="e.g. 226010" onChange={(e) => { setTyped(e.target.value); setProblem(null); }}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} />
          <ActionButton tone="navy" icon={<Plus className="h-4 w-4" />} disabled={disabled || !typed.trim()} onClick={add}>Add</ActionButton>
        </div>
      </Field>
      {problem && <p className="text-xs font-semibold text-red-600">{problem}</p>}
      {shown.map((p) => <PincodeCard key={p} pincode={p} areas={value} onChange={onChange} disabled={disabled} />)}
      {value.preferredPincodes.length > MANY && (
        <button type="button" onClick={() => setAll(!all)} className="text-xs font-bold text-[#2563eb] hover:underline">{all ? 'Show fewer' : `Show all ${value.preferredPincodes.length} pincodes`}</button>
      )}
    </div>
  );
}

export interface AddressDraft { exactAddress: string; pincode: string; city: string; state: string }

/** Pincode first: it fills in the city and state, which can still be typed by hand. */
export function AddressFields({ value, onChange, disabled }: { value: AddressDraft; onChange: Dispatch<SetStateAction<AddressDraft>>; disabled?: boolean }) {
  const lookUp = useLookUpPincode();
  const info = usePincodeInfo(value.pincode);
  const set = (patch: Partial<AddressDraft>) => onChange((now) => ({ ...now, ...patch }));
  const typePincode = async (pincode: string) => {
    set({ pincode });
    if (!isPincode(pincode)) return;
    const found = await lookUp(pincode);
    // They may have typed another one while we asked.
    if (found?.found) onChange((now) => (now.pincode === pincode ? { ...now, city: found.city, state: found.state } : now));
  };

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <Field label="Pincode" htmlFor="addr-pincode">
        <div className="relative">
          <input id="addr-pincode" inputMode="numeric" maxLength={6} className={INPUT} value={value.pincode} disabled={disabled} onChange={(e) => void typePincode(e.target.value.replace(/\D/g, ''))} />
          {info.isFetching && <Loader2 className="absolute top-3 right-3 h-4 w-4 animate-spin text-gray-400" />}
        </div>
        {info.data && !info.data.found && <p className="mt-1 text-[11px] text-gray-500">Not found. Type the city and state.</p>}
      </Field>
      <Field label="City" htmlFor="addr-city"><input id="addr-city" className={INPUT} maxLength={80} value={value.city} disabled={disabled} onChange={(e) => set({ city: e.target.value })} /></Field>
      <Field label="State" htmlFor="addr-state"><input id="addr-state" className={INPUT} maxLength={80} value={value.state} disabled={disabled} onChange={(e) => set({ state: e.target.value })} /></Field>
      <Field label="Full address" htmlFor="addr-full" className="sm:col-span-3">
        <textarea id="addr-full" rows={2} maxLength={300} className={INPUT} value={value.exactAddress} disabled={disabled} placeholder="House, street, landmark" onChange={(e) => set({ exactAddress: e.target.value })} />
      </Field>
    </div>
  );
}
