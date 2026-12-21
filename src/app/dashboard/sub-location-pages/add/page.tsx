'use client';

import { Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { List, MapPin } from 'lucide-react';

import { LocationPageForm } from '@/components/location-pages/LocationPageForm';
import { PageShell } from '@/components/registrations/shared/PageShell';
import { useSubLocationPage } from '@/lib/hooks/useSubLocationPages';

// Blog Section → Add Sub Location Page (or ?editId=… to edit one from Sub Location Page List).
function AddSubLocationPageInner() {
  const router = useRouter();
  const editId = useSearchParams().get('editId');
  const { data: existing, isLoading, isError } = useSubLocationPage(editId);

  let body;
  if (editId && isLoading) {
    body = <div className="flex min-h-[40vh] items-center justify-center"><MapPin className="h-6 w-6 animate-pulse text-gray-300" /></div>;
  } else if (editId && (isError || !existing)) {
    body = <div className="flex min-h-[40vh] items-center justify-center text-sm font-bold text-red-600">Sub location page not found.</div>;
  } else {
    body = <LocationPageForm kind="sub" key={existing?._id ?? 'new'} existing={existing} />;
  }

  return (
    <PageShell
      title={editId ? 'Update Sub Location Page' : 'Add Sub Location Page'}
      description="An area inside a location page's city — e.g. citycalls.in/refrigerator-service-in-noida/sector-62"
      actions={
        <button
          type="button"
          onClick={() => router.push('/dashboard/sub-location-pages/list')}
          className="flex items-center gap-1.5 rounded-[6px] bg-[#4B1426] px-4 py-2 text-xs font-bold text-white shadow-[0_5px_12px_rgba(75,20,38,0.25)] hover:bg-[#3a0f1d]"
        >
          <List className="h-3.5 w-3.5" /> Sub Location Page List
        </button>
      }
    >
      {body}
    </PageShell>
  );
}

export default function AddSubLocationPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-white"><MapPin className="h-6 w-6 animate-pulse text-gray-300" /></div>}>
      <AddSubLocationPageInner />
    </Suspense>
  );
}
