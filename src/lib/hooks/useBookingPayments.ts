import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { apiClient, ApiErrorEnvelope, ApiSuccessEnvelope } from '../api/client';

// Fixed-price bookings the customer paid for online (Razorpay) but that could
// not be booked automatically — the slot filled up, the service was switched
// off… The money is captured, so the office either retries the booking or
// closes it after booking by hand / refunding in the Razorpay dashboard.

export const CHECKOUT_RESOLUTIONS = ['BOOKED_MANUALLY', 'REFUNDED', 'OTHER'] as const;
export type CheckoutResolution = (typeof CHECKOUT_RESOLUTIONS)[number];

export interface BookingPaymentReview {
  _id: string;
  orderId: string;
  paymentId?: string;
  amount: number;
  paidAt?: string;
  lastError?: string;
  serviceName: string;
  customer?: { name: string; mobile?: string };
  payload: {
    serviceId?: string;
    scheduledDate?: string;
    scheduledSlot?: string;
    addressSnapshot?: { city?: string };
  };
  bookingPrice?: { option?: { label: string } };
  createdAt: string;
  updatedAt: string;
}

export interface RetryResult {
  status: 'BOOKED' | 'REVIEW' | 'PENDING';
  number?: string;
  message?: string;
}

const KEY = ['booking-payment-reviews'];

export function useBookingPaymentReviews() {
  return useQuery({
    queryKey: KEY,
    queryFn: async () =>
      (await apiClient.get<ApiSuccessEnvelope<BookingPaymentReview[]>>('/service-requests/checkout/reviews', { skipGlobalToast: true })).data.data,
    refetchInterval: 60000,
  });
}

export function useRetryBookingPayment() {
  const queryClient = useQueryClient();
  return useMutation<RetryResult, AxiosError<ApiErrorEnvelope>, { orderId: string; scheduledDate?: string; scheduledSlot?: string }>({
    mutationFn: async ({ orderId, ...schedule }) =>
      (await apiClient.post<ApiSuccessEnvelope<RetryResult>>(`/service-requests/checkout/${orderId}/retry`, schedule, { skipGlobalToast: true })).data.data,
    onSettled: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}

export function useResolveBookingPayment() {
  const queryClient = useQueryClient();
  return useMutation<unknown, AxiosError<ApiErrorEnvelope>, { orderId: string; outcome: CheckoutResolution; note: string }>({
    mutationFn: async ({ orderId, ...body }) =>
      (await apiClient.post(`/service-requests/checkout/${orderId}/resolve`, body, { skipGlobalToast: true })).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}
