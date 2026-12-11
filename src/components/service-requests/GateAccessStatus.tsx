'use client';

import { useQuery } from '@tanstack/react-query';
import { apiClient, ApiSuccessEnvelope } from '@/lib/api/client';

interface GateAccess {
  eligible: boolean;
  status: 'INVITE_SHARED' | 'NO_INVITE';
  technicianName: string | null;
  society?: string;
  arrival?: 'AT_GATE' | 'BLOCKED';
}

export function GateAccessStatus({ jobId }: { jobId: string }) {
  const query = useQuery({
    queryKey: ['gate-access', jobId],
    queryFn: async () => {
      const response = await apiClient.get<ApiSuccessEnvelope<GateAccess>>('/service-requests/' + jobId + '/gate-access');
      return response.data.data;
    },
    refetchInterval: 30_000,
  });
  const gate = query.data;
  if (gate && !gate.eligible) return null;
  const label = gate?.arrival === 'BLOCKED' ? 'Technician reported blocked entry'
    : gate?.arrival === 'AT_GATE' ? 'Technician reported arrival'
    : gate?.status === 'INVITE_SHARED' ? 'Mygate invite shared'
    : 'No invite shared';

  return (
    <section className="space-y-1 rounded-lg border bg-muted/30 p-4" aria-label="Society entry">
      <h3 className="text-sm font-semibold">Society entry</h3>
      {query.isPending ? <p className="text-sm text-muted-foreground">Loading gate status…</p>
        : query.isError ? <button type="button" className="text-sm underline" onClick={() => void query.refetch()}>Retry loading gate status</button>
        : <>
          <p className={gate?.arrival === 'BLOCKED' ? 'text-sm font-medium text-destructive' : 'text-sm font-medium'}>{label}</p>
          {gate?.society && <p className="text-sm text-muted-foreground">{gate.society}</p>}
        </>}
    </section>
  );
}
