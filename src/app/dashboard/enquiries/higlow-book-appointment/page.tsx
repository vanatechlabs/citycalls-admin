'use client';

import { tintVars } from '@/lib/tintCard';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  CalendarCheck2, ChevronLeft, ChevronRight, CircleAlert, Clock3, Eye, IndianRupee, Loader2, MessageCircle, Phone, Search, Wallet, X,
  type LucideIcon,
} from 'lucide-react';

import { PageShell } from '@/components/registrations/shared/PageShell';
import { formatDate, formatTime } from '@/lib/registrations/format';
import { REGISTRATION_STATUSES, STATUS_META } from '@/lib/registrations/constants';
import { type PaymentStatus, type Registration, type RegistrationStatus, useRegistrationStats, useRegistrations } from '@/lib/hooks/useRegistrations';
import { useDebouncedValue } from '@/lib/hooks/useCustomerProfiles';

// Enquiry Section → HiGlow Book Appointment: every booking made with the
// HiGlow website's "Book an appointment" form (service, date & slot, home
// address, paid online or to pay after the service). Each one is also a
// HiGlow Call — open it to move it New → Active → Closed.

const PAGE_SIZE = 10;
const BASE = { website: 'HIGLOW', source: 'WEBSITE' } as const;
const ICON_BUTTON = 'flex h-[25px] w-[25px] items-center justify-center rounded-[6px] border backdrop-blur-md transition-all hover:scale-105 active:scale-95';
const FILTER = 'h-8 cursor-pointer border-2 border-gray-300 bg-white px-2 text-[11px] font-bold text-gray-800 outline-none hover:border-[#3e8914]/50 focus:border-[#3e8914]';

const PAYMENT_META: Record<PaymentStatus, { label: string; className: string }> = {
  PAID: { label: 'Paid online', className: 'border-[#a5d6a7] bg-[#e8f5e9] text-[#23714a]' },
  TO_COLLECT: { label: 'Pay after service', className: 'border-[#bfdbfe] bg-[#eff6ff] text-[#1d4ed8]' },
  PENDING: { label: 'Payment not completed', className: 'border-[#ffe082] bg-[#fff8e1] text-[#b78103]' },
  FAILED: { label: 'Payment failed', className: 'border-[#fca5a5] bg-[#fee2e2] text-[#dc2626]' },
};

const digits = (phone: string) => phone.replace(/\D/g, '').slice(-10);

function StatCard({ title, value, icon: Icon, tint, num, active, onClick }: {
  title: string; value?: number; icon: LucideIcon; tint: string; num: string; active: boolean; onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className="tint-card flex items-center gap-2 overflow-hidden rounded-[10px] border px-2.5 py-2 text-left transition-all hover:-translate-y-px"
      style={{
        ...tintVars(tint, num),
        background: `linear-gradient(135deg, #ffffff 0%, #ffffff 42%, ${tint} 100%)`,
        borderColor: active ? num : tint,
        boxShadow: active ? `0 0 0 1px ${num}, 0 6px 14px -8px ${num}` : 'rgba(0,0,0,0.02) 0px 1px 3px 0px, rgba(27,31,35,0.15) 0px 0px 0px 1px',
      }}
    >
      <span className="grid h-[28px] w-[28px] shrink-0 place-items-center rounded-full bg-white/80 shadow-xs ring-1 ring-slate-200" style={{ color: num }}>
        <Icon className="h-3.5 w-3.5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[10px] font-semibold uppercase text-slate-900">{title}</span>
        <span className="tint-num text-[18px] font-semibold leading-none tracking-[-0.04em]" style={{ color: num }}>
          {value !== undefined ? value.toLocaleString('en-IN') : '—'}
        </span>
      </span>
    </button>
  );
}

export default function HiGlowBookAppointmentPage() {
  const router = useRouter();
  const [text, setText] = useState('');
  const q = useDebouncedValue(text.trim(), 350);
  const [payment, setPayment] = useState<PaymentStatus | ''>('');
  const [status, setStatus] = useState<RegistrationStatus | ''>('');
  const [page, setPage] = useState(1);

  const filters = { ...BASE, q: q || undefined };
  const { data: stats } = useRegistrationStats(filters);
  const { data: paid } = useRegistrationStats({ ...filters, paymentStatus: 'PAID' });
  const { data: toCollect } = useRegistrationStats({ ...filters, paymentStatus: 'TO_COLLECT' });
  const { data: notPaid } = useRegistrationStats({ ...filters, paymentStatus: 'PENDING' });
  const { data, isLoading, isFetching, isError } = useRegistrations({
    ...filters,
    paymentStatus: payment || undefined,
    status: status || undefined,
    page,
    limit: PAGE_SIZE,
  });
  const rows = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const start = (page - 1) * PAGE_SIZE;
  const pageNumbers = Array.from({ length: totalPages }, (_, i) => i + 1).filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 2);
  const showPayment = (next: PaymentStatus | '') => { setPayment(next); setPage(1); };
  const open = (r: Registration) => router.push(`/dashboard/registrations/${r._id}`);

  return (
    <PageShell
      title="HiGlow Book Appointment"
      description="Bookings from the HiGlow website's “Book an appointment” form — service, date & slot, address and payment. Open one to move the call along."
    >
      <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <StatCard title="All bookings" value={stats?.total} icon={CalendarCheck2} tint="#e2e8f0" num="#334155" active={!payment} onClick={() => showPayment('')} />
        <StatCard title="Paid online" value={paid?.total} icon={IndianRupee} tint="#bbf7d0" num="#15803d" active={payment === 'PAID'} onClick={() => showPayment('PAID')} />
        <StatCard title="Pay after service" value={toCollect?.total} icon={Wallet} tint="#bae6fd" num="#0369a1" active={payment === 'TO_COLLECT'} onClick={() => showPayment('TO_COLLECT')} />
        <StatCard title="Payment not completed" value={notPaid?.total} icon={CircleAlert} tint="#fed7aa" num="#c2410c" active={payment === 'PENDING'} onClick={() => showPayment('PENDING')} />
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden border border-[#e8e5df] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-[#233D4D] px-5 py-3">
          <div>
            <h2 className="flex items-center gap-2 text-[15px] font-bold text-white">
              <CalendarCheck2 className="h-4.5 w-4.5 text-[#88be1e]" /> Appointments
              {isFetching && <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-300" />}
            </h2>
            <p className="text-[11px] text-slate-200">{total.toLocaleString('en-IN')} booking{total === 1 ? '' : 's'}{q ? ` matching “${q}”` : ''}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select value={payment} onChange={(e) => showPayment(e.target.value as PaymentStatus | '')} className={FILTER} aria-label="Payment">
              <option value="">All payments</option>
              {(Object.keys(PAYMENT_META) as PaymentStatus[]).map((p) => <option key={p} value={p}>{PAYMENT_META[p].label}</option>)}
            </select>
            <select value={status} onChange={(e) => { setStatus(e.target.value as RegistrationStatus | ''); setPage(1); }} className={FILTER} aria-label="Call status">
              <option value="">All call statuses</option>
              {REGISTRATION_STATUSES.map((s) => (
                <option key={s} value={s}>{STATUS_META[s].label}{stats ? ` (${stats.byStatus[s] ?? 0})` : ''}</option>
              ))}
            </select>
            <div className="relative w-60">
              <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
              <input
                value={text}
                onChange={(e) => { setText(e.target.value.slice(0, 100)); setPage(1); }}
                placeholder="Name, mobile, Reg No, service..."
                className="h-8 w-full border-2 border-gray-300 bg-white pl-8 pr-7 text-[12px] text-gray-800 outline-none focus:border-[#88be1e]"
              />
              {text && (
                <button type="button" onClick={() => setText('')} aria-label="Clear search" className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-gray-400 hover:bg-gray-100">
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1150px] border-collapse text-left">
            <thead>
              <tr className="bg-[#233D4D] text-[10.5px] font-bold uppercase tracking-wider text-white">
                {['S.No', 'Booking', 'Customer', 'Service', 'Appointment', 'Address', 'Payment', 'Call Status'].map((h) => (
                  <th key={h} className="whitespace-nowrap px-[10px] py-[7px]">{h}</th>
                ))}
                <th className="px-[10px] py-[7px] text-right">Actions</th>
              </tr>
            </thead>
            <tbody className={`divide-y divide-gray-100 transition-opacity ${isFetching && !isLoading ? 'opacity-60' : ''}`}>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-[12px] text-[#6c7587]">
                    {isLoading ? 'Loading bookings...' : isError ? 'Could not load bookings — please refresh.' : q || payment || status ? 'No booking matches these filters.' : 'No bookings from the HiGlow website yet.'}
                  </td>
                </tr>
              ) : (
                rows.map((r, i) => {
                  const pay = r.payment ? PAYMENT_META[r.payment.status] : null;
                  const group = r.serviceGroup;
                  const wa = digits(r.phone);
                  return (
                    <tr key={r._id} onClick={() => open(r)} className="cursor-pointer align-top text-[11.5px] transition hover:bg-slate-50/80">
                      <td className="px-[10px] py-[8px] font-bold text-[#3e8914]">{start + i + 1}</td>
                      <td className="whitespace-nowrap px-[10px] py-[8px]">
                        <span className="block font-mono text-[11px] font-bold text-[#233D4D]">{r.registrationNo}</span>
                        <span className="block text-[10px] font-semibold text-gray-500">{formatDate(r.createdAt)}, <span className="text-blue-500">{formatTime(r.createdAt)}</span></span>
                      </td>
                      <td className="max-w-[170px] px-[10px] py-[8px]">
                        <span className="block truncate font-bold capitalize text-[#4B1426]" title={r.fullName}>{r.fullName}</span>
                        <span className="block font-semibold text-slate-700">{r.phone}</span>
                        {r.email && <span className="block truncate text-[10.5px] text-blue-600" title={r.email}>{r.email}</span>}
                      </td>
                      <td className="max-w-[190px] px-[10px] py-[8px]">
                        <span className="block font-semibold text-slate-800">{r.serviceName}</span>
                        {group && <span className="mt-0.5 inline-block rounded-[4px] border border-[#c58d64]/30 bg-[#c58d64]/10 px-1.5 py-px text-[10px] font-semibold text-[#8a5a3c]">{group}</span>}
                      </td>
                      <td className="whitespace-nowrap px-[10px] py-[8px]">
                        {r.preferredDate ? (
                          <>
                            <span className="flex items-center gap-1 font-bold text-[#233D4D]"><CalendarCheck2 className="h-3 w-3 text-[#3e8914]" />{formatDate(r.preferredDate)}</span>
                            {r.timeSlot && <span className="flex items-center gap-1 text-[10.5px] font-semibold text-blue-600"><Clock3 className="h-3 w-3" />{r.timeSlot}</span>}
                          </>
                        ) : '—'}
                      </td>
                      <td className="max-w-[220px] px-[10px] py-[8px] text-slate-600">
                        <span className="line-clamp-2" title={[r.address, r.city, r.pincode].filter(Boolean).join(', ')}>{[r.address, r.city, r.pincode].filter(Boolean).join(', ')}</span>
                      </td>
                      <td className="whitespace-nowrap px-[10px] py-[8px]">
                        {r.payment ? (
                          <>
                            <span className="block text-[12.5px] font-bold text-[#4B1426]">₹{r.payment.amount.toLocaleString('en-IN')}</span>
                            {pay && <span className={`mt-0.5 inline-block rounded-[4px] border px-1.5 py-px text-[10px] font-bold ${pay.className}`}>{pay.label}</span>}
                          </>
                        ) : '—'}
                      </td>
                      <td className="px-[10px] py-[8px]">
                        <span className={`whitespace-nowrap rounded-[4px] border px-1.5 py-px text-[10px] font-bold ${STATUS_META[r.status].badge}`}>{STATUS_META[r.status].label}</span>
                      </td>
                      <td className="px-[10px] py-[8px]">
                        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <a href={`tel:+91${wa}`} title="Call" className={`${ICON_BUTTON} border-green-400/30 bg-green-500/10 text-green-700 hover:bg-green-500/20`}>
                            <Phone className="h-[12px] w-[12px]" />
                          </a>
                          <a href={`https://wa.me/91${wa}`} target="_blank" rel="noopener noreferrer" title="WhatsApp" className={`${ICON_BUTTON} border-emerald-400/30 bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20`}>
                            <MessageCircle className="h-[12px] w-[12px]" />
                          </a>
                          <button type="button" title="Open booking" onClick={() => open(r)} className={`${ICON_BUTTON} border-blue-400/30 bg-blue-500/10 text-blue-600 hover:bg-blue-500/20`}>
                            <Eye className="h-[12px] w-[12px]" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {total > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e8e5df] bg-[#fafafa] px-[12px] py-[6px] text-[11px]">
            <span className="font-semibold text-[#2563eb]">
              Showing {start + 1}–{start + rows.length} of <strong className="font-bold text-[#1d4ed8]">{total.toLocaleString('en-IN')}</strong>
            </span>
            <div className="flex items-center gap-[4px]">
              <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="flex h-[22px] w-[22px] items-center justify-center rounded-[4px] border border-[#d8dce2] bg-white disabled:opacity-40" aria-label="Previous page">
                <ChevronLeft className="h-3 w-3" />
              </button>
              {pageNumbers.map((p, index) => (
                <span key={p} className="flex items-center gap-[4px]">
                  {index > 0 && p - pageNumbers[index - 1] > 1 && <span className="px-0.5 text-slate-400">…</span>}
                  <button
                    type="button"
                    onClick={() => setPage(p)}
                    className={`flex h-[22px] min-w-[22px] items-center justify-center rounded-[4px] border px-1.5 text-[11px] font-bold ${p === page ? 'border-[#233D4D] bg-[#233D4D] text-white' : 'border-[#d8dce2] bg-white text-[#334155] hover:bg-slate-50'}`}
                  >
                    {p}
                  </button>
                </span>
              ))}
              <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="flex h-[22px] w-[22px] items-center justify-center rounded-[4px] border border-[#d8dce2] bg-white disabled:opacity-40" aria-label="Next page">
                <ChevronRight className="h-3 w-3" />
              </button>
            </div>
          </div>
        )}
      </div>
    </PageShell>
  );
}
