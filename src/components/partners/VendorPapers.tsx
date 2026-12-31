'use client';

import { useQueryClient } from '@tanstack/react-query';
import { FileText } from 'lucide-react';
import { toast } from 'sonner';
import { usePermission } from '@/lib/hooks/useAuth';
import { resolveFileUrl, useFileList } from '@/lib/hooks/useFiles';
import type { PartnerProfile } from '@/lib/hooks/useOnboarding';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import { useSetKyc, useVendorKyc } from '@/lib/hooks/useVendorApp';
import { useSaveVendor } from '@/lib/hooks/useVendors';
import { RevealAccount } from '@/components/payouts/RevealAccount';
import { timeAgo } from '@/components/admin-kit/AdminKit';
import { changeBody, PaperCards } from './PaperCards';
import { UploadPaper, ViewPaper } from './PaperField';
import { RevealPan } from './RevealPan';

const KIND: Record<string, string> = { 'application/pdf': 'PDF', 'image/jpeg': 'Photo', 'image/png': 'Photo', 'image/webp': 'Photo' };

/** Papers of a vendor company and its owner, to look at, add and check. Private; every look is written down. */
export function VendorPapers({ vendorId, profile }: { vendorId: string; profile?: PartnerProfile }) {
  const qc = useQueryClient();
  const kyc = useVendorKyc(vendorId);
  // Papers added before private storage existed. New ones never go there.
  const old = useFileList('VENDOR', vendorId);
  const save = useSaveVendor();
  const check = useSetKyc();
  const approvesBank = usePermission('vendors', 'approveBank');
  if (kyc.isError) return <p className="text-sm font-semibold text-red-600">{apiErrorMessage(kyc.error, 'Could not load the documents.')}</p>;
  if (!kyc.data) return <p className="text-sm text-gray-500">Loading…</p>;

  const { papers, replacedPapers, team, vendor } = kyc.data;
  const named = new Set([...papers, ...team.flatMap((t) => t.papers)].flatMap((p) => [p.front, p.back]).concat([...replacedPapers, ...team.flatMap((t) => t.replacedPapers)].map((r) => r.fileId)));
  const others = [
    ...kyc.data.documents.filter((d) => !named.has(d._id)).map((d) => ({ ...d, isPrivate: true })),
    ...(old.data ?? []).map((d) => ({ ...d, isPrivate: false })),
  ];
  const nameOf = (d: { mimeType: string; createdAt: string }) => `${KIND[d.mimeType] ?? 'File'} added ${new Date(d.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`;

  return (
    <div className="space-y-4">
      <PaperCards
        papers={papers} replaced={replacedPapers} category="VENDOR_DOCUMENT"
        save={(change) => save.mutateAsync({ id: vendorId, body: changeBody(change, { company: true, profile }) })}
        review={(r) => check.mutateAsync({ vendorId, ...r })}
        // Payments go to a checked account, so only finance checks it. Without a number there is nothing to check yet.
        mayReview={(item) => (item !== 'bank' || (approvesBank && !!vendor.bankDetails?.accountNumber)) && (item !== 'pan' || !!vendor.pan) && (item !== 'gst' || !!vendor.gst)}
        numberOf={(p) => (p.kind === 'PAN' && p.number ? <RevealPan vendorId={vendorId} masked={p.number} />
          : p.kind === 'BANK' && p.number ? <span><RevealAccount id={vendorId} masked={p.number} /><span className="block text-xs font-medium text-gray-500">{vendor.bankDetails?.ifsc} · {vendor.bankDetails?.accountHolderName || 'No holder name'}</span></span> : undefined)}
      />
      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold text-gray-600">Other documents ({others.length})</p>
          <UploadPaper label="Upload" name="other document" category="VENDOR_DOCUMENT" folder={{ entityType: 'VENDOR_KYC', entityId: vendorId }}
            onUploaded={() => { toast.success('Document added'); return Promise.all([qc.invalidateQueries({ queryKey: ['vendor-kyc-detail', vendorId] }), qc.invalidateQueries({ queryKey: ['vendor-kyc'] })]); }} />
        </div>
        {others.length > 0 && (
          <ul className="divide-y divide-gray-100 border-2 border-gray-100">
            {others.map((d) => (
              <li key={d._id} className="flex items-center justify-between gap-2 px-3 py-2">
                {d.isPrivate ? <ViewPaper fileId={d._id} name={nameOf(d)} /> : (
                  <a href={resolveFileUrl(d)} target="_blank" rel="noreferrer" className="flex min-w-0 items-center gap-1.5 text-sm font-semibold text-[#2563eb] hover:underline"><FileText className="h-4 w-4 shrink-0" /><span className="truncate">{nameOf(d)} (older upload)</span></a>
                )}
                <span className="shrink-0 text-[11px] text-gray-400">{timeAgo(d.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
