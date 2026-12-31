'use client';

import { ArrowDown, ArrowUp, Home } from 'lucide-react';
import { ActionButton, INPUT, Panel } from '@/components/admin-kit/AdminKit';
import type { VendorAppHome, VendorHomeSection } from '@/lib/hooks/useVendorApp';

const SECTIONS: Record<VendorHomeSection, string> = {
  upcoming: 'Jobs', location: 'Location sharing', banners: 'Banners', performance: 'Performance', payouts: 'Payouts', help: 'Help & support',
};

/** Order, headings and visibility of the partner app's home screen. */
export default function PartnerHomeSections({ home, onChange }: { home: VendorAppHome; onChange: (home: VendorAppHome) => void }) {
  function move(i: number, to: number) {
    const order = [...home.order];
    [order[i], order[to]] = [order[to], order[i]];
    onChange({ ...home, order });
  }
  function title(key: VendorHomeSection, text: string) {
    const titles = { ...home.titles, [key]: text };
    if (!text) delete titles[key];
    onChange({ ...home, titles });
  }
  return (
    <Panel title="Home screen" icon={<Home className="h-5 w-5" />} bodyClassName="p-4 sm:p-6">
      <p className="mb-3 text-xs text-gray-600">From top to bottom. An empty heading keeps the app’s own.</p>
      <ul className="divide-y-2 divide-gray-100 border-2 border-gray-200">
        {home.order.map((key, i) => {
          const shown = !home.hidden.includes(key);
          return (
            <li key={key} className={`p-3 ${shown ? '' : 'bg-gray-50'}`}>
              <div className="mb-2 flex items-center gap-1.5">
                <label className="mr-auto flex items-center gap-2 text-sm font-bold text-[#233D4D]">
                  <input type="checkbox" checked={shown} disabled={key === 'upcoming'} onChange={() => onChange({ ...home, hidden: shown ? [...home.hidden, key] : home.hidden.filter((other) => other !== key) })} className="h-4 w-4 accent-[#3e8914]" />
                  {SECTIONS[key]}{key === 'upcoming' && <span className="text-xs font-normal text-gray-500">always shown</span>}
                </label>
                <ActionButton size="sm" tone="outline" aria-label={`Move ${SECTIONS[key]} up`} disabled={i === 0} onClick={() => move(i, i - 1)} icon={<ArrowUp className="h-3.5 w-3.5" />} />
                <ActionButton size="sm" tone="outline" aria-label={`Move ${SECTIONS[key]} down`} disabled={i === home.order.length - 1} onClick={() => move(i, i + 1)} icon={<ArrowDown className="h-3.5 w-3.5" />} />
              </div>
              <input aria-label={`Heading of ${SECTIONS[key]}`} value={home.titles[key] ?? ''} maxLength={40} disabled={!shown} placeholder="Heading (the app’s own)" onChange={(e) => title(key, e.target.value)} className={INPUT} />
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
