'use client';

import { useMemo } from 'react';

import { useAllActiveCatalogServices } from '@/lib/hooks/useCatalogServices';
import { useMasters } from '@/lib/hooks/useMasters';

const BRAND_WORDS = {
  clappro: ['clappro', 'clap pro', 'help'],
  higlow: ['higlow', 'hi glow', 'salon', 'saloon', 'bliss', 'beauty'],
} as const;

interface BannerServicePickerProps {
  /** Selected service id; '' = automatic. */
  value: string;
  onChange: (serviceId: string) => void;
  /** Which tab the banner shows on: ClapPro / HiGlow banners list only their services. */
  scope: 'all' | 'clappro' | 'higlow';
  className: string;
  labelClassName: string;
}

/** "Banner tap opens" — the service the app opens when this banner is tapped. */
export function BannerServicePicker({ value, onChange, scope, className, labelClassName }: BannerServicePickerProps) {
  const { data: services, isLoading } = useAllActiveCatalogServices();
  const { data: categories } = useMasters(['SERVICE_CATEGORY']);

  const groups = useMemo(() => {
    const top = (categories ?? []).filter((c) => !c.parentId);
    const inScope = top.filter((c) => {
      if (scope === 'all') return true;
      const text = `${c.label} ${(c.key ?? '').replace(/_/g, ' ')}`.toLowerCase();
      return BRAND_WORDS[scope].some((w) => text.includes(w));
    });
    return inScope
      .map((c) => ({
        id: c._id,
        label: c.label,
        services: (services ?? []).filter((s) => s.categoryId === c._id).sort((a, b) => a.name.localeCompare(b.name)),
      }))
      .filter((g) => g.services.length > 0);
  }, [categories, services, scope]);

  const known = groups.some((g) => g.services.some((s) => s._id === value));

  return (
    <div>
      <label className={labelClassName}>Banner tap opens</label>
      <select value={value} onChange={(e) => onChange(e.target.value)} className={className}>
        <option value="">{isLoading ? 'Loading services…' : 'Automatic — the service that best matches the title'}</option>
        {value && !known && !isLoading && <option value={value}>Service no longer active</option>}
        {groups.map((g) => (
          <optgroup key={g.id} label={g.label}>
            {g.services.map((s) => (
              <option key={s._id} value={s._id}>{s.name}</option>
            ))}
          </optgroup>
        ))}
      </select>
      <p className="mt-1 text-xs text-gray-500">
        Customers who tap the banner land on this service&apos;s page. On Automatic, the app picks the service whose
        name matches the title (e.g. &ldquo;AC Service &amp; Repair&rdquo; opens AC Repair), or the category page for a general offer.
      </p>
    </div>
  );
}
