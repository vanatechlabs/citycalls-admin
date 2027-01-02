'use client';

import { HardHat, Repeat2, type LucideIcon } from 'lucide-react';
import type { RequestRow } from '@/lib/hooks/useCustomerWorkspace';
import { ACTION, type SheetView } from './RequestSheet';
import { technicianOf } from './requestText';

// All Customers: who has the customer's newest request, and what it needs next.

export function LatestTechnician({ row }: { row?: RequestRow | null }) {
  if (!row) return <span className="text-slate-300">—</span>;
  const person = technicianOf(row);
  if (person) {
    return (
      <span className="block leading-tight" title={[person.name, person.under].filter(Boolean).join(' · ')}>
        <span className="block truncate font-semibold text-[#233D4D]">{person.name}</span>
        {person.under && <span className="block truncate text-[9.5px] text-slate-500">{person.under}</span>}
      </span>
    );
  }
  return row.statusGroup === 'CANCELLED' || row.statusGroup === 'COMPLETED'
    ? <span className="text-slate-300">—</span>
    : <span className="whitespace-nowrap font-semibold text-red-600">Not assigned</span>;
}

const LOOK = {
  ASSIGN: 'border-[#3e8914] bg-[#3e8914] text-white hover:bg-[#347311]',
  REASSIGN: 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50',
  TRACK: 'border-[#233D4D] bg-[#233D4D] text-white hover:bg-[#1a2f3c]',
  DECIDE_CANCELLATION: 'border-red-400/40 bg-red-500/10 text-red-700 hover:bg-red-500/20',
  DECIDE_REOPEN: 'border-purple-300 bg-purple-50 text-purple-700 hover:bg-purple-100',
  HAPPY_CALL: 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100',
} as const;

// Icon buttons (All Customer List, All Bookings). Assign is a round "A": navy → teal with a lime ring.
// A round "A"; on hover it opens out to read "Assign".
export const ASSIGN_BUTTON = 'assign-btn group/assign inline-flex h-[26px] min-w-[26px] shrink-0 items-center justify-center rounded-full bg-gradient-to-r from-[#f97316] to-[#e11d48] px-[8px] text-[12px] font-black leading-none tracking-wide text-white shadow-[0_3px_10px_-2px_rgba(225,29,72,0.5)] ring-2 ring-[#fdba74] ring-offset-1 ring-offset-white transition-all duration-300 hover:from-[#ea580c] hover:to-[#be123c] hover:px-[11px] hover:shadow-[0_5px_14px_-3px_rgba(225,29,72,0.65)] active:scale-95';

/** What goes inside an Assign button: "A", and "ssign" slides out on hover. */
export function AssignLabel() {
  return (
    <span aria-hidden="true" className="inline-flex items-center">
      A
      <span className="max-w-0 overflow-hidden whitespace-nowrap opacity-0 transition-all duration-300 group-hover/assign:max-w-[44px] group-hover/assign:opacity-100">ssign</span>
    </span>
  );
}
const ICONS: Partial<Record<keyof typeof LOOK, LucideIcon>> = { ASSIGN: HardHat, REASSIGN: Repeat2 };
const WORDS: Partial<Record<keyof typeof LOOK, string>> = { ASSIGN: 'Assign technician', REASSIGN: 'Give to another technician', TRACK: 'Track the visit' };

export function LatestRequestButtons({ row, onOpen, iconOnly = false }: { row?: RequestRow | null; onOpen: (row: RequestRow, view: SheetView) => void; iconOnly?: boolean }) {
  if (!row) return null;
  return (Object.keys(LOOK) as (keyof typeof LOOK)[]).filter((action) => row.actions.includes(action)).map((action) => {
    const { label, icon } = ACTION[action];
    if (iconOnly) {
      const Icon = ICONS[action] ?? icon;
      const words = WORDS[action] ?? label;
      if (action === 'ASSIGN') {
        return (
          <button key={action} type="button" title={`${words}: ${row.number}`} aria-label={`${words}: ${row.number}, ${row.customer.name}`} onClick={() => onOpen(row, action)} className={ASSIGN_BUTTON}>
            <AssignLabel />
          </button>
        );
      }
      return (
        <button key={action} type="button" title={`${words}: ${row.number}`} aria-label={`${words}: ${row.number}, ${row.customer.name}`} onClick={() => onOpen(row, action)}
          className={`flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-[7px] border shadow-xs transition-all hover:scale-105 active:scale-95 ${LOOK[action]}`}>
          <Icon className="h-3.5 w-3.5" />
        </button>
      );
    }
    const Icon = icon;
    return (
      <button key={action} type="button" title={`${label}: ${row.number}`} aria-label={`${label}: ${row.number}, ${row.customer.name}`} onClick={() => onOpen(row, action)}
        className={`flex h-6 items-center gap-1 whitespace-nowrap rounded-[6px] border px-2 text-[10px] font-bold transition-colors ${LOOK[action]}`}>
        <Icon className="h-3 w-3" /> <span className={action === 'REASSIGN' ? 'hidden 2xl:inline' : undefined}>{label}</span>
      </button>
    );
  });
}
