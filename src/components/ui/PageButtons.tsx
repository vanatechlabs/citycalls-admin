import { ChevronLeft, ChevronRight } from 'lucide-react';
import { pageNumbers } from '@/lib/pageNumbers';

const BUTTON = 'flex h-[26px] min-w-[26px] items-center justify-center gap-0.5 rounded-[4px] border px-2 text-[11px] font-bold transition-colors';
const PLAIN = 'border-[#d8dce2] bg-white text-[#334155] hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white';

// "‹ Prev  1 2 … 6 7 … 11 12  Next ›" under a table.
export function PageButtons({ page, totalPages, onChange }: { page: number; totalPages: number; onChange: (page: number) => void }) {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center gap-[4px]">
      <button type="button" onClick={() => onChange(page - 1)} disabled={page <= 1} className={`${BUTTON} ${PLAIN}`} aria-label="Previous page">
        <ChevronLeft className="h-3 w-3" /> Prev
      </button>
      {pageNumbers(page, totalPages).map((p, i) =>
        p === null ? (
          <span key={`gap-${i}`} aria-hidden className="px-1 text-[12px] font-bold text-[#94a3b8]">…</span>
        ) : (
          <button
            key={p}
            type="button"
            onClick={() => onChange(p)}
            aria-label={`Page ${p}`}
            aria-current={p === page ? 'page' : undefined}
            className={`${BUTTON} ${p === page ? 'border-[#233D4D] bg-[#233D4D] text-white' : PLAIN}`}
          >
            {p}
          </button>
        )
      )}
      <button type="button" onClick={() => onChange(page + 1)} disabled={page >= totalPages} className={`${BUTTON} ${PLAIN}`} aria-label="Next page">
        Next <ChevronRight className="h-3 w-3" />
      </button>
    </nav>
  );
}
