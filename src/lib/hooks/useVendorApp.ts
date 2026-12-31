import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { apiClient, ApiSuccessEnvelope, ApiErrorEnvelope } from '../api/client';
import type { UploadedFile } from './useFiles';
import type { DrivingLicence, PartnerIdentity, PartnerPaper, PartnerProfile, ReplacedPaper } from './useOnboarding';
import type { SceneClip } from '@/lib/themeScene/clip';
import type { ThemeGraphics } from '@/lib/themeScene/graphics';
import type { TipTheme } from '@/lib/hooks/useAppContent';
import type { TipCard, TipStyle } from '@/lib/tips';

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

/** LIVE: seen in the last minutes. STALE: only an older place is known. UNAVAILABLE: no place shared. */
export type LiveSignal = 'LIVE' | 'STALE' | 'UNAVAILABLE';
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
  signal: LiveSignal;
  /** When their phone last sent a position. */
  lastSeenAt: string | null;
  location: { lat: number; lng: number; at: string; fresh: boolean } | null;
  openJobs: number;
  todayJobs: number;
  doneToday: number;
  currentJob: { id: string; number: string; status: string; area: string } | null;
}

export interface LiveSummary {
  total: number; travelling: number; onSite: number; busy: number; free: number; offToday: number; notSignedIn: number; withLocation: number;
  live: number; stale: number; unavailable: number;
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

export type PartnerType = 'VENDOR' | 'EMPLOYEE';
export type SignupStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
/** ASKED: waiting for the applicant. RECEIVED: they answered, please look again. */
export type DocumentsState = 'NONE' | 'ASKED' | 'RECEIVED';

export interface VendorSignup {
  _id: string;
  partnerType: PartnerType;
  applicationNo?: string;
  /** Only a vendor has one. */
  companyName?: string;
  contactName: string;
  mobile: string;
  email?: string;
  city: string;
  state?: string;
  pinCodes: string[];
  skills: string[];
  partnerProfile?: PartnerProfile;
  teamSize?: number;
  gst?: string;
  /** Masked. */
  pan?: string;
  note?: string;
  status: SignupStatus;
  drivingLicence?: DrivingLicence | null;
  documentsCount: number;
  documentsState: DocumentsState;
  reviewNote?: string;
  reviewedBy?: { _id: string; name: string } | null;
  reviewedAt?: string;
  vendorId?: string;
  employeeId?: string;
  createdAt: string;
}

export type SignupDocumentKind = 'PAN' | 'AADHAAR' | 'PHOTO' | 'CERTIFICATE' | 'GST' | 'BANK' | 'OTHER' | 'DRIVING_LICENCE';

export interface VendorSignupDetail extends Omit<VendorSignup, 'documentsCount'> {
  exactAddress?: string;
  pincode?: string;
  district?: string;
  identity: PartnerIdentity;
  papers: PartnerPaper[];
  replacedPapers: ReplacedPaper[];
  documents: { kind: SignupDocumentKind; side?: 'FRONT' | 'BACK'; name?: string; fileId: string; mimeType: string | null; available: boolean }[];
  documentsRequest?: { note?: string; documents: string[]; at: string; receivedAt?: string; count: number };
  /** Who has this number today. A staff or vendor login has to be sorted out before approving. */
  existingLogin: { name: string; role: string; blocksApproval: boolean } | null;
}

export interface SignupListMeta { total: number; totalPages: number; pending: number; pendingVendors: number; pendingEmployees: number }

export function useVendorSignups(params: { status?: SignupStatus; partnerType?: PartnerType; q?: string; page: number }) {
  return useQuery({
    queryKey: ['vendor-signups', 'list', params],
    queryFn: async () => {
      const res = await apiClient.get<ApiSuccessEnvelope<VendorSignup[]>>('/vendor-app/signups', {
        params: { limit: 20, page: params.page, ...(params.status ? { status: params.status } : {}), ...(params.partnerType ? { partnerType: params.partnerType } : {}), ...(params.q ? { q: params.q } : {}) },
      });
      return { items: res.data.data, meta: res.data.meta as unknown as SignupListMeta | null };
    },
    placeholderData: keepPreviousData,
  });
}

export function useVendorSignup(id: string) {
  return useQuery({
    queryKey: ['vendor-signups', 'one', id],
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<VendorSignupDetail>>(`/vendor-app/signups/${id}`)).data.data,
  });
}

export type SignupReview =
  | { action: 'approve'; body: { commissionRate?: number; note?: string; branchId?: string; subBranchId?: string; teamId?: string; role?: 'TECHNICIAN' | 'EMPLOYEE'; dailyCapacity?: number } }
  | { action: 'reject'; body: { note: string } }
  | { action: 'request-documents'; body: { note: string; documents: string[] } };

/** Approve, reject or ask for papers. The review form shows what went wrong. */
export function useReviewSignup(id: string) {
  const qc = useQueryClient();
  return useMutation<string, ApiError, SignupReview>({
    mutationFn: async ({ action, body }) => (await apiClient.patch<ApiSuccessEnvelope<unknown>>(`/vendor-app/signups/${id}/${action}`, body, { skipGlobalToast: true })).data.message,
    onSuccess: () => Promise.all(['vendor-signups', 'vendors', 'employees'].map((key) => qc.invalidateQueries({ queryKey: [key] }))),
  });
}

/** Adds a paper the applicant handed over at the office. */
export function useAddSignupPaper(id: string) {
  const qc = useQueryClient();
  return useMutation<unknown, ApiError, { documents: { kind: SignupDocumentKind; side?: 'FRONT' | 'BACK'; name?: string; fileId: string }[]; drivingLicence?: { number: string; expiresAt: string } }>({
    mutationFn: async (body) => (await apiClient.post(`/vendor-app/signups/${id}/documents`, body, { skipGlobalToast: true })).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['vendor-signups'] }),
  });
}

// ─── KYC ─────────────────────────────────────────────────────────────────────

/** Aadhaar and driving licence are optional: they show up once they were added. */
export type KycItem = 'gst' | 'pan' | 'bank' | 'agreement' | 'aadhaar' | 'drivingLicence';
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
  drivingLicence: DrivingLicence | null;
  /** People of the team whose papers nobody checked yet. */
  techniciansWaiting: number;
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
    partnerProfile?: PartnerProfile;
    kyc?: Partial<Record<KycItem, { status: KycState; note?: string; at?: string; by?: { name: string } | null }>>;
  };
  documents: KycDocument[];
  papers: PartnerPaper[];
  replacedPapers: ReplacedPaper[];
  team: { _id: string; name: string; mobile: string; active: boolean; partnerProfile?: PartnerProfile; papers: PartnerPaper[]; replacedPapers: ReplacedPaper[] }[];
}

export function useVendorKyc(vendorId: string | null) {
  return useQuery({
    queryKey: ['vendor-kyc-detail', vendorId],
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<VendorKycDetail>>(`/vendors/${vendorId}/kyc`)).data.data,
    enabled: !!vendorId,
  });
}

/** The full PAN, to compare it with the card. The server writes down who looked. Never kept in the cache. */
export function useRevealPan() {
  return useMutation<{ pan: string }, ApiError, string>({
    mutationFn: async (vendorId) => (await apiClient.get<ApiSuccessEnvelope<{ pan: string }>>(`/vendors/${vendorId}/kyc/pan`, { skipGlobalToast: true })).data.data,
    gcTime: 0,
  });
}

export function useSetKyc() {
  const qc = useQueryClient();
  return useMutation<unknown, ApiError, { vendorId: string; item: KycItem; status: 'PENDING' | 'VERIFIED' | 'REJECTED'; note?: string }>({
    mutationFn: async ({ vendorId, ...body }) => (await apiClient.patch(`/vendors/${vendorId}/kyc`, body, { skipGlobalToast: true })).data,
    onSuccess: (_d, v) => Promise.all([
      qc.invalidateQueries({ queryKey: ['vendor-kyc'] }),
      qc.invalidateQueries({ queryKey: ['vendor-kyc-detail', v.vendorId] }),
      qc.invalidateQueries({ queryKey: ['vendors'] }),
      qc.invalidateQueries({ queryKey: ['vendor', v.vendorId] }),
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

export interface VendorAppBanner {
  _id?: string; tag: string; title: string; body: string; imageUrl?: string; active: boolean; order?: number;
  // The look: a theme, own colours, or neither = the app's own photo look.
  themeId?: string | null; style?: TipStyle | null; layout?: TipCard['layout']; imagePosition?: TipCard['imagePosition']; button?: TipCard['button'];
}

export type VendorHomeSection = 'upcoming' | 'location' | 'banners' | 'performance' | 'payouts' | 'help';
export interface VendorAppHome { order: VendorHomeSection[]; hidden: VendorHomeSection[]; titles: Partial<Record<VendorHomeSection, string>> }

export interface VendorAppSettings {
  acceptMinutes?: number | null;
  supportPhone?: string;
  supportWhatsapp?: string;
  signupsOpen: boolean;
  banners: VendorAppBanner[];
  home: VendorAppHome;
  /** To choose from; saved elsewhere (App Tips). */
  tipThemes: TipTheme[];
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
  return useMutation<VendorAppSettings, ApiError, Partial<Omit<VendorAppSettings, 'updatedAt' | 'tipThemes'>>>({
    // Both pages that save here tell it themselves.
    meta: { skipGlobalToast: true },
    mutationFn: async (body) => (await apiClient.put<ApiSuccessEnvelope<VendorAppSettings>>('/vendor-app/settings', body)).data.data,
    onSuccess: (saved) => qc.setQueryData(['vendor-app-settings'], saved),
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

export function useCashCollections(state: CashState, enabled = true) {
  return useQuery({
    queryKey: ['cash-collections', state],
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<CashCollectionsResult>>('/cash-collections', { params: { state } })).data.data,
    enabled,
  });
}

export function useReceiveCash() {
  const qc = useQueryClient();
  return useMutation<{ received: number; amount: number }, ApiError, { ids: string[]; note?: string }>({
    mutationFn: async (body) => (await apiClient.post<ApiSuccessEnvelope<{ received: number; amount: number }>>('/cash-collections/receive', body)).data.data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['cash-collections'] }),
  });
}
