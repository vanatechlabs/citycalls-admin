import type { OwnerGroup } from '@/lib/registrations/callOwner';

// The <optgroup>s of a Call Owner dropdown. `by` = what an option's value is:
// its key ("BRANCH:…", to save) or just the id (to filter a list).
export function CallOwnerOptions({ groups, by = 'key' }: { groups: OwnerGroup[]; by?: 'key' | 'refId' }) {
  return groups.map((group) => (
    <optgroup key={group.label} label={group.label}>
      {group.items.map((item) => <option key={item.key} value={item[by]}>{item.name}</option>)}
    </optgroup>
  ));
}
