'use client';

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
        <span className="block truncate font-bold text-[#233D4D]">{person.name}</span>
        {person.under && <span className="block truncate text-[9.5px] text-slate-500">{person.under}</span>}
      </span>
    );
  }
  return row.statusGroup === 'CANCELLED' || row.statusGroup === 'COMPLETED'
    ? <span className="text-slate-300">—</span>
    : <span className="whitespace-nowrap font-bold text-red-600">Not assigned</span>;
}

const LOOK = {
  ASSIGN: 'border-[#3e8914] bg-[#3e8914] text-white hover:bg-[#347311]',
  REASSIGN: 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50',
  TRACK: 'border-[#233D4D] bg-[#233D4D] text-white hover:bg-[#1a2f3c]',
  DECIDE_CANCELLATION: 'border-red-400/40 bg-red-500/10 text-red-700 hover:bg-red-500/20',
  DECIDE_REOPEN: 'border-purple-300 bg-purple-50 text-purple-700 hover:bg-purple-100',
  HAPPY_CALL: 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100',
} as const;

export function LatestRequestButtons({ row, onOpen }: { row?: RequestRow | null; onOpen: (row: RequestRow, view: SheetView) => void }) {
  if (!row) return null;
  return (Object.keys(LOOK) as (keyof typeof LOOK)[]).filter((action) => row.actions.includes(action)).map((action) => {
    const { label, icon: Icon } = ACTION[action];
    return (
      <button key={action} type="button" title={`${label}: ${row.number}`} aria-label={`${label}: ${row.number}, ${row.customer.name}`} onClick={() => onOpen(row, action)}
        className={`flex h-6 items-center gap-1 whitespace-nowrap rounded-[6px] border px-2 text-[10px] font-bold transition-colors ${LOOK[action]}`}>
        <Icon className="h-3 w-3" /> <span className={action === 'REASSIGN' ? 'hidden 2xl:inline' : undefined}>{label}</span>
      </button>
    );
  });
}
