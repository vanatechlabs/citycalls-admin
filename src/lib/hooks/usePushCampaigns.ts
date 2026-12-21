import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, ApiSuccessEnvelope } from '../api/client';

// Admin → Notifications → Send to apps. Push messages to the customer app,
// the field/vendor app, or both — now or at a set time, with an image.

export type PushAudience = 'CUSTOMER' | 'VENDOR' | 'ALL';
export type PushCampaignStatus = 'SCHEDULED' | 'SENDING' | 'SENT' | 'FAILED' | 'CANCELLED';

export interface PushCampaign {
  _id: string;
  title: string;
  body: string;
  imageUrl?: string;
  audience: PushAudience;
  status: PushCampaignStatus;
  scheduledAt: string;
  sentAt?: string;
  cancelledAt?: string;
  stats: { recipients: number; devices: number; delivered: number; failed: number };
  pushSkipped?: boolean;
  lastError?: string;
  repeat?: 'NONE' | 'DAILY';
  repeatUntil?: string;
  dailyTime?: string;
  seriesId?: string;
  occurrence?: number;
  // Festival autopilot messages (no createdBy).
  autoKey?: string;
  festivalId?: string;
  festivalDate?: string;
  createdBy?: { _id: string; name?: string } | string | null;
  createdAt: string;
}

export interface PushStatus {
  firebaseReady: boolean;
  customerApp: { people: number; devices: number };
  vendorApp: { people: number; devices: number };
}

export interface PushCampaignInput {
  id?: string;
  title: string;
  body: string;
  imageUrl?: string;
  audience: PushAudience;
  scheduledAt?: string | null;
  repeat?: 'NONE' | 'DAILY';
  /** YYYY-MM-DD, India date of the last daily send. */
  repeatUntil?: string;
  /** HH:mm India time for the daily copies. */
  dailyTime?: string;
  /** More messages for the following days (they take turns). */
  variants?: { title: string; body: string }[];
}

interface Page<T> { items: T[]; total: number; totalPages: number }

export function usePushStatus() {
  return useQuery({
    queryKey: ['push-campaigns', 'status'],
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<PushStatus>>('/push-campaigns/status')).data.data,
    staleTime: 60_000,
  });
}

export function usePushCampaigns(page: number, status?: PushCampaignStatus) {
  return useQuery({
    queryKey: ['push-campaigns', 'list', page, status ?? 'ALL'],
    queryFn: async (): Promise<Page<PushCampaign>> => {
      const res = await apiClient.get<ApiSuccessEnvelope<PushCampaign[]>>('/push-campaigns', { params: { page, limit: 15, ...(status ? { status } : {}) } });
      const meta = res.data.meta as { total?: number; totalPages?: number } | null;
      return { items: res.data.data, total: meta?.total ?? res.data.data.length, totalPages: meta?.totalPages ?? 1 };
    },
    // A message being sent finishes in a few seconds; keep the list fresh.
    refetchInterval: (query) => (query.state.data?.items.some((c) => c.status === 'SENDING' || c.status === 'SCHEDULED') ? 8000 : false),
  });
}

export function useCreatePushCampaign() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: PushCampaignInput) =>
      (await apiClient.post<ApiSuccessEnvelope<PushCampaign>>('/push-campaigns', input, { skipGlobalToast: true })).data.data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['push-campaigns'] }),
  });
}

export function useCancelPushCampaign() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) =>
      (await apiClient.post<ApiSuccessEnvelope<PushCampaign>>(`/push-campaigns/${id}/cancel`, undefined, { skipGlobalToast: true })).data.data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['push-campaigns'] }),
  });
}

// ── Phone pop-ups: the Firebase service-account key ─────────────────────────
export type FirebaseKeySource = 'ENV' | 'FILE' | 'ADMIN';
export interface FirebaseKeyStatus {
  ready: boolean;
  source: FirebaseKeySource | null;
  envKey: 'READY' | 'NO_KEY' | 'TURNED_OFF' | 'BAD_JSON' | 'WRONG_PROJECT';
  serverKey: { from?: 'ENV_JSON' | 'ENV_PATH' | 'SECRETS_FILE'; file?: string };
  expectedProjectId: string;
  uploaded: { projectId?: string; clientEmail?: string; savedAt?: string; savedBy?: string } | null;
  readError: string | null;
}

export function useFirebaseKey() {
  return useQuery({
    queryKey: ['push-campaigns', 'firebase-key'],
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<FirebaseKeyStatus>>('/push-campaigns/firebase-key')).data.data,
    staleTime: 60_000,
  });
}

export function useSaveFirebaseKey() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (serviceAccount: string) =>
      (await apiClient.put<ApiSuccessEnvelope<FirebaseKeyStatus>>('/push-campaigns/firebase-key', { serviceAccount }, { skipGlobalToast: true })).data.data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['push-campaigns'] }),
  });
}

export function useRemoveFirebaseKey() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () =>
      (await apiClient.delete<ApiSuccessEnvelope<FirebaseKeyStatus>>('/push-campaigns/firebase-key', { skipGlobalToast: true })).data.data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['push-campaigns'] }),
  });
}

// ── Festival autopilot ───────────────────────────────────────────────────────
export type FestivalDayState =
  | 'SCHEDULED' | 'SENDING' | 'SENT' | 'FAILED' | 'CANCELLED' | 'PLANNED' | 'NOT_SENT' | 'OFF' | 'SKIPPED' | 'OTHER_FESTIVAL';

export interface FestivalDay {
  date: string;
  phase: 'BEFORE' | 'DAY' | 'AFTER';
  at: string;
  state: FestivalDayState;
  otherFestival?: string;
  customer: { title: string; body: string };
  field?: { title: string; body: string };
  campaignId?: string;
  fieldCampaignId?: string;
  stats?: PushCampaign['stats'];
  pushSkipped?: boolean;
}

export interface FestivalCard {
  id: string;
  key: string;
  name: string;
  emoji: string;
  start: string;
  end: string;
  mainDay?: string;
  source: 'CALENDAR' | 'THEME';
  themeName?: string;
  skipped: boolean;
  days: FestivalDay[];
}

export interface FestivalAutopilot {
  settings: { enabled: boolean; sendTime: string; fieldGreeting: boolean; skipped: string[] };
  today: string;
  festivals: FestivalCard[];
}

export interface FestivalAutopilotUpdate {
  enabled?: boolean;
  sendTime?: string;
  fieldGreeting?: boolean;
  skip?: { festivalId: string; skipped: boolean };
}

export function useFestivalAutopilot() {
  return useQuery({
    queryKey: ['push-campaigns', 'festivals'],
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<FestivalAutopilot>>('/push-campaigns/festivals')).data.data,
    staleTime: 60_000,
  });
}

export function useUpdateFestivalAutopilot() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: FestivalAutopilotUpdate) =>
      (await apiClient.put<ApiSuccessEnvelope<FestivalAutopilot>>('/push-campaigns/festivals', input, { skipGlobalToast: true })).data.data,
    onSuccess: (data) => {
      qc.setQueryData(['push-campaigns', 'festivals'], data);
      void qc.invalidateQueries({ queryKey: ['push-campaigns', 'list'] });
    },
  });
}
