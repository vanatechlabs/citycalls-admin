import type { AxiosError } from 'axios';
import Swal from 'sweetalert2';
import type { ApiErrorEnvelope } from '@/lib/api/client';
import { useBulkTransitionRegistrations, useTransitionRegistration, MoveStatus, Registration } from '@/lib/hooks/useRegistrations';
import { callMoves, CallMove, moveMeta, STATUS_META } from '@/lib/registrations/constants';
import { escapeHtml } from '@/lib/registrations/format';

// Brand-ish colour per target status for the choice buttons in the popup.
const CHOICE_COLOR: Record<CallMove, string> = {
  ACTIVE: '#4f46e5',
  PENDING: '#f97316',
  PENDING_PARTS: '#d97706',
  REOPENED: '#9333ea',
  CLOSED: '#3e8914',
  CANCELLED: '#dc2626',
};

// The popup: pick where to move to, write a note. null = cancelled.
async function askMove(options: CallMove[], { title, aboutHtml }: { title: string; aboutHtml: string }) {
  // One radio "pill" per allowed status (pre-selected when there's only one).
  const choices = options.map((status) => `
      <label style="flex:1 1 auto;display:flex;align-items:center;justify-content:center;gap:6px;cursor:pointer;border:2px solid ${CHOICE_COLOR[status]}33;padding:7px 10px;font-size:12px;font-weight:700;color:${CHOICE_COLOR[status]};background:${CHOICE_COLOR[status]}0d">
        <input type="radio" name="cc-status" value="${status}" ${options.length === 1 ? 'checked' : ''} style="accent-color:${CHOICE_COLOR[status]}" />
        ${escapeHtml(moveMeta(status).action)}
      </label>`).join('');

  const { value, isConfirmed } = await Swal.fire<{ status: CallMove; note: string }>({
    title,
    html: `${aboutHtml}
             <div style="text-align:left;font-size:11px;font-weight:700;text-transform:uppercase;color:#6b7280;margin:6px 0 4px">Move to</div>
             <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px">${choices}</div>
             <div style="text-align:left;font-size:11px;font-weight:700;text-transform:uppercase;color:#6b7280;margin-bottom:4px">Notes</div>
             <textarea id="cc-note" maxlength="1000" rows="4" style="width:100%;border:2px solid #d1d5db;padding:8px;font-size:13px;outline:none;resize:vertical"
               placeholder="${escapeHtml(moveMeta(options[0]).notePlaceholder)}"></textarea>`,
    showCancelButton: true,
    confirmButtonText: 'Update Status',
    confirmButtonColor: '#3e8914',
    cancelButtonColor: '#6b7280',
    focusConfirm: false,
    didOpen: (popup) => {
      // The note placeholder follows the chosen status.
      const note = popup.querySelector<HTMLTextAreaElement>('#cc-note');
      popup.querySelectorAll<HTMLInputElement>('input[name="cc-status"]').forEach((radio) => {
        radio.addEventListener('change', () => {
          if (note) note.placeholder = moveMeta(radio.value as CallMove).notePlaceholder;
        });
      });
      note?.focus();
    },
    preConfirm: () => {
      const popup = Swal.getPopup();
      const status = popup?.querySelector<HTMLInputElement>('input[name="cc-status"]:checked')?.value as CallMove | undefined;
      const note = popup?.querySelector<HTMLTextAreaElement>('#cc-note')?.value.trim() ?? '';
      if (!status) {
        Swal.showValidationMessage('Please choose the new status');
        return false;
      }
      if (!note) {
        Swal.showValidationMessage('Please write a note');
        return false;
      }
      return { status, note };
    },
  });
  return isConfirmed && value ? value : null;
}

// What the API takes for a move: Pending Parts is Pending with a tag.
function moveBody(move: CallMove): { status: MoveStatus; partPending?: boolean } {
  const status: MoveStatus = move === 'PENDING_PARTS' ? 'PENDING' : move;
  return status === 'PENDING' ? { status, partPending: move === 'PENDING_PARTS' } : { status };
}

function showFailure(error: unknown) {
  const envelope = (error as AxiosError<ApiErrorEnvelope>)?.response?.data;
  void Swal.fire({ icon: 'error', title: 'Could not change status', text: envelope?.message });
}

// Moving calls to another status, always with a note.
export function useStageTransition() {
  const transition = useTransitionRegistration();
  const bulkTransition = useBulkTransitionRegistrations();

  // One call. With `target` the status is fixed (e.g. a "Move to Active"
  // button); without it the popup lists every status the call can move to.
  // Resolves to the updated registration, or null if cancelled / failed.
  async function changeStatus(registration: Registration, target?: CallMove): Promise<Registration | null> {
    const options = target ? [target] : callMoves(registration);
    if (options.length === 0) return null;

    const lastNote = registration.lastNote
      ? `<div style="text-align:left;margin:0 0 10px;padding:8px 10px;background:#f6f9f4;border:1px solid #d9e7d3;font-size:12px">
           <b>Last note</b> <span style="color:#6b7280">— ${escapeHtml(registration.lastNote.by.name)}</span><br/>${escapeHtml(registration.lastNote.note)}
         </div>`
      : '';
    const now = registration.status === 'PENDING' && registration.partPending ? 'Pending Parts' : STATUS_META[registration.status].label;
    const move = await askMove(options, {
      title: target ? moveMeta(target).action : 'Change Call Status',
      aboutHtml: `<div style="font-size:13px;margin-bottom:10px"><b>${escapeHtml(registration.registrationNo)}</b> — ${escapeHtml(registration.fullName)}<br/>
               <span style="color:#6b7280">${escapeHtml(registration.serviceName)} · now <b>${now}</b></span></div>${lastNote}`,
    });
    if (!move) return null;

    try {
      const updated = await transition.mutateAsync({ id: registration._id, note: move.note, ...moveBody(move.status) });
      void Swal.fire({ icon: 'success', title: `Moved to ${moveMeta(move.status).listTitle}`, timer: 1500, showConfirmButton: false });
      return updated;
    } catch (error) {
      showFailure(error);
      return null;
    }
  }

  // Many calls with one note. Only moves every one of them can make are
  // offered. Resolves to true once done (some may still have been skipped).
  async function changeStatusOfMany(calls: Registration[]): Promise<boolean> {
    if (calls.length === 0) return false;
    if (calls.length === 1) return (await changeStatus(calls[0])) !== null;

    const [first, ...others] = calls.map(callMoves);
    const options = first.filter((move) => others.every((moves) => moves.includes(move)));
    if (options.length === 0) {
      void Swal.fire({
        icon: 'info',
        title: 'No common status to move to',
        text: 'The selected calls are in different statuses. Select calls of the same status (e.g. only New) and try again.',
        confirmButtonColor: '#3e8914',
      });
      return false;
    }
    const move = await askMove(options, {
      title: `Change Status of ${calls.length} Calls`,
      aboutHtml: '<div style="font-size:13px;margin-bottom:10px;color:#6b7280">All selected calls get the same status and the same note.</div>',
    });
    if (!move) return false;

    try {
      const { moved, failed } = await bulkTransition.mutateAsync({ ids: calls.map((call) => call._id), note: move.note, ...moveBody(move.status) });
      const title = `${moved} call${moved === 1 ? '' : 's'} moved to ${moveMeta(move.status).listTitle}`;
      if (failed.length === 0) {
        void Swal.fire({ icon: 'success', title, timer: 1700, showConfirmButton: false });
      } else {
        void Swal.fire({
          icon: 'warning',
          title,
          html: `<div style="text-align:left;font-size:13px;max-height:220px;overflow:auto"><b>${failed.length} not moved:</b><br/>${failed.map((f) => `<b>${escapeHtml(f.registrationNo)}</b> — ${escapeHtml(f.message)}`).join('<br/>')}</div>`,
          confirmButtonColor: '#3e8914',
        });
      }
      return true;
    } catch (error) {
      showFailure(error);
      return false;
    }
  }

  return { changeStatus, changeStatusOfMany, isPending: transition.isPending || bulkTransition.isPending };
}
