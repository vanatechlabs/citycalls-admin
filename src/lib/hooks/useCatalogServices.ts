import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, ApiSuccessEnvelope, ApiErrorEnvelope } from '../api/client';
import { AxiosError } from 'axios';

export interface CatalogService {
  _id: string;
  name: string;
  description?: string;
  categoryId?: string;
  /** A SERVICE_CATEGORY whose parent is categoryId; empty = grouped by name in the app. */
  subCategoryId?: string | null;
  complaintTypeIds?: string[];
  symptomIds?: string[];
  defectIds?: string[];
  solutionTypeIds?: string[];
  pricing?: { mode?: 'FIXED' | 'HOURLY' | 'ESTIMATE'; hourlyRate?: number; basePrice: number; visitingCharge: number; inspectionCharge: number; emergencyCharge: number; mrp?: number; options?: PriceOption[] };
  expectedDurationMinutes?: number;
  warrantyPeriodDays?: number;
  slaMinutes?: number;
  active: boolean;
}

/** An admin-set variant with its own fixed price (e.g. 2 BHK). */
export interface PriceOption { key: string; label: string; price: number; mrp?: number }

export interface CatalogServicesQueryParams {
  page?: number;
  limit?: number;
  q?: string;
  categoryId?: string;
  active?: boolean;
  vertical?: string;
}

export interface CatalogServicesPagedResult {
  services: CatalogService[];
  meta: { page: number; limit: number; total: number; totalPages: number } | null;
}

export function useCatalogServices(params?: CatalogServicesQueryParams) {
  return useQuery({
    queryKey: ['catalogServices', params],
    queryFn: async () => {
      const res = await apiClient.get<ApiSuccessEnvelope<CatalogService[]>>('/services', { params: { limit: 100, ...params } });
      return res.data.data;
    },
  });
}

export function useCatalogServicesPaged(params: CatalogServicesQueryParams) {
  return useQuery({
    queryKey: ['catalogServices', 'paged', params],
    queryFn: async (): Promise<CatalogServicesPagedResult> => {
      const res = await apiClient.get<ApiSuccessEnvelope<CatalogService[]>>('/services', { params });
      return {
        services: res.data.data,
        meta: res.data.meta,
      };
    },
  });
}

export function useCatalogService(id: string) {
  return useQuery({
    queryKey: ['catalogService', id],
    queryFn: async () => {
      const res = await apiClient.get<ApiSuccessEnvelope<CatalogService>>(`/services/${id}`);
      return res.data.data;
    },
    enabled: !!id,
  });
}

export interface CreateCatalogServiceInput {
  name: string;
  description?: string;
  categoryId: string;
  subCategoryId?: string | null;
  complaintTypeIds?: string[];
  symptomIds?: string[];
  defectIds?: string[];
  solutionTypeIds?: string[];
  pricing?: { mode?: 'FIXED' | 'HOURLY' | 'ESTIMATE'; hourlyRate?: number; basePrice?: number; visitingCharge?: number; inspectionCharge?: number; emergencyCharge?: number; mrp?: number; options?: PriceOption[] };
  expectedDurationMinutes?: number;
  warrantyPeriodDays?: number;
  active?: boolean;
}

export function useCreateCatalogService() {
  const queryClient = useQueryClient();
  return useMutation<CatalogService, AxiosError<ApiErrorEnvelope>, CreateCatalogServiceInput>({
    mutationFn: async (input) => {
      const res = await apiClient.post<ApiSuccessEnvelope<CatalogService>>('/services', input);
      return res.data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['catalogServices'] }),
  });
}

export function useUpdateCatalogService(id: string) {
  const queryClient = useQueryClient();
  return useMutation<CatalogService, AxiosError<ApiErrorEnvelope>, Partial<CreateCatalogServiceInput>>({
    mutationFn: async (input) => {
      const res = await apiClient.patch<ApiSuccessEnvelope<CatalogService>>(`/services/${id}`, input);
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['catalogService', id] });
      queryClient.invalidateQueries({ queryKey: ['catalogServices'] });
    },
  });
}

export function useDeleteCatalogService() {
  const queryClient = useQueryClient();
  return useMutation<void, AxiosError<ApiErrorEnvelope>, string>({
    mutationFn: async (id) => {
      await apiClient.delete(`/services/${id}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['catalogServices'] }),
  });
}

export function useBulkChangeServiceCategory() {
  const queryClient = useQueryClient();
  return useMutation<
    { matched: number; modified: number },
    AxiosError<ApiErrorEnvelope>,
    { ids: string[]; categoryId: string }
  >({
    mutationFn: async (input) => {
      const res = await apiClient.patch<ApiSuccessEnvelope<{ matched: number; modified: number }>>(
        '/services/bulk-category',
        input,
      );
      return res.data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['catalogServices'] }),
  });
}

export function useClearUnusedDiagnosticLinks() {
  const queryClient = useQueryClient();
  return useMutation<{ categories: number; cleared: number }, AxiosError<ApiErrorEnvelope>, void>({
    mutationFn: async () => {
      const res = await apiClient.post<ApiSuccessEnvelope<{ categories: number; cleared: number }>>(
        '/services/clear-unused-diagnostics',
      );
      return res.data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['catalogServices'] }),
  });
}


export function useBookingQuote(serviceId: string, hours: number, helpers: number) {
  return useQuery({ queryKey: ['bookingQuote', serviceId, hours, helpers], enabled: !!serviceId,
    queryFn: async () => { const res = await apiClient.post<ApiSuccessEnvelope<{ mode: string; total: number; subtotal: number }>>(`/services/${serviceId}/quote`, { hours, helpers }); return res.data.data; }
  });
}

/** Every active service (all pages), for pickers such as "banner opens service". */
export function useAllActiveCatalogServices() {
  return useQuery({
    queryKey: ['catalogServices', 'allActive'],
    queryFn: async () => {
      const all: CatalogService[] = [];
      for (let page = 1; page <= 20; page++) {
        const res = await apiClient.get<ApiSuccessEnvelope<CatalogService[]>>('/services', { params: { limit: 100, page, active: true } });
        all.push(...res.data.data);
        const totalPages = res.data.meta?.totalPages ?? 1;
        if (page >= totalPages || res.data.data.length === 0) break;
      }
      return all;
    },
    staleTime: 60_000,
  });
}
