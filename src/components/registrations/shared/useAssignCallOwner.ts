import type { AxiosError } from 'axios';
import Swal from 'sweetalert2';
import type { ApiErrorEnvelope } from '@/lib/api/client';
import { Registration, useBulkCallOwner, useCallOwners } from '@/lib/hooks/useRegistrations';
import { ownerGroups, ownerKey, parseOwnerKey } from '@/lib/registrations/callOwner';
import { escapeHtml } from '@/lib/registrations/format';

// Opens a popup to give one call, or many selected ones, to a call owner (a
// branch, sub-branch or office user) — or to clear it. Resolves to true once saved.
export function useAssignCallOwner() {
  const { data: options, refetch } = useCallOwners();
  const save = useBulkCallOwner();

  async function assignOwner(calls: Registration[]): Promise<boolean> {
    if (calls.length === 0) return false;
    const choices = options ?? (await refetch()).data;
    if (!choices) {
      void Swal.fire({ icon: 'error', title: 'Could not load the call owners', text: 'Please try again.' });
      return false;
    }
    const single = calls.length === 1 ? calls[0] : undefined;
    const current = ownerKey(single?.callOwner);
    const groups = ownerGroups(choices, single?.callOwner)
      .map((group) => `<optgroup label="${escapeHtml(group.label)}">${group.items.map((item) => `<option value="${item.key}" ${item.key === current ? 'selected' : ''}>${escapeHtml(item.name)}</option>`).join('')}</optgroup>`)
      .join('');

    const { value, isConfirmed } = await Swal.fire<{ key: string }>({
      title: 'Assign Call Owner',
      html: `<div style="font-size:13px;margin-bottom:12px">${single
        ? `<b>${escapeHtml(single.registrationNo)}</b> — ${escapeHtml(single.fullName)}`
        : `<b>${calls.length} calls</b> selected`}</div>
             <div style="text-align:left;font-size:11px;font-weight:700;text-transform:uppercase;color:#6b7280;margin-bottom:4px">Call Owner</div>
             <select id="cc-owner" style="width:100%;border:2px solid #d1d5db;padding:9px;font-size:14px;outline:none;background:#fff">
               <option value="">— No owner —</option>${groups}
             </select>`,
      showCancelButton: true,
      confirmButtonText: 'Save Owner',
      confirmButtonColor: '#3e8914',
      cancelButtonColor: '#6b7280',
      focusConfirm: false,
      didOpen: (popup) => popup.querySelector<HTMLSelectElement>('#cc-owner')?.focus(),
      preConfirm: () => ({ key: Swal.getPopup()?.querySelector<HTMLSelectElement>('#cc-owner')?.value ?? '' }),
    });
    if (!isConfirmed || !value) return false;
    if (single && value.key === current) return true;

    try {
      const result = await save.mutateAsync({ ids: calls.map((call) => call._id), callOwner: parseOwnerKey(value.key) });
      void Swal.fire({
        icon: 'success',
        title: result.callOwner ? `Given to ${result.callOwner.name}` : 'Call owner removed',
        text: calls.length > 1 ? `${result.updated} calls updated` : undefined,
        timer: 1600,
        showConfirmButton: false,
      });
      return true;
    } catch (error) {
      const envelope = (error as AxiosError<ApiErrorEnvelope>)?.response?.data;
      void Swal.fire({ icon: 'error', title: 'Could not save the call owner', text: envelope?.errors?.[0]?.message ?? envelope?.message });
      return false;
    }
  }

  return { assignOwner };
}
