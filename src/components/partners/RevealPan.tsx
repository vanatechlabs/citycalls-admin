'use client';

import { useState } from 'react';
import { Eye } from 'lucide-react';
import { toast } from 'sonner';
import { usePermission } from '@/lib/hooks/useAuth';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import { useRevealPan } from '@/lib/hooks/useVendorApp';

/** Shows a vendor's full PAN for as long as it is on screen, to compare it with the card. */
export function RevealPan({ vendorId, masked }: { vendorId: string; masked: string }) {
  const allowed = usePermission('vendors', 'edit');
  const reveal = useRevealPan();
  const [full, setFull] = useState<string | null>(null);
  const show = async () => {
    try { setFull((await reveal.mutateAsync(vendorId)).pan); } catch (err) { toast.error(apiErrorMessage(err, 'Could not show the PAN.')); }
  };
  return (
    <span className="inline-flex flex-wrap items-center gap-2 font-mono">
      {full ?? masked}
      {allowed && (
        <button type="button" disabled={reveal.isPending} title="Your name is written down when you look" className="inline-flex items-center gap-1 font-sans text-xs font-bold text-[#2563eb] hover:underline disabled:opacity-50"
          onClick={() => { if (full) setFull(null); else void show(); }}><Eye className="h-3.5 w-3.5" />{full ? 'Hide' : reveal.isPending ? 'Opening…' : 'Show full PAN'}</button>
      )}
    </span>
  );
}
