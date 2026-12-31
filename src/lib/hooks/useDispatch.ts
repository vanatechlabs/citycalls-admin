import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { apiClient, type ApiErrorEnvelope, type ApiSuccessEnvelope } from '../api/client';

// Who can do a job, giving it to them, following them on the map, and the
// automatic assignment queue. The Dispatch Board and All Customers both use
// these hooks and keys, so a change made in one place shows in the other.
// Contract: documents/coordination/12-final-delivery-contracts.md, 1b and 6.

export const dispatchKeys = {
  recommendations: (serviceRequestId: string | null, branchId?: string | null) => ['recommendations', serviceRequestId, ...(branchId ? [branchId] : [])] as const,
  tracking: (serviceRequestId: string | null) => ['job-tracking', serviceRequestId] as const,
  queue: () => ['dispatch-queue'] as const,
  queueJob: (serviceRequestId: string | null) => ['dispatch-queue', 'job', serviceRequestId] as const,
  attempts: (serviceRequestId: string | null) => ['dispatch-queue', 'attempts', serviceRequestId] as const,
  settings: () => ['dispatch-settings'] as const,
};

/** Refreshes everything on screen that shows who has a job or where it stands. */
export function refreshAfterAssignment(queryClient: QueryClient, serviceRequestId: string) {
  const keys: readonly (readonly unknown[])[] = [
    dispatchKeys.recommendations(serviceRequestId),
    dispatchKeys.tracking(serviceRequestId),
    dispatchKeys.queue(),
    ['service-requests'],
    ['service-request', serviceRequestId],
    ['dispatch-suggestions', serviceRequestId],
    ['gate-access', serviceRequestId],
    ['vendor-app-live'],
    ['customer-workspace'],
    ['customer-profiles'],
    ['reopen-requests'],
  ];
  return Promise.all(keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
}

// ─── Candidates ──────────────────────────────────────────────────────────────

export type AssigneeKind = 'EMPLOYEE' | 'VENDOR';
export type PartnerType = 'EMPLOYEE' | 'VENDOR' | 'VENDOR_TECHNICIAN';

export interface AssignBlocker { code: string; message: string; hard: boolean }

export interface AssignCandidate {
  assigneeType: AssigneeKind;
  assigneeId: string;
  /** Set when the pick is one technician of a partner company. */
  technicianUserId?: string;
  branchId?: string;
  name: string;
  mobile?: string;
  partnerType: PartnerType;
  vendorName?: string;
  businessCategories: string[];
  matchingSkills: string[];
  missingSkills: string[];
  certificates: { name: string; status: string; expiresAt?: string | null }[];
  serviceArea: { matches: boolean; pincodes: string[] };
  distanceKm: number | null;
  availability: { available: boolean; reason?: string };
  workload: { openJobs: number; sameDay: number; capacity: number };
  performance: { rating: number | null; ratingCount: number; completionRate: number | null; reopenRate: number | null; acceptanceRate: number | null } | null;
  score: number;
  reasons: string[];
  blockers: AssignBlocker[];
  /** False while the profile was only filled in by the system. */
  profileConfirmed?: boolean;
  /** This person has the job right now. */
  current?: boolean;
  /** They turned this very job down before. */
  declinedReason?: string;
}

export type DispatchMode = 'MANUAL' | 'AUTO' | 'HYBRID';
export interface DispatchWeights { skill: number; location: number; availability: number; workload: number; performance: number }

export interface RecommendationJob {
  id: string;
  number: string;
  status: string;
  service: string | null;
  businessCategory: string | null;
  businessCategoryLabel: string | null;
  requiredSkills: string[];
  pincode: string | null;
  scheduledDate: string | null;
  scheduledSlot: string | null;
  branchId: string | null;
  hasMapPin: boolean;
  isReopen: boolean;
  assignee: { type: string; id: string; name: string | null } | null;
}

export interface Recommendations {
  job: RecommendationJob;
  eligible: AssignCandidate[];
  ineligible: AssignCandidate[];
  notes: string[];
  settings: { mode: DispatchMode; delayMinutes: number; weights: DispatchWeights; canOverride: boolean };
}

export const candidateKey = (c: Pick<AssignCandidate, 'assigneeType' | 'assigneeId' | 'technicianUserId'>) =>
  `${c.assigneeType}:${c.assigneeId}:${c.technicianUserId ?? ''}`;

export function useRecommendations(serviceRequestId: string | null, branchId?: string | null) {
  return useQuery({
    queryKey: dispatchKeys.recommendations(serviceRequestId, branchId),
    queryFn: async () => {
      const res = await apiClient.get<ApiSuccessEnvelope<Recommendations>>(`/service-requests/${serviceRequestId}/recommendations`, {
        params: { includeIneligible: true, ...(branchId ? { branchId } : {}) },
      });
      return res.data.data;
    },
    enabled: !!serviceRequestId,
    staleTime: 15_000,
  });
}

// ─── Assign, reassign, reopen ────────────────────────────────────────────────

export interface AssignJobInput {
  serviceRequestId: string;
  assigneeType: AssigneeKind | 'TEAM';
  assigneeId: string;
  technicianUserId?: string;
  branchId?: string;
  subBranchId?: string;
  reason?: string;
  override?: boolean;
  /** Picked from the "can do this job" list, for the assignment history. */
  recommended?: boolean;
}

export function useAssignJob(mode: 'assign' | 'reassign') {
  const queryClient = useQueryClient();
  return useMutation({
    // The panel shows the result and any refusal itself.
    mutationFn: async ({ serviceRequestId, ...body }: AssignJobInput) => {
      const res = await apiClient.post<ApiSuccessEnvelope<{ _id: string; number: string; status: string }>>(`/service-requests/${serviceRequestId}/${mode}`, { method: 'MANUAL', ...body }, { skipGlobalToast: true });
      return res.data.data;
    },
    onSuccess: (_, { serviceRequestId }) => refreshAfterAssignment(queryClient, serviceRequestId),
  });
}

export interface ReopenJobInput {
  serviceRequestId: string;
  reason: string;
  technician: 'SAME' | 'DIFFERENT' | 'LATER';
  assigneeType?: AssigneeKind;
  assigneeId?: string;
  technicianUserId?: string;
  billing: 'NO_CHARGE' | 'CHARGEABLE';
  override?: boolean;
}

export function useReopenJob() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ serviceRequestId, ...body }: ReopenJobInput) => {
      const res = await apiClient.post<ApiSuccessEnvelope<{ newServiceRequest: { _id: string; number: string; status: string } }>>(`/service-requests/${serviceRequestId}/reopen`, body, { skipGlobalToast: true });
      return res.data.data;
    },
    onSuccess: (_, { serviceRequestId }) => refreshAfterAssignment(queryClient, serviceRequestId),
  });
}

/** Why the server refused, when it was about this person; empty otherwise. */
export function blockersFromError(error: unknown): AssignBlocker[] {
  if (!(error instanceof AxiosError)) return [];
  const errors = (error.response?.data as ApiErrorEnvelope | undefined)?.errors ?? [];
  if (!errors.some((e) => e.code === 'INELIGIBLE_ASSIGNEE')) return [];
  return errors.filter((e) => e.code !== 'INELIGIBLE_ASSIGNEE').map((e) => ({ code: e.code, message: e.message, hard: (e as { hard?: boolean }).hard !== false }));
}

// ─── Tracking ────────────────────────────────────────────────────────────────

export type TrackingState = 'NOT_STARTED' | 'LIVE' | 'STALE' | 'UNAVAILABLE' | 'ENDED';

export interface JobTracking {
  jobStatus: string;
  state: TrackingState;
  technician: { name: string; phone: string | null; photoUrl?: string | null; partnerType: PartnerType; vendorName?: string | null } | null;
  /** Only while the job is active. */
  location: { lat: number; lng: number; accuracy?: number; at: string } | null;
  destination: { lat: number; lng: number; accuracy: 'EXACT' | 'APPROXIMATE' } | null;
  distanceKm: number | null;
  steps: { key: string; label: string; at: string | null }[];
}

/** Asks again every 15 seconds, only while it is on screen and the job is active. */
export function useJobTracking(serviceRequestId: string | null) {
  return useQuery({
    queryKey: dispatchKeys.tracking(serviceRequestId),
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<JobTracking>>(`/service-requests/${serviceRequestId}/tracking`)).data.data,
    enabled: !!serviceRequestId,
    refetchInterval: (query) => (query.state.data?.state === 'ENDED' ? false : 15_000),
  });
}

// ─── Automatic assignment ────────────────────────────────────────────────────

export interface DispatchOverride { businessCategory?: string; serviceId?: string; mode?: DispatchMode; delayMinutes?: number }

export interface DispatchSettings {
  mode: DispatchMode;
  delayMinutes: number;
  retryMinutes: number;
  maxAttempts: number;
  escalateAfterAttempts: number;
  workingHours: { enabled: boolean; start: string; end: string; days: number[] };
  weights: DispatchWeights;
  serviceOverrides: DispatchOverride[];
  version: number;
  updatedAt?: string | null;
  updatedByName?: string | null;
  /** Kept in Vendor App → App Settings; shown here, never saved from here. */
  acceptMinutes?: number;
}

export function useDispatchSettings(enabled = true) {
  return useQuery({
    queryKey: dispatchKeys.settings(),
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<DispatchSettings>>('/dispatch/settings')).data.data,
    enabled,
  });
}

export type DispatchSettingsInput = Omit<DispatchSettings, 'updatedAt' | 'updatedByName' | 'acceptMinutes'>;

export function useSaveDispatchSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: DispatchSettingsInput) => (await apiClient.put<ApiSuccessEnvelope<DispatchSettings>>('/dispatch/settings', input)).data.data,
    onSuccess: (data) => {
      queryClient.setQueryData(dispatchKeys.settings(), data);
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: dispatchKeys.queue() }),
        queryClient.invalidateQueries({ queryKey: ['recommendations'] }),
      ]);
    },
  });
}

/** WAITING: will be tried by itself. PAUSED: someone stopped it. EXHAUSTED: tried often enough, the office must assign it. */
export type QueueStatus = 'WAITING' | 'PAUSED' | 'EXHAUSTED';

export interface QueueRow {
  serviceRequestId: string;
  number: string;
  status: QueueStatus;
  jobStatus: string;
  dueAt: string;
  attempts: number;
  maxAttempts: number;
  escalatedAt: string | null;
  lastAttemptAt: string | null;
  lastReason: string | null;
  /** Why it is waiting, in words: new job, turned down, not accepted in time… */
  waitingBecause: string;
  waitingSince: string;
  /** The server is trying it this very moment. */
  working: boolean;
  customerName: string | null;
  service: string | null;
  area: string | null;
  branchId: string | null;
  scheduledDate: string | null;
  scheduledSlot: string | null;
  priority: string;
}

export interface QueueResult {
  items: QueueRow[];
  summary: { waiting: number; paused: number; needsOffice: number; /** Open jobs that are never assigned by themselves. */ byHand: number };
  mode: DispatchMode;
  /** Set while automatic assignment is outside its working hours. */
  opensAt: string | null;
}

export function useDispatchQueue(enabled = true) {
  return useQuery({
    queryKey: dispatchKeys.queue(),
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<QueueResult>>('/dispatch/queue')).data.data,
    refetchInterval: 20_000,
    enabled,
  });
}

/** The queue entry of one job; null when it isn't waiting for automatic assignment. */
export function useAutoAssign(serviceRequestId: string | null) {
  return useQuery({
    queryKey: dispatchKeys.queueJob(serviceRequestId),
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<QueueResult>>('/dispatch/queue', { params: { serviceRequestId } })).data.data,
    enabled: !!serviceRequestId,
    refetchInterval: (query) => (query.state.data?.items.length ? 20_000 : false),
    select: (data) => ({ row: data.items[0] ?? null, opensAt: data.opensAt, mode: data.mode }),
  });
}

export interface DispatchAttempt {
  _id: string;
  at: string;
  attempt: number;
  trigger: 'TIMER' | 'RUN_NOW';
  result: string;
  reason: string;
  assigneeName?: string;
  considered: number;
  eligible: number;
}

export function useDispatchAttempts(serviceRequestId: string | null) {
  return useQuery({
    queryKey: dispatchKeys.attempts(serviceRequestId),
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<DispatchAttempt[]>>('/dispatch/attempts', { params: { serviceRequestId } })).data.data,
    enabled: !!serviceRequestId,
  });
}

export function useQueueAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ serviceRequestId, action }: { serviceRequestId: string; action: 'run' | 'pause' | 'resume' }) =>
      (await apiClient.post<ApiSuccessEnvelope<{ assigned: boolean; message: string }>>(`/dispatch/jobs/${serviceRequestId}/${action}`, {}, { skipGlobalToast: true })).data.data,
    onSettled: (_data, _error, { serviceRequestId }) => refreshAfterAssignment(queryClient, serviceRequestId),
  });
}
