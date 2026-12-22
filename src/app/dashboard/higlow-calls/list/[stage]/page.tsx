'use client';

import { use } from 'react';
import { notFound } from 'next/navigation';
import { RegistrationList } from '@/components/registrations/list/RegistrationList';
import { ALL_CATEGORIES, STAGE_SLUGS, StageSlug } from '@/lib/registrations/constants';

// /dashboard/higlow-calls/list/[stage] — HiGlow salon bookings
//   stage: all | new | active | pending | pending-parts | reopen | closed | cancelled
export default function HiGlowCallListPage({ params }: { params: Promise<{ stage: string }> }) {
  const { stage } = use(params);
  if (!STAGE_SLUGS.includes(stage as StageSlug)) notFound();

  // key: fresh filters / page / selection whenever the stage changes.
  return <RegistrationList key={`higlow/${stage}`} categorySlug={ALL_CATEGORIES} stageSlug={stage as StageSlug} higlow />;
}
