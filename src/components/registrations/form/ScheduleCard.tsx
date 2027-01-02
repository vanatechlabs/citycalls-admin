import { CalendarDays, Clock, ListChecks } from 'lucide-react';
import { useOpenSlots, type OpenSlot } from '@/lib/hooks/useCustomerWorkspace';
import { TIME_SLOTS } from '@/lib/registrations/constants';
import { todayISO } from '@/lib/registrations/format';
import { ChoiceTile } from '../shared/ChoiceTile';
import { Field } from '../shared/Field';
import { FormCard } from '../shared/FormCard';
import { FIELD_INPUT, FIELD_LABEL } from '../shared/styles';
import type { RegistrationFormState, UpdateField } from './formState';

// A click anywhere on a date / time box opens its picker (calendar, or hours /
// minutes / AM-PM), not only on the little icon at its end.
const openPicker = (e: React.MouseEvent<HTMLInputElement>) => {
  try {
    e.currentTarget.showPicker?.();
  } catch {
    // (older browsers: typing into the box still works)
  }
};

// "16:30" → "04:30 PM"
function twelveHour(time: string) {
  const [h, m] = time.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return '';
  return `${String(h % 12 || 12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

const WHY: Record<string, string> = { FULL: 'Full', STARTED: 'Already started', CUTOFF: 'Too late to book', BLOCKED: 'Closed by the office' };

export function ScheduleCard({ form, update, allowPastDate, service, saved }: {
  form: RegistrationFormState; update: UpdateField; allowPastDate?: boolean;
  service?: { name?: string; category?: string };
  /** The place this call already holds, so its own full slot stays selectable. */
  saved?: { date: string; slot?: string };
}) {
  // The same times the website offers (Masters → Time Slots); the old fixed list only when they can't be read.
  const open = useOpenSlots({ date: form.preferredDate, pincode: form.pincode, serviceName: service?.name, serviceCategory: service?.category });
  const past = !!form.preferredDate && form.preferredDate < todayISO();
  const offered: OpenSlot[] = open.isError || past ? TIME_SLOTS.map((label) => ({ label, available: true })) : open.data?.slots ?? [];
  const slots = form.timeSlot && !offered.some((s) => s.label === form.timeSlot) && saved?.slot === form.timeSlot ? [{ label: form.timeSlot, available: true }, ...offered] : offered;
  return (
    <FormCard icon={CalendarDays} title="Choose Date & Time" hint="Convenient date and time slot for our expert to visit.">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Field label="Select Date" required>
          <input
            required
            type="date"
            min={allowPastDate ? undefined : todayISO()}
            value={form.preferredDate}
            onChange={(e) => update('preferredDate', e.target.value)}
            onClick={openPicker}
            className={`${FIELD_INPUT} cursor-pointer`}
          />
        </Field>
        <div className="md:col-span-2">
          <div className="mb-1 flex items-center justify-between">
            <label className={`${FIELD_LABEL} mb-0`}>Select Time Slot <span className="text-red-500">*</span></label>
            <button
              type="button"
              onClick={() => update('isCustomTime', !form.isCustomTime)}
              className="flex items-center gap-1 rounded-full border border-blue-300 bg-blue-50 px-2.5 py-1 text-[10.5px] font-bold text-blue-700 transition-colors hover:bg-blue-100"
            >
              {form.isCustomTime ? <><ListChecks className="h-3 w-3" /> Use time slots</> : <><Clock className="h-3 w-3" /> Select custom time (AM / PM)</>}
            </button>
          </div>
          {form.isCustomTime ? (
            <div className="space-y-1.5">
              <div className="relative">
                <Clock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-blue-600" />
                <input required type="time" value={form.customTime} onChange={(e) => update('customTime', e.target.value)} onClick={openPicker} aria-label="Custom visit time" className={`${FIELD_INPUT} cursor-pointer pl-9`} />
              </div>
              <p className="text-[11px] font-semibold text-slate-500">
                {form.customTime
                  ? <>Visit at <b className="text-[#2f6b0f]">{twelveHour(form.customTime)}</b> — click the box to change it.</>
                  : 'Select custom time here — click the box, then pick the hour, minutes and AM / PM.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
              {slots.map(({ label, available, reason }) => {
                const free = available || (saved?.date === form.preferredDate && saved.slot === label);
                return free
                  ? <ChoiceTile key={label} selected={form.timeSlot === label} onClick={() => update('timeSlot', label)}>{label}</ChoiceTile>
                  : <span key={label} className="border-2 border-gray-200 bg-gray-100 px-2 py-1 text-center text-[11px] font-bold text-gray-400">{label}<span className="block text-[10px] font-semibold">{WHY[reason ?? ''] ?? 'Not free'}</span></span>;
              })}
              {/* Any other time: opens the AM / PM time picker */}
              <button
                type="button"
                onClick={() => update('isCustomTime', true)}
                className="flex flex-col items-center justify-center border-2 border-dashed border-blue-300 bg-blue-50/60 px-2 py-1 text-center text-[11px] font-bold text-blue-700 transition-colors hover:border-blue-500 hover:bg-blue-50"
              >
                <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> Custom time</span>
                <span className="text-[10px] font-semibold text-blue-500">Pick any time · AM / PM</span>
              </button>
              {!slots.length && <p className="col-span-full text-xs font-semibold text-amber-700">{!form.preferredDate ? 'Choose a date first.' : open.isLoading ? 'Looking up free times…' : 'No free times on this day. Choose another day or a custom time.'}</p>}
            </div>
          )}
        </div>
      </div>
    </FormCard>
  );
}
