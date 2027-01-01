'use client';

import { use } from 'react';
import { BookingOverview } from '@/components/customer-workspace/BookingOverview';
import { RegistrationOverview } from '@/components/registrations/overview/RegistrationOverview';
import { RegistrationLoadState } from '@/components/registrations/shared/RegistrationLoadState';
import { useRequestRow } from '@/lib/hooks/useCustomerWorkspace';
import { useRegistration } from '@/lib/hooks/useRegistrations';
import { useServiceRequest } from '@/lib/hooks/useServiceRequests';

const BACK = { href: '/dashboard/bookings', label: 'All Bookings' };
const LOAD = { what: 'booking', back: { href: '/dashboard/bookings', label: 'Back to All Bookings' } };

// All Bookings → View. A call not yet made into a job opens as the Service
// Call Section's Registration Overview; a job opens as a Booking Overview in
// the same style. (The key of a call that became a job gives the job.)
export default function BookingPage({ params }: { params: Promise<{ key: string }> }) {
  const key = decodeURIComponent(use(params).key);
  const row = useRequestRow(key);
  const data = row.data;
  const isCall = data?.kind === 'registration';
  const registration = useRegistration(isCall ? data.id : '');
  const job = useServiceRequest(data?.kind === 'job' ? data.id : '');

  if (!data) return <RegistrationLoadState loading={row.isLoading} error={row.isError} {...LOAD} />;
  if (isCall) {
    if (!registration.data) return <RegistrationLoadState loading={registration.isLoading} error={registration.isError} {...LOAD} />;
    return <RegistrationOverview registration={registration.data} back={BACK} />;
  }
  return <BookingOverview row={data} job={job.data} />;
}
