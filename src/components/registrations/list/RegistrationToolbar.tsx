import { Download, Search } from 'lucide-react';
import type { OwnerGroup } from '@/lib/registrations/callOwner';
import { CallOwnerOptions } from '../shared/CallOwnerOptions';

export type DateRangePreset = 'all' | 'today' | 'week' | 'month' | 'custom';

export interface ToolbarFilters {
  search: string;
  datePreset: DateRangePreset;
  customFrom: string;
  customTo: string;
  source: '' | 'ADMIN' | 'WEBSITE';
  // Lists the current category's services (all services on "All Categories").
  serviceId: string;
  // A call owner's id, or "none".
  ownerId: string;
}

interface RegistrationToolbarProps {
  title: string;
  filters: ToolbarFilters;
  onChange: (patch: Partial<ToolbarFilters>) => void;
  shown: number;
  total: number;
  exporting: boolean;
  onExport: () => void;
}

const FILTER_SELECT = 'h-8 cursor-pointer border-2 border-gray-300 bg-white px-2 text-[11px] font-bold text-gray-800 outline-none transition-colors hover:border-[#3e8914]/50 focus:border-[#3e8914]';

// Date / source / service filters — shown in the page header above the list.
export function RegistrationFilterControls({ filters, onChange, services, owners }: {
  filters: ToolbarFilters;
  onChange: (patch: Partial<ToolbarFilters>) => void;
  services: { id: string; name: string }[];
  owners: OwnerGroup[];
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <select value={filters.datePreset} onChange={(e) => onChange({ datePreset: e.target.value as DateRangePreset })} className={FILTER_SELECT}>
        <option value="all">All Time</option>
        <option value="today">Today</option>
        <option value="week">This Week</option>
        <option value="month">This Month</option>
        <option value="custom">Custom Range</option>
      </select>

      {filters.datePreset === 'custom' && (
        <div className="flex h-8 items-center gap-1.5 border-2 border-gray-300 bg-white px-1.5">
          <input type="date" value={filters.customFrom} onChange={(e) => onChange({ customFrom: e.target.value })} className="h-6 cursor-pointer px-1 text-[11px] text-gray-900 outline-none" />
          <span className="text-[11px] font-medium text-gray-500">to</span>
          <input type="date" value={filters.customTo} onChange={(e) => onChange({ customTo: e.target.value })} className="h-6 cursor-pointer px-1 text-[11px] text-gray-900 outline-none" />
        </div>
      )}

      <select value={filters.source} onChange={(e) => onChange({ source: e.target.value as ToolbarFilters['source'] })} className={FILTER_SELECT}>
        <option value="">All Sources</option>
        <option value="ADMIN">Admin</option>
        <option value="WEBSITE">Website</option>
      </select>

      {services.length > 0 && (
        <select value={filters.serviceId} onChange={(e) => onChange({ serviceId: e.target.value })} className={`${FILTER_SELECT} max-w-47.5`}>
          <option value="">All Services</option>
          {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      )}

      <select value={filters.ownerId} onChange={(e) => onChange({ ownerId: e.target.value })} className={`${FILTER_SELECT} max-w-42.5`} aria-label="Call owner">
        <option value="">All Owners</option>
        <option value="none">No owner yet</option>
        <CallOwnerOptions groups={owners} by="refId" />
      </select>
    </div>
  );
}

// The dark grey bar on top of the Registration List table (as on All Customer List).
export function RegistrationToolbar({
  title, filters, onChange, shown, total, exporting, onExport,
}: RegistrationToolbarProps) {
  return (
    <div className="list-top border-b border-black/30 bg-[#2d333b] px-3 py-1.5">
      <div className="flex flex-col items-center justify-between gap-2 xl:flex-row">
        <div className="self-start xl:self-auto">
          <h2 className="text-[13px] font-semibold uppercase leading-tight text-white">{title}</h2>
          <p className="text-[10.5px] text-slate-200">Showing {shown} of {total} registrations</p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="relative w-48">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search name, phone, reg no..."
              value={filters.search}
              onChange={(e) => onChange({ search: e.target.value })}
              className="h-7 w-full border border-gray-300 bg-white pl-8 pr-2 text-[11px] font-medium outline-none focus:border-[#88be1e] focus:ring-1 focus:ring-[#88be1e]/40"
            />
          </div>

          <button
            type="button"
            onClick={onExport}
            disabled={exporting || total === 0}
            className="flex h-7 items-center gap-1.5 bg-[#3e8914] px-3 text-[11px] font-bold text-white shadow-sm transition-colors hover:bg-[#347311] disabled:opacity-60"
            title="Every call matching the filters, as an Excel file"
          >
            <Download className="h-3.5 w-3.5" />
            {exporting ? 'Exporting...' : 'Export Excel'}
          </button>
        </div>
      </div>
    </div>
  );
}
