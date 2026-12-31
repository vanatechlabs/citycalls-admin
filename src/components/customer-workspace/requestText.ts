import type { PillTone } from '@/components/admin-kit/AdminKit';
import type { OfficeStep, RequestGroup, RequestRow, RequestSource, RequestView } from '@/lib/hooks/useCustomerWorkspace';
import { moveMeta } from '@/lib/registrations/constants';
import type { RegistrationStatus } from '@/lib/hooks/useRegistrations';

// Words and colours for requests, the same in the list, the side sheet and the customer page.

export const SOURCE: Record<RequestSource, { label: string; tone: PillTone }> = {
  WEBSITE: { label: 'Website', tone: 'blue' },
  MOBILE_APP: { label: 'Mobile App', tone: 'green' },
  CRM: { label: 'CRM', tone: 'gray' },
  REOPEN: { label: 'Reopened', tone: 'purple' },
};

export const GROUP: Record<RequestGroup, { label: string; tone: PillTone }> = {
  UNASSIGNED: { label: 'Not assigned', tone: 'red' },
  ASSIGNED: { label: 'Assigned', tone: 'blue' },
  IN_PROGRESS: { label: 'In progress', tone: 'amber' },
  COMPLETED: { label: 'Completed', tone: 'green' },
  CANCELLED: { label: 'Cancelled', tone: 'gray' },
};

export const VIEWS: { value: RequestView | 'ALL'; label: string }[] = [
  { value: 'ALL', label: 'All requests' },
  { value: 'UNASSIGNED', label: 'Not assigned' },
  { value: 'TODAY', label: 'Today' },
  { value: 'IN_PROGRESS', label: 'In progress' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'PAYMENT_DUE', label: 'Payment due' },
  { value: 'CANCELLATION_REQUESTS', label: 'Wants to cancel' },
  { value: 'REOPEN_REQUESTS', label: 'Wants another visit' },
  { value: 'HAPPY_CALLS_DUE', label: 'Happy call due' },
];

const JOB_WORDS: Record<string, string> = {
  NEW: 'Received',
  NEEDS_MANUAL_BRANCH_ASSIGNMENT: 'Needs a branch',
  ASSIGNED_TO_BRANCH: 'With the branch',
  ASSIGNED_TO_SUB_BRANCH: 'With the sub-branch',
  ASSIGNED_TO_TEAM: 'Given to a team',
  ASSIGNED_TO_EMPLOYEE: 'Not accepted yet',
  ASSIGNED_TO_VENDOR: 'Not accepted yet',
  OUTSOURCED: 'With an outside partner',
  REASSIGNMENT_REQUIRED: 'Needs another technician',
  ACCEPTED: 'Accepted',
  APPOINTMENT_SCHEDULED: 'Visit booked',
  RESCHEDULED: 'Visit moved',
  CUSTOMER_UNAVAILABLE: 'Customer not available',
  TECHNICIAN_EN_ROUTE: 'On the way',
  TECHNICIAN_ARRIVED: 'Arrived',
  AWAITING_CUSTOMER_APPROVAL: 'Estimate with customer',
  PARTS_PENDING: 'Waiting for a part',
  SERVICE_COMPLETED: 'Work done',
  CUSTOMER_CONFIRMATION_PENDING: 'Work done, to be confirmed',
  PAYMENT_PENDING: 'Work done, payment due',
  PARTIALLY_PAID: 'Partly paid',
  // Finished; the follow-up call runs separately and nothing waits for it.
  HAPPY_CALL_PENDING: 'Finished',
  FOLLOW_UP_PENDING: 'Finished',
};
const sentence = (code: string) => { const text = code.replace(/_/g, ' ').toLowerCase(); return text.charAt(0).toUpperCase() + text.slice(1); };

/** Where a request stands, in a few plain words. */
export const statusWords = (row: Pick<RequestRow, 'kind' | 'status' | 'partPending'>) =>
  row.kind === 'registration' ? moveMeta(row.status === 'PENDING' && row.partPending ? 'PENDING_PARTS' : (row.status as Exclude<RegistrationStatus, 'NEW'>)).label : JOB_WORDS[row.status] ?? sentence(row.status);

export const STEP_WORDS: Record<OfficeStep, { label: string; hint: string }> = {
  ACCEPTED: { label: 'Accepted', hint: 'The technician said yes on the phone' },
  EN_ROUTE: { label: 'On the way', hint: 'The technician has left for the customer' },
  ARRIVED: { label: 'Arrived', hint: 'The technician is at the customer’s place' },
  WORK_STARTED: { label: 'Work started', hint: 'The work is going on now' },
  ON_HOLD: { label: 'On hold', hint: 'The work stopped for now' },
  COMPLETED: { label: 'Work finished', hint: 'The work is done' },
  CUSTOMER_UNAVAILABLE: { label: 'Customer not available', hint: 'Nobody was there or picked up' },
};

export const visitDay = (value?: string) =>
  value ? new Date(value).toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', timeZone: 'Asia/Kolkata' }) : 'No day yet';
export const visitText = ({ scheduled }: Pick<RequestRow, 'scheduled'>) => [visitDay(scheduled.date), scheduled.slot].filter(Boolean).join(', ');
export const placeText = ({ address }: Pick<RequestRow, 'address'>) => [address.text, address.city, address.pinCode].filter(Boolean).join(', ');
/** "2026-12-31" in India, whatever the computer's own clock is set to. */
export const indiaDay = (value: string | Date = new Date()) => new Date(value).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

/** Digits for tel: and wa.me links. */
const withCountry = (phone: string) => { const digits = phone.replace(/\D/g, ''); return digits.length === 10 ? `91${digits}` : digits; };
export const telLink = (phone: string) => `tel:+${withCountry(phone)}`;
export const whatsAppLink = (phone: string) => `https://wa.me/${withCountry(phone)}`;
/** Who goes; `under` is their company when that is somebody else. */
export const technicianOf = ({ assignee }: Pick<RequestRow, 'assignee'>) => {
  if (!assignee) return null;
  const { name, phone, technician } = assignee;
  return { name: technician?.name ?? name, under: technician && technician.name !== name ? name : undefined, phone: technician?.phone ?? phone };
};

/** Where the request can be opened in full. */
export const requestPage = (row: Pick<RequestRow, 'kind' | 'id'>) => (row.kind === 'job' ? `/dashboard/service-requests/${row.id}` : `/dashboard/registrations/${row.id}`);
export const customerKey = (row: Pick<RequestRow, 'customer'>) => row.customer.code ?? row.customer.phone;
