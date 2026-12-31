import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { apiClient, type ApiErrorEnvelope, type ApiSuccessEnvelope } from '../api/client';

// Vendor payouts for the office. One list holds vendor invoices that are not
// in a payout yet and payouts; :id is either. Amounts come from the backend and
// are never worked out again here.
// Contract: backend/src/modules/payouts and vendors/vendorFinance.

type ApiError = AxiosError<ApiErrorEnvelope>;
// Every screen here shows its own message next to the button that was pressed.
const quiet = { skipGlobalToast: true } as const;

export type PayoutState = 'PENDING' | 'APPROVED' | 'PROCESSING' | 'PAID' | 'FAILED' | 'ON_HOLD' | 'REJECTED';
export type AdjustmentType = 'BONUS' | 'DEDUCTION' | 'CORRECTION';

export interface PayoutFilters { q?: string; state?: PayoutState; vendorId?: string; businessCategory?: string; from?: string; to?: string }

export interface PayoutRow {
  id: string;
  record: 'INVOICE' | 'PAYOUT';
  type: 'JOBS' | 'ADJUSTMENT' | 'PAYOUT';
  number: string;
  vendor: { id: string; name: string };
  state: PayoutState;
  /** What the vendor gets. Below zero the vendor owes us. */
  amount: number;
  adjustments: number;
  jobNumbers: string[];
  invoiceCount: number;
  businessCategories: string[];
  reason?: string;
  reference?: string;
  paidAt?: string;
  createdAt: string;
}

export interface MoneyTile { count: number; amount: number }
export type PayoutSummary = Record<Exclude<PayoutState, 'PAID'> | 'PAID_THIS_MONTH' | 'readyToPay', MoneyTile> & {
  waitingForNextPayout: ({ vendorId: string } & MoneyTile)[];
  can: { approve: boolean; pay: boolean };
  /** The kinds of work that occur in the list. */
  categories: { key: string; label: string }[];
};

export interface PayoutLine {
  serviceRequestId: string; jobNumber: string; service?: string; jobStatus?: string; invoiceNumber: string; vendorInvoiceNumber: string;
  jobAmount: number; taxes: number; commissionRate: number; commissionAmount: number; cashKept: number; net: number; businessCategory?: string;
  derived?: boolean;
}
export interface PayoutEntry { id: string; number: string; type: AdjustmentType | 'REFUND' | 'REOPEN'; amount: number; reason: string; at: string; by: string }
export interface PayoutCalculation {
  jobAmount: number; taxes: number; commissionRate: number; commissionAmount: number; vendorBase: number; cashKept: number;
  bonuses: number; deductions: number; corrections: number; refunds: number; adjustmentsTotal: number; net: number; addsUp: boolean;
}
export interface PayoutBank { state: 'VERIFIED' | 'NOT_VERIFIED' | 'REJECTED' | 'MISSING'; changePending: boolean; account?: string; ifsc?: string; holder?: string }
export interface PayoutHistory { id: string; at: string; action: string; text: string; about?: string; by: { name: string; role?: string }; reason?: string; amount?: number; adjustmentType?: string; note?: string }
export type PayoutAction = 'approve' | 'reject' | 'hold' | 'adjust' | 'createPayout' | 'release' | 'pay' | 'process' | 'fail' | 'retry' | 'nextPayout';

export interface PayoutDetail extends PayoutRow {
  calculation: PayoutCalculation;
  lines: PayoutLine[];
  adjustmentEntries: PayoutEntry[];
  waitingForNextPayout: PayoutEntry[];
  approvals: { number: string; by?: string; at: string }[];
  bank: PayoutBank | null;
  hold: { at: string; reason: string; source: string } | null;
  failure: { at: string; reason: string } | null;
  paidBy?: string;
  sameApprover: boolean;
  note?: string;
  evidence: { mimeType: string } | null;
  history: PayoutHistory[];
  actions: PayoutAction[];
  payBlockedReason?: string;
}

const KEYS = { all: ['payouts'] as const, bank: ['vendor-bank-changes'] as const };
const clean = <T extends object>(filters: T) => Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== undefined && value !== ''));

// ─── Reading ────────────────────────────────────────────────────────────────

export function usePayoutList(filters: PayoutFilters, page: number, limit: number, enabled = true) {
  return useQuery({
    queryKey: [...KEYS.all, 'list', filters, page, limit],
    queryFn: async () => {
      const { data, meta } = (await apiClient.get<ApiSuccessEnvelope<PayoutRow[]>>('/payouts', { ...quiet, params: { ...clean(filters), page, limit } })).data;
      return { rows: data, total: meta?.total ?? data.length, totalPages: meta?.totalPages ?? 1 };
    },
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function usePayoutSummary(filters: Pick<PayoutFilters, 'q' | 'vendorId' | 'businessCategory'>) {
  return useQuery({
    queryKey: [...KEYS.all, 'summary', filters],
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<PayoutSummary>>('/payouts/summary', { ...quiet, params: clean(filters) })).data.data,
    placeholderData: keepPreviousData,
  });
}

export function usePayoutDetail(id: string | null) {
  return useQuery({
    queryKey: [...KEYS.all, 'detail', id],
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<PayoutDetail>>(`/payouts/${id}`, quiet)).data.data,
    enabled: !!id,
  });
}

export interface PayoutProblem { text: string; vendor?: string; recordId?: string; number?: string; jobNumber?: string; amount?: number; since?: string }
export interface PayoutCheck { checkedAt: string; total: number; groups: { code: string; title: string; help: string; count: number; items: PayoutProblem[] }[] }

export function usePayoutCheck(enabled: boolean) {
  return useQuery({
    queryKey: [...KEYS.all, 'check'],
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<PayoutCheck>>('/payouts/reconciliation', quiet)).data.data,
    enabled,
  });
}

/** Vendors by name, for the forms that are not about a payout on screen. */
export function useVendorChoices(q: string) {
  return useQuery({
    queryKey: ['vendors', 'choices', q],
    queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<{ _id: string; companyName: string }[]>>('/vendors', { ...quiet, params: clean({ q, limit: 20 }) })).data.data,
    placeholderData: keepPreviousData,
  });
}

export type BankChangeStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'REPLACED';
export interface BankAccount { accountNumber: string; ifsc: string; accountHolderName: string }
export interface BankChange extends BankAccount {
  _id: string;
  vendor: { _id: string; companyName: string } | null;
  status: BankChangeStatus;
  /** The account in use when this was asked for. Numbers are masked. */
  previous: BankAccount | null;
  source: 'PARTNER' | 'OFFICE';
  requestedBy: { name: string } | null;
  requestedAt: string;
  reviewedBy: { name: string } | null;
  reviewedAt: string | null;
  note: string;
}

export function useBankChanges(status: BankChangeStatus | undefined, page: number, limit: number, enabled: boolean) {
  return useQuery({
    queryKey: [...KEYS.bank, status ?? 'ALL', page, limit],
    queryFn: async () => {
      const { data, meta } = (await apiClient.get<ApiSuccessEnvelope<BankChange[]>>('/vendor-bank-changes', { ...quiet, params: clean({ status, page, limit }) })).data;
      return { rows: data, total: meta?.total ?? data.length, totalPages: meta?.totalPages ?? 1, pending: (meta as { pending?: number } | null)?.pending ?? 0 };
    },
    enabled,
    placeholderData: keepPreviousData,
  });
}

// ─── Changing ───────────────────────────────────────────────────────────────

function usePayoutChange<Input, Result = unknown>(run: (input: Input) => Promise<{ data: ApiSuccessEnvelope<Result> }>) {
  const queryClient = useQueryClient();
  return useMutation<{ data: Result; message: string }, ApiError, Input>({
    mutationFn: async (input) => {
      const { data, message } = (await run(input)).data;
      return { data, message };
    },
    // After a refusal as well: it usually means someone else was quicker, and
    // the screen should show what they did.
    onSettled: () => Promise.all([...[KEYS.all, KEYS.bank], ['vendor-invoices'], ['vendor-payouts']].map((queryKey) => queryClient.invalidateQueries({ queryKey }))),
  });
}

/** Makes the vendor invoice for any paid partner job that has none yet. */
export const useSettlePaidJobs = () => usePayoutChange<void, { created: string[]; skipped: { job: string; reason: string }[] }>(() => apiClient.post('/vendor-invoices/sync', undefined, quiet));

/** The steps that need nothing but a reason or a note. */
export type PayoutStep = 'hold' | 'release' | 'reject' | 'processing' | 'fail' | 'retry';
export const usePayoutStep = () => usePayoutChange((input: { id: string; step: PayoutStep; reason?: string; note?: string }) =>
  apiClient.post(`/payouts/${input.id}/${input.step}`, clean({ reason: input.reason, note: input.note }), quiet));

export interface AdjustmentInput { type: AdjustmentType; amount: number; reason: string; idempotencyKey: string }
/** On one payout, on a vendor's next payout after a paid one, or on a vendor without any payout. */
export const useAddAdjustment = () => usePayoutChange(({ target, ...body }: AdjustmentInput & { target: { payoutId: string; onNextPayout: boolean } | { vendorId: string } }) =>
  ('vendorId' in target
    ? apiClient.post('/payouts/adjustments', { ...body, vendorId: target.vendorId }, quiet)
    : apiClient.post(`/payouts/${target.payoutId}/adjustments`, { ...body, onNextPayout: target.onNextPayout }, quiet)));

export const useApproveInvoices = () => usePayoutChange<{ ids: string[]; expectedTotal: number }, { approved: string[]; failed: { id: string; reason: string }[] }>((body) =>
  apiClient.post('/vendor-invoices/bulk-approve', body, quiet));

export const useMakePayout = () => usePayoutChange<{ vendorId: string; vendorInvoiceIds: string[] }, { _id: string; number: string; amount: number }>((body) =>
  apiClient.post('/vendor-payouts', body, quiet));

export const useReviewBankChange = () => usePayoutChange(({ id, decision, note }: { id: string; decision: 'approve' | 'reject'; note: string }) =>
  apiClient.post(`/vendor-bank-changes/${id}/${decision}`, clean({ note }), quiet));

/** The full account number of a change, or of the account a vendor has now. Not kept in the cache; every look is recorded. */
export function useRevealAccount() {
  return useMutation<BankAccount, ApiError, string>({
    mutationFn: async (id) => (await apiClient.get<ApiSuccessEnvelope<BankAccount>>(`/vendor-bank-changes/${id}/reveal`, quiet)).data.data,
    gcTime: 0,
  });
}

export interface PaymentInput { id: string; reference: string; paidAt: string; note?: string; expectedAmount: number; evidenceFileId?: string }
export const useRecordPayment = () => usePayoutChange(({ id, ...body }: PaymentInput) => apiClient.patch(`/vendor-payouts/${id}/mark-paid`, clean(body), quiet));

export function useUploadPaymentProof() {
  return useMutation<string, ApiError, { id: string; file: File }>({
    mutationFn: async ({ id, file }) => {
      const form = new FormData();
      form.append('file', file);
      return (await apiClient.post<ApiSuccessEnvelope<{ fileId: string }>>(`/payouts/${id}/proof`, form, { ...quiet, headers: { 'Content-Type': 'multipart/form-data' } })).data.data.fileId;
    },
  });
}

// ─── Files ──────────────────────────────────────────────────────────────────

/** A file from the API as a local link. Throws an Error with the server's own words. */
async function fileLink(url: string, params: object, fallback: string): Promise<string> {
  try {
    const { data } = await apiClient.get<Blob>(url, { ...quiet, params, responseType: 'blob' });
    return URL.createObjectURL(data);
  } catch (error) {
    // Asked for as a file, so the refusal arrives as a file too.
    const answer = (error as AxiosError<Blob>).response?.data;
    const message = answer instanceof Blob ? await answer.text().then((text) => (JSON.parse(text) as ApiErrorEnvelope).message).catch(() => '') : '';
    throw new Error(message || fallback);
  }
}

/** The payment proof is a private file, so a plain link to it would be refused. */
export const paymentProofLink = (id: string) => fileLink(`/payouts/${id}/proof`, {}, 'Could not open the payment proof. Please try again.');

/** Saves the Excel file. Account numbers are masked unless `full` is asked for; every download is recorded. */
export async function downloadPayouts(filters: PayoutFilters, full: boolean): Promise<void> {
  const url = await fileLink('/payouts/export', { ...clean(filters), accounts: full ? 'full' : 'masked' }, 'Could not make the Excel file. Please try again.');
  const link = document.createElement('a');
  link.href = url;
  link.download = `vendor-payouts_${new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })}.xlsx`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
