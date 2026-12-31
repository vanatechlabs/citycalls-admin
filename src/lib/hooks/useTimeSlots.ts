import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { apiClient, ApiErrorEnvelope, ApiSuccessEnvelope } from '../api/client';

// Masters → Time Slots: the times customers can book, in the app, on the
// website and in the CRM. The records are the APPOINTMENT_SLOT masters.

export interface SlotBlock {
  id: string;
  reason: string;
  startsAt: string;
  endsAt: string;
  /** Empty = every branch. */
  branchIds: string[];
  createdBy?: string;
}

export interface TimeSlot {
  id: string;
  key: string;
  label: string;
  /** Missing only on old entries such as "Morning". */
  startTime?: string;
  endTime?: string;
  order: number;
  active: boolean;
  /** null = as many as the branch takes per slot. */
  capacity: number | null;
  /** 0 = Sunday; empty = every day. The other lists: empty = everything. */
  weekdays: number[];
  businessCategories: string[];
  serviceIds: string[];
  branchIds: string[];
  pincodes: string[];
  cutoffMinutes: number;
  blocks: SlotBlock[];
}

export type TimeSlotInput = Partial<Pick<TimeSlot, 'label' | 'startTime' | 'endTime' | 'order' | 'active' | 'capacity' | 'weekdays' | 'businessCategories' | 'serviceIds' | 'branchIds' | 'pincodes' | 'cutoffMinutes'>>;

export type SlotReason = 'FULL' | 'STARTED' | 'CUTOFF' | 'BLOCKED';
export interface SlotUsage {
  date: string;
  branches: {
    branch: { id: string; name: string; placesPerSlot: number };
    closed: 'HOLIDAY' | 'CLOSED_DAY' | null;
    /** This branch cuts its times from its opening hours, so the slot list doesn't apply to it. */
    fromHours: boolean;
    slots: {
      id: string | null; key: string; label: string; capacity: number; booked: number; free: number;
      byChannel: { APP: number; CRM: number; WEBSITE: number }; reason: SlotReason | null; blockedFor?: string;
    }[];
    otherBookings: number;
  }[];
}

const BASE = '/time-slots';

export function useTimeSlots() {
  return useQuery({
    queryKey: ['time-slots'],
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<TimeSlot[]>>(BASE)).data.data,
  });
}

export function useSlotUsage(date: string, branchId?: string) {
  return useQuery({
    queryKey: ['time-slots', 'usage', date, branchId ?? 'ALL'],
    enabled: Boolean(date),
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<SlotUsage>>(`${BASE}/usage`, { params: { date, ...(branchId ? { branchId } : {}) } })).data.data,
  });
}

/** Everything that shows slots reads them again after a change. */
function useSlotChange<Input, Result = TimeSlot>(send: (input: Input) => Promise<{ data: ApiSuccessEnvelope<Result> }>) {
  const queryClient = useQueryClient();
  return useMutation<Result, AxiosError<ApiErrorEnvelope>, Input>({
    mutationFn: async (input) => (await send(input)).data.data,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['time-slots'] }),
        queryClient.invalidateQueries({ queryKey: ['appointment-slots'] }),
        queryClient.invalidateQueries({ queryKey: ['masters'] }),
      ]);
    },
  });
}

export const useCreateTimeSlot = () => useSlotChange((input: TimeSlotInput) => apiClient.post<ApiSuccessEnvelope<TimeSlot>>(BASE, input));
export const useUpdateTimeSlot = () => useSlotChange(({ id, ...input }: TimeSlotInput & { id: string }) => apiClient.patch<ApiSuccessEnvelope<TimeSlot>>(`${BASE}/${id}`, input));
/** Super Admin only, and refused while the slot has coming bookings. */
export const useDeleteTimeSlot = () => useSlotChange((id: string) => apiClient.delete<ApiSuccessEnvelope<null>>(`${BASE}/${id}`));
export const useBlockTimeSlot = () => useSlotChange(({ id, ...input }: { id: string; reason: string; startsAt?: string; endsAt: string; branchIds?: string[] }) => apiClient.post<ApiSuccessEnvelope<TimeSlot>>(`${BASE}/${id}/blocks`, input));
export const useOpenTimeSlot = () => useSlotChange(({ id, blockId }: { id: string; blockId: string }) => apiClient.post<ApiSuccessEnvelope<TimeSlot>>(`${BASE}/${id}/blocks/${blockId}/end`));
/** Every slot, in the order customers should see them. */
export const useSortTimeSlots = () => useSlotChange((ids: string[]) => apiClient.post<ApiSuccessEnvelope<TimeSlot[]>>(`${BASE}/reorder`, { ids }));
