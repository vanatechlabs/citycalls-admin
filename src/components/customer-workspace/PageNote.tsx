import type { ReactNode } from 'react';
import Link from 'next/link';
import { Info } from 'lucide-react';

/** What a page is for, and where the everyday work happens instead. */
export function PageNote({ children }: { children: ReactNode }) {
  return <p className="mb-3 flex items-start gap-2 border-l-4 border-[#3e8914] bg-[#f0fdf4] px-3 py-2 text-xs text-[#334155]"><Info className="mt-px h-3.5 w-3.5 shrink-0 text-[#3e8914]" /><span>{children}</span></p>;
}

export const AllCustomersLink = ({ children = 'All Customers', show }: { children?: ReactNode; show?: string }) => (
  <Link href={`/dashboard/customer-profiles${show ? `?view=requests&show=${show}` : ''}`} className="font-bold text-blue-700 hover:underline">{children}</Link>
);
