'use client';

import type { ReactNode } from 'react';
import { AlertTriangle, Ban, CheckCircle2, Clock, Phone, Sparkles, Star, Store, User } from 'lucide-react';
import { Pill } from '@/components/admin-kit/AdminKit';
import type { AssignCandidate } from '@/lib/hooks/useDispatch';

export const PARTNER_LABEL: Record<AssignCandidate['partnerType'], string> = { EMPLOYEE: 'Employee', VENDOR: 'Partner company', VENDOR_TECHNICIAN: 'Partner technician' };

function ScoreBar({ score }: { score: number }) {
  const color = score >= 75 ? '#23714a' : score >= 50 ? '#DE802B' : '#dc2626';
  return (
    <div className="flex items-center gap-2" title={`Match ${score} out of 100`}>
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-gray-200"><div className="h-full rounded-full" style={{ width: `${Math.max(4, Math.min(100, score))}%`, background: color }} /></div>
      <span className="text-[11px] font-bold" style={{ color }}>{score}</span>
    </div>
  );
}

/** One person or company, with why they do or don't fit in plain words. */
export function CandidateCard({ candidate: c, best, children }: { candidate: AssignCandidate; best?: boolean; children?: ReactNode }) {
  const Icon = c.assigneeType === 'VENDOR' ? Store : User;
  return (
    <div className={`border-2 bg-white px-3 py-3 sm:px-4 ${best ? 'border-[#3e8914]/50 bg-[#3e8914]/3' : 'border-gray-100'}`}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#233D4D]/8 text-[#233D4D]"><Icon className="h-5 w-5" /></div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-bold text-[#4B1426]">{c.name}</span>
              {best && <Pill tone="green"><Sparkles className="h-3 w-3" />Best match</Pill>}
              {c.current && <Pill tone="blue">Has this job now</Pill>}
            </div>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-gray-500">
              <span>{PARTNER_LABEL[c.partnerType]}{c.vendorName && c.partnerType === 'VENDOR_TECHNICIAN' ? ` · ${c.vendorName}` : ''}</span>
              {c.mobile && <a href={`tel:${c.mobile}`} className="inline-flex items-center gap-1 hover:text-[#233D4D]"><Phone className="h-3 w-3" />{c.mobile}</a>}
              {c.performance?.rating != null && <span className="inline-flex items-center gap-1"><Star className="h-3 w-3 text-amber-500" />{c.performance.rating} ({c.performance.ratingCount})</span>}
              <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" />{c.workload.sameDay}/{c.workload.capacity} jobs that day</span>
            </p>
            {c.blockers.length === 0 && <div className="mt-1.5"><ScoreBar score={c.score} /></div>}
            {c.blockers.length > 0 && (
              <ul className="mt-2 space-y-1">
                {c.blockers.map((b) => (
                  <li key={b.code} className={`flex items-start gap-1.5 text-xs font-semibold ${b.hard ? 'text-[#b91c1c]' : 'text-[#b45309]'}`}>
                    {b.hard ? <Ban className="mt-px h-3.5 w-3.5 shrink-0" /> : <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" />}{b.message}
                  </li>
                ))}
              </ul>
            )}
            {c.reasons.length > 0 && (
              <ul className="mt-2 space-y-0.5">
                {c.reasons.map((r) => (
                  <li key={r} className="flex items-start gap-1.5 text-xs text-[#475569]"><CheckCircle2 className="mt-px h-3.5 w-3.5 shrink-0 text-[#23714a]" />{r}</li>
                ))}
              </ul>
            )}
            {c.declinedReason && <p className="mt-2 flex items-start gap-1.5 text-xs font-semibold text-[#b45309]"><AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" />{c.declinedReason}</p>}
          </div>
        </div>
        {children && <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-end">{children}</div>}
      </div>
    </div>
  );
}
