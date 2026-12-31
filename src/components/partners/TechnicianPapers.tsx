'use client';

import type { PartnerPaper, PartnerProfile, ReplacedPaper } from '@/lib/hooks/useOnboarding';
import { useReviewTechnicianPaper, useSaveTechnician } from '@/lib/hooks/useVendors';
import { changeBody, PaperCards } from './PaperCards';

/** Papers of one technician of a vendor, to look at, add and check. */
export function TechnicianPapers({ vendorId, technician }: { vendorId: string; technician: { _id: string; papers: PartnerPaper[]; replacedPapers: ReplacedPaper[]; partnerProfile?: PartnerProfile } }) {
  const save = useSaveTechnician(vendorId);
  const review = useReviewTechnicianPaper(vendorId, technician._id);
  return (
    <PaperCards papers={technician.papers} replaced={technician.replacedPapers} category="VENDOR_DOCUMENT" photoEntity="VENDOR_TECHNICIAN_PHOTO"
      save={(change) => save.mutateAsync({ id: technician._id, body: changeBody(change, { profile: technician.partnerProfile }) })} review={review.mutateAsync} />
  );
}
