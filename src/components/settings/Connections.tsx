'use client';

import { useState } from 'react';
import { AlertTriangle, KeyRound } from 'lucide-react';
import { toast } from 'sonner';
import { ActionButton, EmptyNote, INPUT, LABEL, Panel, Pill } from '@/components/admin-kit/AdminKit';
import { useMe } from '@/lib/hooks/useAuth';
import { type Connection, type ConnectionField, type ConnectionValue, useConnections, useSaveConnection } from '@/lib/hooks/useConnections';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';

const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const shown = (field: ConnectionField): string | boolean => (field.type === 'switch' ? field.value === true : field.type === 'secret' || field.value === null ? '' : String(field.value));

/** Keys, passwords and campaign names of the outside services. Only a Super Admin gets them. */
export function Connections({ only }: { only?: string }) {
  const isSuperAdmin = useMe().data?.role === 'SUPER_ADMIN';
  const connections = useConnections(isSuperAdmin);
  if (!isSuperAdmin) return only ? <EmptyNote icon={<KeyRound className="h-5 w-5" />} title="Only a Super Admin can see these settings" /> : null;
  if (connections.isLoading) return <div className="h-40 animate-pulse bg-gray-100" aria-busy />;
  if (!connections.data) {
    return (
      <div className="border-2 border-gray-200 bg-white pb-6">
        <EmptyNote icon={<AlertTriangle className="h-5 w-5" />} title="Could not load the connections" text={apiErrorMessage(connections.error, 'Check your internet and try again.')} />
        <div className="flex justify-center"><ActionButton tone="outline" loading={connections.isFetching} onClick={() => void connections.refetch()}>Try again</ActionButton></div>
      </div>
    );
  }
  const groups = connections.data.filter((group) => !only || group.key === only);
  return (
    <Panel title={only ? 'Campaign names and AiSensy key' : 'Keys and connections'} icon={<KeyRound className="h-5 w-5" />} bodyClassName="p-4 sm:p-6">
      <p className="mb-4 text-sm text-[#475569]">Changes work at once; nothing has to be changed on the server. Clear a box to go back to the value kept on the server.</p>
      <div className="space-y-3">
        {groups.map((group) => (
          <details key={group.key} open={!!only} className="border-2 border-gray-200">
            <summary className="cursor-pointer px-4 py-3 font-bold text-[#233D4D]">
              <span className="mr-2">{group.title}</span>
              <GroupState group={group} />
            </summary>
            {/* Fresh boxes after every save. */}
            <ConnectionForm key={group.version} group={group} />
          </details>
        ))}
      </div>
    </Panel>
  );
}

function GroupState({ group }: { group: Connection }) {
  const main = group.fields.find((field) => field.key === 'enabled');
  if (group.fields.some((field) => field.unreadable)) return <Pill tone="red">A key must be entered again</Pill>;
  if (main) return main.value ? <Pill tone="green">On</Pill> : <Pill tone="gray">Off</Pill>;
  return group.fields.every((field) => field.source !== 'NONE') ? <Pill tone="green">Filled in</Pill> : <Pill tone="amber">Not complete</Pill>;
}

const without = <T,>(values: Record<string, T>, key: string) => Object.fromEntries(Object.entries(values).filter(([name]) => name !== key));

function ConnectionForm({ group }: { group: Connection }) {
  const save = useSaveConnection();
  // Only what was changed is sent, so a name can be fixed without typing the key again.
  const [changed, setChanged] = useState<Record<string, string | boolean>>({});
  const [removed, setRemoved] = useState<string[]>([]);
  const dirty = Object.keys(changed).length + removed.length > 0;

  const set = (field: ConnectionField, value: string | boolean) => {
    setRemoved((keys) => keys.filter((key) => key !== field.key));
    setChanged((values) => (value === shown(field) ? without(values, field.key) : { ...values, [field.key]: value }));
  };
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const values: Record<string, ConnectionValue | null> = Object.fromEntries(removed.map((key) => [key, null]));
    for (const [key, value] of Object.entries(changed)) values[key] = typeof value === 'string' ? value.trim() || null : value;
    try {
      await save.mutateAsync({ key: group.key, version: group.version, values });
      toast.success(`${group.title}: saved. It is used from now on.`);
    } catch { /* shown below */ }
  };

  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-4 border-t-2 border-gray-100 p-4" autoComplete="off">
      <p className="text-sm text-[#475569]">{group.about}</p>
      <div className="grid gap-4 md:grid-cols-2">
        {group.fields.map((field) => (
          <FieldRow key={field.key} id={`${group.key}-${field.key}`} field={field} disabled={save.isPending} value={changed[field.key] ?? shown(field)} removed={removed.includes(field.key)}
            onChange={(value) => set(field, value)}
            onRemove={() => { setChanged((values) => without(values, field.key)); setRemoved((keys) => [...keys, field.key]); }} />
        ))}
      </div>
      {save.isError && <p role="alert" className="text-sm font-semibold text-[#b91c1c]">{apiErrorMessage(save.error, 'Could not save. Please try again.')}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <ActionButton type="submit" tone="green" loading={save.isPending} disabled={!dirty}>Save</ActionButton>
        {dirty && <ActionButton tone="outline" disabled={save.isPending} onClick={() => { setChanged({}); setRemoved([]); }}>Undo</ActionButton>}
        {group.updatedAt && <span className="text-xs text-gray-500">Last saved {when(group.updatedAt)}{group.updatedByName && ` by ${group.updatedByName}`}</span>}
      </div>
    </form>
  );
}

function FieldRow({ id, field, value, removed, disabled, onChange, onRemove }: {
  id: string; field: ConnectionField; value: string | boolean; removed: boolean; disabled: boolean; onChange: (value: string | boolean) => void; onRemove: () => void;
}) {
  const secret = field.type === 'secret';
  if (field.type === 'switch') {
    return <label className="flex items-center gap-2 text-sm font-semibold text-[#334155] md:col-span-2"><input type="checkbox" className="h-4 w-4 accent-[#3e8914]" checked={value === true} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />{field.label}</label>;
  }
  const state = removed ? 'Will be removed when you save.' : field.source === 'PANEL' ? 'Saved here.' : field.source === 'SERVER' ? 'Kept on the server; a value saved here is used instead.' : 'Not filled in.';
  return (
    <div className="min-w-0">
      <label className={LABEL} htmlFor={id}>{field.label}</label>
      <input id={id} name={id} className={INPUT} disabled={disabled} maxLength={500} autoComplete={secret ? 'new-password' : 'off'} spellCheck={false}
        type={secret ? 'password' : 'text'} inputMode={field.type === 'number' ? 'numeric' : undefined}
        placeholder={secret && field.source !== 'NONE' && !removed ? '•••••••• saved (type to change it)' : ''}
        value={removed ? '' : String(value)} onChange={(e) => onChange(e.target.value)} />
      {field.unreadable && !removed && <p className="mt-1 text-xs font-semibold text-[#b91c1c]">This can no longer be read, because the server’s own secret changed. Enter it again.</p>}
      <p className="mt-1 text-xs text-gray-500">
        {field.help && `${field.help} `}{state}
        {secret && field.source === 'PANEL' && !removed && <button type="button" disabled={disabled} onClick={onRemove} className="ml-1 font-bold text-[#b91c1c] hover:underline">Remove</button>}
      </p>
    </div>
  );
}
