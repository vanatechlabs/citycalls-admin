'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Trash2, X } from 'lucide-react';

// Tick boxes on a list (All Customer List, All Bookings): one per row, one in
// the header for every row on the page, and a bar to delete what is ticked.
// The selection is kept to the rows on screen, so a new page or filter never
// deletes rows nobody can see.

export function useRowSelection(keys: string[]) {
  const [picked, setPicked] = useState<Set<string>>(() => new Set());
  const onPage = keys.join('|');
  // (only what is still on the page stays ticked)
  const selected = useMemo(() => {
    const now = new Set(onPage ? onPage.split('|') : []);
    return new Set([...picked].filter((k) => now.has(k)));
  }, [picked, onPage]);
  const all = keys.length > 0 && selected.size === keys.length;
  return {
    selected,
    all,
    some: selected.size > 0 && !all,
    toggle: (key: string) => setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    }),
    toggleAll: () => setPicked(all ? new Set() : new Set(keys)),
    clear: () => setPicked(new Set()),
  };
}

export function RowCheck({ checked, indeterminate = false, onChange, label }: { checked: boolean; indeterminate?: boolean; onChange: () => void; label: string }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);
  return (
    <input
      ref={ref}
      type="checkbox"
      checked={checked}
      onChange={onChange}
      onClick={(e) => e.stopPropagation()}
      aria-label={label}
      className="h-3.5 w-3.5 cursor-pointer accent-[#3e8914] align-middle"
    />
  );
}

export function BulkBar({ count, noun, busy, onDelete, onClear }: { count: number; noun: string; busy: boolean; onDelete: () => void; onClear: () => void }) {
  if (!count) return null;
  return (
    <div role="region" aria-label="Selected rows" className="flex flex-wrap items-center gap-2 border-b border-red-200 bg-red-50 px-4 py-1.5 text-[11.5px]">
      <span className="font-bold text-red-700">{count} {noun}{count === 1 ? '' : 's'} selected</span>
      <button
        type="button"
        onClick={onDelete}
        disabled={busy}
        className="flex h-6 items-center gap-1.5 bg-red-600 px-3 text-[11px] font-bold text-white transition-colors hover:bg-red-700 disabled:opacity-60"
      >
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />} Delete selected
      </button>
      <button type="button" onClick={onClear} className="flex h-6 items-center gap-1 px-2 text-[11px] font-bold text-slate-600 hover:text-slate-900">
        <X className="h-3.5 w-3.5" /> Clear
      </button>
    </div>
  );
}
