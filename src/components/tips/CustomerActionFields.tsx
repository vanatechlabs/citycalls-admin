'use client';

import { LABEL, INPUT, SELECT, SELECT_ARROW } from '@/components/admin-kit/AdminKit';
import { useAllActiveCatalogServices } from '@/lib/hooks/useCatalogServices';
import { useAppCategories } from '@/lib/hooks/useStorefront';
import type { CardAction } from '@/lib/tips';

const ACTIONS: { type: string; label: string; needs?: string }[] = [
  { type: 'browse', label: 'All services' },
  { type: 'category', label: 'A category', needs: 'pick the category' },
  { type: 'service', label: 'A service', needs: 'pick the service' },
  { type: 'search', label: 'Search results', needs: 'write what to search for' },
  { type: 'tab', label: 'Another tab', needs: 'pick the tab' },
  { type: 'bookings', label: 'My bookings' },
  { type: 'support', label: 'Help & support' },
  { type: 'url', label: 'A web page', needs: 'write the web link' },
];
export const customerActionNeeds = (type: string) => ACTIONS.find((action) => action.type === type)?.needs;

/** What a tap on a customer app tip opens. */
export default function CustomerActionFields({ action, tabs, onChange }: { action: CardAction; tabs: { id: string; label: string }[]; onChange: (action: CardAction) => void }) {
  const services = useAllActiveCatalogServices();
  const categories = useAppCategories();
  const setValue = (value: string) => onChange({ type: action.type, value });
  // The app finds a category by words in its name, as in App Storefront.
  const lists: Record<string, { id: string; label: string }[] | undefined> = {
    service: services.data?.map((s) => ({ id: s._id, label: s.name })).sort((a, b) => a.label.localeCompare(b.label)),
    category: categories.data?.filter((c) => c.active).map((c) => ({ id: c.label.toLowerCase(), label: c.label })),
    tab: tabs,
  };
  const list = lists[action.type];
  const picks = action.type in lists;
  const value = action.value ?? '';
  return (
    <div className="space-y-2">
      <label className="block"><span className={LABEL}>The button opens</span>
        <select value={action.type} onChange={(e) => onChange({ type: e.target.value })} className={SELECT} style={{ backgroundImage: SELECT_ARROW }}>{ACTIONS.map((a) => <option key={a.type} value={a.type}>{a.label}</option>)}</select>
      </label>
      {picks && (
        <select aria-label="What to open" value={value} disabled={!list} onChange={(e) => setValue(e.target.value)} className={SELECT} style={{ backgroundImage: SELECT_ARROW }}>
          <option value="">{list ? 'Choose…' : 'Loading…'}</option>
          {value && list && !list.some((row) => row.id === value) && <option value={value}>{value}</option>}
          {list?.map((row) => <option key={row.id} value={row.id}>{row.label}</option>)}
        </select>
      )}
      {(action.type === 'search' || action.type === 'url') && (
        <input aria-label={action.type === 'url' ? 'Web link' : 'Search words'} value={value} maxLength={300} placeholder={action.type === 'url' ? 'https://…' : 'e.g. AC'} onChange={(e) => setValue(e.target.value)} className={INPUT} />
      )}
    </div>
  );
}
