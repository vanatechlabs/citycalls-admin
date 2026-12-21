'use client';

import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';

// The look most admin pages share (Masters, Settings, Staff, Customer App):
// white sheet, navy underline header, 2px grey panels with green/orange
// titles, navy table heads. One place, so the Vendor App, Dispatch and Teams
// screens match it exactly.

export const SELECT_ARROW = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='10' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E")`;
export const INPUT = 'w-full border-2 border-gray-300 px-3 py-2 text-sm font-semibold outline-none focus:border-[#3e8914] disabled:bg-gray-100 disabled:text-gray-500';
export const SELECT = `${INPUT} cursor-pointer appearance-none bg-white bg-position-[right_12px_center] bg-no-repeat pr-9`;
export const LABEL = 'mb-1 block text-xs font-bold uppercase text-gray-500';

export function AdminPage({ title, subtitle, actions, children, zoom = true }: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
  zoom?: boolean;
}) {
  return (
    <div className="-mt-3 -ml-3 min-h-[calc(100vh-100px)] w-[calc(100%+12px)] bg-white">
      <div className="min-h-screen bg-white p-6 shadow-md">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b-2 border-[#293681] pb-2">
          <div>
            <h1 className="text-[19px] leading-[1.15] font-bold tracking-[-0.018em] text-[#23471d]">{title}</h1>
            {subtitle && <p className="mt-0.5 text-[12px] font-medium text-[#6c7587]">{subtitle}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2 pb-1">{actions}</div>}
        </div>
        {zoom ? <div style={{ zoom: 0.75 }}>{children}</div> : children}
      </div>
    </div>
  );
}

const TITLE_TONE = { green: 'text-[#3e8914]', orange: 'text-[#DE802B]', navy: 'text-[#233D4D]', maroon: 'text-[#4B1426]' } as const;

export function Panel({ title, icon, tone = 'green', actions, children, className = '', bodyClassName = 'p-6' }: {
  title?: ReactNode;
  icon?: ReactNode;
  tone?: keyof typeof TITLE_TONE;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <div className={`border-2 border-gray-200 bg-white shadow-sm ${className}`}>
      <div className={bodyClassName}>
        {(title || actions) && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            {title && <h2 className={`flex items-center gap-2 text-lg font-bold ${TITLE_TONE[tone]}`}>{icon}{title}</h2>}
            {actions}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}

/** A panel with the navy title bar used above lists. */
export function NavyPanel({ title, icon, actions, children, footer, className = '' }: {
  title: ReactNode;
  icon?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`overflow-hidden border-2 border-gray-200 bg-white shadow-sm ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-[#233D4D] px-6 py-4">
        <h2 className="flex items-center gap-2 text-lg font-bold text-white">
          {icon && <span className="text-[#DE802B]">{icon}</span>}
          {title}
        </h2>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
      {footer}
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder, className = 'w-64' }: { value: string; onChange: (v: string) => void; placeholder: string; className?: string }) {
  return (
    <div className={`relative ${className}`}>
      <svg className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-gray-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="h-9 w-full border-2 border-gray-300 bg-white pr-3 pl-9 text-sm outline-none focus:border-[#3e8914]" />
    </div>
  );
}

export function Th({ children, className = '' }: { children?: ReactNode; className?: string }) {
  return <th className={`px-4 py-3 ${className}`}>{children}</th>;
}

export const THEAD_ROW = 'bg-[#233D4D] text-xs font-bold tracking-wider text-white uppercase';

export function TableState({ colSpan, loading, error, empty, emptyText, loadingText = 'Loading…', errorText = 'Could not load this list.' }: {
  colSpan: number; loading?: boolean; error?: boolean; empty?: boolean; emptyText: string; loadingText?: string; errorText?: string;
}) {
  if (loading) {
    return (
      <>
        {Array.from({ length: 4 }, (_, i) => (
          <tr key={i} className="animate-pulse">
            <td colSpan={colSpan} className="px-4 py-3"><div className="h-5 rounded bg-gray-100" /></td>
          </tr>
        ))}
        <tr><td colSpan={colSpan} className="sr-only">{loadingText}</td></tr>
      </>
    );
  }
  if (error) return <tr><td colSpan={colSpan} className="px-6 py-12 text-center font-semibold text-red-600">{errorText}</td></tr>;
  if (empty) return <tr><td colSpan={colSpan} className="px-6 py-12 text-center text-gray-500">{emptyText}</td></tr>;
  return null;
}

const STAT_TONE = { navy: 'text-[#233D4D]', green: 'text-[#23714a]', red: 'text-[#dc2626]', orange: 'text-[#DE802B]', blue: 'text-[#2563eb]', purple: 'text-[#7c3aed]' } as const;

export function StatBox({ label, value, tone = 'navy', active, onClick, hint }: {
  label: string; value: ReactNode; tone?: keyof typeof STAT_TONE; active?: boolean; onClick?: () => void; hint?: string;
}) {
  const body = (
    <>
      <p className={`text-xl font-bold ${STAT_TONE[tone]}`}>{value}</p>
      <p className="text-[10px] font-bold tracking-wide text-gray-500 uppercase">{label}</p>
      {hint && <p className="mt-0.5 text-[10px] text-gray-400">{hint}</p>}
    </>
  );
  const cls = `border-2 py-2 text-center transition-colors ${active ? 'border-[#233D4D] bg-[#233D4D]/5' : 'border-gray-100 bg-gray-50'}`;
  if (!onClick) return <div className={cls}>{body}</div>;
  return <button type="button" onClick={onClick} className={`${cls} cursor-pointer hover:border-[#233D4D]/40`}>{body}</button>;
}

const PILL_TONE = {
  green: 'border-[#a5d6a7] bg-[#e8f5e9] text-[#23714a]',
  red: 'border-[#fca5a5] bg-[#fee2e2] text-[#dc2626]',
  amber: 'border-[#fcd34d] bg-[#fef3c7] text-[#b45309]',
  blue: 'border-[#93c5fd] bg-[#dbeafe] text-[#1d4ed8]',
  purple: 'border-[#c4b5fd] bg-[#ede9fe] text-[#6d28d9]',
  gray: 'border-[#d8dce2] bg-[#f4f5f7] text-[#475569]',
  navy: 'border-[#233D4D] bg-[#233D4D] text-white',
} as const;
export type PillTone = keyof typeof PILL_TONE;

export function Pill({ tone = 'gray', children, className = '' }: { tone?: PillTone; children: ReactNode; className?: string }) {
  return <span className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold whitespace-nowrap ${PILL_TONE[tone]} ${className}`}>{children}</span>;
}

const BTN_TONE = {
  orange: 'bg-[#DE802B] text-white hover:bg-[#c66d21]',
  green: 'bg-[#3e8914] text-white hover:bg-[#2f6b0f]',
  navy: 'bg-[#233D4D] text-white hover:bg-[#1a2e3a]',
  red: 'bg-[#dc2626] text-white hover:bg-[#b91c1c]',
  gray: 'bg-gray-500 text-white hover:bg-gray-600',
  outline: 'border-2 border-gray-300 bg-white text-[#334155] hover:border-[#233D4D] hover:text-[#233D4D]',
  ghostRed: 'border-2 border-[#fca5a5] bg-white text-[#dc2626] hover:bg-[#fee2e2]',
} as const;

/**
 * Button that shows its own spinner and stays disabled while its action runs —
 * every assign / approve / save button uses it, so a double click can never
 * fire twice and the user always sees which button is working.
 */
export function ActionButton({ loading, tone = 'orange', size = 'md', icon, children, className = '', disabled, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & {
  loading?: boolean; tone?: keyof typeof BTN_TONE; size?: 'sm' | 'md'; icon?: ReactNode;
}) {
  const sz = size === 'sm' ? 'h-7 px-2.5 text-[12px]' : 'h-9 px-4 text-sm';
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`inline-flex items-center justify-center gap-1.5 font-bold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-55 ${sz} ${BTN_TONE[tone]} ${className}`}
    >
      {loading ? <Loader2 className={size === 'sm' ? 'h-3.5 w-3.5 animate-spin' : 'h-4 w-4 animate-spin'} /> : icon}
      {children}
    </button>
  );
}

export function Pagination({ page, totalPages, total, pageSize, onPage }: { page: number; totalPages: number; total: number; pageSize: number; onPage: (p: number) => void }) {
  if (total === 0) return null;
  const start = (page - 1) * pageSize;
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1).filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 2);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e8e5df] bg-[#fafafa] px-6 py-2 text-[12px]">
      <span className="font-semibold text-[#2563eb]">
        Total Entries: <strong className="font-bold text-[#1d4ed8]">{total}</strong>
        <span className="ml-2 text-[#8a92a0]">(Showing {start + 1}–{Math.min(start + pageSize, total)})</span>
      </span>
      <div className="flex items-center gap-1">
        <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)} className="flex h-6.5 w-6.5 items-center justify-center rounded-lg border border-[#d8dce2] bg-white text-[#334155] hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-30" aria-label="Previous page">
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        {pages.map((p, i) => (
          <span key={p} className="flex items-center gap-1">
            {i > 0 && pages[i - 1] !== p - 1 && <span className="px-0.5 text-[#8a92a0]">…</span>}
            <button type="button" onClick={() => onPage(p)} className={`flex h-6.5 min-w-6.5 items-center justify-center rounded-lg border px-1.5 text-[12px] font-bold ${p === page ? 'border-[#233D4D] bg-[#233D4D] text-white' : 'border-[#d8dce2] bg-white text-[#334155] hover:bg-slate-50'}`}>{p}</button>
          </span>
        ))}
        <button type="button" disabled={page >= totalPages} onClick={() => onPage(page + 1)} className="flex h-6.5 w-6.5 items-center justify-center rounded-lg border border-[#d8dce2] bg-white text-[#334155] hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-30" aria-label="Next page">
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

export function FilterChips<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; count?: number }[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={`inline-flex h-7 items-center gap-1.5 rounded-lg border px-2.5 text-[12px] font-bold transition-colors ${value === o.value ? 'border-[#233D4D] bg-[#233D4D] text-white' : 'border-[#d8dce2] bg-white text-[#334155] hover:border-[#233D4D]/50'}`}
        >
          {o.label}
          {o.count !== undefined && <span className={`rounded-md px-1.5 text-[10px] ${value === o.value ? 'bg-white/20' : 'bg-gray-100 text-gray-500'}`}>{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function EmptyNote({ icon, title, text }: { icon?: ReactNode; title: string; text?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-10 text-center">
      {icon && <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gray-100 text-gray-400">{icon}</div>}
      <p className="text-sm font-bold text-[#334155]">{title}</p>
      {text && <p className="max-w-sm text-xs text-gray-500">{text}</p>}
    </div>
  );
}

/** "2 min ago" style, for last seen / last login. */
export function timeAgo(iso?: string | null): string {
  if (!iso) return '—';
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.round(diff / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d < 30 ? `${d} d ago` : new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export const rupees = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
