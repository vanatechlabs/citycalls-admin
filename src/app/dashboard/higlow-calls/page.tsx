import { redirect } from 'next/navigation';
import { higlowCallListPath } from '@/lib/registrations/constants';

// HiGlow Call Section opens on New Call.
export default function HiGlowCallsPage() {
  redirect(higlowCallListPath());
}
