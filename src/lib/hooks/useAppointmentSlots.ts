import { useQuery } from '@tanstack/react-query';
import { apiClient, ApiSuccessEnvelope } from '../api/client';

// The slots a branch offers on a day — cut from the branch's working hours
// (or the Masters list), with live capacity. Same list the apps book from.

export interface BranchSlot {
  key: string;
  label: string;
  startTime?: string;
  endTime?: string;
  capacity: number;
  booked: number;
  remaining: number;
  available: boolean;
}

export function useBranchSlots(branchId?: string, date?: string) {
  return useQuery({
    queryKey: ['appointment-slots', branchId, date],
    enabled: Boolean(branchId && date),
    queryFn: async () =>
      (await apiClient.get<ApiSuccessEnvelope<{ dayClosed: boolean; slots: BranchSlot[] }>>('/appointment-slots', { params: { branchId, date } })).data.data,
  });
}
