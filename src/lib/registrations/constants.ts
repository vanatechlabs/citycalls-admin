import type { IssueFrequency, MoveStatus, RegistrationStatus, PaymentStatus } from '@/lib/hooks/useRegistrations';

export const STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana',
  'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur',
  'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana',
  'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Andaman and Nicobar Islands', 'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry',
];
// Short codes branch coverage may store instead of the full state name.
const STATE_CODES: Record<string, string> = {
  UP: 'Uttar Pradesh', DL: 'Delhi', HR: 'Haryana', PB: 'Punjab', RJ: 'Rajasthan', UK: 'Uttarakhand',
  UT: 'Uttarakhand', MH: 'Maharashtra', KA: 'Karnataka', TN: 'Tamil Nadu', GJ: 'Gujarat', MP: 'Madhya Pradesh',
  WB: 'West Bengal', BR: 'Bihar', HP: 'Himachal Pradesh', JK: 'Jammu and Kashmir', CH: 'Chandigarh',
};

// Maps a state from the pincode lookup (India Post name, or a branch's
// coverage code) onto an option of the STATES dropdown; '' if none matches.
export function matchState(raw?: string): string {
  if (!raw) return '';
  const cleaned = raw.trim().replace(/&/g, 'and').replace(/\s+/g, ' ');
  const code = STATE_CODES[cleaned.toUpperCase()];
  if (code) return code;
  if (/^nct of delhi$|^new delhi$/i.test(cleaned)) return 'Delhi';
  return STATES.find((s) => s.toLowerCase() === cleaned.toLowerCase()) ?? '';
}

export const LANGUAGES = ['English', 'Hindi'];
export const HEARD_FROM = ['Google', 'Facebook', 'Instagram', 'WhatsApp', 'LinkedIn', 'Just Dial', 'TradeMart', 'Website', 'Friend', 'Referral', 'Other'];
// Sources that also ask who / what it was.
export const REFERENCE_SOURCES = ['Friend', 'Referral', 'Other'];
export const FREQUENCIES: IssueFrequency[] = ['Always', 'Sometimes', 'Occasionally', 'Once'];
export const SAFETY_CONCERNS = ['Electrical Hazard', 'Gas / Water Leakage', 'No safety concern'];
export const TIME_SLOTS = [
  '09:00 AM - 11:00 AM', '11:00 AM - 01:00 PM', '01:00 PM - 03:00 PM',
  '03:00 PM - 05:00 PM', '05:00 PM - 07:00 PM', '07:00 PM - 09:00 PM',
];
// Used when the catalog's Brands & Models list is empty or not viewable.
export const FALLBACK_BRANDS = ['LG', 'Samsung', 'Whirlpool', 'Godrej', 'Haier', 'Bosch', 'Voltas', 'Daikin', 'IFB', 'Panasonic'];

export const MAX_PHOTOS = 5;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

// Call lifecycle (same as the backend): every move is made with a note.
//   New → Active / Pending / Closed / Cancelled
//   Active ⇄ Pending, either → Closed (work done)
//   Closed → Reopened → Active / Pending / Closed
export const REGISTRATION_STATUSES: RegistrationStatus[] = ['NEW', 'ACTIVE', 'PENDING', 'REOPENED', 'CLOSED', 'CANCELLED'];

export const STATUS_TRANSITIONS: Record<RegistrationStatus, MoveStatus[]> = {
  NEW: ['ACTIVE', 'PENDING', 'CLOSED', 'CANCELLED'],
  ACTIVE: ['PENDING', 'CLOSED'],
  PENDING: ['ACTIVE', 'CLOSED'],
  REOPENED: ['ACTIVE', 'PENDING', 'CLOSED'],
  CLOSED: ['REOPENED'],
  CANCELLED: [],
};

// ─── List pages: /dashboard/registrations/list/[category]/[stage] ──────────
// category is a Navbar List menu slug, or "all"; stage is one of STAGE_SLUGS.
export type StageSlug = 'all' | 'new' | 'active' | 'pending' | 'pending-parts' | 'closed' | 'reopen' | 'cancelled';
export const STAGE_SLUGS: StageSlug[] = ['all', 'new', 'active', 'pending', 'pending-parts', 'closed', 'reopen', 'cancelled'];
// The sidebar lists every stage except "all" (that one is a tab on the page).
export const SIDEBAR_STAGE_SLUGS: StageSlug[] = STAGE_SLUGS.filter((slug) => slug !== 'all');
export const ALL_CATEGORIES = 'all';

export const STAGE_BY_SLUG: Record<StageSlug, RegistrationStatus | undefined> = {
  all: undefined, new: 'NEW', active: 'ACTIVE', pending: 'PENDING', 'pending-parts': 'PENDING', reopen: 'REOPENED', closed: 'CLOSED', cancelled: 'CANCELLED',
};
// Pending calls are split: waiting for a spare part (Pending Parts Call) or not.
export const STAGE_PART_PENDING: Partial<Record<StageSlug, boolean>> = { pending: false, 'pending-parts': true };
const SLUG_BY_STATUS: Record<RegistrationStatus, StageSlug> = {
  NEW: 'new', ACTIVE: 'active', PENDING: 'pending', REOPENED: 'reopen', CLOSED: 'closed', CANCELLED: 'cancelled',
};
export const STAGE_TITLE: Record<StageSlug, string> = {
  all: 'All Calls', new: 'New Call', active: 'Active Call', pending: 'Pending Call', 'pending-parts': 'Pending Parts Call',
  reopen: 'Reopen Call', closed: 'Closed Call', cancelled: 'Cancelled Call',
};
export const STAGE_TAB_LABEL: Record<StageSlug, string> = {
  all: 'All', new: 'New', active: 'Active', pending: 'Pending', 'pending-parts': 'Pending Parts', reopen: 'Reopen', closed: 'Closed', cancelled: 'Cancelled',
};

export function stageSlugOf(status: RegistrationStatus, partPending = false): StageSlug {
  return status === 'PENDING' && partPending ? 'pending-parts' : SLUG_BY_STATUS[status];
}

export function registrationListPath(categorySlug: string = ALL_CATEGORIES, stage: StageSlug = 'new') {
  return `/dashboard/registrations/list/${categorySlug}/${stage}`;
}

// ─── Help Now Call Section: /dashboard/help-now-calls/list/[service]/[stage] ─
// Help Now bookings are calls with category "Help Now"; each service has its
// own lists. service is a Help Now service slug, or "all".
export const HELP_NOW_CATEGORY = 'Help Now';
export const HELP_NOW_CALL_SERVICES = [
  { slug: 'house-cleaning', name: 'House Cleaning' },
  { slug: 'dish-washing', name: 'Dish Washing' },
  { slug: 'kitchen-assistance', name: 'Kitchen Assistance' },
  { slug: 'bathroom-cleaning', name: 'Bathroom Cleaning' },
  { slug: 'laundry-ironing', name: 'Laundry & Ironing' },
  { slug: 'dusting-wiping', name: 'Dusting & Wiping' },
  { slug: 'everyday-home-help', name: 'Everyday Home Help' },
] as const;

export function helpNowCallListPath(serviceSlug: string = ALL_CATEGORIES, stage: StageSlug = 'new') {
  return `/dashboard/help-now-calls/list/${serviceSlug}/${stage}`;
}

export const isHelpNowCall = (r: { serviceCategory?: string }) => r.serviceCategory === HELP_NOW_CATEGORY;

// ─── HiGlow Call Section: /dashboard/higlow-calls/list/[group]/[stage] ──────
// HiGlow (beauty & salon, higlow.in) bookings are calls with category "HiGlow";
// group is a HiGlow menu category slug (e.g. "skin"), or "all".
export const HIGLOW_CATEGORY = 'HiGlow';

export function higlowCallListPath(group: string = ALL_CATEGORIES, stage: StageSlug = 'new') {
  return `/dashboard/higlow-calls/list/${group}/${stage}`;
}

export const isHiGlowCall = (r: { serviceCategory?: string }) => r.serviceCategory === HIGLOW_CATEGORY;

// A call's own list (Back / breadcrumb): Help Now calls go to their service's
// list, HiGlow calls to HiGlow Call Section.
export function callListPathFor(r: { serviceCategory?: string; serviceName: string; status: RegistrationStatus; partPending?: boolean }, categorySlug: string) {
  const stage = stageSlugOf(r.status, r.partPending);
  if (isHiGlowCall(r)) return higlowCallListPath(ALL_CATEGORIES, stage);
  if (isHelpNowCall(r)) {
    const service = HELP_NOW_CALL_SERVICES.find((s) => s.name === r.serviceName);
    return helpNowCallListPath(service?.slug ?? ALL_CATEGORIES, stage);
  }
  return registrationListPath(categorySlug, stage);
}

// Payment badge on a Help Now call.
export const PAYMENT_META: Record<PaymentStatus, { label: string; badge: string }> = {
  PAID: { label: 'Paid', badge: 'border-emerald-300 bg-emerald-50 text-emerald-700' },
  PENDING: { label: 'Not completed', badge: 'border-amber-300 bg-amber-50 text-amber-800' },
  FAILED: { label: 'Failed', badge: 'border-red-300 bg-red-50 text-red-700' },
  TO_COLLECT: { label: 'Pay after service', badge: 'border-sky-300 bg-sky-50 text-sky-700' },
};

// Everything the UI needs per status: badge colours, its list title, and —
// for statuses a call can be moved to — the action wording for the note popup.
export const STATUS_META: Record<RegistrationStatus, {
  label: string;
  badge: string;
  listTitle: string;
  // Solid button colour for the "move to this status" action.
  button: string;
  action: string;
  notePlaceholder: string;
}> = {
  NEW: {
    label: 'New',
    badge: 'border-sky-300 bg-sky-50 text-sky-700',
    listTitle: 'New Call',
    button: 'bg-sky-600 hover:bg-sky-700',
    action: 'New',
    notePlaceholder: '',
  },
  ACTIVE: {
    label: 'Active',
    badge: 'border-indigo-300 bg-indigo-50 text-indigo-700',
    listTitle: 'Active Call',
    button: 'bg-indigo-600 hover:bg-indigo-700',
    action: 'Move to Active',
    notePlaceholder: 'e.g. Called customer, technician Ramesh assigned for 29 Sep 1–3 PM',
  },
  PENDING: {
    label: 'Pending',
    badge: 'border-orange-300 bg-orange-50 text-orange-700',
    listTitle: 'Pending Call',
    button: 'bg-orange-500 hover:bg-orange-600',
    action: 'Move to Pending',
    notePlaceholder: 'e.g. Customer asked to call back tomorrow / spare part on order',
  },
  REOPENED: {
    label: 'Reopened',
    badge: 'border-purple-300 bg-purple-50 text-purple-700',
    listTitle: 'Reopen Call',
    button: 'bg-purple-600 hover:bg-purple-700',
    action: 'Reopen Call',
    notePlaceholder: 'e.g. Cooling problem came back after 5 days — revisit needed',
  },
  CLOSED: {
    label: 'Closed',
    badge: 'border-[#a5d6a7] bg-[#e8f5e9] text-[#23714a]',
    listTitle: 'Closed Call',
    button: 'bg-[#3e8914] hover:bg-[#347311]',
    action: 'Close Call (work done)',
    notePlaceholder: 'e.g. Gas refilled, compressor checked, customer paid ₹1,200 by UPI',
  },
  CANCELLED: {
    label: 'Cancelled',
    badge: 'border-red-300 bg-red-50 text-red-700',
    listTitle: 'Cancelled Call',
    button: 'bg-red-600 hover:bg-red-700',
    action: 'Cancel Call',
    notePlaceholder: 'e.g. Customer no longer needs the service',
  },
};

// A move from the status popup / buttons: a status, or Pending Parts (a
// Pending call waiting for a spare part — the Pending Parts Call list).
export type CallMove = MoveStatus | 'PENDING_PARTS';

const PENDING_PARTS_META = {
  label: 'Pending Parts',
  badge: 'border-amber-400 bg-amber-100 text-amber-800',
  listTitle: 'Pending Parts Call',
  button: 'bg-amber-500 hover:bg-amber-600',
  action: 'Move to Pending Parts',
  notePlaceholder: 'e.g. Compressor ordered, arriving Friday',
};

export const moveMeta = (move: CallMove) => (move === 'PENDING_PARTS' ? PENDING_PARTS_META : STATUS_META[move]);

// Where a call can go next: its status moves, with Pending Parts beside
// Pending — and a Pending call can switch between the two. Pending Parts only
// for Home Appliance calls (when the call's category is known).
export function callMoves(r: { status: RegistrationStatus; partPending?: boolean; serviceCategory?: string }): CallMove[] {
  const parts = r.serviceCategory === undefined || /appliance/i.test(r.serviceCategory);
  const moves: CallMove[] = STATUS_TRANSITIONS[r.status].flatMap((s): CallMove[] => (s === 'PENDING' ? (parts ? ['PENDING', 'PENDING_PARTS'] : ['PENDING']) : [s]));
  if (r.status === 'PENDING' && (parts || r.partPending)) moves.unshift(r.partPending ? 'PENDING' : 'PENDING_PARTS');
  return moves;
}
