'use client';

import { Loader2 } from 'lucide-react';
import { INPUT, LABEL } from '@/components/admin-kit/AdminKit';
import { useOpenSlots } from '@/lib/hooks/useCustomerWorkspace';
import { indiaDay } from './requestText';

const WHY: Record<string, string> = { FULL: 'Full', STARTED: 'Already started', CUTOFF: 'Too late to book', BLOCKED: 'Closed by the office' };

export interface Visit { date: string; slot: string }

/** A day and one of its real times, the closed ones greyed out with the reason. */
export function SlotPicker({ value, onChange, own, ...about }: {
  value: Visit;
  onChange: (visit: Visit) => void;
  /** The place this very request already holds: free for itself even when the slot is full. */
  own?: Visit;
  branchId?: string; serviceId?: string; pincode?: string; serviceRequestId?: string; registrationId?: string; serviceName?: string; serviceCategory?: string;
}) {
  const { data, isLoading, isError, refetch } = useOpenSlots({ ...about, date: value.date });
  const isOwn = (label: string) => !!own && own.date === value.date && own.slot === label;
  return (
    <div className="space-y-3">
      <div className="max-w-xs">
        <label className={LABEL} htmlFor="visit-day">Day</label>
        <input id="visit-day" type="date" className={INPUT} min={indiaDay()} value={value.date} onChange={(e) => onChange({ date: e.target.value, slot: '' })} />
      </div>
      {value.date && (
        <div>
          <p className={LABEL}>Time</p>
          {isLoading ? <p className="flex items-center gap-2 text-sm text-gray-500"><Loader2 className="h-4 w-4 animate-spin" />Looking up free times…</p>
            : isError ? <p className="text-sm font-semibold text-red-700">Could not load the times. <button type="button" className="underline" onClick={() => void refetch()}>Try again</button></p>
            : data?.dayClosed ? <p className="text-sm font-semibold text-[#b45309]">Closed on this day. Choose another day.</p>
            : !data?.slots.length ? <p className="text-sm font-semibold text-[#b45309]">No times on this day. Choose another day.</p>
            : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {data.slots.map((slot) => {
                  const open = slot.available || (slot.reason === 'FULL' && isOwn(slot.label));
                  const chosen = value.slot === slot.label;
                  return (
                    <button key={slot.label} type="button" disabled={!open} aria-pressed={chosen} onClick={() => onChange({ ...value, slot: slot.label })}
                      className={`border-2 px-2 py-2 text-[12px] font-bold ${chosen ? 'border-[#3e8914] bg-[#e8f5e9] text-[#23714a]' : open ? 'border-gray-300 bg-white text-[#334155] hover:border-[#3e8914]' : 'cursor-not-allowed border-gray-200 bg-gray-100 text-gray-400'}`}>
                      {slot.label}
                      {!open && <span className="block text-[10px] font-semibold">{WHY[slot.reason ?? ''] ?? 'Not free'}</span>}
                    </button>
                  );
                })}
              </div>
            )}
        </div>
      )}
    </div>
  );
}
