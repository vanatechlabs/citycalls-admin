'use client';

import { useState } from 'react';
import { Copy, Palette, Pencil, Plus, Save, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { ActionButton, EmptyNote, INPUT, LABEL, Panel } from '@/components/admin-kit/AdminKit';
import { confirmAction } from '@/components/partners/confirmAction';
import { usePermission } from '@/lib/hooks/useAuth';
import { type TipTheme, useDeleteTipTheme, useSaveTipTheme } from '@/lib/hooks/useAppContent';
import { useIsSuperAdmin } from '@/lib/hooks/useSkills';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import { DEFAULT_TIP_STYLE, type TipStyle } from '@/lib/tips';
import TipCardView from './TipCardView';
import TipStyleFields from './TipStyleFields';

const sample = (title: string) => ({ tag: 'Label', title, body: 'This is how the text of a card looks.', image: null, imagePosition: 'right', layout: 'wide', button: { text: 'Button', action: { type: 'browse' } } }) as const;

function ThemeEditor({ id, name: startName, style: startStyle, usedBy, onClose }: { id?: string; name: string; style: TipStyle; usedBy: number; onClose: () => void }) {
  const [name, setName] = useState(startName);
  const [style, setStyle] = useState(startStyle);
  const save = useSaveTipTheme();
  async function submit() {
    if (name.trim().length < 2) { toast.error('Give the theme a name'); return; }
    try {
      await save.mutateAsync({ id, name: name.trim(), style });
      toast.success(id && usedBy ? 'Theme saved. Every card that uses it changes too.' : 'Theme saved');
      onClose();
    } catch (error) { toast.error(apiErrorMessage(error, 'Could not save the theme. Try again.')); }
  }
  return (
    <Panel title={id ? 'Change theme' : 'New theme'} bodyClassName="p-4 sm:p-6" actions={<ActionButton size="sm" tone="outline" icon={<X className="h-3.5 w-3.5" />} onClick={onClose}>Cancel</ActionButton>}>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_358px]">
        <div className="space-y-4">
          <label className="block"><span className={LABEL}>Name</span><input value={name} maxLength={40} placeholder="e.g. Monsoon blue" onChange={(e) => setName(e.target.value)} className={INPUT} /></label>
          <TipStyleFields style={style} onChange={setStyle} />
          {id && usedBy > 0 && <p className="text-sm text-gray-600">{usedBy === 1 ? 'One card uses this theme and changes with it.' : `${usedBy} cards use this theme and change with it.`}</p>}
          <ActionButton tone="green" icon={<Save className="h-4 w-4" />} loading={save.isPending} onClick={() => void submit()}>{save.isPending ? 'Saving…' : 'Save theme'}</ActionButton>
        </div>
        <div><span className={LABEL}>Preview</span><TipCardView card={sample('A heading on this theme')} style={style} /></div>
      </div>
    </Panel>
  );
}

/** Ready-made looks and the office's own. */
export default function ThemesView({ themes }: { themes: TipTheme[] }) {
  const mayEdit = usePermission('marketing', 'edit');
  const mayCreate = usePermission('marketing', 'create');
  const isSuperAdmin = useIsSuperAdmin();
  const remove = useDeleteTipTheme();
  const [editing, setEditing] = useState<{ id?: string; name: string; style: TipStyle; usedBy: number } | null>(null);

  async function erase(theme: TipTheme) {
    if (!(await confirmAction({ title: `Delete “${theme.name}”?`, text: 'The theme is gone for good.', confirm: 'Delete' }))) return;
    try { await remove.mutateAsync(theme._id); toast.success('Theme deleted'); } catch (error) { toast.error(apiErrorMessage(error, 'Could not delete the theme.')); }
  }

  if (editing) return <ThemeEditor {...editing} onClose={() => setEditing(null)} />;
  return (
    <Panel title={`Themes (${themes.length})`} icon={<Palette className="h-5 w-5" />} bodyClassName="p-4 sm:p-6"
      actions={mayCreate && <ActionButton size="sm" tone="navy" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => setEditing({ name: '', style: DEFAULT_TIP_STYLE, usedBy: 0 })}>New theme</ActionButton>}>
      <p className="mb-4 text-sm text-gray-600">Looks for the tips of the customer app and the banners of the partner app. A theme you make here works on phones that already have the app.</p>
      {themes.length === 0 ? (
        <EmptyNote icon={<Palette className="h-5 w-5" />} title="No themes yet" text={isSuperAdmin ? 'Make your own with “New theme”. Ready-made ones can be loaded with the setup button on the Dashboard.' : 'Make your own with “New theme”.'} />
      ) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {themes.map((theme) => (
            <li key={theme._id} className="min-w-0 border-2 border-gray-200 p-3">
              <TipCardView card={sample(theme.name)} style={theme.style} />
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <span className="mr-auto text-xs text-gray-600">{theme.usedBy === 0 ? 'Not used' : theme.usedBy === 1 ? 'Used by 1 card' : `Used by ${theme.usedBy} cards`}</span>
                {mayEdit && <ActionButton size="sm" tone="outline" icon={<Pencil className="h-3.5 w-3.5" />} onClick={() => setEditing({ id: theme._id, name: theme.name, style: theme.style, usedBy: theme.usedBy })}>Change</ActionButton>}
                {mayCreate && <ActionButton size="sm" tone="outline" icon={<Copy className="h-3.5 w-3.5" />} onClick={() => setEditing({ name: `${theme.name} copy`.slice(0, 40), style: theme.style, usedBy: 0 })}>Copy</ActionButton>}
                {isSuperAdmin && <ActionButton size="sm" tone="ghostRed" aria-label={`Delete ${theme.name}`} title={theme.usedBy ? 'Give the cards that use it another theme first' : undefined} disabled={theme.usedBy > 0 || remove.isPending} icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => void erase(theme)} />}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
