import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiClient, type ApiSuccessEnvelope } from '../api/client';
import type { PartnerType } from './useDispatch';

// How employees, partner companies and their technicians do. Every number
// comes ready from the server (modules/performance): nothing is added up here.

export interface Average { average: number | null; jobs: number }

export interface PartnerNumbers {
  assigned: number; accepted: number; rejected: number; missed: number; completed: number; givenUp: number;
  cancelled: number; cancelledByPartner: number; reassigned: number; reopened: number;
  /** False: too few finished jobs, so all percentages are null. */
  enoughJobs: boolean;
  acceptanceRate: number | null; completionRate: number | null; reopenRate: number | null; firstTimeRate: number | null; onTimeRate: number | null; onTimeJobs: number;
  responseMinutes: Average; travelMinutes: Average; workMinutes: Average;
  rating: number | null; ratingCount: number;
  happyCalls: { successful: number; dissatisfied: number; followUp: number; unreachable: number; waiting: number };
  openJobs: number;
  lastJobAt: string | null;
}

export interface PartnerPerformance {
  kind: PartnerType;
  id: string;
  name: string;
  mobile: string | null;
  active: boolean;
  vendorId: string | null;
  vendorName: string | null;
  branchId: string | null;
  branchName: string | null;
  teamName: string | null;
  businessCategories: string[];
  numbers: PartnerNumbers;
}

export interface NumberMeaning { key: string; label: string; meaning: string }
interface Explained { definitions: NumberMeaning[]; minJobsForRates: number }

export interface LatestJob {
  serviceRequestId: string; number: string; status: string; service: string | null; customerName: string | null;
  scheduledDate: string | null; scheduledSlot: string | null; completedAt: string | null; repeatVisit: boolean; onTime: boolean | null; rating: number | null;
}
export type PartnerDetail = PartnerPerformance & Explained & { technicians: PartnerPerformance[]; latestJobs: LatestJob[] };

export type PerformanceSort = 'name' | 'assigned' | 'completed' | 'openJobs' | 'acceptanceRate' | 'completionRate' | 'reopenRate' | 'onTimeRate' | 'rating';

export interface PerformancePeriod { from?: string; to?: string; branchId?: string; businessCategory?: string }
export interface PerformanceParams extends PerformancePeriod { partnerType?: PartnerType; teamId?: string; q?: string; sort: PerformanceSort; dir: 'asc' | 'desc'; page: number; limit: number }

const readList = async (params: PerformanceParams) => (await apiClient.get<ApiSuccessEnvelope<Explained & { items: PartnerPerformance[] }>>('/performance/partners', { params })).data;

export function usePartnerPerformance(params: PerformanceParams) {
  return useQuery({
    queryKey: ['partner-performance', 'list', params],
    queryFn: async () => { const { data, meta } = await readList(params); return { ...data, total: meta?.total ?? data.items.length, totalPages: meta?.totalPages ?? 1 }; },
    placeholderData: keepPreviousData,
  });
}

/** Every row of the current filter, for the CSV file. */
export async function fetchAllPerformance(params: Omit<PerformanceParams, 'page' | 'limit'>): Promise<PartnerPerformance[]> {
  const rows: PartnerPerformance[] = [];
  for (let page = 1, pages = 1; page <= pages; page++) {
    const { data, meta } = await readList({ ...params, page, limit: 500 });
    rows.push(...data.items);
    pages = meta?.totalPages ?? 1;
  }
  return rows;
}

export function usePartnerDetail(partner: { kind: PartnerType; id: string } | null, period: PerformancePeriod) {
  return useQuery({
    queryKey: ['partner-performance', 'one', partner?.kind, partner?.id, period],
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<PartnerDetail>>(`/performance/partners/${partner!.kind}/${partner!.id}`, { params: period })).data.data,
    enabled: !!partner,
  });
}
