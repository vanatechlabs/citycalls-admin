'use client';

import { useMemo, useRef, useState } from 'react';
import type { AxiosError } from 'axios';
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Copy, Plus, RotateCcw, Save, Search, Trash2, Upload, X } from 'lucide-react';
import Swal from 'sweetalert2';

import type { ApiErrorEnvelope } from '@/lib/api/client';
import { useUploadFile } from '@/lib/hooks/useFiles';
import { Content, FieldSpec, HiGlowSection, RefOption, useHiGlowRefOptions, useSaveHiGlowSection } from '@/lib/hooks/useHiGlowContent';
import { resolveMediaUrl } from '@/lib/registrations/format';
import { Field } from '@/components/registrations/shared/Field';
import { CARD, FIELD_INPUT, PRIMARY_BUTTON, SECONDARY_BUTTON } from '@/components/registrations/shared/styles';

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

// The default images are the HiGlow website's own files (/assets/...), so
// they're previewed from that website.
export const HIGLOW_ORIGIN = (process.env.NEXT_PUBLIC_HIGLOW_WEBSITE_URL ?? 'https://salon.citycalls.in').replace(/\/$/, '');

export function higlowImageUrl(image: string) {
  if (!image) return '';
  if (image.startsWith('/assets/') || image.startsWith('/logo')) return `${HIGLOW_ORIGIN}${image}`;
  return resolveMediaUrl(image);
}

type RefOptions = Record<'category' | 'service' | 'city', RefOption[]>;

// A new, empty list item for these fields.
function blankItem(fields: FieldSpec[]): Content {
  return Object.fromEntries(fields.map((f) => {
    switch (f.type) {
      case 'number': return [f.key, f.min ?? 0];
      case 'boolean': return [f.key, f.key === 'active' || f.key === 'visible'];
      case 'select': return [f.key, f.options[0]?.value ?? ''];
      case 'strings':
      case 'list': return [f.key, []];
      default: return [f.key, ''];
    }
  }));
}

// A list item's price chip: its service's price and time (packages, featured services…).
function itemMeta(field: Extract<FieldSpec, { type: 'list' }>, item: Content, refs: RefOptions) {
  const titleField = field.fields.find((f) => f.key === field.titleKey);
  if (titleField?.type !== 'ref') return undefined;
  return refs[titleField.source].find((o) => o.value === String(item[titleField.key] ?? ''))?.meta;
}

function itemTitle(field: Extract<FieldSpec, { type: 'list' }>, item: Content, index: number, refs: RefOptions) {
  const titleField = field.fields.find((f) => f.key === field.titleKey);
  const raw = field.titleKey ? String(item[field.titleKey] ?? '') : '';
  const label = titleField?.type === 'ref' ? refs[titleField.source].find((o) => o.value === raw)?.label ?? raw : raw;
  return label || `${field.itemLabel} ${index + 1}`;
}

// sectionKey here is the section's record id: an upload must be filed under a real record.
function ImageInput({ value, onChange, sectionKey, label }: { value: string; onChange: (v: string) => void; sectionKey: string; label: string }) {
  const input = useRef<HTMLInputElement>(null);
  const upload = useUploadFile('HIGLOW_WEBSITE', sectionKey, { skipGlobalToast: true });
  const [busy, setBusy] = useState(false);

  async function pick(file: File) {
    if (!IMAGE_TYPES.includes(file.type) || file.size > MAX_IMAGE_BYTES) {
      void Swal.fire({ icon: 'warning', title: 'Invalid image', text: 'Use a JPG, PNG or WebP image up to 10 MB.', confirmButtonColor: '#3e8914' });
      return;
    }
    setBusy(true);
    try {
      const uploaded = await upload.upload(file, 'WEBSITE_HIGLOW_IMAGE');
      onChange(uploaded.url);
    } catch (error) {
      const envelope = (error as AxiosError<ApiErrorEnvelope>)?.response?.data;
      void Swal.fire({ icon: 'error', title: 'Upload failed', text: envelope?.errors?.[0]?.message || envelope?.message || 'Please try again.', confirmButtonColor: '#3e8914' });
    } finally {
      setBusy(false);
    }
  }

  const preview = higlowImageUrl(value);
  return (
    <div className="flex flex-wrap items-start gap-3">
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={busy}
        className="flex h-20 w-28 shrink-0 flex-col items-center justify-center border-2 border-dashed border-[#3e8914]/40 bg-[#3e8914]/[0.03] text-center transition-colors hover:bg-[#3e8914]/[0.07] disabled:opacity-60"
        aria-label={`Upload ${label}`}
      >
        <input
          ref={input}
          type="file"
          accept={IMAGE_TYPES.join(',')}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void pick(file);
          }}
        />
        {busy ? <div className="h-4 w-4 animate-spin rounded-full border-2 border-[#3e8914] border-t-transparent" /> : <Upload className="h-4 w-4 text-[#3e8914]" />}
        <span className="mt-1 text-[10px] font-bold text-gray-700">{busy ? 'Uploading…' : value ? 'Change' : 'Upload'}</span>
      </button>
      {preview && (
        <div className="relative shrink-0 border-2 border-gray-200">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt={label} className="h-20 w-28 object-cover" />
          <button type="button" onClick={() => onChange('')} className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-white" aria-label={`Remove ${label}`}>
            <X className="h-2.5 w-2.5" strokeWidth={3} />
          </button>
        </div>
      )}
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder="…or paste an image link" className={`${FIELD_INPUT} min-w-[200px] flex-1`} />
    </div>
  );
}

function StringsInput({ field, value, onChange }: { field: Extract<FieldSpec, { type: 'strings' }>; value: string[]; onChange: (v: string[]) => void }) {
  const [draft, setDraft] = useState('');
  const full = value.length >= (field.maxItems ?? 50);
  const add = () => {
    const text = draft.trim();
    if (!text || full) return;
    onChange([...value, text]);
    setDraft('');
  };
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {value.map((item, i) => (
          <span key={`${item}-${i}`} className="inline-flex items-center gap-1 border border-[#3e8914]/30 bg-[#3e8914]/5 px-2 py-1 text-[11px] font-semibold text-gray-700">
            {item}
            <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))} className="text-red-500 hover:text-red-700" aria-label={`Remove ${item}`}>
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        {value.length === 0 && <span className="text-[11px] text-gray-400">None yet.</span>}
      </div>
      {!full && (
        <div className="flex gap-2">
          <input
            value={draft}
            maxLength={field.max ?? 200}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                add();
              }
            }}
            placeholder={`Add ${field.itemLabel.toLowerCase()} and press Enter`}
            className={FIELD_INPUT}
          />
          <button type="button" onClick={add} className={SECONDARY_BUTTON}><Plus className="h-3.5 w-3.5" /> Add</button>
        </div>
      )}
    </div>
  );
}

function ListInput({ field, value, onChange, sectionKey, refs, depth }: {
  field: Extract<FieldSpec, { type: 'list' }>;
  value: Content[];
  onChange: (v: Content[]) => void;
  sectionKey: string;
  refs: RefOptions;
  depth: number;
}) {
  const [open, setOpen] = useState<Set<number>>(() => new Set(value.length <= 3 && depth === 0 ? value.map((_, i) => i) : []));
  const [query, setQuery] = useState('');
  const toggle = (i: number) => setOpen((prev) => {
    const next = new Set(prev);
    if (next.has(i)) next.delete(i);
    else next.add(i);
    return next;
  });
  const move = (i: number, by: -1 | 1) => {
    const j = i + by;
    if (j < 0 || j >= value.length) return;
    const next = [...value];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
    setOpen(new Set([j]));
  };
  const remove = async (i: number) => {
    const res = await Swal.fire({
      icon: 'warning',
      title: `Remove this ${field.itemLabel.toLowerCase()}?`,
      text: itemTitle(field, value[i], i, refs),
      showCancelButton: true,
      confirmButtonText: 'Remove',
      confirmButtonColor: '#dc2626',
    });
    if (res.isConfirmed) {
      onChange(value.filter((_, j) => j !== i));
      setOpen(new Set());
    }
  };
  const full = value.length >= (field.maxItems ?? 100);
  const q = query.trim().toLowerCase();
  const shown = value.map((item, i) => ({ item, i })).filter(({ item, i }) => !q || itemTitle(field, item, i, refs).toLowerCase().includes(q));
  const button = 'flex h-7 w-7 items-center justify-center border-2 border-gray-200 bg-white text-gray-600 hover:bg-gray-50 disabled:opacity-30';

  return (
    <div className="space-y-2">
      {value.length > 8 && (
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={`Search ${value.length} ${field.label.toLowerCase()}…`} className={`${FIELD_INPUT} pl-8`} />
        </div>
      )}
      {shown.map(({ item, i }) => (
        <div key={i} className={`border-2 ${open.has(i) ? 'border-[#3e8914]/40' : 'border-gray-200'} bg-white`}>
          <div className="flex items-center gap-2 px-3 py-2">
            <button type="button" onClick={() => toggle(i)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
              {open.has(i) ? <ChevronDown className="h-4 w-4 shrink-0 text-[#3e8914]" /> : <ChevronRight className="h-4 w-4 shrink-0 text-gray-400" />}
              <span className="shrink-0 text-[10px] font-bold text-gray-400">#{i + 1}</span>
              <span className="truncate text-xs font-bold text-gray-800">{itemTitle(field, item, i, refs)}</span>
              {itemMeta(field, item, refs) && (
                <span className="shrink-0 border border-[#3e8914]/30 bg-[#3e8914]/10 px-1.5 py-px text-[10px] font-bold text-[#2f6b0f]">{itemMeta(field, item, refs)}</span>
              )}
              {item.active === false && <span className="shrink-0 border border-gray-300 bg-gray-100 px-1.5 text-[9px] font-bold uppercase text-gray-500">Inactive</span>}
            </button>
            <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className={button} aria-label="Move up"><ArrowUp className="h-3.5 w-3.5" /></button>
            <button type="button" onClick={() => move(i, 1)} disabled={i === value.length - 1} className={button} aria-label="Move down"><ArrowDown className="h-3.5 w-3.5" /></button>
            {!full && (
              <button type="button" onClick={() => onChange([...value.slice(0, i + 1), structuredClone(item), ...value.slice(i + 1)])} className={button} aria-label="Duplicate">
                <Copy className="h-3.5 w-3.5" />
              </button>
            )}
            <button type="button" onClick={() => void remove(i)} className="flex h-7 w-7 items-center justify-center border-2 border-red-200 bg-red-50 text-red-600 hover:bg-red-100" aria-label="Remove">
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
          {open.has(i) && (
            <div className="border-t-2 border-gray-100 p-3">
              <Fields fields={field.fields} value={item} onChange={(next) => onChange(value.map((v, j) => (j === i ? next : v)))} sectionKey={sectionKey} refs={refs} depth={depth + 1} />
            </div>
          )}
        </div>
      ))}
      {!full && (
        <button
          type="button"
          onClick={() => {
            onChange([...value, blankItem(field.fields)]);
            setOpen(new Set([value.length]));
            setQuery('');
          }}
          className="flex w-full items-center justify-center gap-1.5 border-2 border-dashed border-[#3e8914]/40 py-2 text-xs font-bold text-[#3e8914] hover:bg-[#3e8914]/5"
        >
          <Plus className="h-3.5 w-3.5" /> Add {field.itemLabel}
        </button>
      )}
    </div>
  );
}

function FieldInput({ field, value, onChange, sectionKey, refs, depth }: {
  field: FieldSpec;
  value: unknown;
  onChange: (v: unknown) => void;
  sectionKey: string;
  refs: RefOptions;
  depth: number;
}) {
  switch (field.type) {
    case 'text':
      return <input value={String(value ?? '')} maxLength={field.max ?? 300} placeholder={field.placeholder} onChange={(e) => onChange(e.target.value)} className={FIELD_INPUT} />;
    case 'textarea':
      return <textarea value={String(value ?? '')} maxLength={field.max ?? 300} rows={field.rows ?? 3} onChange={(e) => onChange(e.target.value)} className={`${FIELD_INPUT} resize-y`} />;
    case 'number':
      return (
        <input
          type="number"
          value={Number.isFinite(value as number) ? String(value) : ''}
          min={field.min}
          max={field.max}
          onChange={(e) => onChange(e.target.value === '' ? 0 : Number(e.target.value))}
          className={FIELD_INPUT}
        />
      );
    case 'boolean':
      return (
        <label className="flex w-fit cursor-pointer items-center gap-2 text-xs font-bold text-gray-700">
          <input type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 accent-[#3e8914]" />
          {value ? 'Yes' : 'No'}
        </label>
      );
    case 'image':
      return <ImageInput value={String(value ?? '')} onChange={onChange} sectionKey={sectionKey} label={field.label} />;
    case 'select':
      return (
        <select value={String(value ?? '')} onChange={(e) => onChange(e.target.value)} className={`${FIELD_INPUT} cursor-pointer`}>
          {field.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      );
    case 'ref': {
      const options = refs[field.source];
      const current = String(value ?? '');
      const meta = options.find((o) => o.value === current)?.meta;
      return (
        <>
          <select value={current} onChange={(e) => onChange(e.target.value)} className={`${FIELD_INPUT} cursor-pointer`}>
            <option value="">{field.optional ? '— None —' : `Choose ${field.label.toLowerCase()}…`}</option>
            {current && !options.some((o) => o.value === current) && <option value={current}>{current} (not found)</option>}
            {options.map((o) => <option key={o.value} value={o.value}>{o.meta ? `${o.label} — ${o.meta}` : o.label}</option>)}
          </select>
          {meta && (
            <p className="mt-1 text-[11px] font-semibold text-[#2f6b0f]">
              {meta} <span className="font-medium text-gray-400">— price and time from Services &amp; Prices</span>
            </p>
          )}
        </>
      );
    }
    case 'strings':
      return <StringsInput field={field} value={(value as string[]) ?? []} onChange={onChange} />;
    case 'list':
      return <ListInput field={field} value={(value as Content[]) ?? []} onChange={onChange} sectionKey={sectionKey} refs={refs} depth={depth} />;
  }
}

function Fields({ fields, value, onChange, sectionKey, refs, depth }: {
  fields: FieldSpec[];
  value: Content;
  onChange: (v: Content) => void;
  sectionKey: string;
  refs: RefOptions;
  depth: number;
}) {
  const wide = (f: FieldSpec) => ['textarea', 'image', 'strings', 'list'].includes(f.type);
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {fields.map((f) => (
        <Field
          key={f.key}
          label={f.type === 'list' ? `${f.label} (${((value[f.key] as unknown[]) ?? []).length})` : f.label}
          required={'required' in f && f.required}
          hint={f.hint}
          className={wide(f) ? 'md:col-span-2' : undefined}
        >
          <FieldInput field={f} value={value[f.key]} onChange={(v) => onChange({ ...value, [f.key]: v })} sectionKey={sectionKey} refs={refs} depth={depth} />
        </Field>
      ))}
    </div>
  );
}

const usesRefs = (fields: FieldSpec[]): boolean => fields.some((f) => f.type === 'ref' || (f.type === 'list' && usesRefs(f.fields)));

// The whole form of one HiGlow section, built from its spec.
export function HiGlowSectionEditor({ section }: { section: HiGlowSection }) {
  const [content, setContent] = useState<Content>(() => structuredClone(section.content));
  const [errors, setErrors] = useState<{ field: string; message: string }[]>([]);
  const save = useSaveHiGlowSection(section.key);
  const refs = useHiGlowRefOptions(usesRefs(section.spec.fields));
  const dirty = useMemo(() => JSON.stringify(content) !== JSON.stringify(section.content), [content, section.content]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErrors([]);
    try {
      await save.mutateAsync(content);
      void Swal.fire({ icon: 'success', title: 'Saved!', text: `${section.spec.label} is live on the website within a minute.`, confirmButtonColor: '#3e8914', timer: 1800, showConfirmButton: false });
    } catch (error) {
      const envelope = (error as AxiosError<ApiErrorEnvelope>)?.response?.data;
      const list = (envelope?.errors ?? []).map((er) => ({ field: er.field ?? '', message: er.message }));
      setErrors(list);
      void Swal.fire({ icon: 'error', title: 'Could not save', text: list[0] ? `${list[0].field}: ${list[0].message}` : envelope?.message, confirmButtonColor: '#3e8914' });
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 pb-20">
      {errors.length > 0 && (
        <div className="border-2 border-red-200 bg-red-50 p-3 text-xs text-red-700">
          <p className="mb-1 font-bold">Please fix these and save again:</p>
          <ul className="list-inside list-disc space-y-0.5">
            {errors.map((er, i) => <li key={i}><b>{er.field}</b> — {er.message}</li>)}
          </ul>
        </div>
      )}
      <div className={CARD}>
        <Fields fields={section.spec.fields} value={content} onChange={setContent} sectionKey={section.id} refs={refs} depth={0} />
      </div>
      <div className="sticky bottom-0 z-10 flex items-center gap-2 border-t-2 border-gray-200 bg-white/95 py-3 backdrop-blur">
        <span className={`text-[11px] font-bold ${dirty ? 'text-amber-600' : 'text-gray-400'}`}>{dirty ? 'Unsaved changes' : 'All changes saved'}</span>
        <div className="ml-auto flex gap-2">
          <button type="button" disabled={!dirty || save.isPending} onClick={() => { setContent(structuredClone(section.content)); setErrors([]); }} className={SECONDARY_BUTTON}>
            <RotateCcw className="h-3.5 w-3.5" /> Undo Changes
          </button>
          <button type="submit" disabled={!dirty || save.isPending} className={PRIMARY_BUTTON}>
            {save.isPending ? <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" /> : <Save className="h-3.5 w-3.5" />}
            {save.isPending ? 'Saving…' : `Save ${section.spec.label}`}
          </button>
        </div>
      </div>
    </form>
  );
}
