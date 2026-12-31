import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { apiClient, ApiSuccessEnvelope, ApiErrorEnvelope } from '../api/client';
import type { UploadedFile } from './useFiles';

// What a field partner's record holds, whoever they are: an employee, a
// vendor company or a vendor's technician (backend src/modules/onboarding).

export type ApiError = AxiosError<ApiErrorEnvelope>;

export type CertificateStatus = 'PENDING' | 'VERIFIED' | 'REJECTED';

export interface PartnerCertificate {
  _id?: string;
  skillKey?: string;
  name: string;
  issuedAt?: string;
  expiresAt?: string;
  fileId?: string;
  status: CertificateStatus;
  note?: string;
}

export interface PartnerProfile {
  businessCategories: string[];
  skillKeys: string[];
  certificates: PartnerCertificate[];
  preferredPincodes: string[];
  localities: { pincode: string; name: string }[];
  /** 0 = Sunday … 6 = Saturday. Empty = every day. */
  workingDays: number[];
  /** Missing = any time. */
  workingHours?: { start: string; end: string };
  experienceYears?: number;
  /** Missing = filled in by the software from old data; nobody has checked it yet. */
  confirmedAt?: string;
}

/** Same as PartnerProfile, for sending. `workingHours: null` = any time. */
export type PartnerProfileInput = Partial<Omit<PartnerProfile, 'workingHours' | 'confirmedAt' | 'certificates'>> & {
  workingHours?: { start: string; end: string } | null;
  certificates?: (Omit<PartnerCertificate, 'status'> & { status?: CertificateStatus })[];
};

/** EXPIRING = within 30 days. */
export type Validity = 'VALID' | 'EXPIRING' | 'EXPIRED';
export interface DrivingLicence { numberMasked: string; expiresAt: string; fileId: string | null; backFileId: string | null; status: Validity }

type OwnFile = 'panFileId' | 'aadhaarFileId' | 'aadhaarBackFileId' | 'photoFileId' | 'gstFileId' | 'bankFileId';
/** Photo, GST certificate and bank proof only for a vendor company. */
export type PartnerIdentity = { panMasked: string; aadhaarLast4: string; drivingLicence: DrivingLicence | null } & Record<OwnFile, string | null>;
/** null takes a back side away. */
export type PartnerIdentityInput = { panNumber?: string; aadhaarLast4?: string; aadhaarBackFileId?: string | null } & Partial<Record<Exclude<OwnFile, 'aadhaarBackFileId'>, string>> & {
  drivingLicence?: { number?: string; expiresAt?: string; fileId?: string; backFileId?: string | null };
};

export type PaperKind = 'PHOTO' | 'AADHAAR' | 'PAN' | 'DRIVING_LICENCE' | 'GST' | 'BANK' | 'CERTIFICATE';
/** ADDED: there, and nobody has to check it. */
export type PaperState = 'NOT_ADDED' | 'ADDED' | 'PENDING' | 'VERIFIED' | 'REJECTED';
export type PaperItem = 'pan' | 'aadhaar' | 'drivingLicence' | 'gst' | 'bank';
/** One paper of a partner: what is there, what is missing and what the office thinks of it. */
export interface PartnerPaper {
  kind: PaperKind;
  /** What a check names. null = not checked here. */
  item: PaperItem | null;
  certificateId: string | null;
  name: string | null;
  front: string | null;
  back: string | null;
  twoSided: boolean;
  photoUrl: string | null;
  number: string;
  expiresAt: string | null;
  validity: Validity | null;
  status: PaperState;
  note: string | null;
}
export interface ReplacedPaper { paper: PaperItem | 'photo'; side: 'FRONT' | 'BACK'; fileId: string; at: string }

/** Can this person sign in to the Vendor app and, if not, why. */
export interface VendorAppStatus { canSignIn: boolean; code?: string; message?: string }

export interface PincodeInfo {
  pincode: string;
  found: boolean;
  city: string;
  district: string;
  state: string;
  localities: string[];
  serviceable: boolean;
  nearby: { pincode: string; city: string; localities: string[] }[];
  /** NONE: the postal service gave no answer; typing by hand still works. */
  source: 'POSTAL' | 'CACHE' | 'NONE';
}

export const isPincode = (value: string) => /^[1-9]\d{5}$/.test(value);

const pincodeQuery = (pincode: string) => ({
  queryKey: ['pincode', pincode],
  queryFn: async () => (await apiClient.get<ApiSuccessEnvelope<PincodeInfo>>(`/public/geo/pincode/${pincode}`, { skipGlobalToast: true })).data.data,
  staleTime: 60 * 60_000,
  retry: false,
});

/** City, state and localities of a pincode. Asks once six digits are there. */
export const usePincodeInfo = (pincode: string) => useQuery({ ...pincodeQuery(pincode), enabled: isPincode(pincode) });

/** The same, asked for when someone types. Null when there is no answer. */
export function useLookUpPincode() {
  const queryClient = useQueryClient();
  return (pincode: string): Promise<PincodeInfo | null> => queryClient.fetchQuery(pincodeQuery(pincode)).catch(() => null);
}

// ─── Private papers ──────────────────────────────────────────────────────────
// ID proofs and certificates have no public address. They are fetched with the
// sign-in, and the server writes down who looked.

export const PAPER_UPLOAD_TYPES = ['image/jpeg', 'image/png', 'application/pdf'];
const VIEW_TYPES = [...PAPER_UPLOAD_TYPES, 'image/webp'];

async function fetchPrivateFile(id: string): Promise<Blob> {
  const { data } = await apiClient.get<Blob>(`/files/${id}/content`, { responseType: 'blob', skipGlobalToast: true });
  if (!VIEW_TYPES.includes(data.type)) throw new Error('This file type can not be shown.');
  return data;
}

/** Kept only while something on the screen shows it; opening it again asks the server again. */
export const usePrivateFile = (id?: string | null) => useQuery({
  queryKey: ['private-file', id],
  queryFn: () => fetchPrivateFile(id!),
  enabled: !!id,
  staleTime: Infinity,
  gcTime: 0,
  retry: false,
});

export type PaperCategory = 'VENDOR_DOCUMENT' | 'EMPLOYEE_DOCUMENT';

/** A made-up record id for papers of a form that isn't saved yet. */
export const newDraftId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');

/**
 * Sends a paper to private storage. It belongs to the person who uploaded it
 * until the form is saved; then the server moves it to the record.
 */
export function useUploadPaper() {
  return useMutation<UploadedFile, ApiError, { file: File; category: PaperCategory; entityType?: string; entityId?: string }>({
    mutationFn: async ({ file, category, entityType = 'PARTNER_DRAFT', entityId }) => {
      const form = new FormData();
      form.append('file', file);
      form.append('category', category);
      form.append('entityType', entityType);
      form.append('entityId', entityId ?? newDraftId());
      const res = await apiClient.post<ApiSuccessEnvelope<UploadedFile>>('/files/upload', form, { headers: { 'Content-Type': 'multipart/form-data' }, skipGlobalToast: true });
      return res.data.data;
    },
  });
}

/** Every message the server gave, so a form can say all that is wrong at once. */
export function apiErrorMessages(error: unknown, fallback: string): string[] {
  const data = (error as ApiError | null)?.response?.data;
  const found = [...new Set((data?.errors ?? []).map((e) => e.message).filter(Boolean))];
  if (found.length) return found;
  return [data?.message || fallback];
}
