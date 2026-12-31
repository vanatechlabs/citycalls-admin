// Which festival theme the app shows when two share days. The server sends
// them by priority, then by start, and the app takes the first that is live.

export interface ScheduledTheme {
  _id?: string;
  name: string;
  startsAt?: string;
  endsAt?: string;
  priority: number;
}

const DAY = 86400000;

/** True when `a` is shown on the days it shares with `b`. */
export function winsOver(a: ScheduledTheme, b: ScheduledTheme) {
  if (a.priority !== b.priority) return a.priority > b.priority;
  return Date.parse(a.startsAt ?? '') < Date.parse(b.startsAt ?? '');
}

/** The scheduled themes sharing days with this one. `hidden`: another one covers all of its days. */
export function sharedDays<T extends ScheduledTheme>(theme: ScheduledTheme, others: T[]): { theme: T; from: Date; to: Date; wins: boolean; hidden: boolean }[] {
  const start = Date.parse(theme.startsAt ?? '');
  const end = Date.parse(theme.endsAt ?? '');
  if (!(end > start)) return [];
  return others.flatMap((other) => {
    const from = Math.max(start, Date.parse(other.startsAt ?? ''));
    const to = Math.min(end, Date.parse(other.endsAt ?? ''));
    if (other._id === theme._id || !(to > from)) return [];
    const wins = winsOver(theme, other);
    return [{ theme: other, from: new Date(from), to: new Date(to), wins, hidden: !wins && to - from > end - start - DAY / 24 }];
  });
}
