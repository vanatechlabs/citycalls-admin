'use client';

// The brand tabs of All Bookings / All Customer List, each in its own logo's
// colours (CityCalls green, HiGlow rose-gold, ClapPro amber) and written the
// way the logo is, so a brand is told apart at a glance.
const LOOKS = {
  CITY_CALLS: { first: 'City', second: 'Calls', color: '#88be1e', onText: '#13240a', accent: '#88be1e', restAccentFirst: true },
  HIGLOW: { first: 'Hi', second: 'Glow', color: '#c58d64', onText: '#ffffff', accent: '#e4bda2', restAccentFirst: false },
  HELP_NOW: { first: 'Clap', second: 'Pro', color: '#e8a000', onText: '#1f1500', accent: '#f5b82e', restAccentFirst: false },
} as const;

type Brand = keyof typeof LOOKS;

export function BrandTabs<T extends string>({ value, onChange, counts }: {
  value: T | '';
  onChange: (value: T | '') => void;
  /** Bookings / customers per brand, and 'ALL'. */
  counts?: Partial<Record<string, number>>;
}) {
  const count = (key: string) => {
    const n = counts?.[key];
    return n === undefined ? null : <span className="ml-1 text-[10px] font-semibold opacity-70">{n.toLocaleString('en-IN')}</span>;
  };
  return (
    <div role="group" aria-label="Brand" className="flex h-7 items-center gap-0.5 rounded-[4px] border border-white/15 bg-black/20 p-0.5">
      <button
        type="button"
        onClick={() => onChange('')}
        aria-pressed={value === ''}
        className={`h-full rounded-[3px] px-3 text-[11px] font-bold transition-colors ${value === '' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-200 hover:bg-white/10 hover:text-white'}`}
      >
        All{count('ALL')}
      </button>
      {(Object.keys(LOOKS) as Brand[]).map((brand) => {
        const look = LOOKS[brand];
        const on = value === brand;
        return (
          <button
            key={brand}
            type="button"
            onClick={() => onChange(brand as T)}
            aria-pressed={on}
            title={brand === 'HELP_NOW' ? 'ClapPro (Help Now)' : undefined}
            className="flex h-full items-center gap-1.5 rounded-[3px] border px-2.5 text-[11px] font-extrabold tracking-tight transition-colors"
            style={on
              ? { background: look.color, borderColor: look.color, color: look.onText, boxShadow: `0 2px 8px -2px ${look.color}` }
              : { background: `${look.color}1f`, borderColor: `${look.color}66`, color: '#f8fafc' }}
          >
            <span className="h-2 w-2 shrink-0 rounded-full ring-1 ring-white/40" style={{ background: on ? look.onText : look.color }} aria-hidden />
            <span>
              {/* Logo lettering: the coloured half as on each brand's logo */}
              <span style={on ? undefined : look.restAccentFirst ? { color: look.accent } : undefined}>{look.first}</span>
              <span style={on ? undefined : look.restAccentFirst ? undefined : { color: look.accent }}>{look.second}</span>
            </span>
            {count(brand)}
          </button>
        );
      })}
    </div>
  );
}
