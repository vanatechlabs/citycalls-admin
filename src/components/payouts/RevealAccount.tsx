'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Eye } from 'lucide-react';
import { usePermission } from '@/lib/hooks/useAuth';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import { useRevealAccount } from '@/lib/hooks/usePayouts';

/** Shows a full account number for as long as it is on screen. `id`: a bank change, or a vendor for the account in use. */
export function RevealAccount({ id, masked }: { id: string; masked: string }) {
  const allowed = usePermission('vendors', 'approveBank');
  const reveal = useRevealAccount();
  const [full, setFull] = useState<string | null>(null);
  const show = async () => {
    try { setFull((await reveal.mutateAsync(id)).accountNumber); } catch (err) { toast.error(apiErrorMessage(err, 'Could not show the account number.')); }
  };
  return (
    <span className="inline-flex flex-wrap items-center gap-2 font-mono">
      {full ?? masked}
      {allowed && (
        <button type="button" disabled={reveal.isPending} title="Your name is written down when you look" className="inline-flex items-center gap-1 font-sans text-xs font-bold text-[#2563eb] hover:underline disabled:opacity-50"
          onClick={() => { if (full) setFull(null); else void show(); }}><Eye className="h-3.5 w-3.5" />{full ? 'Hide' : reveal.isPending ? 'Opening…' : 'Show full number'}</button>
      )}
    </span>
  );
}
