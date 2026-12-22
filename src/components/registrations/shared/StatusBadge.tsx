import type { RegistrationStatus } from '@/lib/hooks/useRegistrations';
import { STATUS_META } from '@/lib/registrations/constants';

// partPending: a Pending call waiting for a spare part reads "Pending Parts".
export function StatusBadge({ status, partPending, size = 'sm' }: { status: RegistrationStatus; partPending?: boolean; size?: 'sm' | 'md' }) {
  const meta = STATUS_META[status];
  const part = status === 'PENDING' && partPending;
  return (
    <span
      className={`inline-flex items-center rounded-[5px] border font-bold ${meta.badge} ${
        size === 'md' ? 'px-2.5 py-1 text-[12px]' : 'px-1.5 py-0.5 text-[9.5px]'
      }`}
    >
      {part ? 'Pending Parts' : meta.label}
    </span>
  );
}

export function SourceBadge({ source }: { source: 'ADMIN' | 'WEBSITE' }) {
  return (
    <span
      className="inline-flex items-center rounded border border-purple-200 bg-purple-50 px-1.5 py-0.5 text-[8.5px] font-bold leading-tight text-purple-600"
    >
      {source === 'WEBSITE' ? 'WEBSITE' : 'ADMIN'}
    </span>
  );
}
