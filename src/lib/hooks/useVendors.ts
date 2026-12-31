import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { apiClient, ApiSuccessEnvelope, ApiErrorEnvelope } from '../api/client';
import { AxiosError } from 'axios';
import { toast } from 'sonner';
import { fetchAllPages } from '../api/allPages';
import type { DrivingLicence, PaperItem, PartnerIdentity, PartnerIdentityInput, PartnerPaper, PartnerProfile, PartnerProfileInput, ReplacedPaper, VendorAppStatus } from './useOnboarding';

export interface VendorBankDetails {
  accountNumber: string;
  ifsc: string;
  accountHolderName: string;
}

export interface VendorAgreement {
  url: string;
  expiryDate: string;
}

export interface VendorContact { name: string; mobile: string; role?: string; email?: string }

/** Someone who runs the company in the Vendor app. */
export interface VendorLogin { _id: string; name: string; mobile: string; email?: string; role: string; lastLoginAt: string | null; vendorApp: VendorAppStatus }

/** What GET /vendors/:id adds. */
export interface VendorDetail extends Vendor { logins: VendorLogin[]; bankChangePending: boolean; identity: PartnerIdentity; papers: PartnerPaper[] }

export interface Vendor {
  _id: string;
  companyName: string;
  contactPersons: VendorContact[];
  serviceAreas?: { pinCodes: string[] };
  servicesOffered?: string[];
  brandsHandled?: string[];
  productTypesHandled?: string[];
  skills?: string[];
  partnerProfile?: PartnerProfile;
  gst?: string;
  /** Masked, like the account number. Sent back unchanged it means "same as before". */
  pan?: string;
  bankDetails?: VendorBankDetails;
  agreement?: VendorAgreement;
  serviceCommissionRates?: { serviceId: string; rate: number }[];
  commissionModel: 'FIXED' | 'SERVICE_WISE';
  commissionRate?: number;
  active: boolean;
  blacklisted: boolean;
  blacklistReason?: string;
  createdAt: string;
}

export interface VendorPerformance {
  vendorId: string;
  total: number;
  active: number;
  completed: number;
  declined: number;
  completedLast30: number;
  lastJobAt?: string;
  /** Customers' average, 1 to 5. Null until somebody rated. */
  rating: number | null;
  ratingCount: number;
}

/** Job counts per vendor (office staff only). */
export function useVendorPerformance() {
  return useQuery({
    queryKey: ['vendors', 'performance'],
    queryFn: async () => {
      const res = await apiClient.get<ApiSuccessEnvelope<VendorPerformance[]>>('/vendors/performance');
      return res.data.data;
    },
    staleTime: 60_000,
  });
}

export function useVendors() {
  return useQuery({
    queryKey: ['vendors'],
    queryFn: () => fetchAllPages<Vendor>('/vendors'),
  });
}

export function useVendor(id: string) {
  return useQuery({
    queryKey: ['vendor', id],
    queryFn: async () => {
      const res = await apiClient.get<ApiSuccessEnvelope<VendorDetail>>(`/vendors/${id}`);
      return res.data.data;
    },
    enabled: !!id,
  });
}

export function useVendorsCount(params?: { active?: boolean; blacklisted?: boolean }, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['vendors', 'count', params],
    queryFn: async () => {
      const res = await apiClient.get<ApiSuccessEnvelope<Vendor[]>>('/vendors', { params: { ...params, limit: 1 } });
      return res.data.meta?.total ?? 0;
    },
    enabled: options?.enabled ?? true,
  });
}

export interface VendorInput {
  serviceCommissionRates?: { serviceId: string; rate: number }[];
  companyName?: string;
  contactPersons?: VendorContact[];
  partnerProfile?: PartnerProfileInput;
  identity?: PartnerIdentityInput;
  /** Makes the owner's login for the Vendor app. */
  ownerLogin?: { name: string; mobile: string; email?: string };
  serviceAreas?: { pinCodes: string[] };
  servicesOffered?: string[];
  brandsHandled?: string[];
  productTypesHandled?: string[];
  skills?: string[];
  gst?: string;
  pan?: string;
  bankDetails?: VendorBankDetails;
  agreement?: VendorAgreement;
  commissionModel?: 'FIXED' | 'SERVICE_WISE';
  commissionRate?: number;
  active?: boolean;
}

/** Adds a company, or saves one when there is an id. The form shows what went wrong. */
export function useSaveVendor() {
  const queryClient = useQueryClient();
  return useMutation<VendorDetail, AxiosError<ApiErrorEnvelope>, { id?: string; body: VendorInput }>({
    mutationFn: async ({ id, body }) => {
      const res = await apiClient.request<ApiSuccessEnvelope<VendorDetail>>({ method: id ? 'PATCH' : 'POST', url: id ? `/vendors/${id}` : '/vendors', data: body, skipGlobalToast: true });
      toast.success(res.data.message);
      return res.data.data;
    },
    onSuccess: (saved) => Promise.all([
      queryClient.invalidateQueries({ queryKey: ['vendors'] }),
      queryClient.invalidateQueries({ queryKey: ['vendor', saved._id] }),
      queryClient.invalidateQueries({ queryKey: ['vendor-kyc'] }),
      queryClient.invalidateQueries({ queryKey: ['vendor-kyc-detail', saved._id] }),
    ]),
  });
}

export function useUpdateVendor() {
  const queryClient = useQueryClient();
  return useMutation<Vendor, AxiosError<ApiErrorEnvelope>, VendorInput & { id: string }>({
    mutationFn: async ({ id, ...input }) => {
      const res = await apiClient.patch<ApiSuccessEnvelope<Vendor>>(`/vendors/${id}`, input);
      return res.data.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['vendors'] });
      queryClient.invalidateQueries({ queryKey: ['vendor', variables.id] });
    },
  });
}

export function useDeleteVendor() {
  const queryClient = useQueryClient();
  return useMutation<void, AxiosError<ApiErrorEnvelope>, string>({
    mutationFn: async (id) => {
      await apiClient.delete(`/vendors/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vendors'] });
    },
  });
}

export function useSetVendorBlacklist() {
  const queryClient = useQueryClient();
  return useMutation<Vendor, AxiosError<ApiErrorEnvelope>, { id: string; blacklisted: boolean; blacklistReason?: string }>({
    mutationFn: async ({ id, ...input }) => {
      const res = await apiClient.patch<ApiSuccessEnvelope<Vendor>>(`/vendors/${id}/blacklist`, input);
      return res.data.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['vendors'] });
      queryClient.invalidateQueries({ queryKey: ['vendor', variables.id] });
    },
  });
}

interface TechnicianLogin { _id: string; name: string; mobile: string; email?: string; lastLoginAt?: string }

export interface VendorTeamMember {
  _id: string;
  /** Null when the login was removed. */
  userId: TechnicianLogin | null;
  vendorId: string;
  skills: string[];
  partnerProfile?: PartnerProfile;
  photoUrl?: string | null;
  vendorApp?: VendorAppStatus;
  active: boolean;
  identity: PartnerIdentity;
  drivingLicence: DrivingLicence | null;
  papers: PartnerPaper[];
  replacedPapers: ReplacedPaper[];
}

export type VendorTechnician = VendorTeamMember & { userId: TechnicianLogin };

const teamQuery = (vendorId: string) => ({
  queryKey: ['vendor-technicians', vendorId],
  queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<VendorTeamMember[]>>(`/vendors/${vendorId}/technicians`)).data.data,
  enabled: !!vendorId,
});

/** Everyone on the team, for the vendor's page. */
export const useVendorTeam = (vendorId: string) => useQuery(teamQuery(vendorId));

const withLogin = (rows: VendorTeamMember[]) => rows.filter((t): t is VendorTechnician => !!t.userId);

/** Technicians a job can be given to: the ones with a login. */
export const useVendorTechnicians = (vendorId: string) => useQuery({ ...teamQuery(vendorId), select: withLogin });

export interface TechnicianInput { name?: string; mobile?: string; email?: string; active?: boolean; profilePhotoFileId?: string; partnerProfile?: PartnerProfileInput; identity?: PartnerIdentityInput }

/** Adds a technician with their login for the Vendor app, or saves one when there is an id. */
export function useSaveTechnician(vendorId: string) {
  const queryClient = useQueryClient();
  return useMutation<VendorTeamMember, AxiosError<ApiErrorEnvelope>, { id?: string; body: TechnicianInput }>({
    mutationFn: async ({ id, body }) => {
      const res = await apiClient.request<ApiSuccessEnvelope<VendorTeamMember>>({
        method: id ? 'PATCH' : 'POST', url: `/vendors/${vendorId}/technicians/${id ?? 'invite'}`, data: body, skipGlobalToast: true,
      });
      toast.success(res.data.message);
      return res.data.data;
    },
    onSuccess: () => refreshTeam(queryClient, vendorId),
  });
}

const refreshTeam = (queryClient: QueryClient, vendorId: string) => Promise.all(
  [['vendor-technicians', vendorId], ['vendor-kyc-detail', vendorId], ['vendor-kyc']].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
);

/** The office's check of one paper of a technician. */
export function useReviewTechnicianPaper(vendorId: string, technicianId: string) {
  const queryClient = useQueryClient();
  return useMutation<unknown, AxiosError<ApiErrorEnvelope>, { item: PaperItem; status: 'PENDING' | 'VERIFIED' | 'REJECTED'; note?: string }>({
    mutationFn: async (body) => (await apiClient.patch(`/vendors/${vendorId}/technicians/${technicianId}/papers`, body, { skipGlobalToast: true })).data,
    onSuccess: () => refreshTeam(queryClient, vendorId),
  });
}
