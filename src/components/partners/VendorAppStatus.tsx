import { CheckCircle2, XCircle } from 'lucide-react';
import type { VendorAppStatus } from '@/lib/hooks/useOnboarding';
import { Pill } from '@/components/admin-kit/AdminKit';

/** Whether someone can sign in to the Vendor app; when not, the reason in words the office can act on. */
export function VendorAppPill({ status, reason = true }: { status?: VendorAppStatus; reason?: boolean }) {
  if (!status) return null;
  if (status.canSignIn) return <Pill tone="green"><CheckCircle2 className="h-3 w-3" />Can sign in</Pill>;
  return (
    <div>
      <Pill tone="red"><XCircle className="h-3 w-3" />Can&apos;t sign in</Pill>
      {reason && <p className="mt-1 max-w-64 text-[11px] leading-snug text-gray-600">{status.message}</p>}
    </div>
  );
}
