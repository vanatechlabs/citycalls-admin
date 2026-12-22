'use client';

import { use } from 'react';
import { notFound } from 'next/navigation';
import { RegistrationList } from '@/components/registrations/list/RegistrationList';
import { STAGE_SLUGS, StageSlug } from '@/lib/registrations/constants';

// /dashboard/higlow-calls/list/[group]/[stage] — HiGlow salon bookings
//   group: a HiGlow menu category slug (e.g. "skin"), or "all"
//   stage: all | new | active | pending | pending-parts | reopen | closed | cancelled
export default function HiGlowCallListPage({ params }: { params: Promise<{ group: string; stage: string }> }) {
  const { group, stage } = use(params);
  if (!STAGE_SLUGS.includes(stage as StageSlug)) notFound();

  // key: fresh filters / page / selection whenever the category or stage changes.
  return <RegistrationList key={`higlow/${group}/${stage}`} categorySlug={group} stageSlug={stage as StageSlug} higlow />;
}
