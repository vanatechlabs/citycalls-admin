import { UserRoundCheck } from 'lucide-react';
import { CallOwner, useCallOwners } from '@/lib/hooks/useRegistrations';
import { ownerGroups } from '@/lib/registrations/callOwner';
import { CallOwnerOptions } from '../shared/CallOwnerOptions';
import { Field } from '../shared/Field';
import { FormCard } from '../shared/FormCard';
import { FIELD_INPUT } from '../shared/styles';

// Who looks after this call: a branch, a sub-branch or an office user.
export function CallOwnerCard({ value, onChange, current }: { value: string; onChange: (key: string) => void; current?: CallOwner }) {
  const { data, isLoading } = useCallOwners();
  return (
    <FormCard icon={UserRoundCheck} title="Call Owner" hint="Who looks after this call — it can be changed any time from the list.">
      <Field label="Assign To">
        <select value={value} onChange={(e) => onChange(e.target.value)} className={FIELD_INPUT}>
          <option value="">{isLoading ? 'Loading…' : 'No owner yet'}</option>
          <CallOwnerOptions groups={ownerGroups(data, current)} />
        </select>
      </Field>
    </FormCard>
  );
}
