'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { AlertTriangle, BadgeIndianRupee, CalendarClock, ClipboardList, Loader2, MapPin, Wrench, type LucideIcon } from 'lucide-react';
import { EmptyNote, INPUT, LABEL, SELECT, SELECT_ARROW } from '@/components/admin-kit/AdminKit';
import { useAllActiveCatalogServices } from '@/lib/hooks/useCatalogServices';
import { useConversionPreview, useConvertCall, useOpenSlots, type ConversionPreview, type RequestRow } from '@/lib/hooks/useCustomerWorkspace';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import { matchState, STATES } from '@/lib/registrations/constants';
import { SaveBar } from './FormBits';
import { SlotPicker, type Visit } from './SlotPicker';
import { indiaDay, visitText } from './requestText';

interface Props { row: RequestRow; thenAssign: boolean; onDone: (jobId: string) => void; onCancel: () => void }

/** Step 1 of 2 when Assign makes the job first. */
function Steps() {
  return (
    <ol className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[11.5px] font-bold">
      <li className="flex items-center gap-1.5 text-[#2f6b0f]">
        <span className="grid h-5 w-5 place-items-center rounded-full bg-[#3e8914] text-[10px] text-white shadow-[0_0_0_3px_rgba(62,137,20,0.18)]">1</span>
        Check the booking
      </li>
      <li aria-hidden className="h-0.5 flex-1 rounded-full bg-gradient-to-r from-[#3e8914] to-slate-200" />
      <li className="flex items-center gap-1.5 text-slate-400">
        <span className="grid h-5 w-5 place-items-center rounded-full border-2 border-slate-300 text-[10px]">2</span>
        Choose who goes
      </li>
    </ol>
  );
}

/** A titled card for one part of the booking. */
function Section({ icon: Icon, title, hint, children }: { icon: LucideIcon; title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.05)]">
      <header className="flex items-center gap-2 border-b border-slate-100 bg-[#f8faf6] px-3.5 py-2">
        <span className="grid h-6 w-6 place-items-center rounded-md bg-[#e3f1da] text-[#2f6b0f]"><Icon className="h-3.5 w-3.5" /></span>
        <h4 className="text-[12.5px] font-bold text-[#23471d]">{title}</h4>
        {hint && <span className="ml-auto text-[10.5px] font-semibold text-slate-500">{hint}</span>}
      </header>
      <div className="space-y-3 p-3.5">{children}</div>
    </section>
  );
}

function Warn({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11.5px] font-semibold text-[#b45309]">
      <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" />{children}
    </p>
  );
}

/** Turns a website or phone call into a job, filled in as far as the call says. */
export function ConvertForm(props: Props) {
  const first = useConversionPreview(props.row.id);
  if (first.isLoading) return <p className="flex items-center gap-2 py-8 text-sm text-gray-500"><Loader2 className="h-4 w-4 animate-spin" />Reading the call…</p>;
  if (!first.data) return <EmptyNote title="Could not read this call" text={apiErrorMessage(first.error, 'Check your connection and try again.')} />;
  return <Form {...props} known={first.data} />;
}

function Form({ row, thenAssign, onDone, onCancel, known }: Props & { known: ConversionPreview }) {
  const services = useAllActiveCatalogServices();
  const convert = useConvertCall();
  const [serviceId, setServiceId] = useState(known.suggestion?.serviceId ?? '');
  const [remember, setRemember] = useState(false);
  const [optionKey, setOptionKey] = useState('');
  const [hours, setHours] = useState(1);
  const [address, setAddress] = useState({ line1: known.address.line1 ?? '', city: known.address.city ?? '', state: matchState(known.address.state) || (known.address.state ?? ''), pinCode: known.address.pinCode ?? '' });
  const wished: Visit = { date: known.call.preferredDate ? indiaDay(known.call.preferredDate) : '', slot: known.call.timeSlot ?? '' };
  const [picked, setVisit] = useState<Visit>(wished.date >= indiaDay() ? wished : { date: '', slot: '' });
  // Which branch covers the address, and so whose times to offer, depends on the service.
  const { data: preview } = useConversionPreview(row.id, serviceId || undefined);
  const branch = address.pinCode === known.address.pinCode ? preview?.branch : undefined;

  const times = { branchId: branch?._id, serviceId: serviceId || undefined, pincode: address.pinCode, registrationId: row.id };
  const { data: open } = useOpenSlots({ ...times, date: picked.date });
  // The wish of the customer, or a time picked before the service or pincode changed, may not be on offer.
  const offered = !open || open.slots.some((s) => s.label === picked.slot && (s.available || (s.reason === 'FULL' && picked.date === wished.date && picked.slot === wished.slot)));
  const visit: Visit = offered ? picked : { ...picked, slot: '' };

  const list = useMemo(() => [...(services.data ?? [])].sort((a, b) => a.name.localeCompare(b.name)), [services.data]);
  const service = list.find((s) => s._id === serviceId);
  const options = service?.pricing?.options ?? [];
  const hourly = service?.pricing?.mode === 'HOURLY';
  const missing = !serviceId ? 'Choose the service.'
    : options.length > 0 && !optionKey ? 'Choose the size or type.'
    : address.line1.trim().length < 3 || address.city.trim().length < 2 || address.state.trim().length < 2 || !/^\d{6}$/.test(address.pinCode) ? 'Fill in the full address with a 6-digit pincode.'
    : visit.date && !visit.slot ? 'Choose a time, or clear the day.' : null;

  const submit = () => {
    if (missing) return;
    convert.mutate({
      row,
      input: {
        serviceId, address: { line1: address.line1.trim(), city: address.city.trim(), state: address.state.trim(), pinCode: address.pinCode },
        ...(visit.date && visit.slot ? { scheduledDate: visit.date, scheduledSlot: visit.slot } : {}),
        ...(remember ? { rememberService: true } : {}), ...(optionKey ? { optionKey } : {}), ...(hourly ? { hours } : {}),
      },
    }, { onSuccess: ({ job, message }) => { toast.success(message); onDone(job._id); } });
  };

  const text = (key: keyof typeof address, label: string, className = '') => (
    <div className={className}>
      <label className={LABEL} htmlFor={`job-${key}`}>{label}</label>
      <input id={`job-${key}`} className={INPUT} value={address[key]} maxLength={key === 'pinCode' ? 6 : 300} inputMode={key === 'pinCode' ? 'numeric' : undefined}
        onChange={(e) => setAddress({ ...address, [key]: key === 'pinCode' ? e.target.value.replace(/\D/g, '') : e.target.value })} />
    </div>
  );

  const paid = known.call.payment?.status === 'PAID';
  return (
    <div className="space-y-4">
      {thenAssign && <Steps />}

      {/* What the customer asked for */}
      <div className="overflow-hidden rounded-lg border border-emerald-200 bg-gradient-to-br from-[#f0fdf4] via-white to-white">
        <div className="flex items-center gap-2 border-b border-emerald-100 bg-[#e6f4e1] px-3.5 py-2">
          <ClipboardList className="h-4 w-4 text-[#2f6b0f]" />
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#23471d]">The customer asked for</p>
          {paid && (
            <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-[#23714a] px-2 py-0.5 text-[10.5px] font-bold text-white">
              <BadgeIndianRupee className="h-3 w-3" /> Paid online{known.call.payment?.amount ? ` ₹${known.call.payment.amount.toLocaleString('en-IN')}` : ''}
            </span>
          )}
        </div>
        <div className="space-y-2 px-3.5 py-3">
          <p className="text-[14.5px] font-bold text-[#1e3a5f]">{known.call.serviceName}</p>
          {known.call.issues?.length ? (
            <div className="flex flex-wrap gap-1">
              {known.call.issues.map((issue) => (
                <span key={issue} className="rounded-full border border-emerald-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-[#2f6b0f]">{issue}</span>
              ))}
            </div>
          ) : null}
          {known.call.issueDescription && (
            <p className="rounded-md border-l-[3px] border-[#88be1e] bg-white px-2.5 py-1.5 text-[12px] italic text-slate-600">“{known.call.issueDescription}”</p>
          )}
          {row.scheduled.date && (
            <p className="flex items-center gap-1.5 text-[12px] font-semibold text-slate-700">
              <CalendarClock className="h-3.5 w-3.5 text-[#DE802B]" /> Wanted time: <span className="text-[#1e3a5f]">{visitText(row)}</span>
            </p>
          )}
        </div>
      </div>

      <Section icon={Wrench} title="Service" hint={service ? undefined : 'Choose what the technician does'}>
        <label className={LABEL} htmlFor="job-service">Service</label>
        <select id="job-service" className={SELECT} style={{ backgroundImage: SELECT_ARROW }} value={serviceId} disabled={services.isLoading} onChange={(e) => { setServiceId(e.target.value); setOptionKey(''); }}>
          <option value="">{services.isLoading ? 'Loading services…' : 'Choose a service…'}</option>
          {list.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
        </select>
        {serviceId && serviceId !== known.suggestion?.serviceId && (
          <label className="flex items-center gap-2 text-xs font-semibold text-[#334155]"><input type="checkbox" className="h-4 w-4 accent-[#3e8914]" checked={remember} onChange={(e) => setRemember(e.target.checked)} />Always use this service for “{known.call.serviceName}”</label>
        )}
        {options.length > 0 && (
          <select aria-label="Size or type" className={SELECT} style={{ backgroundImage: SELECT_ARROW }} value={optionKey} onChange={(e) => setOptionKey(e.target.value)}>
            <option value="">Choose the size or type…</option>
            {options.map((o) => <option key={o.key} value={o.key}>{o.label} · ₹{o.price.toLocaleString('en-IN')}</option>)}
          </select>
        )}
        {hourly && (
          <div className="max-w-40"><label className={LABEL} htmlFor="job-hours">Hours</label><input id="job-hours" type="number" min={1} max={16} className={INPUT} value={hours} onChange={(e) => setHours(Math.min(16, Math.max(1, Math.round(Number(e.target.value)) || 1)))} /></div>
        )}
      </Section>

      <Section icon={MapPin} title="Visit address">
      <div className="grid gap-3 sm:grid-cols-2">
        {text('line1', 'Address', 'sm:col-span-2')}
        {text('pinCode', 'Pincode')}
        {text('city', 'City')}
        <div className="sm:col-span-2">
          <label className={LABEL} htmlFor="job-state">State</label>
          <select id="job-state" className={SELECT} style={{ backgroundImage: SELECT_ARROW }} value={address.state} onChange={(e) => setAddress({ ...address, state: e.target.value })}>
            <option value="">Choose…</option>
            {[...new Set([...(address.state ? [address.state] : []), ...STATES])].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>
      </Section>

      <Section icon={CalendarClock} title="Visit day & time" hint={visit.date ? undefined : 'Optional'}>
        <SlotPicker value={visit} onChange={setVisit} own={wished} {...times} />
        {!offered && picked.slot && <Warn>{picked.slot} is not free on this day. Agree another time with the customer.</Warn>}
        {visit.date
          ? <button type="button" className="text-xs font-bold text-blue-700 underline" onClick={() => setVisit({ date: '', slot: '' })}>Clear the day</button>
          : <p className="text-xs text-gray-500">Without a day, the time can be agreed later.</p>}
        {serviceId && preview && !preview.branch && <Warn>No branch covers this pincode for this service. You choose the branch in the next step.</Warn>}
      </Section>

      {missing && <Warn>{missing}</Warn>}
      <SaveBar label={thenAssign ? 'Next: choose who goes' : 'Make the job'} saving={convert.isPending} disabled={!!missing} error={convert.error} onSave={submit} onCancel={onCancel} />
    </div>
  );
}
