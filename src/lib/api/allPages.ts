import { apiClient, type ApiSuccessEnvelope } from './client';

const PAGE_SIZE = 100;
/** 5,000 rows; a list longer than that needs a search box, not a picker. */
const MAX_PAGES = 50;

/** Every page of a list, for pickers that need all of it. The API gives at most 100 at a time. */
export async function fetchAllPages<T>(url: string, params: Record<string, unknown> = {}): Promise<T[]> {
  const get = async (page: number) => (await apiClient.get<ApiSuccessEnvelope<T[]>>(url, { params: { ...params, limit: PAGE_SIZE, page } })).data;
  const first = await get(1);
  const pages = Math.min(first.meta?.totalPages ?? 1, MAX_PAGES);
  const rest = await Promise.all(Array.from({ length: pages - 1 }, (_, i) => get(i + 2)));
  return [first, ...rest].flatMap((p) => p.data);
}
