'use client';

import Image from 'next/image';
import { AlertTriangle, CheckCircle2, Circle, MapPin, Phone, RefreshCw, User } from 'lucide-react';
import { ActionButton, EmptyNote, Pill, timeAgo, type PillTone } from '@/components/admin-kit/AdminKit';
import { OsmMap, type MapPoint } from '@/components/admin-kit/OsmMap';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import { useJobTracking, type JobTracking, type TrackingState } from '@/lib/hooks/useDispatch';
import { PARTNER_LABEL } from './CandidateCard';

const STATE: Record<TrackingState, { label: string; tone: PillTone; text: string }> = {
  NOT_STARTED: { label: 'Not started', tone: 'gray', text: 'The position shows here once the technician accepts the job and starts moving.' },
  LIVE: { label: 'Live', tone: 'green', text: 'The technician’s phone is sharing its position.' },
  STALE: { label: 'Not live', tone: 'amber', text: 'This is the last position we got. The phone may be offline or the app closed.' },
  UNAVAILABLE: { label: 'No position', tone: 'red', text: 'The technician’s phone has not shared a position for this job yet.' },
  ENDED: { label: 'Finished', tone: 'gray', text: 'This job is over, so the position is no longer shown.' },
};

const at = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });

function mapPoints({ location, destination, technician, state }: JobTracking): MapPoint[] {
  return [
    ...(destination ? [{ id: 'customer', lat: destination.lat, lng: destination.lng, color: '#DE802B', size: 16, label: destination.accuracy === 'EXACT' ? 'Customer' : 'Customer (area only)', title: destination.accuracy === 'EXACT' ? 'Customer address' : 'Roughly here: only the PIN code is known' }] : []),
    ...(location ? [{ id: 'technician', lat: location.lat, lng: location.lng, color: state === 'LIVE' ? '#23714a' : '#64748b', size: 18, ring: state === 'LIVE', label: technician?.name ?? 'Technician', title: `${technician?.name ?? 'Technician'}, ${timeAgo(location.at)}` }] : []),
  ];
}

/** Where the technician is and how far the job has got. Refreshes by itself while it is open. */
export function TrackPanel({ serviceRequestId }: { serviceRequestId: string }) {
  const tracking = useJobTracking(serviceRequestId);
  const data = tracking.data;

  if (tracking.isLoading) return <div className="space-y-2" aria-busy><div className="h-14 animate-pulse bg-gray-100" /><div className="h-64 animate-pulse bg-gray-100" /></div>;
  if (!data) {
    return (
      <div className="border-2 border-gray-100">
        <EmptyNote icon={<AlertTriangle className="h-5 w-5" />} title="Could not load the tracking" text={apiErrorMessage(tracking.error, 'Check your connection and try again.')} />
        <div className="flex justify-center pb-6"><ActionButton tone="outline" size="sm" icon={<RefreshCw className="h-3.5 w-3.5" />} loading={tracking.isFetching} onClick={() => void tracking.refetch()}>Try again</ActionButton></div>
      </div>
    );
  }

  const { technician, location, destination, distanceKm, steps, state } = data;
  const info = STATE[state];
  const points = mapPoints(data);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 border-2 border-gray-100 bg-gray-50 px-3 py-3 sm:flex-row sm:items-center sm:justify-between">
        {technician ? (
          <div className="flex min-w-0 items-center gap-3">
            {technician.photoUrl
              ? <Image src={technician.photoUrl} alt="" width={44} height={44} unoptimized className="h-11 w-11 shrink-0 rounded-full object-cover" />
              : <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#233D4D]/8 text-[#233D4D]"><User className="h-5 w-5" /></div>}
            <div className="min-w-0">
              <p className="font-bold text-[#4B1426]">{technician.name}</p>
              <p className="text-xs text-gray-500">{PARTNER_LABEL[technician.partnerType]}{technician.vendorName && technician.vendorName !== technician.name ? ` · ${technician.vendorName}` : ''}</p>
            </div>
          </div>
        ) : <p className="text-sm font-semibold text-[#334155]">Nobody has this job yet.</p>}
        <div className="flex flex-wrap items-center gap-2">
          <Pill tone={info.tone}>{info.label}</Pill>
          {technician?.phone && (
            <a href={`tel:${technician.phone}`} className="inline-flex h-7 items-center gap-1.5 bg-[#3e8914] px-2.5 text-[12px] font-bold text-white hover:bg-[#2f6b0f]"><Phone className="h-3.5 w-3.5" />{technician.phone}</a>
          )}
        </div>
      </div>

      {tracking.isError && <p role="alert" className="text-xs font-semibold text-[#b45309]">Could not refresh just now. Showing what we last knew.</p>}

      <div>
        {points.length > 0 && <OsmMap points={points} height={280} />}
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#475569]">
          {distanceKm != null && <span className="inline-flex items-center gap-1 font-bold text-[#233D4D]"><MapPin className="h-3.5 w-3.5" />{distanceKm} km from the customer</span>}
          {location && <span>Updated {timeAgo(location.at)} ({at(location.at)})</span>}
          {!destination && <span>This address has no place on the map.</span>}
          {destination?.accuracy === 'APPROXIMATE' && <span>Customer pin shows the PIN code area, not the exact house.</span>}
        </div>
        <p className="mt-1 text-xs text-gray-500">{info.text}</p>
      </div>

      <ol className="space-y-0">
        {steps.map((step, i) => (
          <li key={step.key} className="flex gap-3">
            <div className="flex flex-col items-center">
              {step.at ? <CheckCircle2 className="h-4 w-4 shrink-0 text-[#23714a]" /> : <Circle className="h-4 w-4 shrink-0 text-gray-300" />}
              {i < steps.length - 1 && <span className={`w-0.5 flex-1 ${step.at ? 'bg-[#a5d6a7]' : 'bg-gray-200'}`} />}
            </div>
            <div className="flex flex-1 flex-wrap items-baseline justify-between gap-x-3 pb-3">
              <span className={`text-sm font-semibold ${step.at ? 'text-[#334155]' : 'text-gray-400'}`}>{step.label}</span>
              <span className="text-xs text-gray-500">{step.at ? at(step.at) : 'Not yet'}</span>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
