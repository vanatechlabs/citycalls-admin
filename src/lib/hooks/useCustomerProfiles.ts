import { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { apiClient, ApiErrorEnvelope, ApiSuccessEnvelope } from '../api/client';
import type { RequestRow } from './useCustomerWorkspace';

const BASE_PATH = '/customer-profiles';

// Customer Section: one profile per mobile number, across Service Calls,
// Call Enquiries and website enquiries.
export type CustomerKind = 'NEW' | 'FIRST_TIME' | 'REPEAT' | 'LOYAL';

export const CUSTOMER_KIND_META: Record<CustomerKind, { label: string; className: string }> = {
  NEW: { label: 'New / Enquiry only', className: 'border-slate-300 bg-slate-50 text-slate-600' },
  FIRST_TIME: { label: 'First-time', className: 'border-blue-200 bg-blue-50 text-blue-700' },
  REPEAT: { label: 'Repeat', className: 'border-green-200 bg-green-50 text-green-700' },
  LOYAL: { label: 'Loyal', className: 'border-amber-300 bg-amber-50 text-amber-700' },
};

export interface CustomerStats {
  services: number;
  completed: number;
  open: number;
  cancelled: number;
  reopens: number;
  // Call Enquiries / website enquiries (Quick Booking + Contact).
  enquiries: number;
  webEnquiries: number;
  lastServiceAt?: string;
}

// All Customers → Status: the customer's latest Service Call status (Pending
// split into Pending / Pending Parts); with no call yet, a New Enquiry.
// ENQUIRY_OPEN / ENQUIRY_CLOSED: no service call yet, only enquiries (open, or closed from All Customers).
export type CustomerStatus = 'NEW' | 'ACTIVE' | 'PENDING' | 'PART_PENDING' | 'REOPENED' | 'CLOSED' | 'CANCELLED' | 'ENQUIRY_OPEN' | 'ENQUIRY_CLOSED';
export type CustomerStatusMove = Exclude<CustomerStatus, 'NEW' | 'ENQUIRY_OPEN'>;

export const CUSTOMER_STATUS_META: Record<CustomerStatus, { label: string; className: string }> = {
  NEW: { label: 'New', className: 'border-sky-300 bg-sky-100 text-sky-800' },
  ACTIVE: { label: 'Open', className: 'border-indigo-300 bg-indigo-50 text-indigo-700' },
  PENDING: { label: 'Pending', className: 'border-orange-300 bg-orange-50 text-orange-700' },
  PART_PENDING: { label: 'Pending Parts', className: 'border-amber-400 bg-amber-100 text-amber-800' },
  REOPENED: { label: 'Reopened', className: 'border-purple-300 bg-purple-50 text-purple-700' },
  CLOSED: { label: 'Closed', className: 'border-green-300 bg-green-50 text-green-700' },
  CANCELLED: { label: 'Cancelled', className: 'border-red-300 bg-red-50 text-red-700' },
  ENQUIRY_OPEN: { label: 'Enquiry Open', className: 'border-violet-300 bg-violet-50 text-violet-700' },
  ENQUIRY_CLOSED: { label: 'Enquiry Closed', className: 'border-slate-300 bg-slate-100 text-slate-600' },
};

// Where a customer can be moved from each status — the Service Call moves,
// plus Pending ⇄ Pending Parts. New is never set by hand.
export const CUSTOMER_STATUS_MOVES: Record<CustomerStatus, CustomerStatusMove[]> = {
  NEW: ['ACTIVE', 'PENDING', 'PART_PENDING', 'CLOSED', 'CANCELLED'],
  ACTIVE: ['PENDING', 'PART_PENDING', 'CLOSED'],
  PENDING: ['PART_PENDING', 'ACTIVE', 'CLOSED'],
  PART_PENDING: ['PENDING', 'ACTIVE', 'CLOSED'],
  REOPENED: ['ACTIVE', 'PENDING', 'PART_PENDING', 'CLOSED'],
  CLOSED: ['REOPENED'],
  CANCELLED: [],
  ENQUIRY_OPEN: ['ENQUIRY_CLOSED'],
  ENQUIRY_CLOSED: [],
};

/** Pending Parts (waiting for a spare part) is for Home Appliance calls only — not HiGlow, ClapPro, cleaning or pest control. */
export const takesSpareParts = (serviceCategory?: string | null) => /appliance/i.test(serviceCategory ?? '');

// Where the customer's latest call / enquiry came from, and who added it.
export interface CustomerSource {
  kind: 'WEBSITE' | 'ADD_NEW_CALL' | 'CALL_ENQUIRY' | 'MOBILE_APP' | 'CRM';
  label: string;
  detail?: string;
  ref?: string;
  by?: string;
  at: string;
}

export interface CustomerLatestCall {
  _id: string;
  registrationNo: string;
  serviceName: string;
  serviceCategory?: string;
  status: 'NEW' | 'ACTIVE' | 'PENDING' | 'REOPENED' | 'CLOSED' | 'CANCELLED';
  partPending?: boolean;
}

export interface CustomerListItem {
  _id: string;
  customerCode: string;
  phone: string;
  name: string;
  email?: string;
  city?: string;
  state?: string;
  pincode?: string;
  firstSeenAt: string;
  lastSeenAt: string;
  lastSource: 'SERVICE_CALL' | 'CALL_ENQUIRY' | 'WEBSITE_ENQUIRY';
  stats: CustomerStats;
  kind: CustomerKind;
}

// A row of All Customers.
export interface CustomerRow extends CustomerListItem {
  status: CustomerStatus;
  latestCall: CustomerLatestCall | null;
  /** Their newest job, when that is newer than any call. Its status changes on the request itself. */
  latestJob?: { _id: string; number: string; status: string } | null;
  source: CustomerSource | null;
  /** Their newest request, with its technician and what can be done with it now. */
  request?: RequestRow | null;
}

// What a status move from All Customers can do for this row.
export function customerStatusMoves(row: Pick<CustomerRow, 'status' | 'latestCall' | 'latestJob'>): CustomerStatusMove[] {
  if (row.latestJob) return [];
  // No call yet: an open enquiry can only be closed.
  if (!row.latestCall) return CUSTOMER_STATUS_MOVES[row.status].filter((m) => m === 'ENQUIRY_CLOSED');
  const moves = CUSTOMER_STATUS_MOVES[row.status].filter((m) => m !== 'ENQUIRY_CLOSED');
  return takesSpareParts(row.latestCall.serviceCategory) ? moves : moves.filter((m) => m !== 'PART_PENDING');
}

export interface CustomerSearchResult extends Pick<CustomerListItem, 'customerCode' | 'phone' | 'name' | 'email' | 'city' | 'lastSeenAt' | 'stats' | 'kind'> {
  // What the search matched, e.g. "Reg No CC2026100705" / "Mobile".
  matchedOn: string;
  exact: boolean;
}

// Customers per status, for the cards above All Customers.
export type CustomerStatusCounts = Record<CustomerStatus, number> & { total: number };

interface CountRow { name: string; count: number; completed?: number; reopens?: number; lastAt?: string; category?: string }

export interface CustomerProfile {
  customer: CustomerListItem & { altPhone?: string; address?: string; createdAt: string };
  kind: CustomerKind;
  stats: {
    services: number;
    completed: number;
    open: number;
    cancelled: number;
    reopens: number;
    reopenedServices: number;
    callEnquiries: number;
    websiteEnquiries: number;
    firstServiceAt?: string;
    lastServiceAt?: string;
  };
  byService: CountRow[];
  byCategory: CountRow[];
  byBrand: CountRow[];
  byMonth: { month: string; count: number }[];
  addresses: { address: string; city: string; state: string; pincode: string; lastUsedAt: string; times: number }[];
  services: {
    _id: string;
    registrationNo: string;
    source: 'ADMIN' | 'WEBSITE';
    serviceName: string;
    serviceCategory: string;
    brand: string;
    applianceType: string;
    issues: string[];
    status: 'NEW' | 'ACTIVE' | 'PENDING' | 'REOPENED' | 'CLOSED' | 'CANCELLED';
    reopens: number;
    createdAt: string;
    preferredDate?: string;
    timeSlot?: string;
    closedAt?: string;
    couponCode?: string;
    city: string;
  }[];
  callEnquiries: { _id: string; enquiryNo: string; name: string; serviceName: string; serviceCategory?: string; source: string; status: 'OPEN' | 'CONVERTED' | 'CLOSED'; registrationNo?: string; remarks?: string; createdAt: string }[];
  websiteEnquiries: { _id: string; referenceNo: string; type: 'QUICK_BOOKING' | 'CONTACT'; services: string[]; subject?: string; status: string; createdAt: string }[];
}

// The value only after typing has paused for `delay` ms.
export function useDebouncedValue<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

// Top-bar search. Pass the debounced text; < 2 characters searches nothing.
// The previous request is cancelled when the text changes.
export function useCustomerSearch(q: string, enabled = true) {
  const text = q.trim();
  return useQuery({
    queryKey: ['customer-profiles', 'search', text],
    queryFn: async ({ signal }) => {
      const res = await apiClient.get<ApiSuccessEnvelope<CustomerSearchResult[]>>(`${BASE_PATH}/search`, {
        params: { q: text },
        signal,
        skipGlobalToast: true,
      });
      return res.data.data;
    },
    enabled: enabled && text.length >= 2,
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });
}

export type CustomerDateField = 'lastSeenAt' | 'firstSeenAt';

// All Customers → which website's customers (anyone with a call or enquiry from it).
export type CustomerWebsite = 'CITY_CALLS' | 'HIGLOW' | 'HELP_NOW';
export const CUSTOMER_WEBSITES: { value: CustomerWebsite; label: string }[] = [
  { value: 'CITY_CALLS', label: 'CityCalls' },
  { value: 'HIGLOW', label: 'HiGlow' },
  { value: 'HELP_NOW', label: 'ClapPro' },
];
export type CustomerSort = 'recent' | 'oldest' | 'name';

// Search + dates, shared by the list, the cards and the Excel download.
// from / to: "2026-10-01" (India dates, both days included).
export interface CustomerFilters {
  q?: string;
  from?: string;
  to?: string;
  dateField?: CustomerDateField;
  website?: CustomerWebsite;
  /** The channel: the websites, the customer app or the office (phone / CRM). */
  source?: CustomerChannel;
}

export function useCustomerList(params: CustomerFilters & { page: number; limit: number; sort: CustomerSort; status?: CustomerStatus }) {
  return useQuery({
    queryKey: ['customer-profiles', 'list', params],
    queryFn: async ({ signal }) => {
      const res = await apiClient.get<ApiSuccessEnvelope<CustomerRow[]>>(BASE_PATH, {
        params: { ...params, q: params.q?.trim() || undefined },
        signal,
        skipGlobalToast: true,
      });
      return { items: res.data.data, meta: res.data.meta };
    },
    placeholderData: keepPreviousData,
  });
}

export function useCustomerStatusCounts(filters: CustomerFilters) {
  return useQuery({
    queryKey: ['customer-profiles', 'summary', filters],
    queryFn: async ({ signal }) => {
      const res = await apiClient.get<ApiSuccessEnvelope<CustomerStatusCounts>>(`${BASE_PATH}/summary`, {
        params: { ...filters, q: filters.q?.trim() || undefined },
        signal,
        skipGlobalToast: true,
      });
      return res.data.data;
    },
    placeholderData: keepPreviousData,
  });
}

// All Customers → Status: moves the customer's latest Service Call (so the
// Service Call Section lists change too), or closes a New Enquiry.
export function useSetCustomerStatus() {
  const queryClient = useQueryClient();
  return useMutation<unknown, AxiosError<ApiErrorEnvelope>, { code: string; status: CustomerStatusMove; note: string; registrationId?: string }>({
    mutationFn: async ({ code, ...body }) =>
      (await apiClient.patch(`${BASE_PATH}/${encodeURIComponent(code)}/status`, body, { skipGlobalToast: true })).data,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['customer-profiles'] });
      void queryClient.invalidateQueries({ queryKey: ['registrations'] });
    },
  });
}

// Every customer matching the filters as an Excel file (sent with the login
// token, so fetched as a blob rather than a plain link).
export async function downloadCustomersExcel(params: CustomerFilters & { sort: CustomerSort; status?: CustomerStatus }) {
  const res = await apiClient.get(`${BASE_PATH}/export`, {
    params: { ...params, q: params.q?.trim() || undefined },
    responseType: 'blob',
    skipGlobalToast: true,
  });
  const name = (res.headers['content-disposition'] as string | undefined)?.match(/filename="(.+)"/)?.[1] ?? 'citycalls_customers.xlsx';
  const url = URL.createObjectURL(new Blob([res.data]));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

// key = CityCalls ID (CC-000123) or mobile number.
export function useCustomerProfile(key: string | null) {
  return useQuery({
    queryKey: ['customer-profiles', 'profile', key],
    queryFn: async () => {
      const res = await apiClient.get<ApiSuccessEnvelope<CustomerProfile>>(`${BASE_PATH}/${encodeURIComponent(key!)}`, { skipGlobalToast: true });
      return res.data.data;
    },
    enabled: !!key,
    retry: false,
  });
}

// All Customers → Delete: off the list and search; their calls / enquiries stay.
/** Where customers came from. */
export type CustomerChannel = 'WEBSITE' | 'MOBILE_APP' | 'CRM';

/** Counts on the brand and channel filters (each with the other as chosen; someone who used two counts under both). */
export interface CustomerOriginCounts {
  brands: Record<'ALL' | CustomerWebsite, number>;
  channels: Record<'ALL' | CustomerChannel, number>;
}

export function useCustomerOriginCounts(filters: CustomerFilters) {
  return useQuery({
    queryKey: ['customer-profiles', 'origin-summary', filters],
    queryFn: async ({ signal }) => {
      const res = await apiClient.get<ApiSuccessEnvelope<CustomerOriginCounts>>(`${BASE_PATH}/origin-summary`, {
        params: { ...filters, q: filters.q?.trim() || undefined },
        signal,
        skipGlobalToast: true,
      });
      return res.data.data;
    },
    placeholderData: keepPreviousData,
  });
}

/** Select → Delete (Super Admin): off the list; their calls and bookings stay. */
export function useDeleteCustomers() {
  const queryClient = useQueryClient();
  return useMutation<{ deleted: number; notFound: number }, AxiosError<ApiErrorEnvelope>, string[]>({
    mutationFn: async (codes) => (await apiClient.post<ApiSuccessEnvelope<{ deleted: number; notFound: number }>>(`${BASE_PATH}/bulk-delete`, { codes }, { skipGlobalToast: true })).data.data,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['customer-profiles'] }),
  });
}

export function useDeleteCustomer() {
  const queryClient = useQueryClient();
  return useMutation<void, AxiosError<ApiErrorEnvelope>, string>({
    mutationFn: async (code) => {
      await apiClient.delete(`${BASE_PATH}/${encodeURIComponent(code)}`, { skipGlobalToast: true });
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['customer-profiles'] }),
  });
}

export const customerProfilePath = (code: string) => `/dashboard/customer-profiles/${encodeURIComponent(code)}`;
