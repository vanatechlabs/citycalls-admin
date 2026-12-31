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
    <div className={`border-x border-b border-gray-200 px-3 py-2.5 first-of-type:border-t ${best ? 'bg-[#f1f9ec]' : 'bg-white'}`}>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#233D4D]/8 text-[#233D4D]"><Icon className="h-4.5 w-4.5" /></div>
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
              <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5">
                {c.reasons.map((r) => (
                  <li key={r} className="flex items-start gap-1 text-[11px] text-[#475569]"><CheckCircle2 className="mt-px h-3.5 w-3.5 shrink-0 text-[#23714a]" />{r}</li>
                ))}
              </ul>
            )}
            {c.declinedReason && <p className="mt-2 flex items-start gap-1.5 text-xs font-semibold text-[#b45309]"><AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" />{c.declinedReason}</p>}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-4 pl-12 sm:pl-0">
          {c.blockers.length === 0 && <ScoreBar score={c.score} />}
          {children}
        </div>
      </div>
    </div>
  );
}
