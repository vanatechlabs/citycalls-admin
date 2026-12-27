import type { Registration } from '@/lib/hooks/useRegistrations';
import { downloadExcel, excelDate, excelPhone, ExcelColors, ExcelColumn } from '@/lib/excel';
import { PAYMENT_META, STATUS_META } from './constants';

const statusLabel = (r: Pick<Registration, 'status' | 'partPending'>) =>
  (r.status === 'PENDING' && r.partPending ? 'Pending Parts' : STATUS_META[r.status].label);

// Same colours as the status badges in the list.
const STATUS_COLORS: ExcelColors = {
  New: ['E0F2FE', '0369A1'], Active: ['E0E7FF', '4338CA'], Pending: ['FFEDD5', 'C2410C'], 'Pending Parts': ['FEF3C7', '92400E'],
  Reopened: ['F3E8FF', '7E22CE'], Closed: ['DCFCE7', '23714A'], Cancelled: ['FEE2E2', 'B91C1C'],
};
const SOURCE_COLORS: ExcelColors = { Website: ['E0F2FE', '0369A1'], Admin: ['F1F5F9', '334155'] };
const PAYMENT_COLORS: ExcelColors = {
  Paid: ['DCFCE7', '15803D'], 'Not completed': ['FEF3C7', '92400E'], Failed: ['FEE2E2', 'B91C1C'], 'Pay after service': ['E0F2FE', '0369A1'],
};

const COLUMNS: ExcelColumn<Registration>[] = [
  { header: 'S.No', value: (_, i) => i + 1, align: 'center' },
  { header: 'Registration No', value: (r) => r.registrationNo },
  { header: 'Name', value: (r) => r.fullName },
  { header: 'Received On', value: (r) => excelDate(r.createdAt) },
  { header: 'Status', value: statusLabel, align: 'center', colors: STATUS_COLORS },
  { header: 'Call Owner', value: (r) => r.callOwner?.name ?? '' },
  { header: 'Phone', value: (r) => excelPhone(r.phone) },
  { header: 'Alternate Phone', value: (r) => excelPhone(r.altPhone) },
  { header: 'Email', value: (r) => r.email },
  { header: 'Service', value: (r) => r.serviceName },
  { header: 'Category', value: (r) => r.serviceCategory ?? '' },
  { header: 'Brand', value: (r) => r.brand ?? '' },
  { header: 'Model', value: (r) => r.modelNumber ?? '' },
  { header: 'Type', value: (r) => r.applianceType ?? '' },
  { header: 'Capacity / Size', value: (r) => r.capacity ?? '' },
  { header: 'Issues', value: (r) => r.issues.join(', '), width: 32, wrap: true },
  { header: 'Description', value: (r) => r.issueDescription, width: 42, wrap: true },
  { header: 'Visit Date', value: (r) => excelDate(r.preferredDate), format: 'dd mmm yyyy' },
  { header: 'Time Slot', value: (r) => r.timeSlot ?? '' },
  { header: 'Address', value: (r) => r.address, width: 38, wrap: true },
  { header: 'City', value: (r) => r.city },
  { header: 'State', value: (r) => r.state },
  { header: 'Pincode', value: (r) => r.pincode, align: 'center' },
  { header: 'Coupon', value: (r) => r.couponCode ?? '' },
  { header: 'Payment', value: (r) => (r.payment ? PAYMENT_META[r.payment.status].label : ''), align: 'center', colors: PAYMENT_COLORS },
  { header: 'Amount', value: (r) => r.payment?.amount, format: '"₹"#,##0' },
  { header: 'Last Note', value: (r) => r.lastNote?.note ?? '', width: 38, wrap: true },
  { header: 'Last Note By', value: (r) => r.lastNote?.by.name ?? '' },
  // Every status move with its note, oldest first, one per line.
  { header: 'All Notes', value: (r) => (r.statusHistory ?? []).filter((h) => h.note).map((h) => `${statusLabel({ status: h.to, partPending: h.partPending })}: ${h.note}`).join('\n'), width: 46, wrap: true },
  { header: 'Source', value: (r) => (r.source === 'WEBSITE' ? 'Website' : 'Admin'), align: 'center', colors: SOURCE_COLORS },
  { header: 'Created By', value: (r) => r.createdBy?.name ?? '' },
  { header: 'Updated By', value: (r) => r.updatedBy?.name ?? '' },
  { header: 'Updated On', value: (r) => excelDate(r.updatedAt) },
];

export function downloadRegistrationsExcel(rows: Registration[], options: { fileName: string; title: string; subtitle?: string }) {
  // Payment columns only where some call has a payment (Help Now, HiGlow).
  const paid = rows.some((r) => r.payment);
  return downloadExcel({ ...options, rows, columns: COLUMNS.filter((c) => paid || !['Payment', 'Amount'].includes(c.header)) });
}
