'use client';

import {
  Ban, CalendarClock, CreditCard, FileText, MessageSquare, NotebookPen, PhoneCall, RotateCcw, ShoppingBag, SmilePlus, Star, UserCheck, Wrench, CircleDot, Globe, Loader2, type LucideIcon,
} from 'lucide-react';
import { ActionButton, EmptyNote } from '@/components/admin-kit/AdminKit';
import { useCustomerTimeline, type TimelineEvent, type TimelineType } from '@/lib/hooks/useCustomerWorkspace';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';

const ICON: Record<TimelineType, LucideIcon> = {
  BOOKING: ShoppingBag, CALL: PhoneCall, ENQUIRY: Globe, STATUS: CircleDot, ASSIGNMENT: UserCheck, VISIT: Wrench, INVOICE: FileText, PAYMENT: CreditCard,
  CANCELLATION: Ban, RESCHEDULE: CalendarClock, REOPEN: RotateCcw, RATING: Star, HAPPY_CALL: SmilePlus, NOTE: NotebookPen, MESSAGE: MessageSquare,
};
const FROM: Record<TimelineEvent['source'], string> = { CUSTOMER_APP: 'Customer app', VENDOR_APP: 'Partner app', CRM: 'CRM', WEBSITE: 'Website', SYSTEM: 'Automatic' };
const dayOf = (at: string) => new Date(at).toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
const timeOf = (at: string) => new Date(at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });

/** Everything that happened with a customer, newest first. */
export function Timeline({ customer, onOpenRequest }: { customer: string; onOpenRequest?: (key: string) => void }) {
  const history = useCustomerTimeline(customer);
  const events = history.data?.pages.flat() ?? [];
  if (history.isLoading) return <p className="flex items-center gap-2 py-6 text-sm text-gray-500"><Loader2 className="h-4 w-4 animate-spin" />Loading the history…</p>;
  if (history.isError && !events.length) {
    return (
      <div className="border-2 border-gray-100 pb-5 text-center">
        <EmptyNote title="Could not load the history" text={apiErrorMessage(history.error, 'Check your connection and try again.')} />
        <ActionButton tone="outline" size="sm" loading={history.isFetching} onClick={() => void history.refetch()}>Try again</ActionButton>
      </div>
    );
  }
  if (!events.length) return <EmptyNote title="Nothing has happened yet" />;
  return (
    <div>
      <ol>
        {events.map((event, i) => {
          const Icon = ICON[event.type] ?? CircleDot;
          const newDay = i === 0 || dayOf(events[i - 1].at) !== dayOf(event.at);
          return (
            <li key={event.id}>
              {newDay && <p className="mt-3 mb-1.5 text-[11px] font-bold text-gray-500 uppercase first:mt-0">{dayOf(event.at)}</p>}
              <div className="flex gap-3 border-l-2 border-gray-200 pb-3 pl-3">
                <span className="-ml-6.25 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-gray-200 bg-white text-[#3e8914]"><Icon className="h-3 w-3" /></span>
                <div className="min-w-0 text-sm">
                  <p className="font-bold text-[#233D4D]">{event.title}</p>
                  {event.detail && <p className="wrap-break-word whitespace-pre-line text-[#334155]">{event.detail}</p>}
                  <p className="text-xs text-gray-500">
                    {timeOf(event.at)} · {event.actor.name} · {FROM[event.source]}
                    {event.requestNumber && (
                      <> · {event.requestKey && onOpenRequest
                        ? <button type="button" className="font-mono font-bold text-blue-700 hover:underline" onClick={() => onOpenRequest(event.requestKey!)}>{event.requestNumber}</button>
                        : <span className="font-mono">{event.requestNumber}</span>}</>
                    )}
                  </p>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      {history.hasNextPage && <ActionButton tone="outline" size="sm" loading={history.isFetchingNextPage} onClick={() => void history.fetchNextPage()}>Show older</ActionButton>}
    </div>
  );
}
