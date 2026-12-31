import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { toast } from 'sonner';
import { fetchAllPages } from '../api/allPages';
import { apiClient, ApiSuccessEnvelope, ApiErrorEnvelope } from '../api/client';
import type { PaperItem, PartnerIdentity, PartnerIdentityInput, PartnerPaper, PartnerProfile, ReplacedPaper, Validity, PartnerProfileInput, VendorAppStatus } from './useOnboarding';

export interface AvailabilityDay {
  day: number; // 0=Sunday .. 6=Saturday, matches JS Date#getDay()
  available: boolean;
}

// The name, mobile, email and role of an employee live on their login (userId).
export interface Employee {
  _id: string;
  /** Null when the login was removed. */
  userId: { _id: string; name: string; mobile: string; email?: string; role?: string; status?: 'ACTIVE' | 'INACTIVE'; lastLoginAt?: string } | null;
  branchId: string;
  subBranchId?: string;
  teamId?: string;
  skills: string[];
  certifications: string[];
  dailyCapacity: number;
  active: boolean;
  availability?: AvailabilityDay[];
  partnerProfile?: PartnerProfile;
  photoUrl?: string | null;
  vendorApp?: VendorAppStatus;
  drivingLicence?: { status: Validity; expiresAt: string } | null;
  createdAt: string;
}

/** What GET /employees/:id adds. The PAN is masked. */
export interface EmployeeDetail extends Employee {
  exactAddress?: string;
  pincode?: string;
  city?: string;
  state?: string;
  identity: PartnerIdentity;
  papers: PartnerPaper[];
  replacedPapers: ReplacedPaper[];
}

/** Everyone, for the pickers of dispatch and teams. */
export function useEmployees(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['employees'],
    queryFn: () => fetchAllPages<Employee>('/employees'),
    enabled: options?.enabled ?? true,
  });
}

/** One page, for the Employees screen. */
export function useEmployeePage(params: { page: number; q?: string; branchId?: string; active?: boolean }) {
  return useQuery({
    queryKey: ['employees', 'page', params],
    queryFn: async () => {
      const res = await apiClient.get<ApiSuccessEnvelope<Employee[]>>('/employees', { params: { ...params, limit: EMPLOYEE_PAGE_SIZE } });
      return { items: res.data.data, meta: res.data.meta };
    },
    placeholderData: keepPreviousData,
  });
}
export const EMPLOYEE_PAGE_SIZE = 20;

/** For the edit form: read anew each time it opens, and never again while someone is typing in it. */
export function useEmployee(id: string) {
  return useQuery({
    queryKey: ['employee', id],
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<EmployeeDetail>>(`/employees/${id}`)).data.data,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

/** The papers alone, for the Papers sheet: this one follows every change. */
export function useEmployeePapers(id: string) {
  return useQuery({
    queryKey: ['employee-papers', id],
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<EmployeeDetail>>(`/employees/${id}`)).data.data,
  });
}

/** The office's check of one paper. */
export function useReviewEmployeePaper(id: string) {
  const queryClient = useQueryClient();
  return useMutation<unknown, AxiosError<ApiErrorEnvelope>, { item: PaperItem; status: 'PENDING' | 'VERIFIED' | 'REJECTED'; note?: string }>({
    mutationFn: async (body) => (await apiClient.patch(`/employees/${id}/papers`, body, { skipGlobalToast: true })).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['employee-papers', id] }),
  });
}

export interface EmployeeInput {
  /** A login that exists. Without it, name and mobile make the login. */
  userId?: string;
  name?: string;
  mobile?: string;
  email?: string;
  role?: 'TECHNICIAN' | 'EMPLOYEE';
  branchId: string;
  subBranchId?: string | null;
  teamId?: string | null;
  dailyCapacity?: number;
  active?: boolean;
  profilePhotoFileId?: string;
  exactAddress?: string;
  pincode?: string;
  city?: string;
  state?: string;
  identity?: PartnerIdentityInput;
  partnerProfile?: PartnerProfileInput;
}

/** Adds someone, or saves an employee when there is an id. The form shows what went wrong. */
export function useSaveEmployee() {
  const queryClient = useQueryClient();
  return useMutation<Employee, AxiosError<ApiErrorEnvelope>, { id?: string; body: Partial<EmployeeInput> }>({
    mutationFn: async ({ id, body }) => {
      const res = await apiClient.request<ApiSuccessEnvelope<Employee>>({ method: id ? 'PATCH' : 'POST', url: id ? `/employees/${id}` : '/employees', data: body, skipGlobalToast: true });
      toast.success(res.data.message);
      return res.data.data;
    },
    onSuccess: (_saved, { id }) => Promise.all([
      queryClient.invalidateQueries({ queryKey: ['employees'] }),
      queryClient.invalidateQueries({ queryKey: ['employee-papers', id] }),
      queryClient.invalidateQueries({ queryKey: ['users'] }),
      queryClient.invalidateQueries({ queryKey: ['teams'] }),
    ]),
  });
}

export function useUpdateEmployeeAvailability() {
  const queryClient = useQueryClient();
  return useMutation<Employee, AxiosError<ApiErrorEnvelope>, { id: string; availability: AvailabilityDay[] }>({
    mutationFn: async ({ id, availability }) => {
      const res = await apiClient.patch<ApiSuccessEnvelope<Employee>>(`/employees/${id}/availability`, { availability });
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employees'] });
    },
  });
}

export function useDeleteEmployee() {
  const queryClient = useQueryClient();
  return useMutation<void, AxiosError<ApiErrorEnvelope>, string>({
    mutationFn: async (id) => {
      await apiClient.delete(`/employees/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employees'] });
    },
  });
}
