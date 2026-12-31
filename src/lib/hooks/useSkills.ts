import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { apiClient, ApiSuccessEnvelope, ApiErrorEnvelope } from '../api/client';
import { useMe } from './useAuth';

// Masters → Skills and Business Categories (backend src/modules/skills).
// Success and error messages are shown by the shared api client.

type ApiError = AxiosError<ApiErrorEnvelope>;

export interface Skill {
  id: string;
  key: string;
  label: string;
  businessCategories: string[];
  certificateRequired: boolean;
  active: boolean;
  archived: boolean;
  partners: number;
}

export interface SkillPartner {
  kind: 'EMPLOYEE' | 'VENDOR_TECHNICIAN' | 'VENDOR';
  id: string;
  vendorId?: string;
  name: string;
  mobile?: string;
  vendorName?: string;
  active: boolean;
  certificate: { status: 'PENDING' | 'VERIFIED' | 'REJECTED'; expiresAt?: string; expired: boolean } | null;
}

export interface OnboardingOptions {
  businessCategories: { key: string; label: string; description?: string }[];
  skills: { key: string; label: string; businessCategories: string[]; certificateRequired: boolean }[];
}

/** Deleting and archiving are for a Super Admin only; the server checks it too. */
export const useIsSuperAdmin = () => useMe().data?.role === 'SUPER_ADMIN';

export function useSkills() {
  return useQuery({
    queryKey: ['skills'],
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<Skill[]>>('/skills')).data.data,
  });
}

export function useSkillPartners(skillId: string | null) {
  return useQuery({
    queryKey: ['skills', skillId, 'partners'],
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<SkillPartner[]>>(`/skills/${skillId}/partners`)).data.data,
    enabled: !!skillId,
  });
}

/** Categories and skills to pick from in a form: switched-on ones only. */
export function useOnboardingOptions() {
  return useQuery({
    queryKey: ['onboarding-options'],
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<OnboardingOptions>>('/public/onboarding/options')).data.data,
    staleTime: 60_000,
  });
}

function useSkillMutation<TInput>(run: (input: TInput) => Promise<unknown>) {
  const qc = useQueryClient();
  return useMutation<unknown, ApiError, TInput>({
    mutationFn: run,
    onSuccess: () => Promise.all([
      qc.invalidateQueries({ queryKey: ['skills'] }),
      qc.invalidateQueries({ queryKey: ['onboarding-options'] }),
      qc.invalidateQueries({ queryKey: ['masters'] }),
    ]),
  });
}

export interface SkillInput { label: string; businessCategories: string[]; certificateRequired: boolean }

export const useCreateSkill = () => useSkillMutation<SkillInput>((body) => apiClient.post('/skills', body));
export const useUpdateSkill = () => useSkillMutation<{ id: string } & Partial<SkillInput> & { active?: boolean }>(({ id, ...body }) => apiClient.patch(`/skills/${id}`, body));
export const useArchiveSkill = () => useSkillMutation<{ id: string; archived: boolean }>(({ id, archived }) => apiClient.post(`/skills/${id}/${archived ? 'archive' : 'restore'}`));
export const useDeleteSkill = () => useSkillMutation<string>((id) => apiClient.delete(`/skills/${id}`));
