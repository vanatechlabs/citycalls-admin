import Swal from 'sweetalert2';

const COLOUR = { danger: '#dc2626', normal: '#3e8914' } as const;

/** Asks before something that is hard to undo. True when they said yes. */
export async function confirmAction(input: { title: string; text: string; confirm: string; tone?: keyof typeof COLOUR }): Promise<boolean> {
  const result = await Swal.fire({
    title: input.title,
    text: input.text,
    icon: 'warning',
    showCancelButton: true,
    confirmButtonText: input.confirm,
    confirmButtonColor: COLOUR[input.tone ?? 'danger'],
    cancelButtonColor: '#6b7280',
    focusCancel: true,
  });
  return result.isConfirmed;
}

/** Asks for a short reason. Null when they cancelled. */
export async function askReason(input: { title: string; text?: string; placeholder: string; confirm: string; tone?: keyof typeof COLOUR }): Promise<string | null> {
  const result = await Swal.fire({
    title: input.title,
    text: input.text,
    input: 'textarea',
    inputPlaceholder: input.placeholder,
    inputAttributes: { maxlength: '300' },
    inputValidator: (value) => (value.trim().length < 3 ? 'Write at least 3 letters.' : null),
    showCancelButton: true,
    confirmButtonText: input.confirm,
    confirmButtonColor: COLOUR[input.tone ?? 'danger'],
    cancelButtonColor: '#6b7280',
  });
  return result.isConfirmed ? String(result.value).trim() : null;
}
