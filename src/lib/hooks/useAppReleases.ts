import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AxiosError, isAxiosError } from 'axios';
import { apiClient, type ApiErrorEnvelope, type ApiSuccessEnvelope } from '../api/client';

// Admin → Customer App / Vendor App → App Updates: APKs the office uploads and
// phones install by themselves (backend src/modules/app-releases).

export type ReleaseApp = 'CUSTOMER' | 'VENDOR';
export type ReleaseStatus = 'DRAFT' | 'LIVE' | 'PAUSED' | 'ARCHIVED';

export interface AppRelease {
  _id: string;
  app: ReleaseApp;
  versionName: string;
  versionCode: number;
  notes: string;
  mandatory: boolean;
  status: ReleaseStatus;
  /** Missing once the file was cleaned up. */
  fileId?: string;
  sizeBytes: number;
  minSdk?: number;
  certSha256: string;
  debugCert: boolean;
  debuggable: boolean;
  downloads: number;
  publishedAt?: string;
  createdAt: string;
}

export interface AppReleaseList { items: AppRelease[]; liveId: string | null; packageName: string }

type ApiError = AxiosError<ApiErrorEnvelope>;
const key = (app: ReleaseApp) => ['app-releases', app];

/** The link for a first install: always the newest live version. */
export const downloadLink = (app: ReleaseApp) => `${apiClient.defaults.baseURL}/public/app-releases/${app.toLowerCase()}/download`;

export const releaseErrorCode = (error: unknown) => (isAxiosError<ApiErrorEnvelope>(error) ? error.response?.data?.errors?.[0]?.code : undefined);

export function useAppReleases(app: ReleaseApp) {
  return useQuery<AppReleaseList, ApiError>({
    queryKey: key(app),
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<AppReleaseList>>('/app-releases', { params: { app } })).data.data,
  });
}

export function useReleaseActions(app: ReleaseApp) {
  const qc = useQueryClient();
  const onSuccess = () => qc.invalidateQueries({ queryKey: key(app) });
  const update = useMutation<unknown, ApiError, { id: string; notes?: string; mandatory?: boolean }>({
    mutationFn: ({ id, ...body }) => apiClient.patch(`/app-releases/${id}`, body, { skipGlobalToast: true }),
    onSuccess,
  });
  const publish = useMutation<unknown, ApiError, { id: string; acceptNewKey?: boolean }>({
    mutationFn: ({ id, ...body }) => apiClient.post(`/app-releases/${id}/publish`, body, { skipGlobalToast: true }),
    onSuccess,
  });
  const pause = useMutation<unknown, ApiError, string>({ mutationFn: (id) => apiClient.post(`/app-releases/${id}/pause`, {}, { skipGlobalToast: true }), onSuccess });
  const remove = useMutation<unknown, ApiError, string>({ mutationFn: (id) => apiClient.delete(`/app-releases/${id}`, { skipGlobalToast: true }), onSuccess });
  return { update, publish, pause, remove };
}

const RETRIES = 4;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Repeats a request when the connection drops; a real "no" from the server ends it. */
async function withRetry<T>(run: () => Promise<T>, signal: AbortSignal): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await run();
    } catch (error) {
      const status = isAxiosError(error) ? error.response?.status : undefined;
      const passing = isAxiosError(error) && (status === undefined || status === 429 || status >= 502 || releaseErrorCode(error) === 'UPLOAD_BUSY');
      if (!passing || signal.aborted || attempt > RETRIES) throw error;
      await wait(attempt * 1500);
    }
  }
}

/** Sends the APK in pieces, so a big file survives a weak connection. */
export async function uploadApk(app: ReleaseApp, file: File, signal: AbortSignal, onProgress: (sent: number) => void): Promise<AppRelease> {
  const quiet = { skipGlobalToast: true, signal };
  const { uploadId, partBytes } = (await apiClient.post<ApiSuccessEnvelope<{ uploadId: string; partBytes: number }>>('/app-releases/uploads', { app, sizeBytes: file.size }, quiet)).data.data;
  try {
    for (let offset = 0; offset < file.size; offset += partBytes) {
      const part = file.slice(offset, offset + partBytes);
      await withRetry(() => apiClient.put(`/app-releases/uploads/${uploadId}/part`, part, {
        ...quiet,
        params: { offset },
        headers: { 'Content-Type': 'application/octet-stream' },
        onUploadProgress: (event) => onProgress(Math.min(file.size, offset + event.loaded)),
      }), signal);
      onProgress(offset + part.size);
    }
    return (await apiClient.post<ApiSuccessEnvelope<AppRelease>>(`/app-releases/uploads/${uploadId}/finish`, {}, quiet)).data.data;
  } catch (error) {
    if (signal.aborted) void apiClient.delete(`/app-releases/uploads/${uploadId}`, { skipGlobalToast: true }).catch(() => undefined);
    throw error;
  }
}
