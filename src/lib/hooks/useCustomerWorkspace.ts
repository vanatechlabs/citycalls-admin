import { useCallback } from 'react';
import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { apiClient, type ApiSuccessEnvelope } from '../api/client';
import type { CallMove } from '../registrations/constants';

// All Customers → Requests: website and phone calls, app bookings and CRM jobs
// as one list, a customer's history, and what the office can do with each
// request. Assigning and tracking use the hooks in useDispatch.ts.
// Contract: documents/coordination/12-final-delivery-contracts.md, 2.

const BASE = '/customer-profiles';
const REQUESTS = `${BASE}/requests`;

export type RequestSource = 'WEBSITE' | 'MOBILE_APP' | 'CRM' | 'REOPEN';
/** All Bookings → brand tabs (same values as All Customer List). */
export type RequestBrand = 'CITY_CALLS' | 'HIGLOW' | 'HELP_NOW';
/** All Bookings → "Came from" (reopened jobs are only in All). */
export type RequestChannel = 'WEBSITE' | 'MOBILE_APP' | 'CRM';
export type RequestGroup = 'UNASSIGNED' | 'ASSIGNED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
export type RequestView = 'UNASSIGNED' | 'TODAY' | 'IN_PROGRESS' | 'COMPLETED' | 'PAYMENT_DUE' | 'CANCELLATION_REQUESTS' | 'REOPEN_REQUESTS' | 'HAPPY_CALLS_DUE';
export type RequestAction =
  | 'ASSIGN' | 'REASSIGN' | 'TRACK' | 'CONVERT' | 'CHANGE_STATUS' | 'MOVE_CALL' | 'RESCHEDULE' | 'CANCEL' | 'REQUEST_CANCELLATION'
  | 'DECIDE_CANCELLATION' | 'REOPEN' | 'DECIDE_REOPEN' | 'HAPPY_CALL' | 'NOTE' | 'CONTACT';
export type OfficeStep = 'ACCEPTED' | 'EN_ROUTE' | 'ARRIVED' | 'WORK_STARTED' | 'ON_HOLD' | 'COMPLETED' | 'CUSTOMER_UNAVAILABLE';

export type CallStage = 'NEW' | 'ACTIVE' | 'PENDING' | 'PART_PENDING' | 'REOPENED' | 'CLOSED' | 'CANCELLED';
/** All Bookings → Status, in the Service Call section's words. */
export const CALL_STAGES: { value: CallStage; label: string }[] = [
  { value: 'NEW', label: 'New' },
  { value: 'ACTIVE', label: 'Open' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'PART_PENDING', label: 'Part Pending' },
  { value: 'REOPENED', label: 'Reopen' },
  { value: 'CLOSED', label: 'Closed' },
  { value: 'CANCELLED', label: 'Cancelled' },
];
export const stageLabel = (stage?: CallStage | '') => CALL_STAGES.find((s) => s.value === stage)?.label;

export interface RequestRow {
  /** "job:<id>" or "registration:<id>". */
  key: string;
  kind: 'job' | 'registration';
  id: string;
  number: string;
  /** The website or phone call this job was made from. */
  call?: { id: string; number: string };
  source: RequestSource;
  sourceLabel: string;
  customer: { code?: string; name: string; phone: string; customerId?: string };
  service?: string;
  businessCategory?: string | null;
  address: { text?: string; city?: string; pinCode?: string };
  /** toConfirm: the website customer's wish, no place is held for it. */
  scheduled: { date?: string; slot?: string; toConfirm?: boolean };
  status: string;
  partPending?: boolean;
  statusGroup: RequestGroup;
  /** The status in a call's words: New, Open, Pending, Part Pending, Reopen, Closed, Cancelled. */
  stage?: CallStage;
  branch?: { id: string; name: string } | null;
  assignee: { type: string; id: string; name: string; phone?: string; technician?: { name: string; phone?: string } } | null;
  autoAssignAt?: string | null;
  happyCall: { id: string; status: string; rating?: number; remarks?: string; nextFollowUpDate?: string } | null;
  cancellationRequest: { id: string; reason: string; requestedAt: string; requestedBy?: string } | null;
  reopenRequest: { id: string; reason: string; requestedAt: string } | null;
  quitRequest: { reason: string; at: string } | null;
  payment?: { mode: string; status: string; amount?: number };
  reopenCount: number;
  createdAt: string;
  officeSteps?: OfficeStep[];
  actions: RequestAction[];
}

export interface RequestFilters {
  q?: string;
  source?: RequestSource;
  brand?: RequestBrand;
  status?: RequestGroup;
  stage?: CallStage;
  assigned?: 'yes' | 'no';
  from?: string;
  to?: string;
  businessCategory?: string;
  view?: RequestView;
  /** One customer's requests: their CC ID or mobile. */
  customer?: string;
}

export const workspaceKeys = {
  all: ['customer-workspace'] as const,
  lists: ['customer-workspace', 'list'] as const,
  counts: ['customer-workspace', 'counts'] as const,
  row: (key: string) => ['customer-workspace', 'row', key] as const,
  timeline: (customer: string) => ['customer-workspace', 'timeline', customer] as const,
};

type ListData = { items: RequestRow[]; meta: ApiSuccessEnvelope<RequestRow[]>['meta'] };

export function useRequests(filters: RequestFilters & { page: number; limit: number }) {
  return useQuery({
    queryKey: [...workspaceKeys.lists, filters],
    queryFn: async ({ signal }): Promise<ListData> => {
      const res = await apiClient.get<ApiSuccessEnvelope<RequestRow[]>>(REQUESTS, { params: filters, signal, skipGlobalToast: true });
      return { items: res.data.data, meta: res.data.meta };
    },
    placeholderData: keepPreviousData,
    // Bookings arrive from the websites and the app all day.
    refetchInterval: 60_000,
  });
}

export function useRequestCounts(filters: Omit<RequestFilters, 'view'>) {
  return useQuery({
    queryKey: [...workspaceKeys.counts, filters],
    queryFn: async ({ signal }) =>
      (await apiClient.get<ApiSuccessEnvelope<Record<RequestView | 'ALL', number>>>(`${REQUESTS}/summary`, { params: filters, signal, skipGlobalToast: true })).data.data,
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });
}

export interface RequestOriginCounts {
  brands: Record<RequestBrand | 'ALL', number>;
  channels: Record<RequestChannel | 'ALL', number>;
}

/** Numbers on All Bookings' brand tabs and "Came from" pills. */
export function useRequestOrigins(filters: Omit<RequestFilters, 'view'>) {
  return useQuery({
    queryKey: [...workspaceKeys.counts, 'origins', filters],
    queryFn: async ({ signal }) =>
      (await apiClient.get<ApiSuccessEnvelope<RequestOriginCounts>>(`${REQUESTS}/origin-summary`, { params: filters, signal, skipGlobalToast: true })).data.data,
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });
}

// An Excel of more than this many bookings is too big to be of use; narrow the filters.
const EXPORT_MAX = 5000;

/** Every booking the filters match (not just one page), for Export Excel. */
export async function fetchAllRequests(filters: RequestFilters): Promise<{ rows: RequestRow[]; total: number }> {
  const rows: RequestRow[] = [];
  let total = 0;
  for (let page = 1; rows.length < EXPORT_MAX; page += 1) {
    const res = await apiClient.get<ApiSuccessEnvelope<RequestRow[]>>(REQUESTS, { params: { ...filters, page, limit: 100 }, skipGlobalToast: true });
    rows.push(...res.data.data);
    total = res.data.meta?.total ?? rows.length;
    if (!res.data.data.length || page >= (res.data.meta?.totalPages ?? 1)) break;
  }
  return { rows: rows.slice(0, EXPORT_MAX), total };
}

const fetchRow = async (key: string) => (await apiClient.get<ApiSuccessEnvelope<RequestRow>>(`${REQUESTS}/${key}`, { skipGlobalToast: true })).data.data;

/** One request, fresh, while its side sheet is open. */
export function useRequestRow(key: string | null, known?: RequestRow) {
  return useQuery({
    queryKey: workspaceKeys.row(key ?? ''),
    queryFn: () => fetchRow(key!),
    enabled: !!key,
    placeholderData: known && known.key === key ? known : undefined,
  });
}

/**
 * After something was done to a request: its row is read again and put in
 * place, so the list keeps its page, filters and scroll position. Counts,
 * history and the other pages showing the same record follow.
 */
export async function refreshRequest(queryClient: QueryClient, key: string) {
  try {
    const row = await fetchRow(key);
    queryClient.setQueryData(workspaceKeys.row(key), row);
    queryClient.setQueriesData<ListData>({ queryKey: workspaceKeys.lists }, (old) => old && {
      ...old, items: old.items.map((item) => (item.key === key || item.key === row.key ? row : item)),
    });
  } catch {
    // The row can no longer be read by this person; the list below settles it.
    await queryClient.invalidateQueries({ queryKey: workspaceKeys.lists });
  }
  const others: (readonly unknown[])[] = [
    workspaceKeys.counts, ['customer-workspace', 'timeline'], ['customer-profiles'], ['registrations'], ['service-requests'],
    ['happyCalls'], ['reopenRequests'], ['dispatch-queue'], ['appointment-slots'], ['job-tracking'],
  ];
  if (key.startsWith('job:')) others.push(['service-request', key.slice(4)]);
  void Promise.all(others.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
}

/** All Bookings → select → Delete (Super Admin). Jobs with a payment, invoice or estimate are kept. */
export interface BookingDeleteResult {
  deleted: number;
  keptWithMoney: number;
  notFound: number;
}

export function useDeleteBookings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (keys: string[]) =>
      (await apiClient.post<ApiSuccessEnvelope<BookingDeleteResult>>(`${REQUESTS}/bulk-delete`, { keys }, { skipGlobalToast: true })).data.data,
    onSuccess: () => {
      for (const queryKey of [workspaceKeys.all, ['customer-profiles'], ['registrations'], ['service-requests']]) void queryClient.invalidateQueries({ queryKey });
    },
  });
}

/** Where a booking's own page is (All Bookings → View). */
export const bookingPath = (key: string) => `/dashboard/bookings/${encodeURIComponent(key)}`;

export function useRefreshRequest() {
  const queryClient = useQueryClient();
  return useCallback((key: string) => refreshRequest(queryClient, key), [queryClient]);
}

/** Runs one change on a request and refreshes it. The forms show errors themselves. */
function useRequestChange<Input>(send: (id: string, input: Input) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ row, input }: { row: RequestRow; input: Input }) => send(row.id, input),
    onSuccess: (_data, { row }) => refreshRequest(queryClient, row.key),
  });
}
const quiet = { skipGlobalToast: true };

export const useOfficeStatus = () => useRequestChange<{ to: OfficeStep; reason: string; completion?: { note: string; collected?: number } }>((id, body) => apiClient.patch(`/service-requests/${id}/office-status`, body, quiet));
export const useRescheduleRequest = () => useRequestChange<{ scheduledDate: string; scheduledSlot: string; reason?: string }>((id, body) => apiClient.patch(`/service-requests/${id}/reschedule`, body, quiet));
export const useCancelRequest = () => useRequestChange<{ reason: string; cancelledBy: 'CUSTOMER' | 'PARTNER' | 'OFFICE'; notifyCustomer: boolean }>((id, body) => apiClient.post(`/service-requests/${id}/cancel`, body, quiet));
export const useAskCancellation = () => useRequestChange<{ reason: string }>((id, body) => apiClient.post(`/service-requests/${id}/cancellation-request`, body, quiet));
export const useDecideCancellation = () => useRequestChange<{ decision: 'APPROVE' | 'REJECT'; note: string }>((id, body) => apiClient.post(`/service-requests/${id}/cancellation-request/decision`, body, quiet));
export const useMoveCall = () => useRequestChange<{ move: CallMove; note: string }>((id, { move, note }) => {
  const status = move === 'PENDING_PARTS' ? 'PENDING' : move;
  return apiClient.post(`/registrations/${id}/transition`, { status, note, ...(status === 'PENDING' ? { partPending: move === 'PENDING_PARTS' } : {}) }, quiet);
});

// ─── A website or phone call becomes a job ───────────────────────────────────

export interface ConversionPreview {
  call: { _id: string; registrationNo: string; serviceName: string; serviceCategory?: string; issues?: string[]; issueDescription?: string; preferredDate?: string; timeSlot?: string; payment?: { mode: string; status: string; amount?: number } };
  job: { _id: string; number: string; status: string } | null;
  suggestion: { serviceId: string; name: string; from: string } | null;
  customer: { _id: string; name: string; viaApp: boolean } | null;
  address: { line1?: string; city?: string; state?: string; pinCode?: string };
  branch: { _id: string; name: string } | null;
}

export function useConversionPreview(registrationId: string, serviceId?: string) {
  return useQuery({
    queryKey: ['customer-workspace', 'convert', registrationId, serviceId ?? ''],
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<ConversionPreview>>(`${REQUESTS}/registration/${registrationId}/convert`, { params: serviceId ? { serviceId } : {}, skipGlobalToast: true })).data.data,
    placeholderData: keepPreviousData,
  });
}

export interface ConvertInput {
  serviceId: string;
  scheduledDate?: string;
  scheduledSlot?: string;
  address: { line1: string; city: string; state: string; pinCode: string };
  rememberService?: boolean;
  optionKey?: string;
  hours?: number;
}

export function useConvertCall() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ row, input }: { row: RequestRow; input: ConvertInput }) => {
      const res = await apiClient.post<ApiSuccessEnvelope<{ _id: string; number: string }>>(`${REQUESTS}/registration/${row.id}/convert`, input, quiet);
      return { job: res.data.data, message: res.data.message };
    },
    // The old call key answers with the job, so the same row changes in place.
    onSuccess: (_data, { row }) => refreshRequest(queryClient, row.key),
  });
}

export function useWorkspaceSettings(enabled = true) {
  return useQuery({
    queryKey: ['customer-workspace', 'settings'],
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<{ autoConvert: boolean }>>(`${REQUESTS}/settings`, quiet)).data.data,
    enabled,
  });
}

export function useSaveWorkspaceSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { autoConvert: boolean }) => (await apiClient.put<ApiSuccessEnvelope<{ autoConvert: boolean }>>(`${REQUESTS}/settings`, input, quiet)).data.data,
    onSuccess: (data) => queryClient.setQueryData(['customer-workspace', 'settings'], data),
  });
}

// ─── Times that can be booked ────────────────────────────────────────────────

export interface OpenSlot { label: string; available: boolean; reason?: string | null }

/** A branch's times when the branch is known, otherwise those for the pincode. */
export function useOpenSlots({ branchId, date, serviceId, pincode, serviceRequestId, registrationId, serviceName, serviceCategory }: {
  branchId?: string; date: string; serviceId?: string; pincode?: string; serviceRequestId?: string; registrationId?: string; serviceName?: string; serviceCategory?: string;
}) {
  const pin = pincode && /^\d{6}$/.test(pincode) ? pincode : undefined;
  return useQuery({
    queryKey: ['appointment-slots', 'open', branchId ?? '', date, serviceId ?? '', pin ?? '', serviceRequestId ?? '', registrationId ?? '', serviceName ?? '', serviceCategory ?? ''],
    enabled: !!date,
    queryFn: async () => {
      const [path, params] = branchId
        ? ['/appointment-slots', { branchId, date, serviceId, pincode: pin, serviceRequestId, registrationId, reasons: 1 }]
        : ['/public/time-slots', { date, serviceId, pincode: pin, serviceName, serviceCategory }];
      return (await apiClient.get<ApiSuccessEnvelope<{ dayClosed: boolean; slots: OpenSlot[] }>>(path as string, { params, skipGlobalToast: true })).data.data;
    },
  });
}

// ─── A customer's history and notes ──────────────────────────────────────────

export type TimelineType = 'BOOKING' | 'CALL' | 'ENQUIRY' | 'STATUS' | 'ASSIGNMENT' | 'VISIT' | 'INVOICE' | 'PAYMENT' | 'CANCELLATION' | 'RESCHEDULE' | 'REOPEN' | 'RATING' | 'HAPPY_CALL' | 'NOTE' | 'MESSAGE';
export interface TimelineEvent {
  id: string;
  at: string;
  type: TimelineType;
  title: string;
  detail?: string;
  actor: { name: string; role?: string };
  source: 'CUSTOMER_APP' | 'VENDOR_APP' | 'CRM' | 'WEBSITE' | 'SYSTEM';
  requestNumber?: string;
  requestKey?: string;
}
const TIMELINE_PAGE = 30;

export function useCustomerTimeline(customer: string | null) {
  return useInfiniteQuery({
    queryKey: workspaceKeys.timeline(customer ?? ''),
    initialPageParam: '',
    queryFn: async ({ pageParam }) =>
      (await apiClient.get<ApiSuccessEnvelope<TimelineEvent[]>>(`${BASE}/${encodeURIComponent(customer!)}/timeline`, { params: { limit: TIMELINE_PAGE, ...(pageParam ? { before: pageParam } : {}) }, skipGlobalToast: true })).data.data,
    getNextPageParam: (last) => (last.length < TIMELINE_PAGE ? undefined : last[last.length - 1].at),
    enabled: !!customer,
  });
}

export function useAddNote() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ customer, ...body }: { customer: string; note: string; requestKey?: string }) => apiClient.post(`${BASE}/${encodeURIComponent(customer)}/notes`, body, quiet),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['customer-workspace', 'timeline'] }),
  });
}

export interface PossibleDuplicate { _id: string; customerCode: string; name: string; email?: string; city?: string; contacts: { mobile: string }[]; reasons: string[] }

export function usePossibleDuplicates(customer: string, enabled = true) {
  return useQuery({
    queryKey: ['customer-workspace', 'duplicates', customer],
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<PossibleDuplicate[]>>('/customers/duplicates', { params: { for: customer }, skipGlobalToast: true })).data.data,
    enabled,
    staleTime: 60_000,
  });
}
