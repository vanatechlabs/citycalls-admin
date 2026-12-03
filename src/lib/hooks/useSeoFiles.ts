import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { apiClient, ApiSuccessEnvelope, ApiErrorEnvelope } from '../api/client';

// Admin → SEO Manager → Advanced SEO → SEO Files: llms.txt, verification
// .html, extra .xml — each served at citycalls.in/<name>.
export interface SeoFile {
  _id: string;
  name: string;
  sizeBytes: number;
  updatedBy?: { name: string };
  updatedAt: string;
}

export const SEO_FILE_EXTENSIONS = ['txt', 'xml', 'html'] as const;
// Made by the website itself — can't be uploaded.
export const RESERVED_SEO_FILES = ['robots.txt', 'sitemap.xml'];
export const MAX_SEO_FILE_BYTES = 1_000_000;
export const SEO_FILE_NAME = /^[a-z0-9][a-z0-9._-]{0,99}\.(txt|xml|html)$/;

const PATH = '/websites/city-calls/seo-files';
const KEY = ['city-calls-seo-files'];

export function useSeoFiles() {
  return useQuery({
    queryKey: KEY,
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<SeoFile[]>>(PATH, { skipGlobalToast: true })).data.data,
  });
}

// Upload = create, or replace the file with the same name.
export function useSaveSeoFile() {
  const queryClient = useQueryClient();
  return useMutation<SeoFile, AxiosError<ApiErrorEnvelope>, { name: string; content: string }>({
    mutationFn: async (input) => (await apiClient.put<ApiSuccessEnvelope<SeoFile>>(PATH, input, { skipGlobalToast: true })).data.data,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: KEY }),
  });
}

export function useDeleteSeoFile() {
  const queryClient = useQueryClient();
  return useMutation<unknown, AxiosError<ApiErrorEnvelope>, string>({
    mutationFn: async (name) => (await apiClient.delete(`${PATH}/${encodeURIComponent(name)}`, { skipGlobalToast: true })).data,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: KEY }),
  });
}
