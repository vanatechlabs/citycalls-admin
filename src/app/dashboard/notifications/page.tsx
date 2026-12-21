'use client';

import { useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  Bell, CalendarClock, Check, CheckCircle2, ChevronDown, ChevronUp, Clock, Copy, ExternalLink, ImagePlus, Inbox, KeyRound, Megaphone,
  PartyPopper, Plus, Repeat, Send, ShieldCheck, Smartphone, Sparkles, Trash2, Truck, Upload, Users, XCircle,
} from 'lucide-react';
import {
  ActionButton, AdminPage, EmptyNote, FilterChips, INPUT, LABEL, Pagination, Panel, Pill, SELECT, StatBox, TableState, THEAD_ROW, Th, timeAgo,
  type PillTone,
} from '@/components/admin-kit/AdminKit';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import { resolveFileUrl, useUploadFile } from '@/lib/hooks/useFiles';
import { newDraftId } from '@/lib/draftId';
import { useMe } from '@/lib/hooks/useAuth';
import { useMarkNotificationRead, useNotifications, useUnreadCount } from '@/lib/hooks/useNotifications';
import {
  useCancelPushCampaign, useCreatePushCampaign, useFestivalAutopilot, useFirebaseKey, usePushCampaigns, usePushStatus, useRemoveFirebaseKey,
  useSaveFirebaseKey, useUpdateFestivalAutopilot,
  type FestivalAutopilotUpdate, type FestivalCard, type FestivalDay, type FestivalDayState, type FirebaseKeyStatus, type PushAudience,
  type PushCampaign, type PushCampaignStatus,
} from '@/lib/hooks/usePushCampaigns';

// Admin → Notifications. "Send to apps" writes push messages for the
// customer app, the field/vendor app, or both: now, at a set time, or every
// day until a date, with an image. The festival autopilot sends a daily push
// through every festival window on its own. "My alerts" is this admin's own
// staff alerts (the header bell).

const TITLE_MAX = 80;
const BODY_MAX = 300;
const MAX_EXTRA_MESSAGES = 6;
const MAX_REPEAT_DAYS = 60;
const FIREBASE_CONSOLE = 'https://console.firebase.google.com/project/citycalls/settings/serviceaccounts/adminsdk';

const AUDIENCES: { value: PushAudience; label: string; hint: string; icon: typeof Users }[] = [
  { value: 'CUSTOMER', label: 'Customer app', hint: 'Everyone using the CityCalls app', icon: Users },
  { value: 'VENDOR', label: 'Field & vendor app', hint: 'Technicians and partner staff', icon: Truck },
  { value: 'ALL', label: 'Both apps', hint: 'Customers and the field team', icon: Megaphone },
];
const AUDIENCE_LABEL: Record<PushAudience, string> = { CUSTOMER: 'Customer app', VENDOR: 'Field & vendor app', ALL: 'Both apps' };
const STATUS_TONE: Record<PushCampaignStatus, PillTone> = {
  SCHEDULED: 'blue', SENDING: 'amber', SENT: 'green', FAILED: 'red', CANCELLED: 'gray',
};

interface Pick {
  label: string;
  tag: string;
  audience: PushAudience;
  title: string;
  body: string;
}

const READY_MESSAGES: Pick[] = [
  { label: 'Weekend offer', tag: 'Offer', audience: 'CUSTOMER', title: 'Weekend special on home services', body: 'Book this weekend and get priority slots with verified CityCalls experts. Limited slots!' },
  { label: 'AC service reminder', tag: 'Reminder', audience: 'CUSTOMER', title: 'Is your AC ready for the season?', body: 'A quick service keeps it cool and saves power. Book an AC check-up today.' },
  { label: 'Deep cleaning', tag: 'Offer', audience: 'CUSTOMER', title: 'A spotless home, without the effort ✨', body: 'Book a full home deep clean with trained CityCalls experts. Pay after the job is done.' },
  { label: 'Salon at home', tag: 'HiGlow', audience: 'CUSTOMER', title: 'Salon at home, on your time 💇‍♀️', body: 'Haircut, facial, waxing and more by verified HiGlow experts. Book a slot that suits you.' },
  { label: 'New service launched', tag: 'Launch', audience: 'CUSTOMER', title: 'New on CityCalls', body: 'We just added a new service near you. Open the app to take a look.' },
  { label: 'Festive greeting', tag: 'Festival', audience: 'ALL', title: 'Festive wishes from CityCalls ✨', body: 'Wishing you joy and light. Get your home festival-ready with CityCalls experts.' },
  { label: 'More jobs today', tag: 'Field', audience: 'VENDOR', title: 'More jobs near you today', body: 'Demand is high in your area. Stay online and accept jobs quickly to earn more.' },
  { label: 'Update your app', tag: 'Field', audience: 'VENDOR', title: 'Please update the CityCalls Field app', body: 'A new version is out with faster job steps. Update from the link your manager shared.' },
  { label: 'Safety reminder', tag: 'Field', audience: 'VENDOR', title: 'Safety first on every job', body: 'Wear your ID, switch off power before repairs, and take before/after photos on every job.' },
];

// Daytime only, so nobody gets a festival push at night.
const SEND_TIMES = Array.from({ length: 29 }, (_, i) => {
  const minutes = 7 * 60 + i * 30;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
});

/** Today in India, YYYY-MM-DD. */
const indiaToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
const fmtDay = (date: string, withYear = false) =>
  new Date(`${date}T12:00:00+05:30`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', ...(withYear ? { year: 'numeric' } : {}), timeZone: 'Asia/Kolkata' });
const fmtShortDay = (date: string) => new Date(`${date}T12:00:00+05:30`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
const fmtTime = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};
const fmtWhen = (iso?: string) => (iso ? new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—');

// ── Phone preview ────────────────────────────────────────────────────────────
function PhonePreview({ title, body, imageUrl, audience }: { title: string; body: string; imageUrl?: string; audience: PushAudience }) {
  const app = audience === 'VENDOR' ? 'CityCalls Field' : 'CityCalls';
  return (
    <div className="mx-auto w-full max-w-75 rounded-[34px] border-[6px] border-[#1f2937] bg-linear-to-b from-[#334155] via-[#1e293b] to-[#0f172a] p-3 shadow-xl">
      <div className="mb-3 flex items-center justify-between px-2 text-[10px] font-semibold text-white/70">
        <span>9:41</span><span className="h-4 w-16 rounded-full bg-black/60" /><span>5G ▮▮▮</span>
      </div>
      <div className="overflow-hidden rounded-2xl bg-white/95 shadow-lg">
        <div className="flex items-center gap-2 px-3 pt-2.5 text-[10px] font-semibold text-slate-500">
          <span className="flex h-4 w-4 items-center justify-center rounded bg-[#3e8914] text-[8px] font-black text-white">C</span>
          {app} · now
        </div>
        <div className="px-3 pt-1 pb-2.5">
          <p className="line-clamp-2 text-[13px] font-bold text-slate-900">{title || 'Your title shows here'}</p>
          <p className="mt-0.5 line-clamp-4 text-[12px] leading-snug text-slate-600">{body || 'Write a short, friendly message. People read the first line most.'}</p>
        </div>
        {imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl} alt="" className="h-36 w-full object-cover" />
        )}
      </div>
      <p className="mt-3 text-center text-[10px] font-medium text-white/50">Preview: exact look depends on the phone</p>
    </div>
  );
}

// ── Phone pop-ups (Firebase key) ────────────────────────────────────────────
function keyOrigin(k: FirebaseKeyStatus): string {
  if (k.source === 'ADMIN') {
    const when = k.uploaded?.savedAt ? new Date(k.uploaded.savedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
    return `uploaded here${k.uploaded?.savedBy ? ` by ${k.uploaded.savedBy}` : ''}${when ? ` on ${when}` : ''}`;
  }
  if (k.source === 'FILE') return `key file in backend/secrets${k.serverKey.file ? ` (${k.serverKey.file})` : ''}`;
  return 'server settings';
}

function whyOff(k: FirebaseKeyStatus): string {
  if (k.readError) return k.readError;
  switch (k.envKey) {
    case 'TURNED_OFF': return 'The server has a key, but FIREBASE_ENABLED=false switches it off. Upload the key here to turn pop-ups on anyway.';
    case 'BAD_JSON': return 'The key on the server can’t be read. Upload the key file here instead.';
    case 'WRONG_PROJECT': return `The key on the server is from another Firebase project. The apps use “${k.expectedProjectId}”.`;
    default: return 'The server has no Firebase key yet, so messages only land in each app’s notification list.';
  }
}

function FirebasePanel() {
  const key = useFirebaseKey();
  const save = useSaveFirebaseKey();
  const remove = useRemoveFirebaseKey();
  const { data: me } = useMe();
  const isSuper = me?.role === 'SUPER_ADMIN';
  const fileRef = useRef<HTMLInputElement>(null);
  const k = key.data;
  if (!k) return null;

  const upload = async (file: File | undefined) => {
    if (fileRef.current) fileRef.current.value = '';
    if (!file) return;
    if (file.size > 20_000) { toast.error('This file is too big to be a Firebase key. Pick the .json from “Generate new private key”.'); return; }
    try {
      const status = await save.mutateAsync(await file.text());
      toast.success(status.ready ? 'Firebase key saved. Phone pop-ups are on.' : 'Key saved.');
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not save this key.'), { duration: 9000 });
    }
  };
  const doRemove = async () => {
    if (!window.confirm('Remove the uploaded Firebase key? Phones stop getting pop-ups (in-app messages keep working).')) return;
    try {
      await remove.mutateAsync();
      toast.success('Firebase key removed.');
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not remove the key.'));
    }
  };
  const fileInput = <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={(e) => void upload(e.target.files?.[0])} />;

  if (k.ready) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 border-2 border-[#a5d6a7] bg-[#f1f8e9] px-4 py-3">
        <p className="flex items-center gap-2 text-[13px] text-[#23714a]">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span><strong>Phone pop-ups are on.</strong> Firebase key: {keyOrigin(k)}.</span>
        </p>
        {isSuper && k.source === 'ADMIN' && (
          <div className="flex gap-2">
            <ActionButton size="sm" tone="outline" icon={<Upload className="h-3.5 w-3.5" />} loading={save.isPending} onClick={() => fileRef.current?.click()}>Replace key</ActionButton>
            <ActionButton size="sm" tone="ghostRed" loading={remove.isPending} onClick={() => void doRemove()}>Remove</ActionButton>
          </div>
        )}
        {fileInput}
      </div>
    );
  }

  return (
    <Panel title="Turn on phone pop-ups" icon={<KeyRound className="h-5 w-5" />} tone="orange">
      <p className="mb-4 text-[13px] text-gray-600">{whyOff(k)}</p>
      <ol className="mb-4 grid gap-2 md:grid-cols-3">
        {[
          <>Open <a href={FIREBASE_CONSOLE} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-bold text-[#1d4ed8] underline">Firebase → Service accounts <ExternalLink className="h-3 w-3" /></a> for the project <strong>{k.expectedProjectId}</strong>.</>,
          <>Click <strong>Generate new private key</strong>. A .json file downloads. (Not google-services.json; that one is for the apps.)</>,
          <>Upload that file here. Google checks it, it is stored encrypted, and pop-ups turn on at once. No .env or restart.</>,
        ].map((step, i) => (
          <li key={i} className="flex gap-2.5 border-2 border-gray-100 bg-gray-50 p-3 text-[12px] text-gray-600">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#DE802B] text-[11px] font-black text-white">{i + 1}</span>
            <span>{step}</span>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center gap-3">
        {isSuper ? (
          <ActionButton tone="orange" icon={<Upload className="h-4 w-4" />} loading={save.isPending} onClick={() => fileRef.current?.click()}>Upload key file</ActionButton>
        ) : (
          <Pill tone="amber">Only a Super Admin can upload the key</Pill>
        )}
        <span className="text-[11px] text-gray-500">Or put the file in <code className="bg-gray-100 px-1">backend/secrets/</code> on the server and restart it.</span>
      </div>
      {fileInput}
    </Panel>
  );
}

// ── Composer ─────────────────────────────────────────────────────────────────
type Seed = Pick & { repeatUntil?: string };

function Composer({ seed }: { seed: Seed | null }) {
  const status = usePushStatus();
  const create = useCreatePushCampaign();
  const [draftId, setDraftId] = useState(newDraftId);
  const upload = useUploadFile('PUSH_CAMPAIGN', draftId, { skipGlobalToast: true });
  const fileRef = useRef<HTMLInputElement>(null);
  const [today] = useState(indiaToday);

  const [audience, setAudience] = useState<PushAudience>('CUSTOMER');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [mode, setMode] = useState<'now' | 'later'>('now');
  const [when, setWhen] = useState('');
  const [repeat, setRepeat] = useState<'once' | 'daily'>('once');
  const [repeatUntil, setRepeatUntil] = useState('');
  const [dailyTime, setDailyTime] = useState('09:00');
  const [extra, setExtra] = useState<{ title: string; body: string }[]>([]);
  const [lastSeed, setLastSeed] = useState<Seed | null>(null);

  // A ready message or a festival day fills the form (once per pick).
  if (seed && seed !== lastSeed) {
    setLastSeed(seed);
    setAudience(seed.audience);
    setTitle(seed.title);
    setBody(seed.body);
    setMode('now');
    setWhen('');
    setRepeat(seed.repeatUntil ? 'daily' : 'once');
    setRepeatUntil(seed.repeatUntil ?? '');
    setExtra([]);
  }

  const reach = status.data
    ? audience === 'CUSTOMER' ? status.data.customerApp
      : audience === 'VENDOR' ? status.data.vendorApp
        : { people: status.data.customerApp.people + status.data.vendorApp.people, devices: status.data.customerApp.devices + status.data.vendorApp.devices }
    : null;

  const firstDay = mode === 'later' && when ? when.slice(0, 10) : today;
  const sendDays = repeat === 'daily' && repeatUntil ? daysBetween(firstDay, repeatUntil) + 1 : 0;

  const pickImage = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast.error('Pick an image file (JPG or PNG).'); return; }
    if (file.size > 1024 * 1024) { toast.error('Keep the image under 1 MB; phones skip bigger ones.'); return; }
    try {
      const saved = await upload.upload(file, 'MARKETING_MEDIA');
      const url = resolveFileUrl(saved);
      setImageUrl(url);
      if (!url.startsWith('https://')) toast.warning('Image saved, but phones only show https images. It will appear in the app list only.');
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not upload the image.'));
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const reset = () => {
    setTitle(''); setBody(''); setImageUrl(''); setMode('now'); setWhen('');
    setRepeat('once'); setRepeatUntil(''); setDailyTime('09:00'); setExtra([]);
    setDraftId(newDraftId());
  };

  const submit = async () => {
    if (!title.trim()) { toast.error('Add a title.'); return; }
    if (!body.trim()) { toast.error('Add a message.'); return; }
    let scheduledAt: string | null = null;
    if (mode === 'later') {
      const t = when ? new Date(when) : null;
      if (!t || Number.isNaN(t.getTime())) { toast.error('Pick the date and time to send.'); return; }
      if (t.getTime() < Date.now() + 60_000) { toast.error('Pick a time at least a minute from now.'); return; }
      scheduledAt = t.toISOString();
    }
    const daily = repeat === 'daily';
    if (daily) {
      if (!repeatUntil) { toast.error('Pick the last day to send.'); return; }
      if (sendDays < 1) { toast.error('The last day must be on or after the first send.'); return; }
      if (sendDays > MAX_REPEAT_DAYS + 1) { toast.error(`Repeat for at most ${MAX_REPEAT_DAYS} days.`); return; }
      if (extra.some((v) => !v.title.trim() || !v.body.trim())) { toast.error('Fill in or remove the empty extra message.'); return; }
    }
    const https = imageUrl.startsWith('https://');
    try {
      await create.mutateAsync({
        id: draftId, title: title.trim(), body: body.trim(), imageUrl: https ? imageUrl : undefined, audience, scheduledAt,
        ...(daily ? { repeat: 'DAILY' as const, repeatUntil, dailyTime, variants: extra.map((v) => ({ title: v.title.trim(), body: v.body.trim() })) } : {}),
      });
      const start = scheduledAt ? `from ${fmtWhen(scheduledAt)}` : 'starting now';
      toast.success(daily ? `Daily message saved: ${start}, then every day at ${fmtTime(dailyTime)} until ${fmtShortDay(repeatUntil)}.`
        : scheduledAt ? `Scheduled for ${fmtWhen(scheduledAt)}.` : `Sending to the ${AUDIENCE_LABEL[audience].toLowerCase()} now.`);
      reset();
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not send this message.'));
    }
  };

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <Panel title="Write a push message" icon={<Send className="h-5 w-5" />}>
        <label className={LABEL}>Send to</label>
        <div className="mb-4 grid gap-2 sm:grid-cols-3">
          {AUDIENCES.map((a) => {
            const on = audience === a.value;
            const r = status.data ? (a.value === 'CUSTOMER' ? status.data.customerApp : a.value === 'VENDOR' ? status.data.vendorApp : null) : null;
            return (
              <button
                key={a.value}
                type="button"
                onClick={() => setAudience(a.value)}
                className={`flex items-start gap-2.5 border-2 p-3 text-left transition-colors ${on ? 'border-[#3e8914] bg-[#f1f8e9]' : 'border-gray-200 bg-white hover:border-gray-300'}`}
              >
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center ${on ? 'bg-[#3e8914] text-white' : 'bg-gray-100 text-gray-500'}`}><a.icon className="h-4 w-4" /></span>
                <span className="min-w-0">
                  <span className="block text-sm font-bold text-[#233D4D]">{a.label}</span>
                  <span className="block text-[11px] text-gray-500">{a.hint}</span>
                  {r && <span className="mt-0.5 block text-[11px] font-semibold text-[#3e8914]">{r.devices} phones · {r.people} people</span>}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mb-4">
          <div className="flex items-end justify-between"><label className={LABEL}>Title</label><span className="mb-1 text-[11px] text-gray-400">{title.length}/{TITLE_MAX}</span></div>
          <input className={INPUT} value={title} maxLength={TITLE_MAX} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Diwali offer: 20% off on AC service" />
        </div>
        <div className="mb-4">
          <div className="flex items-end justify-between"><label className={LABEL}>Message</label><span className="mb-1 text-[11px] text-gray-400">{body.length}/{BODY_MAX}</span></div>
          <textarea className={`${INPUT} min-h-24 resize-y`} value={body} maxLength={BODY_MAX} onChange={(e) => setBody(e.target.value)} placeholder="Short and friendly. Say what to do next, like “Book now in the app.”" />
        </div>

        <label className={LABEL}>Image (optional)</label>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          {imageUrl ? (
            <div className="flex items-center gap-3 border-2 border-gray-200 p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imageUrl} alt="" className="h-14 w-24 object-cover" />
              <ActionButton tone="ghostRed" size="sm" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => setImageUrl('')}>Remove</ActionButton>
            </div>
          ) : (
            <ActionButton tone="outline" icon={<ImagePlus className="h-4 w-4" />} loading={upload.isPending} onClick={() => fileRef.current?.click()}>Upload image</ActionButton>
          )}
          <span className="text-[11px] text-gray-500">Wide picture (2:1), under 1 MB. Shown when the notification is opened.</span>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => void pickImage(e.target.files?.[0])} />
        </div>

        <div className="mb-4 grid gap-4 md:grid-cols-2">
          <div>
            <label className={LABEL}>When</label>
            <div className="flex flex-wrap items-center gap-2">
              <FilterChips value={mode} onChange={setMode} options={[{ value: 'now', label: 'Send now' }, { value: 'later', label: 'Schedule' }]} />
              {mode === 'later' && <input type="datetime-local" className={`${INPUT} w-auto`} value={when} onChange={(e) => setWhen(e.target.value)} />}
            </div>
          </div>
          <div>
            <label className={LABEL}>Repeat</label>
            <FilterChips value={repeat} onChange={setRepeat} options={[{ value: 'once', label: 'Just once' }, { value: 'daily', label: 'Every day until…' }]} />
          </div>
        </div>

        {repeat === 'daily' && (
          <div className="mb-5 border-2 border-[#bfdbfe] bg-[#eff6ff] p-4">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className={LABEL}>Last day</label>
                <input type="date" className={`${INPUT} w-auto`} min={firstDay} value={repeatUntil} onChange={(e) => setRepeatUntil(e.target.value)} />
              </div>
              <div>
                <label className={LABEL}>Time each day</label>
                <select className={`${SELECT} w-32`} value={dailyTime} onChange={(e) => setDailyTime(e.target.value)}>
                  {SEND_TIMES.map((t) => <option key={t} value={t}>{fmtTime(t)}</option>)}
                </select>
              </div>
              <p className="pb-2 text-[12px] text-[#1d4ed8]">
                <Repeat className="mr-1 inline h-3.5 w-3.5" />
                {sendDays > 0
                  ? <>First message {mode === 'later' && when ? fmtWhen(new Date(when).toISOString()) : 'now'}, then daily at {fmtTime(dailyTime)} till {fmtShortDay(repeatUntil)}: <strong>{sendDays} {sendDays === 1 ? 'message' : 'messages'}</strong>.</>
                  : 'Pick the last day.'}
              </p>
            </div>

            <div className="mt-4">
              <p className="text-[12px] font-bold text-[#233D4D]">Different message on other days (optional)</p>
              <p className="mb-2 text-[11px] text-gray-500">Day 1 sends the message above, day 2 the first one below, and so on. They take turns, so nobody gets the same text every day.</p>
              {extra.map((v, i) => (
                <div key={i} className="mb-2 grid gap-2 border-2 border-white bg-white p-2 md:grid-cols-[180px_minmax(0,1fr)_auto]">
                  <input className={INPUT} value={v.title} maxLength={TITLE_MAX} placeholder={`Day ${i + 2} title`} onChange={(e) => setExtra(extra.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} />
                  <input className={INPUT} value={v.body} maxLength={BODY_MAX} placeholder={`Day ${i + 2} message`} onChange={(e) => setExtra(extra.map((x, j) => (j === i ? { ...x, body: e.target.value } : x)))} />
                  <ActionButton tone="ghostRed" size="sm" className="self-center" onClick={() => setExtra(extra.filter((_, j) => j !== i))}>Remove</ActionButton>
                </div>
              ))}
              {extra.length < MAX_EXTRA_MESSAGES && (
                <ActionButton size="sm" tone="outline" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => setExtra([...extra, { title: '', body: '' }])}>Add a message for another day</ActionButton>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-gray-100 pt-4">
          <p className="text-[12px] text-gray-500">
            {reach ? <>Reaches about <strong className="text-[#233D4D]">{reach.devices} phones</strong> ({reach.people} people get it in their app list).</> : 'Counting phones…'}
          </p>
          <div className="flex gap-2">
            <ActionButton tone="outline" onClick={reset} disabled={create.isPending}>Clear</ActionButton>
            <ActionButton tone="green" loading={create.isPending} icon={repeat === 'daily' ? <Repeat className="h-4 w-4" /> : mode === 'later' ? <CalendarClock className="h-4 w-4" /> : <Send className="h-4 w-4" />} onClick={() => void submit()}>
              {repeat === 'daily' ? 'Start daily message' : mode === 'later' ? 'Schedule message' : 'Send now'}
            </ActionButton>
          </div>
        </div>
      </Panel>

      <div className="space-y-4">
        <PhonePreview title={title} body={body} imageUrl={imageUrl || undefined} audience={audience} />
      </div>
    </div>
  );
}

// ── Festival autopilot ───────────────────────────────────────────────────────
const DAY_STATE: Record<FestivalDayState, { tone: PillTone; label: string }> = {
  SCHEDULED: { tone: 'blue', label: 'Scheduled' },
  SENDING: { tone: 'amber', label: 'Sending' },
  SENT: { tone: 'green', label: 'Sent' },
  FAILED: { tone: 'red', label: 'Failed' },
  CANCELLED: { tone: 'gray', label: 'Cancelled' },
  PLANNED: { tone: 'blue', label: 'Planned' },
  NOT_SENT: { tone: 'gray', label: 'Not sent' },
  OFF: { tone: 'gray', label: 'Autopilot off' },
  SKIPPED: { tone: 'gray', label: 'Skipped' },
  OTHER_FESTIVAL: { tone: 'purple', label: 'Other festival' },
};
const PHASE_LABEL: Record<FestivalDay['phase'], string> = { BEFORE: 'Before', DAY: 'Festival day', AFTER: 'After' };

function festivalSummary(f: FestivalCard, today: string): string {
  if (f.skipped) return 'Switched off for this festival';
  const sent = f.days.filter((d) => d.state === 'SENT').length;
  const coming = f.days.filter((d) => d.state === 'SCHEDULED' || d.state === 'PLANNED').length;
  if (today < f.start) {
    const n = daysBetween(today, f.start);
    return `Starts ${n === 1 ? 'tomorrow' : `in ${n} days`} · ${coming} daily ${coming === 1 ? 'push' : 'pushes'}`;
  }
  return `Live now · ${sent} sent · ${coming} to go`;
}

function FestivalAutopilotPanel({ onUse }: { onUse: (p: Seed) => void }) {
  const q = useFestivalAutopilot();
  const update = useUpdateFestivalAutopilot();
  const cancel = useCancelPushCampaign();
  const [openId, setOpenId] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const data = q.data;

  const save = async (input: FestivalAutopilotUpdate, ok: string) => {
    try {
      await update.mutateAsync(input);
      toast.success(ok);
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not save the autopilot.'));
    }
  };
  const cancelDay = async (d: FestivalDay) => {
    try {
      for (const id of [d.campaignId, d.fieldCampaignId]) if (id) await cancel.mutateAsync(id);
      toast.success(`${fmtDay(d.date)} won’t be sent.`);
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not cancel that day.'));
    }
  };

  const settings = data?.settings;
  const festivals = data?.festivals ?? [];
  const shown = showAll ? festivals : festivals.slice(0, 6);
  const open = festivals.find((f) => f.id === openId) ?? null;

  return (
    <Panel
      title="Festival autopilot"
      icon={<PartyPopper className="h-5 w-5" />}
      tone="orange"
      actions={settings && (
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 text-[12px] font-bold text-gray-600">
            Send at
            <select className={`${SELECT} h-8 w-28 py-0 text-[12px]`} value={settings.sendTime} disabled={update.isPending}
              onChange={(e) => void save({ sendTime: e.target.value }, `Festival pushes now go out at ${fmtTime(e.target.value)}.`)}>
              {SEND_TIMES.map((t) => <option key={t} value={t}>{fmtTime(t)}</option>)}
            </select>
          </label>
          <label className="flex cursor-pointer items-center gap-1.5 text-[12px] font-bold text-gray-600">
            <input type="checkbox" className="h-4 w-4 accent-[#3e8914]" checked={settings.fieldGreeting} disabled={update.isPending}
              onChange={(e) => void save({ fieldGreeting: e.target.checked }, e.target.checked ? 'The field app gets a greeting on festival days.' : 'No festival greeting to the field app.')} />
            Greet field team too
          </label>
          <ActionButton size="sm" tone={settings.enabled ? 'green' : 'outline'} loading={update.isPending && update.variables?.enabled !== undefined}
            onClick={() => void save({ enabled: !settings.enabled }, settings.enabled ? 'Festival autopilot is off.' : 'Festival autopilot is on.')}>
            {settings.enabled ? 'On' : 'Off'}
          </ActionButton>
        </div>
      )}
    >
      <p className="mb-4 text-[13px] text-gray-600">
        Every festival sends <strong>one push a day</strong> to the customer app{settings ? ` at ${fmtTime(settings.sendTime)}` : ''}: a countdown before, a greeting on the day (to the field team too), and a follow-up after.
        It runs on its own from the festival calendar and your App Themes dates. Switch off any festival, or cancel a single day.
      </p>
      {q.isLoading ? <p className="text-sm text-gray-500">Loading festivals…</p>
        : q.isError ? <p className="text-sm text-[#dc2626]">Could not load the festival calendar.</p>
          : festivals.length === 0 ? <EmptyNote icon={<PartyPopper className="h-6 w-6" />} title="No festival in the next four months" text="Schedule one in Customer App → App Themes and it shows up here." />
            : (
              <>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {shown.map((f) => {
                    const live = data!.today >= f.start && data!.today <= f.end;
                    return (
                      <div key={f.id} className={`border-2 p-3 ${f.skipped || !settings?.enabled ? 'border-gray-200 bg-gray-50' : live ? 'border-[#DE802B] bg-[#fffbeb]' : 'border-[#fde68a] bg-white'}`}>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-[#233D4D]">{f.emoji} {f.name}</p>
                            <p className="text-[11px] text-gray-500">
                              {f.start === f.end ? fmtDay(f.start) : `${fmtShortDay(f.start)} – ${fmtShortDay(f.end)}`}
                              {f.mainDay && f.start !== f.end && <> · day: {fmtShortDay(f.mainDay)}</>}
                            </p>
                          </div>
                          {live && !f.skipped && <Pill tone="amber">Live</Pill>}
                        </div>
                        <p className="mt-1.5 text-[11px] font-semibold text-[#b45309]">{festivalSummary(f, data!.today)}</p>
                        <p className="mt-0.5 truncate text-[10px] text-gray-400">{f.source === 'THEME' ? `Dates from App Themes: ${f.themeName}` : 'Festival calendar'}</p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          <ActionButton size="sm" tone="outline" icon={openId === f.id ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                            onClick={() => setOpenId(openId === f.id ? null : f.id)}>Daily messages</ActionButton>
                          <ActionButton size="sm" tone={f.skipped ? 'green' : 'ghostRed'} loading={update.isPending && update.variables?.skip?.festivalId === f.id}
                            onClick={() => void save({ skip: { festivalId: f.id, skipped: !f.skipped } }, f.skipped ? `${f.name} pushes are back on.` : `${f.name} pushes are switched off.`)}>
                            {f.skipped ? 'Switch on' : 'Switch off'}
                          </ActionButton>
                        </div>
                      </div>
                    );
                  })}
                </div>
                {festivals.length > 6 && (
                  <button type="button" className="mt-3 text-[12px] font-bold text-[#DE802B] hover:underline" onClick={() => setShowAll(!showAll)}>
                    {showAll ? 'Show fewer' : `Show all ${festivals.length} festivals`}
                  </button>
                )}

                {open && (
                  <div className="mt-4 overflow-x-auto border-2 border-gray-200">
                    <table className="w-full text-sm">
                      <thead><tr className={THEAD_ROW}><Th>{open.emoji} {open.name}: day</Th><Th>Message</Th><Th>Status</Th><Th className="text-right">Actions</Th></tr></thead>
                      <tbody>
                        {open.days.map((d) => {
                          const s = DAY_STATE[d.state];
                          return (
                            <tr key={d.date} className={`border-b border-gray-100 align-top ${d.date === data!.today ? 'bg-[#fffbeb]' : ''}`}>
                              <td className="px-4 py-3 whitespace-nowrap">
                                <p className="font-bold text-[#233D4D]">{fmtDay(d.date)}</p>
                                <p className="text-[11px] text-gray-500">{PHASE_LABEL[d.phase]}{d.date === data!.today ? ' · today' : ''}</p>
                              </td>
                              <td className="max-w-105 px-4 py-3">
                                <p className="font-bold text-[#233D4D]">{d.customer.title}</p>
                                <p className="text-[12px] text-gray-500">{d.customer.body}</p>
                                {d.field && <p className="mt-1 text-[11px] text-[#6d28d9]"><Truck className="mr-1 inline h-3 w-3" />Field app: {d.field.title}</p>}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap">
                                <Pill tone={s.tone}>{d.state === 'OTHER_FESTIVAL' && d.otherFestival ? `${d.otherFestival} that day` : s.label}</Pill>
                                <p className="mt-1 text-[11px] text-gray-500">
                                  {d.state === 'SENT' && d.stats ? (d.pushSkipped ? `${d.stats.recipients} in-app (pop-ups off)` : `${d.stats.delivered} phones · ${d.stats.recipients} in-app`) : fmtWhen(d.at)}
                                </p>
                              </td>
                              <td className="px-4 py-3 text-right whitespace-nowrap">
                                <div className="inline-flex gap-1.5">
                                  <ActionButton size="sm" tone="outline" icon={<Copy className="h-3.5 w-3.5" />}
                                    onClick={() => onUse({ label: open.name, tag: 'Festival', audience: 'CUSTOMER', title: d.customer.title, body: d.customer.body })}>Edit &amp; send</ActionButton>
                                  {d.state === 'SCHEDULED' && (
                                    <ActionButton size="sm" tone="ghostRed" loading={cancel.isPending && (cancel.variables === d.campaignId || cancel.variables === d.fieldCampaignId)} onClick={() => void cancelDay(d)}>Skip day</ActionButton>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
    </Panel>
  );
}

// ── Ready messages ───────────────────────────────────────────────────────────
function ReadyMessages({ onPick }: { onPick: (p: Seed) => void }) {
  return (
    <Panel title="Ready messages" icon={<Sparkles className="h-5 w-5" />} tone="navy">
      <div className="flex flex-wrap gap-2">
        {READY_MESSAGES.map((p) => (
          <button key={p.label} type="button" onClick={() => onPick(p)} className="inline-flex items-center gap-1.5 border-2 border-gray-200 bg-white px-3 py-1.5 text-[12px] font-bold text-[#334155] hover:border-[#233D4D]">
            {p.label}
            <span className="rounded bg-gray-100 px-1.5 text-[10px] text-gray-500">{p.tag}</span>
          </button>
        ))}
      </div>
    </Panel>
  );
}

// ── History ──────────────────────────────────────────────────────────────────
type HistoryFilter = 'ALL' | PushCampaignStatus;

function History({ onReuse }: { onReuse: (c: PushCampaign) => void }) {
  const [filter, setFilter] = useState<HistoryFilter>('ALL');
  const [page, setPage] = useState(1);
  const list = usePushCampaigns(page, filter === 'ALL' ? undefined : filter);
  const cancel = useCancelPushCampaign();
  const items = list.data?.items ?? [];

  const doCancel = async (c: PushCampaign) => {
    try {
      await cancel.mutateAsync(c._id);
      toast.success(c.repeat === 'DAILY' ? 'Daily message stopped. Nothing more will be sent.' : 'Scheduled message cancelled.');
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not cancel it.'));
    }
  };

  return (
    <Panel bodyClassName="p-0">
      <div className="flex flex-wrap items-center justify-between gap-2 px-6 pt-5 pb-3">
        <h2 className="flex items-center gap-2 text-lg font-bold text-[#233D4D]"><Clock className="h-5 w-5" />Sent &amp; scheduled</h2>
        <FilterChips
          value={filter}
          onChange={(v) => { setFilter(v); setPage(1); }}
          options={[{ value: 'ALL', label: 'All' }, { value: 'SCHEDULED', label: 'Scheduled' }, { value: 'SENT', label: 'Sent' }, { value: 'FAILED', label: 'Failed' }, { value: 'CANCELLED', label: 'Cancelled' }]}
        />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className={THEAD_ROW}><Th>Message</Th><Th>Sent to</Th><Th>When</Th><Th>Reach</Th><Th>Status</Th><Th className="text-right">Actions</Th></tr></thead>
          <tbody>
            <TableState colSpan={6} loading={list.isLoading} error={list.isError} empty={!list.isLoading && items.length === 0} emptyText="No push messages yet. Write your first one above." />
            {items.map((c) => (
              <tr key={c._id} className="border-b border-gray-100 align-top hover:bg-gray-50/70">
                <td className="max-w-105 px-6 py-3">
                  <div className="flex gap-3">
                    {c.imageUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={c.imageUrl} alt="" className="h-12 w-20 shrink-0 object-cover" />
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-bold text-[#233D4D]">{c.title}</p>
                      <p className="line-clamp-2 text-[12px] text-gray-500">{c.body}</p>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {c.autoKey && <Pill tone="amber"><PartyPopper className="h-3 w-3" />Festival autopilot</Pill>}
                        {c.repeat === 'DAILY' && (
                          <Pill tone="blue"><Repeat className="h-3 w-3" />Daily · day {c.occurrence ?? 1}{c.repeatUntil ? ` · till ${new Date(c.repeatUntil).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })}` : ''}</Pill>
                        )}
                      </div>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-3 whitespace-nowrap"><Pill tone={c.audience === 'VENDOR' ? 'purple' : c.audience === 'ALL' ? 'navy' : 'blue'}>{AUDIENCE_LABEL[c.audience]}</Pill></td>
                <td className="px-6 py-3 text-[12px] whitespace-nowrap text-gray-600">
                  {c.status === 'SENT' ? <>Sent {fmtWhen(c.sentAt)}<br /><span className="text-gray-400">{timeAgo(c.sentAt)}</span></> : c.status === 'SCHEDULED' ? <>Goes out {fmtWhen(c.scheduledAt)}</> : fmtWhen(c.scheduledAt)}
                </td>
                <td className="px-6 py-3 text-[12px] whitespace-nowrap text-gray-600">
                  {c.status === 'SENT' ? (
                    c.pushSkipped ? (
                      <>
                        <span className="font-bold text-[#233D4D]">{c.stats.recipients}</span> in-app
                        <br /><span className="font-semibold text-[#b45309]">No pop-ups: Firebase key missing</span>
                      </>
                    ) : (
                      <>
                        <span className="font-bold text-[#23714a]">{c.stats.delivered}</span> phones
                        {c.stats.failed > 0 && <span className="text-[#dc2626]"> · {c.stats.failed} failed</span>}
                        <br /><span className="text-gray-400">{c.stats.recipients} in-app</span>
                      </>
                    )
                  ) : '—'}
                </td>
                <td className="px-6 py-3">
                  <Pill tone={STATUS_TONE[c.status]}>
                    {c.status === 'SENT' ? <CheckCircle2 className="h-3 w-3" /> : c.status === 'FAILED' ? <XCircle className="h-3 w-3" /> : null}
                    {c.status.charAt(0) + c.status.slice(1).toLowerCase()}
                  </Pill>
                  {c.lastError && <p className="mt-1 max-w-45 text-[11px] text-[#dc2626]">{c.lastError}</p>}
                </td>
                <td className="px-6 py-3 text-right whitespace-nowrap">
                  <div className="inline-flex gap-1.5">
                    <ActionButton size="sm" tone="outline" icon={<Copy className="h-3.5 w-3.5" />} onClick={() => onReuse(c)}>Use again</ActionButton>
                    {c.status === 'SCHEDULED' && (
                      <ActionButton size="sm" tone="ghostRed" loading={cancel.isPending && cancel.variables === c._id} onClick={() => void doCancel(c)}>
                        {c.repeat === 'DAILY' ? 'Stop daily' : c.autoKey ? 'Skip day' : 'Cancel'}
                      </ActionButton>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {list.data && <Pagination page={page} totalPages={list.data.totalPages} total={list.data.total} pageSize={15} onPage={setPage} />}
    </Panel>
  );
}

// ── My alerts (the header bell) ─────────────────────────────────────────────
function MyAlerts() {
  const { data, isLoading, isError } = useNotifications();
  const { data: unread } = useUnreadCount();
  const markRead = useMarkNotificationRead();
  const items = data ?? [];
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <StatBox label="Unread" value={unread ?? '—'} tone="orange" />
        <StatBox label="Recent alerts" value={items.length} />
      </div>
      <Panel title="My alerts" icon={<Bell className="h-5 w-5" />} bodyClassName="p-0">
        <div className="px-6 pt-5 pb-2 text-[12px] text-gray-500">Staff alerts for your account: SLA breaches, rejected jobs, escalations. Customer-side messages (OTP, estimates) never show here.</div>
        {isLoading ? <p className="px-6 py-8 text-sm text-gray-500">Loading…</p>
          : isError ? <p className="px-6 py-8 text-sm text-[#dc2626]">Could not load your alerts.</p>
            : items.length === 0 ? <EmptyNote icon={<Inbox className="h-6 w-6" />} title="All clear" text="New staff alerts will show here and in the bell at the top." />
              : (
                <ul className="divide-y divide-gray-100">
                  {items.map((n) => (
                    <li key={n._id} className={`flex items-start gap-3 px-6 py-3 ${!n.readAt ? 'bg-[#3e8914]/5' : ''}`}>
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#3e8914]/10 text-[#3e8914]"><Bell className="h-4 w-4" /></span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-[#233D4D]">{n.subject || n.triggerKey.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase())}</p>
                        <p className="text-[13px] text-gray-600">{n.body}</p>
                        <p className="mt-0.5 text-[11px] text-gray-400">{timeAgo(n.createdAt)}</p>
                      </div>
                      {!n.readAt && (
                        <ActionButton size="sm" tone="outline" icon={<Check className="h-3.5 w-3.5" />} loading={markRead.isPending && markRead.variables === n._id} onClick={() => markRead.mutate(n._id)}>Mark read</ActionButton>
                      )}
                    </li>
                  ))}
                </ul>
              )}
      </Panel>
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────
export default function NotificationsPage() {
  const [tab, setTab] = useState<'send' | 'mine'>('send');
  const [seed, setSeed] = useState<Seed | null>(null);
  const status = usePushStatus();

  const pick = (p: Seed) => {
    setSeed({ ...p });
    setTab('send');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <AdminPage
      title="Notifications"
      subtitle="Send push messages to the customer app, the field & vendor app, or both. Schedule them, repeat them daily, add an image, and let the festival autopilot handle every festival."
      actions={
        <div className="flex items-center gap-2">
          {status.data && (
            <Pill tone={status.data.firebaseReady ? 'green' : 'amber'}>
              <Smartphone className="h-3 w-3" />
              {status.data.firebaseReady ? 'Phone pop-ups on' : 'Pop-ups off (in-app only)'}
            </Pill>
          )}
          <FilterChips value={tab} onChange={setTab} options={[{ value: 'send', label: 'Send to apps' }, { value: 'mine', label: 'My alerts' }]} />
        </div>
      }
    >
      {tab === 'send' ? (
        <div className="space-y-5">
          <FirebasePanel />
          <Composer seed={seed} />
          <FestivalAutopilotPanel onUse={pick} />
          <ReadyMessages onPick={pick} />
          <History onReuse={(c) => pick({ label: c.title, tag: '', audience: c.audience, title: c.title, body: c.body })} />
        </div>
      ) : (
        <MyAlerts />
      )}
    </AdminPage>
  );
}
