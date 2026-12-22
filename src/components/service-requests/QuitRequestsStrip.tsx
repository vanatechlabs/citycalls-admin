'use client';
import Link from 'next/link';
import { Hand } from 'lucide-react';
import { useServiceRequests } from '@/lib/hooks/useServiceRequests';
import { timeAgo } from '@/components/admin-kit/AdminKit';

/**
 * Jobs whose technician tapped "Quit job" and wait for the office's answer.
 * Each opens the job page, where the office takes it back or keeps it with
 * the technician.
 */
export function QuitRequestsStrip() {
  const { data } = useServiceRequests({ quitRequested: 'true', limit: 20 });
  const jobs = data ?? [];
  if (!jobs.length) return null;
  return (
    <div className="mb-4 border-2 border-amber-300 bg-amber-50 p-4">
      <p className="mb-2 flex items-center gap-2 text-sm font-bold text-amber-900">
        <Hand className="h-4 w-4 text-amber-600" />
        {jobs.length} technician{jobs.length === 1 ? '' : 's'} asked to drop a job
      </p>
      <ul className="divide-y divide-amber-200">
        {jobs.map((job) => (
          <li key={job._id}>
            <Link href={`/dashboard/service-requests/${job._id}`} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm hover:bg-amber-100/60">
              <span className="font-mono text-xs font-bold text-[#233D4D]">{job.number}</span>
              <span className="min-w-0 flex-1 truncate text-amber-800">&ldquo;{job.quitRequest?.reason}&rdquo;</span>
              <span className="text-xs text-amber-700">{timeAgo(job.quitRequest?.at)}</span>
              <span className="text-xs font-bold text-[#DE802B]">Answer →</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
