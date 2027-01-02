import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, ApiSuccessEnvelope, ApiErrorEnvelope } from '../api/client';
import { AxiosError } from 'axios';

const REGISTRATIONS_PATH = '/registrations';
// The website's own navbar feed — only ACTIVE menus and service links, which
// is exactly the set a customer can be registered for.
const PUBLIC_NAVBAR_PATH = '/public/websites/city-calls/navbar/menus';

// Call lifecycle — each move carries a note (see useTransitionRegistration and
// STATUS_TRANSITIONS in lib/registrations/constants).
export type RegistrationStatus = 'NEW' | 'ACTIVE' | 'PENDING' | 'REOPENED' | 'CLOSED' | 'CANCELLED';
// Statuses a call can be moved to (nothing moves back to New).
export type MoveStatus = Exclude<RegistrationStatus, 'NEW'>;
export type IssueFrequency = 'Always' | 'Sometimes' | 'Occasionally' | 'Once';

// Who looks after a call: an office user, or a branch / sub-branch.
export type CallOwnerType = 'STAFF' | 'BRANCH' | 'SUB_BRANCH';
export interface CallOwnerRef {
  type: CallOwnerType;
  refId: string;
}
export interface CallOwner extends CallOwnerRef {
  name: string;
}

export interface RegistrationInput {
  fullName: string;
  email?: string;
  phone: string;
  altPhone?: string;
  address: string;
  pincode: string;
  city: string;
  state: string;
  language?: string;
  heardFrom?: string;
  referenceName?: string;
  instructions?: string;
  serviceId?: string;
  serviceName: string;
  serviceCategory?: string;
  brand?: string;
  modelNumber?: string;
  applianceType?: string;
  capacity?: string;
  issues: string[];
  issueDescription?: string;
  photos?: string[];
  issueFrequency?: IssueFrequency;
  safetyConcern?: string;
  preferredDate?: string;
  timeSlot?: string;
  couponCode?: string;
  // null clears it.
  callOwner?: CallOwnerRef | null;
}

export interface RegistrationActor {
  userId?: string;
  name: string;
  // Current role — only filled on updatedBy in list responses.
  role?: string;
}

export interface StageNote {
  note: string;
  by: RegistrationActor;
  at: string;
}

export interface StatusHistoryEntry {
  from?: RegistrationStatus;
  to: RegistrationStatus;
  // Moved to Pending as "Pending Parts".
  partPending?: boolean;
  note?: string;
  by: RegistrationActor;
  at: string;
}

// Help Now bookings: how the customer pays and where that stands.
//   ONLINE:        PENDING (not completed) → PAID, or FAILED
//   AFTER_SERVICE: TO_COLLECT
export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'TO_COLLECT';
export interface RegistrationPayment {
  mode: 'ONLINE' | 'AFTER_SERVICE';
  status: PaymentStatus;
  subtotal?: number;
  discount?: number;
  amount: number;
  couponCode?: string;
  gateway?: 'RAZORPAY';
  orderId?: string;
  paymentId?: string;
  paidAt?: string;
  failureReason?: string;
  updatedAt?: string;
}

export interface Registration extends Omit<RegistrationInput, 'callOwner'> {
  _id: string;
  registrationNo: string;
  source: 'ADMIN' | 'WEBSITE';
  photos: string[];
  status: RegistrationStatus;
  // A Pending call waiting for a spare part (set from All Customers).
  partPending?: boolean;
  // Note of the latest status move.
  lastNote?: StageNote;
  callOwner?: CallOwner;
  statusHistory: StatusHistoryEntry[];
  // Service-specific answers from the website form (e.g. "Outdoor unit accessible?").
  extraDetails?: { label: string; value: string }[];
  payment?: RegistrationPayment;
  // HiGlow calls: the menu category the service is in.
  serviceGroup?: string;
  // Unset until first opened in admin (unread badge / popup).
  viewedAt?: string;
  viewedBy?: RegistrationActor;
  createdBy?: RegistrationActor;
  updatedBy?: RegistrationActor;
  createdAt: string;
  updatedAt: string;
}

export interface RegistrationFilters {
  q?: string;
  source?: 'ADMIN' | 'WEBSITE';
  serviceCategory?: string;
  // Exact service (Help Now Call Section).
  serviceName?: string;
  // HiGlow Call Section: one menu category (e.g. "Facials & Skin Care").
  serviceGroup?: string;
  // CITY_CALLS leaves Help Now and HiGlow calls out; HELP_NOW / HIGLOW shows only that site's.
  website?: 'CITY_CALLS' | 'HELP_NOW' | 'HIGLOW';
  // Website bookings by payment: paid online, to collect after the service, pending or failed.
  paymentStatus?: PaymentStatus;
  serviceId?: string;
  // A call owner's id, or "none" for calls without one.
  ownerId?: string;
  from?: string;
  to?: string;
}

export interface RegistrationListParams extends RegistrationFilters {
  status?: RegistrationStatus;
  // With PENDING: true = Pending Parts Call, false = Pending Call.
  partPending?: boolean;
  page?: number;
  limit?: number;
}

export interface RegistrationListResult {
  items: Registration[];
  total: number;
  page: number;
  limit: number;
}

export interface RegistrationStats {
  total: number;
  today: number;
  couponApplied: number;
  byStatus: Record<RegistrationStatus, number>;
  // Of byStatus.PENDING, those in Pending Parts.
  pendingParts?: number;
  // Per-category status counts, ignoring the category/service filters.
  byCategory: Record<string, Record<RegistrationStatus, number>>;
  categories: string[];
}

// Drops empty strings so they never reach the API's strict query schema.
function cleanParams<T extends object>(params: T) {
  return Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== '')) as Partial<T>;
}

export function fetchRegistrationPage(params: RegistrationListParams) {
  return apiClient
    .get<ApiSuccessEnvelope<RegistrationListResult>>(REGISTRATIONS_PATH, { params: cleanParams(params), skipGlobalToast: true })
    .then((res) => res.data.data);
}

export function useRegistrations(params: RegistrationListParams, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['registrations', 'list', params],
    queryFn: () => fetchRegistrationPage(params),
    placeholderData: (previous) => previous,
    enabled: options?.enabled ?? true,
  });
}

export function useRegistrationStats(filters: RegistrationFilters, options?: { enabled?: boolean }) {
  return useQuery({
    enabled: options?.enabled ?? true,
    queryKey: ['registrations', 'stats', filters],
    queryFn: async () => {
      const res = await apiClient.get<ApiSuccessEnvelope<RegistrationStats>>(`${REGISTRATIONS_PATH}/stats`, {
        params: cleanParams(filters),
        skipGlobalToast: true,
      });
      return res.data.data;
    },
    placeholderData: (previous) => previous,
  });
}

export function useRegistration(id: string) {
  return useQuery({
    queryKey: ['registrations', 'detail', id],
    queryFn: async () => {
      const res = await apiClient.get<ApiSuccessEnvelope<Registration>>(`${REGISTRATIONS_PATH}/${id}`, { skipGlobalToast: true });
      return res.data.data;
    },
    enabled: !!id,
  });
}

// ─── Call Owner + bulk actions ───────────────────────────────────────────────

export interface CallOwnerOptions {
  staff: { refId: string; name: string; role: string }[];
  branches: { refId: string; name: string }[];
  subBranches: { refId: string; name: string; branch?: string }[];
}

/** Everyone and every branch a call can be given to. */
export function useCallOwners() {
  return useQuery({
    queryKey: ['registrations', 'owners'],
    queryFn: async () => {
      const res = await apiClient.get<ApiSuccessEnvelope<CallOwnerOptions>>(`${REGISTRATIONS_PATH}/owners`, { skipGlobalToast: true });
      return res.data.data;
    },
    staleTime: 5 * 60 * 1000,
  });
}

/** The most calls one bulk action takes (the API's limit). */
export const BULK_LIMIT = 200;

export function useBulkCallOwner() {
  const queryClient = useQueryClient();
  return useMutation<{ updated: number; callOwner: CallOwner | null }, AxiosError<ApiErrorEnvelope>, { ids: string[]; callOwner: CallOwnerRef | null }>({
    mutationFn: async (body) => {
      const res = await apiClient.post<ApiSuccessEnvelope<{ updated: number; callOwner: CallOwner | null }>>(`${REGISTRATIONS_PATH}/bulk-owner`, body, { skipGlobalToast: true });
      return res.data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['registrations'] }),
  });
}

export interface BulkTransitionResult {
  moved: number;
  // Calls that couldn't make the move (e.g. someone else changed them first).
  failed: { id: string; registrationNo: string; message: string }[];
}

export function useBulkTransitionRegistrations() {
  const queryClient = useQueryClient();
  return useMutation<BulkTransitionResult, AxiosError<ApiErrorEnvelope>, { ids: string[]; status: MoveStatus; note: string; partPending?: boolean }>({
    mutationFn: async (body) => {
      const res = await apiClient.post<ApiSuccessEnvelope<BulkTransitionResult>>(`${REGISTRATIONS_PATH}/bulk-transition`, body, { skipGlobalToast: true });
      return res.data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['registrations'] }),
  });
}

export interface ServiceMenu {
  id: string;
  name: string;
  slug: string;
  services: { id: string; name: string; image: string | null; path: string }[];
}

export function useRegistrationServices() {
  return useQuery({
    queryKey: ['registration-services'],
    queryFn: async () => {
      const res = await apiClient.get<ApiSuccessEnvelope<ServiceMenu[]>>(PUBLIC_NAVBAR_PATH, { skipGlobalToast: true });
      return res.data.data;
    },
  });
}

// HiGlow's service menu (from the public HiGlow API) — the service filter in HiGlow Call Section.
export interface HiGlowMenuCategory {
  slug: string;
  name: string;
  services: { slug: string; name: string; price: number; duration: number; atHome: boolean }[];
}

export function useHiGlowServices(options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: ['higlow-services'],
    queryFn: async () => {
      const res = await apiClient.get<ApiSuccessEnvelope<{ categories: HiGlowMenuCategory[] }>>('/public/websites/higlow/services', { skipGlobalToast: true });
      return res.data.data.categories;
    },
    staleTime: 60 * 60 * 1000,
    enabled: options.enabled ?? true,
  });
}

export function useCreateRegistration() {
  const queryClient = useQueryClient();
  return useMutation<Registration, AxiosError<ApiErrorEnvelope>, RegistrationInput>({
    mutationFn: async (input) => {
      const res = await apiClient.post<ApiSuccessEnvelope<Registration>>(REGISTRATIONS_PATH, input, { skipGlobalToast: true });
      return res.data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['registrations'] }),
  });
}

export function useUpdateRegistration() {
  const queryClient = useQueryClient();
  return useMutation<Registration, AxiosError<ApiErrorEnvelope>, Partial<RegistrationInput> & { id: string }>({
    mutationFn: async ({ id, ...input }) => {
      const res = await apiClient.patch<ApiSuccessEnvelope<Registration>>(`${REGISTRATIONS_PATH}/${id}`, input, { skipGlobalToast: true });
      return res.data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['registrations'] }),
  });
}

// PENDING → ACTIVE (activation note) or ACTIVE → COMPLETED (completion note).
export function useTransitionRegistration() {
  const queryClient = useQueryClient();
  return useMutation<Registration, AxiosError<ApiErrorEnvelope>, { id: string; status: MoveStatus; note: string; partPending?: boolean }>({
    mutationFn: async ({ id, ...body }) => {
      const res = await apiClient.post<ApiSuccessEnvelope<Registration>>(`${REGISTRATIONS_PATH}/${id}/transition`, body, { skipGlobalToast: true });
      return res.data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['registrations'] }),
  });
}

// ─── Unread (new) registrations ──────────────────────────────────────────────

export interface UnreadRegistration {
  _id: string;
  registrationNo: string;
  fullName: string;
  phone: string;
  serviceName: string;
  serviceCategory?: string;
  source: 'ADMIN' | 'WEBSITE';
  // Staff member who entered it (admin registrations).
  createdBy?: RegistrationActor;
  createdAt: string;
}

export interface UnreadRegistrations {
  total: number;
  // Category name → unread count (sidebar badges).
  byCategory: Record<string, number>;
  // Same, counting only Pending ones ("Pending Registration" links).
  // Unread calls still in New — the badge on each "New Call" link.
  newTotal: number;
  newByCategory: Record<string, number>;
  // Help Now Call Section, per service name (the City Calls counts above leave these out).
  helpNow?: { total: number; byService: Record<string, number>; newTotal: number; newByService: Record<string, number> };
  // HiGlow Call Section, per menu category (byService is keyed by category name).
  higlow?: { total: number; byService: Record<string, number>; newTotal: number; newByService: Record<string, number> };
  // Newest unread first (popup).
  latest: UnreadRegistration[];
}

export const UNREAD_POLL_MS = 15_000;

// Polled every 15 s while the admin is open (also in background tabs, so the
// popup still sounds). Stops polling if the user can't view registrations.
export function useUnreadRegistrations() {
  return useQuery({
    queryKey: ['registrations', 'unread'],
    queryFn: async () => {
      const res = await apiClient.get<ApiSuccessEnvelope<UnreadRegistrations>>(`${REGISTRATIONS_PATH}/unread`, { skipGlobalToast: true });
      return res.data.data;
    },
    refetchInterval: (query) => ((query.state.error as AxiosError | null)?.response?.status === 403 ? false : UNREAD_POLL_MS),
    refetchIntervalInBackground: true,
    retry: false,
  });
}

// Opening a list page marks the unread rows it shows as read. Only the badge
// counts refresh — the rows keep their "New" tag until the list reloads.
export function useMarkRegistrationsViewed() {
  const queryClient = useQueryClient();
  return useMutation<{ updated: number }, AxiosError<ApiErrorEnvelope>, string[]>({
    mutationFn: async (ids) => {
      const res = await apiClient.post<ApiSuccessEnvelope<{ updated: number }>>(`${REGISTRATIONS_PATH}/view`, { ids }, { skipGlobalToast: true });
      return res.data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['registrations', 'unread'] }),
  });
}

// Opening a registration marks it read (badge count drops).
export function useMarkRegistrationViewed() {
  const queryClient = useQueryClient();
  return useMutation<Registration, AxiosError<ApiErrorEnvelope>, string>({
    mutationFn: async (id) => {
      const res = await apiClient.post<ApiSuccessEnvelope<Registration>>(`${REGISTRATIONS_PATH}/${id}/view`, {}, { skipGlobalToast: true });
      return res.data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['registrations'] }),
  });
}
