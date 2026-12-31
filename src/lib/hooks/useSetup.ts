import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { apiClient, ApiErrorEnvelope, ApiSuccessEnvelope } from '../api/client';

export interface SetupStep { id: string; title: string; state: 'WAITING' | 'RUNNING' | 'FAILED' }
type SetupStatus = { steps: SetupStep[] };

const KEY = ['setup'];

/** What is left to set up. Only a Super Admin may ask. */
export function useSetupStatus(enabled: boolean) {
  return useQuery({
    queryKey: KEY,
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<SetupStatus>>('/setup')).data.data,
    enabled,
    staleTime: 5 * 60_000,
    // A long step goes on after the button's request has answered.
    refetchInterval: (query) => (query.state.data?.steps.some((step) => step.state === 'RUNNING') ? 5_000 : false),
  });
}

export function useRunSetup() {
  const queryClient = useQueryClient();
  return useMutation<SetupStatus, AxiosError<ApiErrorEnvelope>, void>({
    mutationFn: async () => (await apiClient.post<ApiSuccessEnvelope<SetupStatus>>('/setup/run')).data.data,
    onSuccess: async (data) => {
      // The new content belongs to many screens, so everything is read again.
      await queryClient.invalidateQueries({ predicate: (query) => query.queryKey[0] !== KEY[0] });
      queryClient.setQueryData(KEY, data);
    },
  });
}
