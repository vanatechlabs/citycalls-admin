import type { CallOwner, CallOwnerOptions, CallOwnerRef, CallOwnerType } from '@/lib/hooks/useRegistrations';

// A call owner as one <select> value: "BRANCH:665f…". '' = no owner.
export const ownerKey = (owner?: CallOwnerRef | null) => (owner ? `${owner.type}:${owner.refId}` : '');

export function parseOwnerKey(key: string): CallOwnerRef | null {
  const [type, refId] = key.split(':');
  return refId ? { type: type as CallOwnerType, refId } : null;
}

export const OWNER_TYPE_LABEL: Record<CallOwnerType, string> = { STAFF: 'Staff', BRANCH: 'Branch', SUB_BRANCH: 'Sub-branch' };

export interface OwnerGroup {
  label: string;
  items: { key: string; refId: string; name: string }[];
}

// Branches first, then sub-branches, then people. `current` keeps an owner
// that has since left (or was switched off) visible in the dropdown.
export function ownerGroups(options?: CallOwnerOptions, current?: CallOwner): OwnerGroup[] {
  const item = (type: CallOwnerType, refId: string, name: string) => ({ key: ownerKey({ type, refId }), refId, name });
  const groups: OwnerGroup[] = [
    { label: 'Branches', items: (options?.branches ?? []).map((b) => item('BRANCH', b.refId, b.name)) },
    { label: 'Sub-branches', items: (options?.subBranches ?? []).map((s) => item('SUB_BRANCH', s.refId, s.branch ? `${s.name} (${s.branch})` : s.name)) },
    { label: 'Staff', items: (options?.staff ?? []).map((s) => item('STAFF', s.refId, s.name)) },
  ].filter((group) => group.items.length > 0);
  if (current && !groups.some((group) => group.items.some((i) => i.key === ownerKey(current)))) {
    groups.unshift({ label: 'Current owner', items: [item(current.type, current.refId, current.name)] });
  }
  return groups;
}
