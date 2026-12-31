import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { apiClient, ApiSuccessEnvelope, ApiErrorEnvelope } from '../api/client';

// Settings → Keys and connections: what used to be in the server's .env file.
export type ConnectionValue = string | number | boolean;
export interface ConnectionField {
  key: string;
  label: string;
  type: 'text' | 'secret' | 'switch' | 'number' | 'url' | 'email' | 'upi';
  help?: string;
  /** PANEL: saved here. SERVER: from the server's own file. NONE: nowhere. */
  source: 'PANEL' | 'SERVER' | 'NONE';
  /** Always null for a secret. */
  value: ConnectionValue | null;
  unreadable: boolean;
}
export interface Connection {
  key: string;
  title: string;
  about: string;
  version: number;
  updatedAt: string | null;
  updatedByName: string | null;
  fields: ConnectionField[];
}

const KEY = ['connections'];

export function useConnections(enabled: boolean) {
  return useQuery({
    queryKey: KEY,
    enabled,
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<Connection[]>>('/connections', { skipGlobalToast: true })).data.data,
    // A form with unsaved values may be open.
    refetchOnWindowFocus: false,
  });
}

export function useSaveConnection() {
  const queryClient = useQueryClient();
  return useMutation<Connection[], AxiosError<ApiErrorEnvelope>, { key: string; version: number; values: Record<string, ConnectionValue | null> }>({
    mutationFn: async ({ key, ...body }) => (await apiClient.put<ApiSuccessEnvelope<Connection[]>>(`/connections/${key}`, body, { skipGlobalToast: true })).data.data,
    onSuccess: (data) => {
      queryClient.setQueryData(KEY, data);
      // “WhatsApp is off” and the campaign names there come from the same settings.
      void queryClient.invalidateQueries({ queryKey: ['notification-templates'] });
    },
  });
}
