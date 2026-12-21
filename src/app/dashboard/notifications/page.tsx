'use client';

import { useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  Bell, CalendarClock, Check, CheckCircle2, Clock, Copy, ImagePlus, Inbox, Megaphone, Send, Smartphone, Sparkles, Trash2, Truck, Users, XCircle,
} from 'lucide-react';
import {
  ActionButton, AdminPage, EmptyNote, FilterChips, INPUT, LABEL, Pagination, Panel, Pill, StatBox, TableState, THEAD_ROW, Th, timeAgo,
} from '@/components/admin-kit/AdminKit';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import { useStoreThemes } from '@/lib/hooks/useStorefront';
import { resolveFileUrl, useUploadFile } from '@/lib/hooks/useFiles';
import { newDraftId } from '@/lib/draftId';
import { useMarkNotificationRead, useNotifications, useUnreadCount } from '@/lib/hooks/useNotifications';
import {
  useCancelPushCampaign, useCreatePushCampaign, usePushCampaigns, usePushStatus,
  type PushAudience, type PushCampaign, type PushCampaignStatus,
} from '@/lib/hooks/usePushCampaigns';

// Admin → Notifications. "Send to apps" writes push messages for the
// customer app, the field/vendor app, or both — now or scheduled, with an
// image. "My alerts" is this admin's own staff alerts (the header bell).

const TITLE_MAX = 80;
const BODY_MAX = 300;

const AUDIENCES: { value: PushAudience; label: string; hint: string; icon: typeof Users }[] = [
  { value: 'CUSTOMER', label: 'Customer app', hint: 'Everyone using the CityCalls app', icon: Users },
  { value: 'VENDOR', label: 'Field & vendor app', hint: 'Technicians and partner staff', icon: Truck },
  { value: 'ALL', label: 'Both apps', hint: 'Customers and the field team', icon: Megaphone },
];
const AUDIENCE_LABEL: Record<PushAudience, string> = { CUSTOMER: 'Customer app', VENDOR: 'Field & vendor app', ALL: 'Both apps' };
const STATUS_TONE: Record<PushCampaignStatus, 'blue' | 'amber' | 'green' | 'red' | 'gray'> = {
  SCHEDULED: 'blue', SENDING: 'amber', SENT: 'green', FAILED: 'red', CANCELLED: 'gray',
};

interface Pick { label: string; tag: string; audience: PushAudience; title: string; body: string; when?: Date; later?: boolean }

// Fixed-date days, so the next one can be worked out without a calendar.
const FIXED_DAYS: { name: string; month: number; day: number; title: string; body: string }[] = [
  { name: 'New Year', month: 0, day: 1, title: 'Happy New Year from CityCalls! 🎉', body: 'Start the year with a home that just works. Book any service in a tap.' },
  { name: 'Lohri', month: 0, day: 13, title: 'Happy Lohri! 🔥', body: 'Warm wishes from the CityCalls family. Geyser or heater acting up? We are one tap away.' },
  { name: 'Makar Sankranti', month: 0, day: 14, title: 'Happy Makar Sankranti! 🪁', body: 'Wishing you a sweet and sunny festival. CityCalls experts are here when you need them.' },
  { name: 'Republic Day', month: 0, day: 26, title: 'Happy Republic Day! 🇮🇳', body: 'Proud to serve your home. Book trusted, verified experts on CityCalls.' },
  { name: 'Independence Day', month: 7, day: 15, title: 'Happy Independence Day! 🇮🇳', body: 'Freedom from home worries: book AC, appliance and home services on CityCalls.' },
  { name: 'Gandhi Jayanti', month: 9, day: 2, title: 'Gandhi Jayanti greetings', body: 'Simple living, honest work. That is how CityCalls experts serve your home.' },
  { name: 'Christmas', month: 11, day: 25, title: 'Merry Christmas! 🎄', body: 'Season’s greetings from CityCalls. Get your home party-ready with our experts.' },
];

const EVERYDAY: Pick[] = [
  { label: 'Weekend offer', tag: 'Offer', audience: 'CUSTOMER', title: 'Weekend special on home services', body: 'Book this weekend and get priority slots with verified CityCalls experts. Limited slots!' },
  { label: 'AC service reminder', tag: 'Reminder', audience: 'CUSTOMER', title: 'Is your AC ready for the season?', body: 'A quick service keeps it cool and saves power. Book an AC check-up today.' },
  { label: 'New service launched', tag: 'Launch', audience: 'CUSTOMER', title: 'New on CityCalls', body: 'We just added a new service near you. Open the app to take a look.' },
  { label: 'Festive greeting', tag: 'Festival', audience: 'ALL', title: 'Festive wishes from CityCalls ✨', body: 'Wishing you joy and light. Get your home festival-ready with CityCalls experts.' },
  { label: 'More jobs today', tag: 'Field', audience: 'VENDOR', title: 'More jobs near you today', body: 'Demand is high in your area. Stay online and accept jobs quickly to earn more.' },
  { label: 'Update your app', tag: 'Field', audience: 'VENDOR', title: 'Please update the CityCalls Field app', body: 'A new version is out with faster job steps. Update from the link your manager shared.' },
  { label: 'Safety reminder', tag: 'Field', audience: 'VENDOR', title: 'Safety first on every job', body: 'Wear your ID, switch off power before repairs, and take before/after photos on every job.' },
];

function nextDate(month: number, day: number, from: Date): Date {
  const d = new Date(from.getFullYear(), month, day, 9, 0, 0, 0);
  if (d.getTime() < from.getTime() - 12 * 3600 * 1000) d.setFullYear(d.getFullYear() + 1);
  return d;
}

function toLocalInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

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

// ── Composer ─────────────────────────────────────────────────────────────────
function Composer({ seed, onSeedUsed }: { seed: Pick | null; onSeedUsed: () => void }) {
  const status = usePushStatus();
  const create = useCreatePushCampaign();
  const [draftId, setDraftId] = useState(newDraftId);
  const upload = useUploadFile('PUSH_CAMPAIGN', draftId, { skipGlobalToast: true });
  const fileRef = useRef<HTMLInputElement>(null);

  const [audience, setAudience] = useState<PushAudience>('CUSTOMER');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [mode, setMode] = useState<'now' | 'later'>('now');
  const [when, setWhen] = useState('');
  const [lastSeed, setLastSeed] = useState<Pick | null>(null);

  // A quick pick from the side panel fills the form (once per pick).
  if (seed && seed !== lastSeed) {
    setLastSeed(seed);
    setAudience(seed.audience);
    setTitle(seed.title);
    setBody(seed.body);
    if (seed.when && seed.later) {
      setMode('later');
      setWhen(toLocalInput(seed.when));
    } else {
      setMode('now');
    }
    onSeedUsed();
  }

  const reach = status.data
    ? audience === 'CUSTOMER' ? status.data.customerApp
      : audience === 'VENDOR' ? status.data.vendorApp
        : { people: status.data.customerApp.people + status.data.vendorApp.people, devices: status.data.customerApp.devices + status.data.vendorApp.devices }
    : null;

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
    const https = imageUrl.startsWith('https://');
    try {
      await create.mutateAsync({ id: draftId, title: title.trim(), body: body.trim(), imageUrl: https ? imageUrl : undefined, audience, scheduledAt });
      toast.success(scheduledAt ? `Scheduled for ${fmtWhen(scheduledAt)}.` : `Sending to the ${AUDIENCE_LABEL[audience].toLowerCase()} now.`);
      reset();
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not send this message.'));
    }
  };

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <Panel title="Write a push message" icon={<Send className="h-5 w-5" />}>
        {status.data && !status.data.firebaseReady && (
          <div className="mb-4 border-2 border-[#fcd34d] bg-[#fffbeb] px-4 py-3 text-[13px] text-[#92400e]">
            <p className="font-bold">Phone pop-ups are off on the server</p>
            <p className="mt-0.5">Messages still land in each app&apos;s notification list. To pop up on phones, add the Firebase service-account key on the API server (FIREBASE_ENABLED=true and FIREBASE_SERVICE_ACCOUNT_JSON).</p>
          </div>
        )}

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

        <label className={LABEL}>When</label>
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <FilterChips value={mode} onChange={setMode} options={[{ value: 'now', label: 'Send now' }, { value: 'later', label: 'Schedule' }]} />
          {mode === 'later' && (
            <input type="datetime-local" className={`${INPUT} w-auto`} value={when} onChange={(e) => setWhen(e.target.value)} />
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-gray-100 pt-4">
          <p className="text-[12px] text-gray-500">
            {reach ? <>Reaches about <strong className="text-[#233D4D]">{reach.devices} phones</strong> ({reach.people} people get it in their app list).</> : 'Counting phones…'}
          </p>
          <div className="flex gap-2">
            <ActionButton tone="outline" onClick={reset} disabled={create.isPending}>Clear</ActionButton>
            <ActionButton tone="green" loading={create.isPending} icon={mode === 'later' ? <CalendarClock className="h-4 w-4" /> : <Send className="h-4 w-4" />} onClick={() => void submit()}>
              {mode === 'later' ? 'Schedule message' : 'Send now'}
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

// ── Quick picks (festivals + everyday) ───────────────────────────────────────
function QuickPicks({ onPick }: { onPick: (p: Pick) => void }) {
  const themes = useStoreThemes();
  const picks = useMemo(() => {
    const now = new Date();
    const horizon = now.getTime() + 75 * 24 * 3600 * 1000;
    const fromThemes: Pick[] = (themes.data ?? [])
      .filter((t) => t.festive && t.active && t.startsAt && new Date(t.endsAt ?? t.startsAt).getTime() > now.getTime() && new Date(t.startsAt).getTime() < horizon)
      .map((t) => {
        const start = new Date(t.startsAt!);
        start.setHours(9, 0, 0, 0);
        return {
          label: t.name, tag: 'Festival', audience: 'ALL' as const, when: start,
          title: `Happy ${t.name} from CityCalls! ✨`,
          body: t.eyebrow ? `${t.eyebrow}. Get your home festival-ready with CityCalls experts.` : 'Wishing you joy and light. Get your home festival-ready with CityCalls experts.',
        };
      });
    const names = new Set(fromThemes.map((p) => p.label.toLowerCase()));
    const fixed: Pick[] = FIXED_DAYS
      .map((d) => ({ label: d.name, tag: 'Festival', audience: 'ALL' as const, title: d.title, body: d.body, when: nextDate(d.month, d.day, now) }))
      .filter((p) => p.when.getTime() < horizon && !names.has(p.label.toLowerCase()));
    return [...fromThemes, ...fixed].sort((a, b) => a.when!.getTime() - b.when!.getTime());
  }, [themes.data]);

  return (
    <Panel title="Quick picks" icon={<Sparkles className="h-5 w-5" />} tone="orange">
      <p className="mb-2 text-[11px] font-bold tracking-wide text-gray-500 uppercase">Coming festivals</p>
      {picks.length === 0 ? (
        <p className="mb-4 text-[12px] text-gray-500">No festival in the next few weeks. Schedule festival looks in Customer App → Storefront and they show up here.</p>
      ) : (
        <div className="mb-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {picks.map((p) => (
            <button key={`${p.label}-${p.when?.toISOString()}`} type="button" onClick={() => onPick(p)} className="border-2 border-[#fde68a] bg-[#fffbeb] p-3 text-left transition-colors hover:border-[#DE802B]">
              <span className="block text-sm font-bold text-[#92400e]">{p.label}</span>
              <span className="block text-[11px] text-[#b45309]">{p.when?.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })} · 9:00 AM</span>
              <span className="mt-1 block text-[11px] font-semibold text-[#DE802B]">Use greeting →</span>
            </button>
          ))}
        </div>
      )}
      <p className="mb-2 text-[11px] font-bold tracking-wide text-gray-500 uppercase">Ready messages</p>
      <div className="flex flex-wrap gap-2">
        {EVERYDAY.map((p) => (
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
      toast.success('Scheduled message cancelled.');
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
                    </div>
                  </div>
                </td>
                <td className="px-6 py-3 whitespace-nowrap"><Pill tone={c.audience === 'VENDOR' ? 'purple' : c.audience === 'ALL' ? 'navy' : 'blue'}>{AUDIENCE_LABEL[c.audience]}</Pill></td>
                <td className="px-6 py-3 text-[12px] whitespace-nowrap text-gray-600">
                  {c.status === 'SENT' ? <>Sent {fmtWhen(c.sentAt)}<br /><span className="text-gray-400">{timeAgo(c.sentAt)}</span></> : c.status === 'SCHEDULED' ? <>Goes out {fmtWhen(c.scheduledAt)}</> : fmtWhen(c.scheduledAt)}
                </td>
                <td className="px-6 py-3 text-[12px] whitespace-nowrap text-gray-600">
                  {c.status === 'SENT' ? (
                    <>
                      <span className="font-bold text-[#23714a]">{c.stats.delivered}</span> phones
                      {c.stats.failed > 0 && <span className="text-[#dc2626]"> · {c.stats.failed} failed</span>}
                      <br /><span className="text-gray-400">{c.stats.recipients} in-app</span>
                      {c.pushSkipped && <><br /><span className="font-semibold text-[#b45309]">In-app only (Firebase off)</span></>}
                    </>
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
                      <ActionButton size="sm" tone="ghostRed" loading={cancel.isPending && cancel.variables === c._id} onClick={() => void doCancel(c)}>Cancel</ActionButton>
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
  const [seed, setSeed] = useState<Pick | null>(null);
  const status = usePushStatus();

  const pick = (p: Pick) => {
    // Schedule it only if the day is still ahead; otherwise send now.
    setSeed({ ...p, later: !!p.when && p.when.getTime() > Date.now() + 5 * 60_000 });
    setTab('send');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <AdminPage
      title="Notifications"
      subtitle="Send push messages to the customer app, the field & vendor app, or both. Schedule them, add an image, and see who got them."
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
          <Composer seed={seed} onSeedUsed={() => undefined} />
          <QuickPicks onPick={pick} />
          <History onReuse={(c) => pick({ label: c.title, tag: '', audience: c.audience, title: c.title, body: c.body })} />
        </div>
      ) : (
        <MyAlerts />
      )}
    </AdminPage>
  );
}
