import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { apiClient, ApiSuccessEnvelope, ApiErrorEnvelope } from '../api/client';

export interface ReopenRequest {
  id: string;
  originalServiceRequestId: string;
  requestNumber?: string;
  customerName: string;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reopenedAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
  rejectionReason?: string;
  newServiceRequestId?: string;
}

export function useReopenRequests(options?: { status?: 'PENDING' | 'APPROVED' | 'REJECTED'; enabled?: boolean }) {
  return useQuery({
    queryKey: ['reopenRequests', options?.status ?? 'ALL'],
    queryFn: async () => {
      const res = await apiClient.get<ApiSuccessEnvelope<ReopenRequest[]>>('/reopen-requests', {
        params: { limit: 100, ...(options?.status ? { status: options.status } : {}) },
      });
      return res.data.data;
    },
    enabled: options?.enabled ?? true,
  });
}
/** The new visit. `note` says why nobody could be given it right away. */
export interface ReopenApproval { newServiceRequest: { _id: string; number: string; branchId?: string }; assigned: boolean; note?: string }

export function useApproveReopenRequest() {
  const queryClient = useQueryClient();
  return useMutation<ReopenApproval, AxiosError<ApiErrorEnvelope>, { id: string; technician: 'SAME' | 'DIFFERENT'; assigneeType?: 'EMPLOYEE' | 'VENDOR'; assigneeId?: string; technicianUserId?: string; billing: 'NO_CHARGE' | 'CHARGEABLE' }>({
    mutationFn: async ({ id, ...choice }) => {
      const res = await apiClient.patch<ApiSuccessEnvelope<ReopenApproval>>(`/reopen-requests/${id}/approve`, choice, { skipGlobalToast: true });
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reopenRequests'] });
      queryClient.invalidateQueries({ queryKey: ['customer-workspace'] });
    },
  });
}

export function useRejectReopenRequest() {
  const queryClient = useQueryClient();
  return useMutation<unknown, AxiosError<ApiErrorEnvelope>, { id: string; reason: string }>({
    mutationFn: async ({ id, reason }) => {
      const res = await apiClient.patch<ApiSuccessEnvelope<unknown>>(`/reopen-requests/${id}/reject`, { reason }, { skipGlobalToast: true });
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reopenRequests'] });
      queryClient.invalidateQueries({ queryKey: ['customer-workspace'] });
    },
  });
}
