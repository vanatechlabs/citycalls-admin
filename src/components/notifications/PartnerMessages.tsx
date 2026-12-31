'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { AlertTriangle, MessageCircle, RefreshCw, Send } from 'lucide-react';
import { ActionButton, EmptyNote, FilterChips, INPUT, LABEL, NavyPanel, Pagination, Panel, Pill, SELECT, SELECT_ARROW, SearchBox, type PillTone } from '@/components/admin-kit/AdminKit';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import {
  usePartnerMessageLog, usePartnerMessages, useSendPartnerMessageAgain, useUpdateNotificationTemplate,
  type PartnerMessage, type PartnerMessageLogRow, type PartnerMessageState, type PartnerMessageStatus,
} from '@/lib/hooks/useNotificationTemplates';

const PAGE_SIZE = 20;
const SETUP: Record<PartnerMessageState, { label: string; tone: PillTone; help: string }> = {
  READY: { label: 'Set up here', tone: 'green', help: 'New messages are handed to AiSensy.' },
  NO_CAMPAIGN: { label: 'Not set up', tone: 'amber', help: 'Messages are only written down below until a campaign name is saved.' },
  SWITCHED_OFF: { label: 'Switched off', tone: 'gray', help: 'Messages are only written down below.' },
  WHATSAPP_OFF: { label: 'WhatsApp is off', tone: 'red', help: 'WhatsApp sending is switched off.' },
};
const STATUS: Record<PartnerMessageStatus, { label: string; tone: PillTone }> = {
  PENDING: { label: 'Waiting to go out', tone: 'amber' }, SENT: { label: 'Given to AiSensy', tone: 'blue' }, DELIVERED: { label: 'Delivered', tone: 'green' }, READ: { label: 'Read', tone: 'green' },
  FAILED: { label: 'Failed', tone: 'red' }, NOT_CONFIGURED: { label: 'Not sent: not set up', tone: 'gray' }, SKIPPED_INTEGRATION_DISABLED: { label: 'Not sent: WhatsApp off', tone: 'gray' },
};
const FILTERS: { value: PartnerMessageStatus | 'ALL'; label: string }[] = [
  { value: 'ALL', label: 'All' }, { value: 'PENDING', label: 'Waiting' }, { value: 'SENT', label: 'Given to AiSensy' }, { value: 'DELIVERED', label: 'Delivered' }, { value: 'READ', label: 'Read' },
  { value: 'FAILED', label: 'Failed' }, { value: 'NOT_CONFIGURED', label: 'Not set up' }, { value: 'SKIPPED_INTEGRATION_DISABLED', label: 'WhatsApp off' },
];
const BLANK: Record<string, string> = { name: 'name', applicationNo: 'application number', reason: 'reason', documents: 'documents needed' };
const when = (iso?: string) => (iso ? new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', hour: 'numeric', minute: '2-digit' }) : '');

/** The five WhatsApp messages to a partner about their application: is each one set up, and what was sent. */
export function PartnerMessages() {
  const overview = usePartnerMessages();
  if (overview.isLoading) return <div className="space-y-3" aria-busy>{Array.from({ length: 5 }, (_, i) => <div key={i} className="h-24 animate-pulse bg-gray-100" />)}</div>;
  if (!overview.data) {
    return (
      <div className="border-2 border-gray-200 bg-white pb-6">
        <EmptyNote icon={<AlertTriangle className="h-5 w-5" />} title="Could not load the partner messages" text={apiErrorMessage(overview.error, 'Check your connection and try again.')} />
        <div className="flex justify-center"><ActionButton tone="outline" loading={overview.isFetching} onClick={() => void overview.refetch()}>Try again</ActionButton></div>
      </div>
    );
  }
  const { messages, whatsAppOn, deliveryReportsOn } = overview.data;
  return (
    <div className="space-y-6">
      <Panel title="WhatsApp messages to partners" icon={<MessageCircle className="h-5 w-5" />} bodyClassName="p-4 sm:p-6">
        <div className="mb-4 space-y-2 text-sm text-[#475569]">
          <p>Sent by themselves when a partner applies and when the office decides. Each one needs a template that WhatsApp approved and a live API campaign in AiSensy. Save that campaign’s name here.</p>
          <p className="border-2 border-[#93c5fd] bg-[#eff6ff] px-3 py-2 font-semibold text-[#1e40af]">“Set up here” only means a campaign name is saved. Whether WhatsApp approved the template is shown in AiSensy, not here.</p>
          {!whatsAppOn && <p className="border-2 border-[#fcd34d] bg-[#fef3c7] px-3 py-2 font-semibold text-[#92400e]">WhatsApp sending is switched off, so nothing goes out yet. A Super Admin can switch it on under “Campaign names and AiSensy key” above.</p>}
          {!deliveryReportsOn && <p>“Delivered” and “Read” stay empty until the secret of the delivery report webhook is saved under “Campaign names and AiSensy key” above.</p>}
        </div>
        <ul className="space-y-3">{messages.map((message) => <MessageCard key={message.event} message={message} />)}</ul>
      </Panel>
      <MessageLog messages={messages} />
    </div>
  );
}

function MessageCard({ message }: { message: PartnerMessage }) {
  const [editing, setEditing] = useState(false);
  const { counts } = message;
  const sent = (counts.SENT ?? 0) + (counts.DELIVERED ?? 0) + (counts.READ ?? 0);
  const setup = SETUP[message.state];
  return (
    <li className="border-2 border-gray-200 p-3 sm:p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 font-bold text-[#233D4D]">{message.title}<Pill tone={setup.tone}>{setup.label}</Pill></p>
          <p className="text-xs text-gray-500">{message.sentWhen}. {setup.help}</p>
          <p className="mt-2 text-sm text-[#334155]">{message.text}</p>
          <p className="mt-2 text-xs text-gray-500">
            Campaign: <b className="font-mono text-[#334155]">{message.campaignName ?? 'none'}</b>{message.source === 'SERVER' && ' (saved on the server; a name saved here is used instead)'}
            {' · '}{sent} sent{!!counts.PENDING && ` · ${counts.PENDING} waiting`}{!!counts.FAILED && <span className="font-bold text-[#b91c1c]"> · {counts.FAILED} failed</span>}
          </p>
        </div>
        {message.templateId
          ? <ActionButton size="sm" tone="outline" onClick={() => setEditing(!editing)}>{editing ? 'Close' : 'Set up'}</ActionButton>
          : <span className="text-xs font-semibold text-[#92400e]">Appears after the next update of the server</span>}
      </div>
      {editing && message.templateId && <SetupForm key={message.event} id={message.templateId} message={message} onDone={() => setEditing(false)} />}
    </li>
  );
}

function SetupForm({ id, message, onDone }: { id: string; message: PartnerMessage; onDone: () => void }) {
  const update = useUpdateNotificationTemplate();
  const [campaignName, setCampaignName] = useState(message.source === 'PANEL' ? message.campaignName ?? '' : '');
  const [text, setText] = useState(message.text);
  const [active, setActive] = useState(message.state !== 'SWITCHED_OFF');
  const missing = message.params.filter((name) => !text.includes(`{{${name}}}`));

  return (
    <form className="mt-4 space-y-4 border-t-2 border-gray-100 pt-4" onSubmit={(event) => {
      event.preventDefault();
      if (missing.length || !text.trim()) return;
      // Only what was changed, so saving the name can't undo someone's new text.
      update.mutate({ id, campaignName: campaignName.trim(), active, ...(text.trim() !== message.text ? { bodyTemplate: text.trim() } : {}) }, { onSuccess: onDone });
    }}>
      <div>
        <label className={LABEL} htmlFor={`campaign-${message.event}`}>API campaign name in AiSensy</label>
        <input id={`campaign-${message.event}`} autoComplete="off" maxLength={100} className={INPUT} value={campaignName} disabled={update.isPending} placeholder="Exactly as it is written in AiSensy" onChange={(e) => setCampaignName(e.target.value)} />
        <p className="mt-1 text-xs text-gray-500">The campaign must be live. Its blanks must be in this order: {message.params.map((name, i) => `{{${i + 1}}} = ${BLANK[name] ?? name}`).join(', ')}.</p>
      </div>
      <div>
        <label className={LABEL} htmlFor={`text-${message.event}`}>Our copy of the text</label>
        <textarea id={`text-${message.event}`} rows={4} maxLength={1000} className={INPUT} value={text} disabled={update.isPending} onChange={(e) => setText(e.target.value)} />
        <p className="mt-1 text-xs text-gray-500">Only used to show in the list below what was sent. The partner always gets the text approved in AiSensy: change it there first, then here.</p>
        {missing.length > 0 && <p className="mt-1 text-xs font-semibold text-[#b91c1c]">Keep {missing.map((name) => `{{${name}}}`).join(' and ')} in the text.</p>}
      </div>
      <label className="flex items-center gap-2 text-sm font-semibold text-[#334155]"><input type="checkbox" className="h-4 w-4 accent-[#3e8914]" checked={active} disabled={update.isPending} onChange={(e) => setActive(e.target.checked)} />Send this message</label>
      {update.isError && <p role="alert" className="text-sm font-semibold text-[#b91c1c]">{apiErrorMessage(update.error, 'Could not save. Please try again.')}</p>}
      <div className="flex gap-2"><ActionButton type="submit" tone="green" loading={update.isPending} disabled={missing.length > 0 || !text.trim()}>Save</ActionButton><ActionButton tone="outline" disabled={update.isPending} onClick={onDone}>Cancel</ActionButton></div>
    </form>
  );
}

function MessageLog({ messages }: { messages: PartnerMessage[] }) {
  const [status, setStatus] = useState<PartnerMessageStatus | 'ALL'>('ALL');
  const [event, setEvent] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const log = usePartnerMessageLog({ status: status === 'ALL' ? undefined : status, event: event || undefined, q: q.trim() }, page, PAGE_SIZE);
  const rows = log.data?.rows ?? [];
  const filtered = status !== 'ALL' || !!event || !!q.trim();

  return (
    <NavyPanel title="What was sent" icon={<Send className="h-5 w-5" />} actions={<ActionButton size="sm" tone="outline" icon={<RefreshCw className="h-3.5 w-3.5" />} loading={log.isFetching} onClick={() => void log.refetch()}>Refresh</ActionButton>}
      footer={<Pagination page={page} totalPages={log.data?.totalPages ?? 1} total={log.data?.total ?? 0} pageSize={PAGE_SIZE} onPage={setPage} />}>
      <div className="space-y-3 border-b-2 border-gray-100 p-4">
        <FilterChips value={status} onChange={(value) => { setStatus(value); setPage(1); }} options={FILTERS} />
        <div className="flex flex-wrap gap-2">
          <select aria-label="Message" className={`${SELECT} h-9 w-full py-1 sm:w-60`} style={{ backgroundImage: SELECT_ARROW }} value={event} onChange={(e) => { setEvent(e.target.value); setPage(1); }}>
            <option value="">All messages</option>
            {messages.map((message) => <option key={message.event} value={message.event}>{message.title}</option>)}
          </select>
          <SearchBox value={q} onChange={(value) => { setQ(value); setPage(1); }} placeholder="Name, application or last 4 digits" className="w-full sm:w-72" />
        </div>
      </div>
      {log.isLoading && <div className="space-y-2 p-4" aria-busy>{Array.from({ length: 3 }, (_, i) => <div key={i} className="h-16 animate-pulse bg-gray-100" />)}</div>}
      {log.isError && <EmptyNote icon={<AlertTriangle className="h-5 w-5" />} title="Could not load the messages" text={apiErrorMessage(log.error, 'Please try again.')} />}
      {log.isSuccess && rows.length === 0 && <EmptyNote icon={<MessageCircle className="h-5 w-5" />} title={filtered ? 'Nothing matches' : 'No messages yet'} text={filtered ? 'Change the filters to see more.' : 'They show up here when a partner sends an application.'} />}
      <ul className="divide-y divide-gray-100">{rows.map((row) => <LogRow key={row.id} row={row} />)}</ul>
    </NavyPanel>
  );
}

function LogRow({ row }: { row: PartnerMessageLogRow }) {
  const again = useSendPartnerMessageAgain();
  const [asking, setAsking] = useState(false);
  const status = STATUS[row.status];
  const steps = [row.sentAt && `Given to AiSensy ${when(row.sentAt)}`, row.deliveredAt && `Delivered ${when(row.deliveredAt)}`, row.readAt && `Read ${when(row.readAt)}`, row.status === 'PENDING' && row.tries > 0 && row.nextTryAt && `Next try ${when(row.nextTryAt)}`].filter(Boolean);
  const send = async () => {
    try { await again.mutateAsync(row.id); toast.success('It goes out in a few seconds.'); } catch (err) { toast.error(apiErrorMessage(err, 'Could not send it again.')); }
    setAsking(false);
  };
  return (
    <li className="space-y-1 px-4 py-3 text-sm text-[#334155]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="min-w-0"><b>{row.title}</b> · {row.name ?? 'Partner'} · <span className="font-mono text-xs">{row.mobile}</span>{row.applicationNo && <span className="font-mono text-xs"> · {row.applicationNo}</span>}</p>
        <Pill tone={status.tone}>{status.label}</Pill>
      </div>
      <p className="text-xs text-gray-600">{row.text}</p>
      <p className="text-xs text-gray-500">{when(row.createdAt)}{steps.length > 0 && ` · ${steps.join(' · ')}`}{row.tries > 0 && ` · ${row.tries} ${row.tries === 1 ? 'try' : 'tries'}`}</p>
      {row.error && <p className={`text-xs font-semibold ${row.status === 'FAILED' ? 'text-[#b91c1c]' : 'text-gray-600'}`}>{row.error}</p>}
      {row.history.length > 1 && (
        <details className="text-xs text-gray-500"><summary className="cursor-pointer font-bold">Every try</summary>
          <ul className="mt-1 list-disc pl-5">{row.history.map((item, i) => <li key={i}>{when(item.at)}: {item.sent ? 'given to AiSensy' : item.error ?? 'failed'}</li>)}</ul>
        </details>
      )}
      {row.canSendAgain && (asking ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold">Send this to the partner now?</span>
          <ActionButton size="sm" tone="green" loading={again.isPending} onClick={() => void send()}>Yes, send</ActionButton>
          <ActionButton size="sm" tone="outline" disabled={again.isPending} onClick={() => setAsking(false)}>No</ActionButton>
        </div>
      ) : <ActionButton size="sm" tone="outline" icon={<Send className="h-3.5 w-3.5" />} onClick={() => setAsking(true)}>Send again</ActionButton>)}
    </li>
  );
}
