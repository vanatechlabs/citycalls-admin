import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { apiClient, ApiSuccessEnvelope, ApiErrorEnvelope } from '../api/client';

// Admin → Website Section → Footer: the citycalls.in footer. Shape mirrors
// backend city-calls/footer/footer.validation.ts.
export const FOOTER_LIMITS = { links: 12, addresses: 4, bottomLinks: 4 } as const;

export interface FooterLink {
  label: string;
  href: string;
}

export interface FooterInput {
  tagline: string;
  helpTitle: string;
  helpPhone: string;
  helpHours: string;
  quickLinksTitle: string;
  quickLinks: FooterLink[];
  servicesTitle: string;
  services: FooterLink[];
  contactTitle: string;
  phone: string;
  email: string;
  addresses: string[];
  appTitle: string;
  playStoreUrl: string;
  appStoreUrl: string;
  copyright: string;
  bottomLinks: FooterLink[];
}

export interface FooterSaved extends FooterInput {
  saved: boolean;
  updatedBy: { name: string } | null;
  updatedAt: string | null;
}

/** The saved footer without who saved it, as the server wants it back. */
export function footerInput(saved: FooterSaved): FooterInput {
  const input: Partial<FooterSaved> = { ...saved };
  delete input.saved;
  delete input.updatedBy;
  delete input.updatedAt;
  return input as FooterInput;
}

const PATH = '/websites/city-calls/footer';
const KEY = ['city-calls-footer'];

export function useCityCallsFooter() {
  return useQuery({
    queryKey: KEY,
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<FooterSaved>>(PATH, { skipGlobalToast: true })).data.data,
    // The form is open with unsaved edits; don't reload it behind the user's back.
    refetchOnWindowFocus: false,
  });
}

export function useSaveCityCallsFooter() {
  const queryClient = useQueryClient();
  return useMutation<FooterSaved, AxiosError<ApiErrorEnvelope>, FooterInput>({
    mutationFn: async (input) => (await apiClient.put<ApiSuccessEnvelope<FooterSaved>>(PATH, input, { skipGlobalToast: true })).data.data,
    onSuccess: (data) => queryClient.setQueryData(KEY, data),
  });
}
