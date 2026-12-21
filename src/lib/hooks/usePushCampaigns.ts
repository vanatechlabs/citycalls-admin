import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, ApiSuccessEnvelope } from '../api/client';

// Admin → Notifications → Send to apps. Push messages to the customer app,
// the field/vendor app, or both — now or at a set time, with an image.

export type PushAudience = 'CUSTOMER' | 'VENDOR' | 'ALL';
export type PushCampaignStatus = 'SCHEDULED' | 'SENDING' | 'SENT' | 'FAILED' | 'CANCELLED';

export interface PushCampaign {
  _id: string;
  title: string;
  body: string;
  imageUrl?: string;
  audience: PushAudience;
  status: PushCampaignStatus;
  scheduledAt: string;
  sentAt?: string;
  cancelledAt?: string;
  stats: { recipients: number; devices: number; delivered: number; failed: number };
  pushSkipped?: boolean;
  lastError?: string;
  createdBy?: { _id: string; name?: string } | string;
  createdAt: string;
}

export interface PushStatus {
  firebaseReady: boolean;
  customerApp: { people: number; devices: number };
  vendorApp: { people: number; devices: number };
}

export interface PushCampaignInput {
  id?: string;
  title: string;
  body: string;
  imageUrl?: string;
  audience: PushAudience;
  scheduledAt?: string | null;
}

interface Page<T> { items: T[]; total: number; totalPages: number }

export function usePushStatus() {
  return useQuery({
    queryKey: ['push-campaigns', 'status'],
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<PushStatus>>('/push-campaigns/status')).data.data,
    staleTime: 60_000,
  });
}

export function usePushCampaigns(page: number, status?: PushCampaignStatus) {
  return useQuery({
    queryKey: ['push-campaigns', 'list', page, status ?? 'ALL'],
    queryFn: async (): Promise<Page<PushCampaign>> => {
      const res = await apiClient.get<ApiSuccessEnvelope<PushCampaign[]>>('/push-campaigns', { params: { page, limit: 15, ...(status ? { status } : {}) } });
      const meta = res.data.meta as { total?: number; totalPages?: number } | null;
      return { items: res.data.data, total: meta?.total ?? res.data.data.length, totalPages: meta?.totalPages ?? 1 };
    },
    // A message being sent finishes in a few seconds; keep the list fresh.
    refetchInterval: (query) => (query.state.data?.items.some((c) => c.status === 'SENDING' || c.status === 'SCHEDULED') ? 8000 : false),
  });
}

export function useCreatePushCampaign() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: PushCampaignInput) =>
      (await apiClient.post<ApiSuccessEnvelope<PushCampaign>>('/push-campaigns', input, { skipGlobalToast: true })).data.data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['push-campaigns'] }),
  });
}

export function useCancelPushCampaign() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) =>
      (await apiClient.post<ApiSuccessEnvelope<PushCampaign>>(`/push-campaigns/${id}/cancel`, undefined, { skipGlobalToast: true })).data.data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['push-campaigns'] }),
  });
}
