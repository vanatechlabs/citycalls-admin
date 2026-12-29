import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { apiClient, ApiSuccessEnvelope, ApiErrorEnvelope } from '../api/client';
import type { UploadedFile } from './useFiles';
import type { SceneClip } from '@/lib/themeScene/clip';
import type { ThemeGraphics } from '@/lib/themeScene/graphics';

// Admin → Vendor App: partner requests, KYC, live technicians, coverage,
// dispatch suggestions and partner-app settings (backend src/modules/vendor-app).

type ApiError = AxiosError<ApiErrorEnvelope>;

// ─── Dispatch suggestions ────────────────────────────────────────────────────

export interface SuggestionRating { avg: number; count: number }

export interface EmployeeSuggestion {
  assigneeType: 'EMPLOYEE';
  id: string;
  name: string;
  mobile: string;
  subBranchId?: string;
  teamId?: string;
  score: number;
  distanceKm: number | null;
  locationAt: string | null;
  sameDayJobs: number;
  openJobs: number;
  capacity: number;
  skillMatch: string | null;
  available: boolean;
  rating: SuggestionRating | null;
  reasons: string[];
  warnings: string[];
}

export interface VendorSuggestion {
  assigneeType: 'VENDOR';
  id: string;
  name: string;
  score: number;
  coversPin: boolean;
  offersService: boolean;
  handlesBrand: boolean;
  skillMatch: string | null;
  openJobs: number;
  technicians: number;
  distanceKm: number | null;
  rating: SuggestionRating | null;
  kycVerified: number;
  reasons: string[];
  warnings: string[];
}

export interface TeamMemberPick { id: string; name: string; score: number; reasons: string[]; warnings: string[] }

export interface TeamSuggestion {
  assigneeType: 'TEAM';
  id: string;
  name: string;
  subBranchId?: string;
  leadId?: string;
  score: number;
  members: TeamMemberPick[];
  vendors: TeamMemberPick[];
  reasons: string[];
  warnings: string[];
  bestPick: { assigneeType: 'EMPLOYEE' | 'VENDOR'; id: string; name: string } | null;
}

export interface DispatchSuggestions {
  serviceRequestId: string;
  branchId: string | null;
  job: { number: string; service: string | null; pinCode: string | null; hasMapPin: boolean; scheduledDate: string | null; scheduledSlot: string | null };
  employees: EmployeeSuggestion[];
  vendors: VendorSuggestion[];
  teams: TeamSuggestion[];
  notes: string[];
}

export function useDispatchSuggestions(serviceRequestId: string | null, branchId: string | null) {
  return useQuery({
    queryKey: ['dispatch-suggestions', serviceRequestId, branchId],
    queryFn: async () => {
      const res = await apiClient.get<ApiSuccessEnvelope<DispatchSuggestions>>(`/service-requests/${serviceRequestId}/dispatch-suggestions`, {
        params: branchId ? { branchId } : {},
      });
      return res.data.data;
    },
    enabled: !!serviceRequestId,
    staleTime: 20_000,
  });
}

// ─── Live technicians ────────────────────────────────────────────────────────

export type LiveState = 'TRAVELLING' | 'ON_SITE' | 'BUSY' | 'FREE' | 'OFF_TODAY' | 'NOT_SIGNED_IN';

export interface LiveTechnician {
  kind: 'EMPLOYEE' | 'VENDOR_TECHNICIAN';
  id: string;
  userId: string;
  name: string;
  mobile: string;
  company?: string;
  vendorId?: string;
  branchId?: string;
  subBranchId?: string;
  accountActive: boolean;
  signedIn: boolean;
  lastLoginAt: string | null;
  state: LiveState;
  location: { lat: number; lng: number; at: string; fresh: boolean } | null;
  openJobs: number;
  todayJobs: number;
  doneToday: number;
  currentJob: { id: string; number: string; status: string; area: string } | null;
}

export interface LiveSummary {
  total: number; travelling: number; onSite: number; busy: number; free: number; offToday: number; notSignedIn: number; withLocation: number;
}

export function useLiveTechnicians(branchId?: string) {
  return useQuery({
    queryKey: ['vendor-app-live', branchId ?? 'ALL'],
    queryFn: async () => {
      const res = await apiClient.get<ApiSuccessEnvelope<{ items: LiveTechnician[]; summary: LiveSummary; generatedAt: string }>>('/vendor-app/live', {
        params: branchId ? { branchId } : {},
      });
      return res.data.data;
    },
    refetchInterval: 30_000,
  });
}

// ─── Partner requests ────────────────────────────────────────────────────────

export interface VendorSignup {
  _id: string;
  companyName: string;
  contactName: string;
  mobile: string;
  email?: string;
  city: string;
  pinCodes: string[];
  skills: string[];
  teamSize?: number;
  gst?: string;
  pan?: string;
  note?: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewNote?: string;
  reviewedBy?: { _id: string; name: string } | null;
  reviewedAt?: string;
  vendorId?: string;
  createdAt: string;
}

export function useVendorSignups(params: { status?: string; q?: string; page: number }) {
  return useQuery({
    queryKey: ['vendor-signups', params],
    queryFn: async () => {
      const res = await apiClient.get<ApiSuccessEnvelope<VendorSignup[]>>('/vendor-app/signups', {
        params: { limit: 20, page: params.page, ...(params.status ? { status: params.status } : {}), ...(params.q ? { q: params.q } : {}) },
      });
      return { items: res.data.data, meta: res.data.meta as unknown as { total: number; totalPages: number; pending: number } | null };
    },
  });
}

export function useApproveSignup() {
  const qc = useQueryClient();
  return useMutation<{ vendorId: string }, ApiError, { id: string; commissionRate?: number; note?: string }>({
    mutationFn: async ({ id, ...body }) => (await apiClient.patch<ApiSuccessEnvelope<{ vendorId: string }>>(`/vendor-app/signups/${id}/approve`, body)).data.data,
    onSuccess: () => Promise.all([qc.invalidateQueries({ queryKey: ['vendor-signups'] }), qc.invalidateQueries({ queryKey: ['vendors'] })]),
  });
}

export function useRejectSignup() {
  const qc = useQueryClient();
  return useMutation<VendorSignup, ApiError, { id: string; note: string }>({
    mutationFn: async ({ id, note }) => (await apiClient.patch<ApiSuccessEnvelope<VendorSignup>>(`/vendor-app/signups/${id}/reject`, { note })).data.data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['vendor-signups'] }),
  });
}

// ─── KYC ─────────────────────────────────────────────────────────────────────

export type KycItem = 'gst' | 'pan' | 'bank' | 'agreement';
export type KycState = 'MISSING' | 'PENDING' | 'VERIFIED' | 'REJECTED';

export interface KycRow {
  _id: string;
  companyName: string;
  active: boolean;
  blacklisted: boolean;
  gst: string;
  pan: string;
  bank: { account: string; ifsc: string; holder: string } | null;
  items: { item: KycItem; provided: boolean; status: KycState; note: string | null; at: string | null }[];
  verified: number;
  needsAction: boolean;
  documents: number;
}

export function useKycQueue(status: 'ACTION' | 'VERIFIED' | 'ALL', q: string) {
  return useQuery({
    queryKey: ['vendor-kyc', status, q],
    queryFn: async () => {
      const res = await apiClient.get<ApiSuccessEnvelope<{ items: KycRow[]; summary: { total: number; needsAction: number; fullyVerified: number } }>>('/vendor-app/kyc', {
        params: { status, ...(q ? { q } : {}) },
      });
      return res.data.data;
    },
  });
}

export type KycDocument = UploadedFile;

export interface VendorKycDetail {
  vendor: {
    _id: string;
    companyName: string;
    gst?: string;
    pan?: string;
    bankDetails?: { accountNumber?: string; ifsc?: string; accountHolderName?: string };
    agreement?: { url?: string; expiryDate?: string };
    contactPersons?: { name: string; mobile: string }[];
    kyc?: Partial<Record<KycItem, { status: KycState; note?: string; at?: string; by?: { name: string } | null }>>;
  };
  documents: KycDocument[];
}

export function useVendorKyc(vendorId: string | null) {
  return useQuery({
    queryKey: ['vendor-kyc-detail', vendorId],
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<VendorKycDetail>>(`/vendors/${vendorId}/kyc`)).data.data,
    enabled: !!vendorId,
  });
}

export function useSetKyc() {
  const qc = useQueryClient();
  return useMutation<unknown, ApiError, { vendorId: string; item: KycItem; status: 'PENDING' | 'VERIFIED' | 'REJECTED'; note?: string }>({
    mutationFn: async ({ vendorId, ...body }) => (await apiClient.patch(`/vendors/${vendorId}/kyc`, body)).data,
    onSuccess: (_d, v) => Promise.all([
      qc.invalidateQueries({ queryKey: ['vendor-kyc'] }),
      qc.invalidateQueries({ queryKey: ['vendor-kyc-detail', v.vendorId] }),
      qc.invalidateQueries({ queryKey: ['vendors'] }),
    ]),
  });
}

// ─── Coverage ────────────────────────────────────────────────────────────────

export interface CoveragePin {
  pinCode: string;
  city?: string;
  vendors: { id: string; name: string }[];
  branches: { id: string; name: string }[];
  jobs90d: number;
  openJobs: number;
  point: { lat: number; lng: number } | null;
  state: 'UNCOVERED' | 'OVERLAP' | 'COVERED';
}

export function useCoverage() {
  return useQuery({
    queryKey: ['vendor-app-coverage'],
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<{ items: CoveragePin[]; summary: { pins: number; uncovered: number; overlap: number; uncoveredJobs: number; vendors: number } }>>('/vendor-app/coverage')).data.data,
    staleTime: 60_000,
  });
}

// ─── Partner-app settings ────────────────────────────────────────────────────

export interface VendorAppBanner { _id?: string; tag: string; title: string; body: string; imageUrl?: string; active: boolean; order?: number }

export interface VendorAppSettings {
  acceptMinutes?: number | null;
  supportPhone?: string;
  supportWhatsapp?: string;
  signupsOpen: boolean;
  banners: VendorAppBanner[];
  /** Festival look: the customer app's festivals as they are, picked ones only, or none. */
  themeMode?: VendorThemeMode;
  themeKeys?: string[];
  /** 3D look on festival days: each theme's own, one just for this app, or none. */
  graphicsMode?: VendorGraphicsMode;
  graphics?: ThemeGraphics;
  /** The own 3D look made for each festival, by theme key. */
  graphicsClips?: (SceneClip & { key: string })[];
  updatedAt?: string;
}

export type VendorThemeMode = 'SAME_AS_CUSTOMER' | 'PICK' | 'OFF';
export type VendorGraphicsMode = 'SAME_AS_THEME' | 'CUSTOM' | 'OFF';

export function useVendorAppSettings() {
  return useQuery({
    queryKey: ['vendor-app-settings'],
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<VendorAppSettings>>('/vendor-app/settings')).data.data,
  });
}

export function useSaveVendorAppSettings() {
  const qc = useQueryClient();
  return useMutation<VendorAppSettings, ApiError, Partial<Omit<VendorAppSettings, 'updatedAt'>>>({
    mutationFn: async (body) => (await apiClient.put<ApiSuccessEnvelope<VendorAppSettings>>('/vendor-app/settings', body)).data.data,
    onSuccess: (saved) => qc.setQueryData(['vendor-app-settings'], saved),
  });
}

// ─── Vendor invoices & payouts across all vendors ────────────────────────────

export interface AllVendorInvoice {
  _id: string;
  number: string;
  vendorId: string;
  serviceRequestIds: string[];
  amount: number;
  // cashKept: cash the vendor's people took from customers, already taken off
  // netPayable. A negative netPayable means the vendor owes us.
  commissionBreakup: { grossAmount: number; commissionRate: number; commissionAmount: number; cashKept?: number; netPayable: number };
  autoCreated?: boolean;
  status: 'PENDING' | 'APPROVED' | 'PAID' | 'DISPUTED';
  createdAt: string;
}

export interface AllVendorPayout {
  _id: string;
  number: string;
  vendorId: string;
  vendorInvoiceIds: string[];
  amount: number;
  status: 'PENDING' | 'PROCESSING' | 'PAID' | 'FAILED';
  paidAt?: string;
  reference?: string;
  createdAt: string;
}

export function useAllVendorInvoices(status?: string) {
  return useQuery({
    queryKey: ['vendor-invoices', 'ALL', status ?? 'ALL'],
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<AllVendorInvoice[]>>('/vendor-invoices', { params: { limit: 100, ...(status ? { status } : {}) } })).data.data,
  });
}

export function useAllVendorPayouts(status?: string) {
  return useQuery({
    queryKey: ['vendor-payouts', 'ALL', status ?? 'ALL'],
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<AllVendorPayout[]>>('/vendor-payouts', { params: { limit: 100, ...(status ? { status } : {}) } })).data.data,
  });
}

export function useBulkApproveInvoices() {
  const qc = useQueryClient();
  return useMutation<{ approved: string[]; failed: { id: string; reason: string }[] }, ApiError, string[]>({
    mutationFn: async (ids) => (await apiClient.post<ApiSuccessEnvelope<{ approved: string[]; failed: { id: string; reason: string }[] }>>('/vendor-invoices/bulk-approve', { ids })).data.data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['vendor-invoices'] }),
  });
}

export function useMarkPayoutPaid() {
  const qc = useQueryClient();
  return useMutation<AllVendorPayout, ApiError, { id: string; reference: string }>({
    mutationFn: async ({ id, reference }) => (await apiClient.patch<ApiSuccessEnvelope<AllVendorPayout>>(`/vendor-payouts/${id}/mark-paid`, { reference })).data.data,
    onSuccess: () => Promise.all([qc.invalidateQueries({ queryKey: ['vendor-payouts'] }), qc.invalidateQueries({ queryKey: ['vendor-invoices'] })]),
  });
}

export function useCreatePayout() {
  const qc = useQueryClient();
  return useMutation<AllVendorPayout, ApiError, { vendorId: string; vendorInvoiceIds: string[] }>({
    mutationFn: async (body) => (await apiClient.post<ApiSuccessEnvelope<AllVendorPayout>>('/vendor-payouts', body)).data.data,
    onSuccess: () => Promise.all([qc.invalidateQueries({ queryKey: ['vendor-payouts'] }), qc.invalidateQueries({ queryKey: ['vendor-invoices'] })]),
  });
}

// ── Cash with field employees ──────────────────────────────────────────────
export type CashState = 'WITH_STAFF' | 'RECEIVED' | 'ALL';
export interface CashCollection {
  _id: string;
  number: string;
  amount: number;
  createdAt: string;
  invoiceId: string;
  invoiceNumber?: string;
  serviceRequestId?: string;
  jobNumber?: string;
  customerName?: string;
  collector: { id: string; name: string; mobile?: string };
  handover?: { receivedAt: string; receivedBy?: string; note?: string };
}
export interface CashCollectionsResult {
  items: CashCollection[];
  summary: { withStaffAmount: number; withStaffCount: number; byCollector: { id: string; name: string; mobile?: string; amount: number; count: number }[] };
}

export function useCashCollections(state: CashState) {
  return useQuery({
    queryKey: ['cash-collections', state],
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<CashCollectionsResult>>('/cash-collections', { params: { state } })).data.data,
  });
}

export function useReceiveCash() {
  const qc = useQueryClient();
  return useMutation<{ received: number; amount: number }, ApiError, { ids: string[]; note?: string }>({
    mutationFn: async (body) => (await apiClient.post<ApiSuccessEnvelope<{ received: number; amount: number }>>('/cash-collections/receive', body)).data.data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['cash-collections'] }),
  });
}

/** Makes the vendor invoice for any paid partner job that has none yet. */
export function useSyncVendorSettlements() {
  const qc = useQueryClient();
  return useMutation<{ created: string[]; skipped: { job: string; reason: string }[] }, ApiError, void>({
    mutationFn: async () => (await apiClient.post<ApiSuccessEnvelope<{ created: string[]; skipped: { job: string; reason: string }[] }>>('/vendor-invoices/sync')).data.data,
    onSuccess: (res) => { if (res.created.length) void qc.invalidateQueries({ queryKey: ['vendor-invoices'] }); },
  });
}
