'use client';

import { EnquiryTablePage } from '@/components/enquiries/EnquiryTablePage';

// Enquiry Section → HiGlow Quick Booking: the HiGlow website's "Quick Book"
// (call me back) form.
export default function HiGlowQuickBookingEnquiriesPage() {
  return <EnquiryTablePage type="HIGLOW_QUICK_BOOKING" />;
}
