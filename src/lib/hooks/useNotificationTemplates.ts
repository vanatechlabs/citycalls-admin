import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, ApiSuccessEnvelope, ApiErrorEnvelope } from '../api/client';
import { AxiosError } from 'axios';
import { NotificationChannel, NotificationStatus } from './useNotifications';

export interface NotificationTemplate {
  _id: string;
  triggerKey: string;
  channel: NotificationChannel;
  subjectTemplate?: string;
  bodyTemplate: string;
  variables: string[];
  active: boolean;
  updatedAt: string;
}

export function useNotificationTemplates() {
  return useQuery({
    queryKey: ['notification-templates'],
    queryFn: async () => {
      const res = await apiClient.get<ApiSuccessEnvelope<NotificationTemplate[]>>('/notification-templates');
      return res.data.data;
    },
  });
}

export interface UpdateNotificationTemplateInput {
  id: string;
  bodyTemplate?: string;
  subjectTemplate?: string;
  active?: boolean;
  /** Only for the partner WhatsApp messages; empty = not set up. */
  campaignName?: string;
}

export function useUpdateNotificationTemplate() {
  const queryClient = useQueryClient();
  return useMutation<NotificationTemplate, AxiosError<ApiErrorEnvelope>, UpdateNotificationTemplateInput>({
    mutationFn: async ({ id, ...input }) => {
      const res = await apiClient.patch<ApiSuccessEnvelope<NotificationTemplate>>(`/notification-templates/${id}`, input);
      return res.data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notification-templates'] }),
  });
}

// ─── WhatsApp messages about a partner's application ────────────────────────

export type PartnerMessageState = 'READY' | 'NO_CAMPAIGN' | 'SWITCHED_OFF' | 'WHATSAPP_OFF';
export type PartnerMessageStatus = NotificationStatus | 'NOT_CONFIGURED';

export interface PartnerMessage {
  event: string;
  title: string;
  sentWhen: string;
  params: string[];
  /** READY = we know which campaign to use. It does not say WhatsApp approved the template. */
  state: PartnerMessageState;
  campaignName?: string;
  source?: 'PANEL' | 'SERVER';
  templateId?: string;
  text: string;
  counts: Partial<Record<PartnerMessageStatus, number>>;
}
export interface PartnerMessageOverview { whatsAppOn: boolean; deliveryReportsOn: boolean; messages: PartnerMessage[] }

export interface PartnerMessageLogRow {
  id: string; event: string; title: string; status: PartnerMessageStatus; name?: string; mobile: string; applicationNo?: string; text: string;
  campaignName?: string; tries: number; history: { at: string; sent: boolean; error?: string }[]; error?: string;
  createdAt: string; sentAt?: string; deliveredAt?: string; readAt?: string; nextTryAt?: string; canSendAgain: boolean;
}
export interface PartnerMessageLogFilters { event?: string; status?: PartnerMessageStatus; q?: string }

const PARTNER_KEY = ['notification-templates', 'partner-messages'];

export function usePartnerMessages() {
  return useQuery({
    queryKey: PARTNER_KEY,
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<PartnerMessageOverview>>('/notification-templates/partner-messages', { skipGlobalToast: true })).data.data,
  });
}

export function usePartnerMessageLog(filters: PartnerMessageLogFilters, page: number, limit: number) {
  return useQuery({
    queryKey: [...PARTNER_KEY, 'log', filters, page, limit],
    queryFn: async () => {
      const { data, meta } = (await apiClient.get<ApiSuccessEnvelope<PartnerMessageLogRow[]>>('/notification-templates/partner-messages/log', { params: { ...filters, q: filters.q || undefined, page, limit }, skipGlobalToast: true })).data;
      return { rows: data, total: meta?.total ?? data.length, totalPages: meta?.totalPages ?? 1 };
    },
    placeholderData: keepPreviousData,
    // A waiting message is sent within seconds; show it without a reload.
    refetchInterval: (query) => (query.state.data?.rows.some((row) => row.status === 'PENDING') ? 10_000 : false),
  });
}

export function useSendPartnerMessageAgain() {
  const queryClient = useQueryClient();
  return useMutation<PartnerMessageLogRow, AxiosError<ApiErrorEnvelope>, string>({
    mutationFn: async (id) => (await apiClient.post<ApiSuccessEnvelope<PartnerMessageLogRow>>(`/notification-templates/partner-messages/${id}/send-again`, undefined, { skipGlobalToast: true })).data.data,
    onSettled: () => queryClient.invalidateQueries({ queryKey: PARTNER_KEY }),
  });
}
