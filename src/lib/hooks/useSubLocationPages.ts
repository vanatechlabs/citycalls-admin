import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { apiClient, ApiSuccessEnvelope, ApiErrorEnvelope } from '../api/client';
import type { LocationPageInput, LocationPageStatus, LocationPageType } from './useLocationPages';

const BASE_PATH = '/websites/city-calls/sub-location-pages';

// Admin → Blog Section → Add Sub Location Page / Sub Location Page List: an
// area inside a location page's city (e.g. Sector 62 of "Refrigerator Service
// in Noida"), at citycalls.in/<location page>/<slug>. Same hero, content and
// SEO as a location page.
export type SubLocationPageInput = Omit<LocationPageInput, 'pageType' | 'navServiceId'> & {
  // The location page it belongs to.
  parentId: string | null;
};

// What admin shows of a sub location page's location page.
export interface SubLocationParent {
  _id: string;
  pageType: LocationPageType;
  title: string;
  slug: string;
  location: string;
  serviceName: string;
  status: LocationPageStatus;
}

export interface SubLocationPage extends SubLocationPageInput {
  _id: string;
  // Null when the location page was since deleted.
  parent: SubLocationParent | null;
  createdBy?: { name: string };
  updatedBy?: { name: string };
  createdAt: string;
  updatedAt: string;
}

export type SubLocationPageListItem = Pick<
  SubLocationPage,
  '_id' | 'parentId' | 'parent' | 'location' | 'slug' | 'title' | 'status' | 'createdAt' | 'updatedAt' | 'createdBy' | 'updatedBy'
>;

const LIST_KEY = ['sub-location-pages'];

export function useSubLocationPageList() {
  return useQuery({
    queryKey: LIST_KEY,
    queryFn: async () => {
      const res = await apiClient.get<ApiSuccessEnvelope<SubLocationPageListItem[]>>(BASE_PATH, { skipGlobalToast: true });
      return res.data.data;
    },
  });
}

export function useSubLocationPage(id: string | null) {
  return useQuery({
    queryKey: ['sub-location-pages', 'item', id],
    queryFn: async () => {
      const res = await apiClient.get<ApiSuccessEnvelope<SubLocationPage>>(`${BASE_PATH}/${id}`, { skipGlobalToast: true });
      return res.data.data;
    },
    enabled: !!id,
  });
}

// "Select Location Page": every location page, by city.
export function useSubLocationParents(enabled = true) {
  return useQuery({
    queryKey: ['sub-location-pages', 'parents'],
    queryFn: async () => {
      const res = await apiClient.get<ApiSuccessEnvelope<SubLocationParent[]>>(`${BASE_PATH}/parent-options`, { skipGlobalToast: true });
      return res.data.data;
    },
    enabled,
  });
}

export function useSaveSubLocationPage() {
  const queryClient = useQueryClient();
  return useMutation<SubLocationPage, AxiosError<ApiErrorEnvelope>, { id?: string } & Partial<SubLocationPageInput>>({
    mutationFn: async ({ id, ...input }) => {
      const res = id
        ? await apiClient.patch<ApiSuccessEnvelope<SubLocationPage>>(`${BASE_PATH}/${id}`, input, { skipGlobalToast: true })
        : await apiClient.post<ApiSuccessEnvelope<SubLocationPage>>(BASE_PATH, input, { skipGlobalToast: true });
      return res.data.data;
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: LIST_KEY }),
  });
}

export function useDeleteSubLocationPage() {
  const queryClient = useQueryClient();
  return useMutation<void, AxiosError<ApiErrorEnvelope>, string>({
    mutationFn: async (id) => {
      await apiClient.delete(`${BASE_PATH}/${id}`, { skipGlobalToast: true });
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: LIST_KEY }),
  });
}

// citycalls.in path of a sub location page.
export const subLocationPath = (parentSlug: string | undefined, slug: string) => `/${parentSlug ?? '…'}/${slug || '…'}`;
