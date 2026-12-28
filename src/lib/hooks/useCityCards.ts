import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { apiClient, ApiSuccessEnvelope, ApiErrorEnvelope } from '../api/client';

// Admin → Blog Section → City Cards: the "… in your city" photo cards on the
// service pages. Shape mirrors backend
// city-calls/city-cards/cityCards.validation.ts.
export const CITY_CARDS_MAX = 24;

export interface CityCardInput {
  name: string;
  image: string;
  imageAlt: string;
  active: boolean;
}

export interface CityCardsInput {
  headingText: string;
  description: string;
  cities: CityCardInput[];
}

export interface CityPageStatus {
  // Navbar List menu, e.g. "Home Cleaning" (missing from an older API).
  menuName?: string;
  serviceName: string;
  // Null when the city has no page for this service, so no card shows there.
  page: { _id: string; slug: string; status: string } | null;
}

export interface CityCardsSaved extends CityCardsInput {
  _id: string | null;
  // By city name.
  pages: Record<string, CityPageStatus[]>;
  // Cities with published pages but no card.
  unlisted: string[];
  saved: boolean;
  updatedBy: { name: string } | null;
  updatedAt: string | null;
}

export interface CreateCityPagesResult {
  created: string[];
  skipped: { serviceName: string; reason: string }[];
  cityCards: CityCardsSaved;
}

const PATH = '/websites/city-calls/city-cards';
const KEY = ['city-calls-city-cards'];

export function useCityCards() {
  return useQuery({
    queryKey: KEY,
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<CityCardsSaved>>(PATH, { skipGlobalToast: true })).data.data,
    // The form is open with unsaved edits; don't reload it behind the user's back.
    refetchOnWindowFocus: false,
  });
}

export function useSaveCityCards() {
  const queryClient = useQueryClient();
  return useMutation<CityCardsSaved, AxiosError<ApiErrorEnvelope>, CityCardsInput>({
    mutationFn: async (input) => (await apiClient.put<ApiSuccessEnvelope<CityCardsSaved>>(PATH, input, { skipGlobalToast: true })).data.data,
    onSuccess: (data) => queryClient.setQueryData(KEY, data),
  });
}

// Publishes the city's missing service pages (existing ones are kept).
export function useCreateCityPages() {
  const queryClient = useQueryClient();
  return useMutation<CreateCityPagesResult, AxiosError<ApiErrorEnvelope>, string>({
    mutationFn: async (city) =>
      (await apiClient.post<ApiSuccessEnvelope<CreateCityPagesResult>>(`${PATH}/create-pages`, { city }, { skipGlobalToast: true })).data.data,
    onSuccess: (data) => {
      queryClient.setQueryData(KEY, data.cityCards);
      void queryClient.invalidateQueries({ queryKey: ['location-pages'] });
    },
  });
}
