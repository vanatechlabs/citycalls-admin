import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, ApiSuccessEnvelope, ApiErrorEnvelope } from '../api/client';
import { AxiosError } from 'axios';

/** How the call went. A finished job never waits for its happy call. */
export type HappyCallOutcome = 'PENDING' | 'SCHEDULED' | 'ATTEMPTED' | 'SUCCESSFUL' | 'UNREACHABLE' | 'CUSTOMER_DISSATISFIED' | 'FOLLOW_UP_REQUIRED';
export const HAPPY_OUTCOME: Record<HappyCallOutcome, { label: string; tone: 'success' | 'warning' | 'error' | 'default' }> = {
  PENDING: { label: 'To call', tone: 'warning' },
  SCHEDULED: { label: 'Call later', tone: 'warning' },
  ATTEMPTED: { label: 'No answer yet', tone: 'warning' },
  SUCCESSFUL: { label: 'Customer happy', tone: 'success' },
  UNREACHABLE: { label: 'Could not reach', tone: 'default' },
  CUSTOMER_DISSATISFIED: { label: 'Customer not happy', tone: 'error' },
  FOLLOW_UP_REQUIRED: { label: 'Needs follow-up', tone: 'warning' },
};

export interface HappyCall {
  _id: string;
  serviceRequestId: string | { _id: string; number: string } | null;
  assignedTo: string | { _id: string; name: string } | null;
  status: 'PENDING' | 'COMPLETED' | 'UNREACHABLE' | 'RESCHEDULED';
  outcomeStatus?: HappyCallOutcome;
  outcome?: string;
  customerSatisfaction?: number;
  remarks?: string;
  nextFollowUpDate?: string;
  retryCount: number;
  createdAt: string;
}

/** Older records only have status. */
export const happyOutcome = (hc: Pick<HappyCall, 'status' | 'outcomeStatus'>): HappyCallOutcome =>
  hc.outcomeStatus ?? ({ PENDING: 'PENDING', COMPLETED: 'SUCCESSFUL', UNREACHABLE: 'ATTEMPTED', RESCHEDULED: 'SCHEDULED' } as const)[hc.status];

// serviceRequestId/assignedTo can resolve to null if the referenced document
// was deleted after this HappyCall was created — populate() returns null for
// a dangling ref rather than throwing, so this must handle that, not just the
// populated-vs-unpopulated (object vs string ID) shape.
export function serviceRequestNumber(hc: HappyCall): string {
  if (!hc.serviceRequestId) return 'Unknown';
  return typeof hc.serviceRequestId === 'string' ? hc.serviceRequestId : hc.serviceRequestId.number;
}

export function assignedToName(hc: HappyCall): string {
  if (!hc.assignedTo) return 'Unassigned';
  return typeof hc.assignedTo === 'string' ? hc.assignedTo : hc.assignedTo.name;
}

export function useHappyCalls(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['happyCalls'],
    queryFn: async () => {
      const res = await apiClient.get<ApiSuccessEnvelope<HappyCall[]>>('/happy-calls', { params: { limit: 100 } });
      return res.data.data;
    },
    enabled: options?.enabled ?? true,
  });
}

export function useHappyCall(id: string) {
  return useQuery({
    queryKey: ['happyCall', id],
    queryFn: async () => {
      const res = await apiClient.get<ApiSuccessEnvelope<HappyCall>>(`/happy-calls/${id}`);
      return res.data.data;
    },
    enabled: !!id,
  });
}

export interface RecordHappyCallOutcomeInput {
  outcomeStatus: Exclude<HappyCallOutcome, 'PENDING'>;
  customerSatisfaction?: number;
  remarks?: string;
  nextFollowUpDate?: string;
}

export function useRecordHappyCallOutcome(id: string) {
  const queryClient = useQueryClient();
  return useMutation<HappyCall, AxiosError<ApiErrorEnvelope>, RecordHappyCallOutcomeInput>({
    mutationFn: async (input) => {
      const res = await apiClient.patch<ApiSuccessEnvelope<HappyCall>>(`/happy-calls/${id}/outcome`, input, { skipGlobalToast: true });
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['happyCalls'] });
      queryClient.invalidateQueries({ queryKey: ['happyCall', id] });
      queryClient.invalidateQueries({ queryKey: ['customer-workspace'] });
    },
  });
}

export function useReassignHappyCall() {
  const queryClient = useQueryClient();
  return useMutation<HappyCall, AxiosError<ApiErrorEnvelope>, { id: string; assignedTo: string }>({
    mutationFn: async ({ id, assignedTo }) => {
      const res = await apiClient.patch<ApiSuccessEnvelope<HappyCall>>(`/happy-calls/${id}/reassign`, { assignedTo });
      return res.data.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['happyCalls'] });
      queryClient.invalidateQueries({ queryKey: ['happyCall', variables.id] });
    },
  });
}
