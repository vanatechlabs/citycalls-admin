'use client';

import { use } from 'react';
import { ExternalLink, Info } from 'lucide-react';
import { useHiGlowSection } from '@/lib/hooks/useHiGlowContent';
import { formatDate, formatTime } from '@/lib/registrations/format';
import { PageShell } from '@/components/registrations/shared/PageShell';
import { HIGLOW_ORIGIN, HiGlowSectionEditor } from '@/components/higlow/HiGlowSectionEditor';
import { HiGlowFooterEditor } from '@/components/higlow/HiGlowFooterEditor';

// Where a section shows on the HiGlow website ("View on website").
const PAGE_OF: Record<string, string> = {
  catalog: '/services',
  locations: '/salon-in-delhi-ncr',
  subLocations: '/salon-in-ghaziabad/indirapuram',
  gallery: '/gallery',
  aboutHero: '/about',
  aboutStory: '/about',
  aboutMission: '/about',
  aboutValues: '/about',
  aboutJourney: '/about',
  aboutTeam: '/about',
  servicesHero: '/services',
  galleryHero: '/gallery',
  contactHero: '/contact',
  blogsHero: '/blogs',
  settings: '/#footer',
};

// /dashboard/website/higlow/[section] — one HiGlow website section, its form
// built from the backend's spec for that section.
export default function HiGlowSectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = use(params);
  const { data, isLoading, isError } = useHiGlowSection(section);

  return (
    <PageShell
      title={<><span className="mr-1 text-[#3c3127]">HiGlow ·</span>{data?.spec.label ?? 'Website'}</>}
      description={
        // (capped so a long description wraps and leaves room for the button)
        <span className="block max-w-[920px]">
          {data?.spec.description}
          {data?.updatedBy && data.updatedAt && (
            <> Last updated by <strong className="text-[#4B1426]">{data.updatedBy.name}</strong>, {formatDate(data.updatedAt)}, {formatTime(data.updatedAt)}.</>
          )}
        </span>
      }
      actions={
        <a
          href={`${HIGLOW_ORIGIN}${PAGE_OF[section] ?? '/'}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex shrink-0 items-center gap-1.5 whitespace-nowrap border-2 border-gray-300 bg-white px-3 py-1.5 text-xs font-bold text-gray-700 hover:bg-gray-50"
        >
          <ExternalLink className="h-3.5 w-3.5" /> View on website
        </a>
      }
    >
      {isLoading ? (
        <div className="flex min-h-[40vh] items-center justify-center"><Info className="h-6 w-6 animate-pulse text-gray-300" /></div>
      ) : isError || !data ? (
        <div className="flex min-h-[40vh] items-center justify-center text-sm font-bold text-red-600">Could not load this section.</div>
      ) : section === 'settings' ? (
        // Footer: laid out like CityCalls Web → Footer
        <HiGlowFooterEditor key={data.updatedAt ?? 'new'} section={data} />
      ) : (
        // keyed by updatedAt: a save remounts the form with the saved content
        <HiGlowSectionEditor key={data.updatedAt ?? 'new'} section={data} />
      )}
    </PageShell>
  );
}
