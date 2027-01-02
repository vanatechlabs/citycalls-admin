'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { UserRoundPlus, UsersRound } from 'lucide-react';

import { PageShell } from '@/components/registrations/shared/PageShell';
import { BookedOnPresets } from '@/components/customer-workspace/BookedOnPresets';
import { RequestsPanel } from '@/components/customer-workspace/RequestsPanel';
import { PermissionGate } from '@/components/ui/PermissionGate';

// Customer Section → All Bookings: every booking from the websites (CityCalls,
// HiGlow, ClapPro), the app and the phone, one per line — today's, running,
// waiting and done. Assign a technician and follow the visit from here;
// View opens the booking's own page. (All Customer List has the people.)
function AllBookings() {
  return (
    <PageShell
      title="All Bookings"
      description="Every booking from the websites, the app and the phone. Assign a technician and follow the visit from here."
      actions={
        <div className="flex flex-wrap items-center gap-2 md:flex-nowrap">
          <BookedOnPresets />
          <Link href="/dashboard/customer-profiles" className="flex h-[34px] items-center gap-1.5 whitespace-nowrap rounded-[6px] border border-[#233D4D] bg-white px-3 text-xs font-bold text-[#233D4D] hover:bg-slate-50">
            <UsersRound className="h-3.5 w-3.5" /> All Customer List
          </Link>
          <PermissionGate module="customers" action="create">
            <Link href="/dashboard/registrations/new" className="flex h-[34px] w-fit items-center gap-1.5 whitespace-nowrap rounded-[6px] bg-[#4B1426] px-3 text-xs font-bold text-white hover:bg-[#3a0f1d]">
              <UserRoundPlus className="h-3.5 w-3.5" /> New service call
            </Link>
          </PermissionGate>
        </div>
      }
    >
      <RequestsPanel />
    </PageShell>
  );
}

export default function AllBookingsPage() {
  return (
    <Suspense fallback={null}>
      <AllBookings />
    </Suspense>
  );
}
