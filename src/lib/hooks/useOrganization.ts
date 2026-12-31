import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, ApiSuccessEnvelope, ApiErrorEnvelope } from '../api/client';
import { fetchAllPages } from '../api/allPages';
import { AxiosError } from 'axios';
import { usePermission } from './useAuth';

export interface WorkingHoursRow {
  day: number;
  openTime?: string;
  closeTime?: string;
  closed: boolean;
}

export interface RegisteredAddress {
  line1: string;
  city: string;
  state: string;
  pinCode: string;
}

export interface Branch {
  _id: string;
  name: string;
  code: string;
  coverage?: { pinCodes: string[]; cities: string[]; states: string[] };
  serviceCategoryIds?: string[];
  workingHours?: WorkingHoursRow[];
  holidays?: string[];
  dailyCapacityPerSlot?: number;
  /** Booking slot length cut from working hours; unset = Masters slot list. */
  slotMinutes?: number | null;
  managerId?: string;
  registeredAddress?: RegisteredAddress;
  gstin?: string;
  upiId?: string;
  upiPayeeName?: string;
  active: boolean;
  createdAt: string;
}

export interface SubBranch {
  _id: string;
  branchId: string;
  name: string;
  code: string;
  coverage?: { pinCodes: string[] };
  managerId?: string;
  active: boolean;
  createdAt: string;
}

export interface Team {
  _id: string;
  branchId: string;
  subBranchId?: string;
  name: string;
  leadId?: string;
  memberIds: string[];
  /** Partner vendor companies working with this team. */
  vendorIds?: string[];
  active: boolean;
  createdAt: string;
}

/** Stays empty, without an error, for people who may not see the organisation (accounts, support). */
export function useBranches(params?: { active?: boolean }) {
  const maySee = usePermission('organization');
  return useQuery({
    enabled: maySee,
    queryKey: ['branches', params?.active ?? 'ALL'],
    queryFn: async () => {
      const res = await apiClient.get<ApiSuccessEnvelope<Branch[]>>('/branches', {
        params: { limit: 100, ...(params?.active === undefined ? {} : { active: params.active }) },
      });
      return res.data.data;
    },
  });
}

export interface BranchInput {
  name?: string;
  code?: string;
  coverage?: { pinCodes: string[]; cities: string[]; states: string[] };
  serviceCategoryIds?: string[];
  workingHours?: WorkingHoursRow[];
  holidays?: string[];
  dailyCapacityPerSlot?: number;
  /** Booking slot length cut from working hours; unset = Masters slot list. */
  slotMinutes?: number | null;
  managerId?: string;
  registeredAddress?: RegisteredAddress;
  gstin?: string;
  upiId?: string;
  upiPayeeName?: string;
  active?: boolean;
}
export type CreateBranchInput = BranchInput & { name: string; code: string };

export function useCreateBranch() {
  const queryClient = useQueryClient();
  return useMutation<Branch, AxiosError<ApiErrorEnvelope>, CreateBranchInput>({
    mutationFn: async (input) => {
      const res = await apiClient.post<ApiSuccessEnvelope<Branch>>('/branches', input);
      return res.data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['branches'] }),
  });
}

export function useUpdateBranch() {
  const queryClient = useQueryClient();
  return useMutation<Branch, AxiosError<ApiErrorEnvelope>, BranchInput & { id: string }>({
    mutationFn: async ({ id, ...input }) => {
      const res = await apiClient.patch<ApiSuccessEnvelope<Branch>>(`/branches/${id}`, input);
      return res.data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['branches'] }),
  });
}

export function useDeleteBranch() {
  const queryClient = useQueryClient();
  return useMutation<void, AxiosError<ApiErrorEnvelope>, string>({
    mutationFn: async (id) => {
      await apiClient.delete(`/branches/${id}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['branches'] }),
  });
}

export function useSubBranches(branchId?: string) {
  return useQuery({
    queryKey: ['sub-branches', branchId],
    queryFn: async () => {
      const res = await apiClient.get<ApiSuccessEnvelope<SubBranch[]>>('/sub-branches', { params: { limit: 100, branchId } });
      return res.data.data;
    },
  });
}

export interface SubBranchInput {
  branchId?: string;
  name?: string;
  code?: string;
  coverage?: { pinCodes: string[] };
  managerId?: string;
  active?: boolean;
}
export type CreateSubBranchInput = SubBranchInput & { branchId: string; name: string; code: string };

export function useCreateSubBranch() {
  const queryClient = useQueryClient();
  return useMutation<SubBranch, AxiosError<ApiErrorEnvelope>, CreateSubBranchInput>({
    mutationFn: async (input) => {
      const res = await apiClient.post<ApiSuccessEnvelope<SubBranch>>('/sub-branches', input);
      return res.data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['sub-branches'] }),
  });
}

export function useUpdateSubBranch() {
  const queryClient = useQueryClient();
  return useMutation<SubBranch, AxiosError<ApiErrorEnvelope>, SubBranchInput & { id: string }>({
    mutationFn: async ({ id, ...input }) => {
      const res = await apiClient.patch<ApiSuccessEnvelope<SubBranch>>(`/sub-branches/${id}`, input);
      return res.data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['sub-branches'] }),
  });
}

export function useDeleteSubBranch() {
  const queryClient = useQueryClient();
  return useMutation<void, AxiosError<ApiErrorEnvelope>, string>({
    mutationFn: async (id) => {
      await apiClient.delete(`/sub-branches/${id}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['sub-branches'] }),
  });
}

export function useTeams() {
  return useQuery({
    queryKey: ['teams'],
    queryFn: () => fetchAllPages<Team>('/teams'),
  });
}

export interface CreateTeamInput {
  branchId: string;
  subBranchId?: string;
  name: string;
  leadId?: string;
  memberIds?: string[];
  vendorIds?: string[];
}

export function useCreateTeam() {
  const queryClient = useQueryClient();
  return useMutation<Team, AxiosError<ApiErrorEnvelope>, CreateTeamInput>({
    mutationFn: async (input) => {
      const res = await apiClient.post<ApiSuccessEnvelope<Team>>('/teams', input);
      return res.data.data;
    },
    // Members of a team carry it on their own record too.
    onSuccess: () => Promise.all([queryClient.invalidateQueries({ queryKey: ['teams'] }), queryClient.invalidateQueries({ queryKey: ['employees'] })]),
  });
}

export interface UpdateTeamInput {
  id: string;
  branchId?: string;
  subBranchId?: string;
  name?: string;
  leadId?: string;
  memberIds?: string[];
  vendorIds?: string[];
  active?: boolean;
}

export function useUpdateTeam() {
  const queryClient = useQueryClient();
  return useMutation<Team, AxiosError<ApiErrorEnvelope>, UpdateTeamInput>({
    mutationFn: async ({ id, ...input }) => {
      const res = await apiClient.patch<ApiSuccessEnvelope<Team>>(`/teams/${id}`, input);
      return res.data.data;
    },
    // Members of a team carry it on their own record too.
    onSuccess: () => Promise.all([queryClient.invalidateQueries({ queryKey: ['teams'] }), queryClient.invalidateQueries({ queryKey: ['employees'] })]),
  });
}

export function useDeleteTeam() {
  const queryClient = useQueryClient();
  return useMutation<void, AxiosError<ApiErrorEnvelope>, string>({
    mutationFn: async (id) => {
      await apiClient.delete(`/teams/${id}`);
    },
    // Members of a team carry it on their own record too.
    onSuccess: () => Promise.all([queryClient.invalidateQueries({ queryKey: ['teams'] }), queryClient.invalidateQueries({ queryKey: ['employees'] })]),
  });
}
