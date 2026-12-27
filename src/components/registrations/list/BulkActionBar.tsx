import { ArrowRightLeft, Download, UserRoundCheck } from 'lucide-react';

const BUTTON = 'flex h-7 items-center gap-1.5 px-3 text-[11px] font-bold text-white shadow-sm transition-colors disabled:opacity-60';

// Shown above the table once calls are ticked: one click for all of them.
export function BulkActionBar({ count, matching, canEdit, busy, onSelectMatching, onChangeStatus, onAssignOwner, onExport, onClear }: {
  count: number;
  // Every call matching the filters (up to the bulk limit), for "Select all".
  matching: number;
  canEdit: boolean;
  busy: boolean;
  onSelectMatching: () => void;
  onChangeStatus: () => void;
  onAssignOwner: () => void;
  onExport: () => void;
  onClear: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#a5d6a7] bg-[#f0f8ec] px-4 py-2 text-xs font-medium text-[#23714a]">
      <div className="flex items-center gap-3">
        <span className="font-bold">{count} call{count === 1 ? '' : 's'} selected</span>
        {matching > count && (
          <button type="button" onClick={onSelectMatching} disabled={busy} className="font-bold text-[#2563eb] hover:underline disabled:opacity-60">
            Select all {matching}
          </button>
        )}
        <button type="button" onClick={onClear} className="font-bold text-gray-600 hover:underline">Deselect all</button>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {canEdit && (
          <>
            <button type="button" onClick={onChangeStatus} disabled={busy} className={`${BUTTON} bg-[#3e8914] hover:bg-[#347311]`}>
              <ArrowRightLeft className="h-3.5 w-3.5" /> Change Status
            </button>
            <button type="button" onClick={onAssignOwner} disabled={busy} className={`${BUTTON} bg-indigo-600 hover:bg-indigo-700`}>
              <UserRoundCheck className="h-3.5 w-3.5" /> Assign Owner
            </button>
          </>
        )}
        <button type="button" onClick={onExport} disabled={busy} className={`${BUTTON} bg-[#233D4D] hover:bg-[#1b3140]`}>
          <Download className="h-3.5 w-3.5" /> Export Selected
        </button>
      </div>
    </div>
  );
}
