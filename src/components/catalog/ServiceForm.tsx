'use client';

import { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, Search } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { AppFormField } from '@/components/ui/AppFormField';
import { useCreateMaster, useMasters, Master } from '@/lib/hooks/useMasters';
import { automaticGroup } from '@/lib/catalog/serviceGroups';
import type { CatalogService, CreateCatalogServiceInput } from '@/lib/hooks/useCatalogServices';
import {
  DIAGNOSIS_GROUPS,
  DiagnosisField,
  getCategoryConfig,
} from '@/lib/catalog/categoryConfig';

const ALL_DIAGNOSIS_FIELDS = Object.keys(DIAGNOSIS_GROUPS) as DiagnosisField[];

const serviceSchema = z.object({
  name: z.string().min(2, 'Name is required'),
  description: z.string().optional(),
  categoryId: z.string().min(1, 'Select a category'),
  subCategoryId: z.string(),
  pricingMode: z.enum(['FIXED', 'HOURLY', 'ESTIMATE']),
  hourlyRate: z.number().min(0),
  basePrice: z.number().min(0),
  mrp: z.number().min(0),
  inspectionCharge: z.number().min(0),
  expectedDurationMinutes: z.number().min(1),
  warrantyPeriodDays: z.number().min(0),
  active: z.boolean(),
});
type ServiceFormValues = z.infer<typeof serviceSchema>;

const FIELD_LABEL = 'text-sm font-medium leading-none text-foreground';

interface PriceOptionRow { key: string; label: string; price: string; mrp: string }
const slugKey = (label: string) => label.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 40) || 'option';
const SELECT =
  'flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50';

interface ServiceFormProps {
  // Present when editing an existing service; absent on create.
  service?: CatalogService;
  submitLabel: string;
  isPending: boolean;
  errorMessage?: string;
  onSubmit: (input: CreateCatalogServiceInput) => void;
  onCancel: () => void;
}
export function ServiceForm({
  service,
  submitLabel,
  isPending,
  errorMessage,
  onSubmit,
  onCancel,
}: ServiceFormProps) {
  const { data: categories, isLoading: categoriesLoading } = useMasters(['SERVICE_CATEGORY']);
  const { data: diagnosisMasters, isLoading: diagnosisLoading } = useMasters(
    ALL_DIAGNOSIS_FIELDS.map((f) => DIAGNOSIS_GROUPS[f].masterType),
    { active: true },
  );

  // Admin-set variants with their own fixed price, e.g. 1 BHK / 2 BHK / 3 BHK.
  const [options, setOptions] = useState<PriceOptionRow[]>(
    (service?.pricing?.options ?? []).map((o) => ({ key: o.key, label: o.label, price: String(o.price), mrp: o.mrp ? String(o.mrp) : '' })),
  );
  const [optionError, setOptionError] = useState('');

  const [linkedIds, setLinkedIds] = useState<Record<DiagnosisField, string[]>>({
    complaintTypeIds: service?.complaintTypeIds ?? [],
    symptomIds: service?.symptomIds ?? [],
    defectIds: service?.defectIds ?? [],
    solutionTypeIds: service?.solutionTypeIds ?? [],
  });

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm<ServiceFormValues>({
    resolver: zodResolver(serviceSchema),
    defaultValues: {
      name: service?.name ?? '',
      description: service?.description ?? '',
      categoryId: service?.categoryId ?? '',
      subCategoryId: service?.subCategoryId ?? '',
      pricingMode: service?.pricing?.mode ?? 'FIXED',
      hourlyRate: service?.pricing?.hourlyRate ?? service?.pricing?.basePrice ?? 0,
      basePrice: service?.pricing?.basePrice ?? 0,
      mrp: service?.pricing?.mrp ?? 0,
      // Appliance repairs: the service charge (older records kept it in basePrice).
      inspectionCharge: service?.pricing?.inspectionCharge || service?.pricing?.basePrice || 0,
      expectedDurationMinutes: service?.expectedDurationMinutes ?? 60,
      warrantyPeriodDays: service?.warrantyPeriodDays ?? 0,
      // A new service is published straight away unless switched off here.
      active: service?.active ?? true,
    },
  });

  const categoryId = useWatch({ control, name: 'categoryId' });
  const selectedCategory = categories?.find((c) => c._id === categoryId);
  const config = getCategoryConfig(selectedCategory);
  const isAppliance = selectedCategory?.key === 'HOME_APPLIANCES' || /appliance/i.test(selectedCategory?.label ?? '');
  const pricingMode = useWatch({ control, name: 'pricingMode' });
  const hourly = selectedCategory?.key === 'HELP_NOW' && pricingMode === 'HOURLY';

  // Edit keeps an inactive-but-currently-assigned category selectable.
  // Sub-categories (a parent set) are picked in their own list below.
  const selectableCategories = useMemo(
    () => (categories ?? []).filter((c) => !c.parentId && (c.active || c._id === service?.categoryId)),
    [categories, service?.categoryId],
  );
  const subCategoryId = useWatch({ control, name: 'subCategoryId' });
  const serviceName = useWatch({ control, name: 'name' });
  const subCategories = useMemo(
    () => (categories ?? [])
      .filter((c) => c.parentId === categoryId && (c.active || c._id === service?.subCategoryId))
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.label.localeCompare(b.label)),
    [categories, categoryId, service?.subCategoryId],
  );
  const autoGroup = automaticGroup(serviceName ?? '', selectedCategory);
  const createMaster = useCreateMaster();
  const [newSub, setNewSub] = useState<string | null>(null);
  const [subError, setSubError] = useState('');

  const addSubCategory = async () => {
    const label = (newSub ?? '').trim();
    if (!selectedCategory || label.length < 2) { setSubError('Type a name for the sub-category'); return; }
    if (subCategories.some((c) => c.label.toLowerCase() === label.toLowerCase())) { setSubError(`“${label}” already exists — pick it from the list`); return; }
    const slug = label.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40);
    try {
      const created = await createMaster.mutateAsync({
        masterType: 'SERVICE_CATEGORY',
        key: `${selectedCategory.key ?? selectedCategory._id}__${slug}`,
        label,
        parentId: selectedCategory._id,
        sortOrder: subCategories.length + 1,
      });
      setValue('subCategoryId', created._id, { shouldDirty: true });
      setNewSub(null);
      setSubError('');
    } catch (err) {
      const e = err as { response?: { data?: { message?: string } } };
      setSubError(e.response?.data?.message ?? 'Could not add the sub-category');
    }
  };

  const submit = (values: ServiceFormValues) => {
    const usedOptions = isAppliance || hourly ? [] : options.filter((o) => o.label.trim() || o.price);
    const keys = new Set<string>();
    for (const option of usedOptions) {
      const key = option.key || slugKey(option.label);
      if (!option.label.trim() || !(Number(option.price) > 0)) { setOptionError('Every option needs a name and a price above ₹0'); return; }
      if (keys.has(key)) { setOptionError(`Two options are both called “${option.label}”`); return; }
      keys.add(key);
    }
    setOptionError('');
    // Groups the chosen category doesn't use are sent empty, so switching a
    // service to e.g. Beauty & Salon also clears links that no longer apply.
    const diagnosis = Object.fromEntries(
      ALL_DIAGNOSIS_FIELDS.map((f) => [f, config.diagnosis.includes(f) ? linkedIds[f] : []]),
    ) as Record<DiagnosisField, string[]>;

    onSubmit({
      name: values.name.trim(),
      description: values.description?.trim() ?? '',
      categoryId: values.categoryId,
      subCategoryId: subCategories.some((c) => c._id === values.subCategoryId) ? values.subCategoryId : null,
      ...diagnosis,
      pricing: {
        mode: selectedCategory?.key === 'HOME_APPLIANCES' ? 'ESTIMATE' : selectedCategory?.key === 'HELP_NOW' ? values.pricingMode === 'HOURLY' ? 'HOURLY' : 'FIXED' : 'FIXED',
        hourlyRate: values.hourlyRate,
        basePrice: values.basePrice,
        // Visiting charges are no longer billed anywhere.
        visitingCharge: 0,
        // Appliances: the service charge per appliance; parts are estimated later.
        inspectionCharge: isAppliance ? values.inspectionCharge : 0,
        emergencyCharge: service?.pricing?.emergencyCharge ?? 0,
        ...(values.mrp > 0 ? { mrp: values.mrp } : {}),
        options: usedOptions.map((o) => ({ key: o.key || slugKey(o.label), label: o.label.trim(), price: Number(o.price), ...(Number(o.mrp) > 0 ? { mrp: Number(o.mrp) } : {}) })),
      },
      expectedDurationMinutes: values.expectedDurationMinutes,
      warrantyPeriodDays: config.warranty
        ? values.warrantyPeriodDays
        : service?.warrantyPeriodDays ?? 0,
      active: values.active,
    });
  };

  return (
    <form onSubmit={handleSubmit(submit)} className="mx-auto max-w-4xl space-y-5">
      <Section title="Basic Details" description="What the customer sees when browsing this service.">
        <AppFormField
          label="Service Name"
          placeholder="e.g. AC Gas Refill"
          error={errors.name?.message}
          {...register('name')}
        />

        <div className="space-y-1.5">
          <label className={FIELD_LABEL}>Description</label>
          <textarea
            placeholder="What's included in this service, what to expect, etc."
            className="flex min-h-24 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            {...register('description')}
          />
        </div>

        <div className="space-y-1.5">
          <label className={FIELD_LABEL}>Category</label>
          <select className={SELECT} {...register('categoryId', { onChange: () => { setValue('subCategoryId', ''); setNewSub(null); } })}>
            <option value="">
              {categoriesLoading ? 'Loading categories...' : 'Select a category...'}
            </option>
            {selectableCategories.map((c) => (
              <option key={c._id} value={c._id}>
                {c.label}
                {c.active ? '' : ' (Inactive - currently assigned)'}
              </option>
            ))}
          </select>
          {errors.categoryId && (
            <p className="text-[0.8rem] font-medium text-destructive">{errors.categoryId.message}</p>
          )}
          {selectedCategory && (
            <p className="rounded-md bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">{config.label}:</span> {config.hint}
            </p>
          )}
        </div>

        {selectedCategory && (
          <div className="space-y-1.5">
            <label className={FIELD_LABEL}>Sub-category</label>
            <div className="flex gap-2">
              <select className={SELECT} {...register('subCategoryId')}>
                <option value="">Automatic — {autoGroup}</option>
                {subCategories.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.label}
                    {c.active ? '' : ' (Inactive)'}
                  </option>
                ))}
              </select>
              {newSub === null && (
                <Button type="button" variant="outline" size="sm" className="h-9 shrink-0" onClick={() => { setNewSub(''); setSubError(''); }}>
                  <Plus className="mr-1 h-4 w-4" /> New
                </Button>
              )}
            </div>
            {newSub !== null && (
              <div className="flex gap-2">
                <input
                  autoFocus
                  value={newSub}
                  maxLength={40}
                  placeholder={`New sub-category in ${selectedCategory.label}, e.g. Facials`}
                  onChange={(e) => setNewSub(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void addSubCategory(); } }}
                  className={SELECT}
                />
                <Button type="button" size="sm" className="h-9 shrink-0" disabled={createMaster.isPending} onClick={() => void addSubCategory()}>
                  {createMaster.isPending ? 'Adding…' : 'Add'}
                </Button>
                <Button type="button" variant="ghost" size="sm" className="h-9 shrink-0" onClick={() => { setNewSub(null); setSubError(''); }}>
                  Cancel
                </Button>
              </div>
            )}
            {subError && <p className="text-[0.8rem] font-medium text-destructive">{subError}</p>}
            <p className="text-xs text-muted-foreground">
              The app lists this category&apos;s services under sub-category headings.
              {subCategoryId ? ' This service shows under the one picked here.' : ` Left on Automatic, it shows under “${autoGroup}”, worked out from the service name.`}
            </p>
          </div>
        )}
      </Section>

      {selectedCategory?.key === 'HELP_NOW' && <div className="space-y-2">
        <label className={FIELD_LABEL}>Pricing mode</label>
        <select className={SELECT} {...register('pricingMode')}><option value="FIXED">Fixed package</option><option value="HOURLY">Hourly per helper</option></select>
        <AppFormField label="Hourly rate per helper (₹)" type="number" error={errors.hourlyRate?.message} {...register('hourlyRate', { valueAsNumber: true })} />
        <p className="text-xs text-muted-foreground">Confirmed bookings retain their agreed price. Other categories use fixed pricing; Home Appliances uses estimates.</p>
      </div>}
      <Section
        title="Pricing & Timing"
        description={isAppliance
          ? 'Customers pay a service charge per appliance after the visit; parts are added by the technician as an estimate they approve.'
          : 'A fixed price the customer can pay online while booking. No visiting charge is added.'}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {isAppliance ? (
            <AppFormField
              label="Service charge per appliance (₹)"
              type="number"
              error={errors.inspectionCharge?.message}
              {...register('inspectionCharge', { valueAsNumber: true })}
            />
          ) : !hourly && (
            <AppFormField
              label={options.length ? 'Price shown before an option is picked (₹)' : 'Fixed price (₹)'}
              type="number"
              error={errors.basePrice?.message}
              {...register('basePrice', { valueAsNumber: true })}
            />
          )}
          <AppFormField
            label="MRP / was price (₹, optional)"
            type="number"
            error={errors.mrp?.message}
            {...register('mrp', { valueAsNumber: true })}
          />
          <AppFormField
            label="Expected Duration (minutes)"
            type="number"
            error={errors.expectedDurationMinutes?.message}
            {...register('expectedDurationMinutes', { valueAsNumber: true })}
          />
          {config.warranty && (
            <AppFormField
              label="Warranty (days)"
              type="number"
              error={errors.warrantyPeriodDays?.message}
              {...register('warrantyPeriodDays', { valueAsNumber: true })}
            />
          )}
        </div>
      </Section>

      {!isAppliance && !hourly && (
        <Section
          title="Price options"
          description="Optional. Give each size or variant its own fixed price — e.g. pest control by flat size. The customer picks one while booking."
        >
          <div className="space-y-2">
            {options.map((option, i) => (
              <div key={i} className="grid grid-cols-[1fr_120px_120px_auto] items-end gap-2">
                <AppFormField label="Option" placeholder="e.g. 2 BHK" value={option.label}
                  onChange={(e) => setOptions((rows) => rows.map((row, j) => (j === i ? { ...row, label: e.target.value } : row)))} />
                <AppFormField label="Price (₹)" type="number" placeholder="1199" value={option.price}
                  onChange={(e) => setOptions((rows) => rows.map((row, j) => (j === i ? { ...row, price: e.target.value } : row)))} />
                <AppFormField label="MRP (₹)" type="number" placeholder="optional" value={option.mrp}
                  onChange={(e) => setOptions((rows) => rows.map((row, j) => (j === i ? { ...row, mrp: e.target.value } : row)))} />
                <Button type="button" variant="ghost" onClick={() => setOptions((rows) => rows.filter((_, j) => j !== i))}>Remove</Button>
              </div>
            ))}
            {optionError && <p className="text-[0.8rem] font-medium text-destructive">{optionError}</p>}
            <div className="flex flex-wrap gap-2 pt-1">
              <Button type="button" variant="outline" disabled={options.length >= 12} onClick={() => setOptions((rows) => [...rows, { key: '', label: '', price: '', mrp: '' }])}>+ Add option</Button>
              {options.length === 0 && (
                <Button type="button" variant="outline" onClick={() => setOptions(['1 BHK', '2 BHK', '3 BHK', '4 BHK'].map((label) => ({ key: slugKey(label), label, price: '', mrp: '' })))}>Use BHK sizes</Button>
              )}
            </div>
          </div>
        </Section>
      )}

      {config.diagnosis.length > 0 && (
        <Section
          title="Service Diagnosis Setup"
          description="Choose the active options customers and technicians can pick for this service."
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {config.diagnosis.map((field) => (
              <MasterPicker
                key={field}
                label={DIAGNOSIS_GROUPS[field].label}
                loading={diagnosisLoading}
                options={(diagnosisMasters ?? []).filter(
                  (m) => m.masterType === DIAGNOSIS_GROUPS[field].masterType,
                )}
                selectedIds={linkedIds[field]}
                onChange={(ids) => setLinkedIds((cur) => ({ ...cur, [field]: ids }))}
              />
            ))}
          </div>
        </Section>
      )}

      <Section title="Visibility">
        <label className="flex cursor-pointer items-center justify-between gap-4 rounded-md border bg-slate-50/60 p-3">
          <span>
            <span className="block text-sm font-medium text-foreground">Active</span>
            <span className="block text-[13px] text-muted-foreground">
              Active services are visible to customers in the app.
            </span>
          </span>
          <input
            type="checkbox"
            className="h-4 w-4 cursor-pointer rounded border-input accent-primary"
            {...register('active')}
          />
        </label>
      </Section>

      {errorMessage && (
        <div className="rounded-md border border-destructive/20 bg-destructive/10 p-3">
          <p className="text-sm font-medium text-destructive">{errorMessage}</p>
        </div>
      )}

      <div className="flex items-center justify-end gap-3 pb-4">
        <Button type="button" variant="outline" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" size="sm" disabled={isPending} className="min-w-30">
          {isPending ? 'Saving...' : submitLabel}
        </Button>
      </div>
    </form>
  );
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-xl border bg-white shadow-xs">
      <div className="border-b bg-muted/30 px-5 py-3">
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        {description && <p className="mt-0.5 text-[13px] text-muted-foreground">{description}</p>}
      </div>
      <div className="space-y-4 p-5">{children}</div>
    </section>
  );
}

function MasterPicker({
  label,
  loading,
  options,
  selectedIds,
  onChange,
}: {
  label: string;
  loading: boolean;
  options: Master[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
}) {
  const [query, setQuery] = useState('');
  const shown = query.trim()
    ? options.filter((o) => o.label.toLowerCase().includes(query.trim().toLowerCase()))
    : options;

  const toggle = (id: string) =>
    onChange(selectedIds.includes(id) ? selectedIds.filter((i) => i !== id) : [...selectedIds, id]);

  return (
    <fieldset className="min-w-0 rounded-lg border border-border bg-muted/20 p-3">
      <legend className="px-1 text-sm font-medium text-foreground">
        {label}
        {selectedIds.length > 0 && (
          <span className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
            {selectedIds.length}
          </span>
        )}
      </legend>
      <div className="relative mb-2">
        <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`Search ${label.toLowerCase()}...`}
          className="h-8 w-full rounded-md border border-input bg-background pl-7 pr-2 text-xs outline-none focus:border-ring focus:ring-1 focus:ring-ring"
        />
      </div>
      <div className="max-h-44 space-y-0.5 overflow-y-auto pr-1">
        {loading && <p className="py-2 text-xs text-muted-foreground">Loading options...</p>}
        {!loading && shown.length === 0 && (
          <p className="py-2 text-xs text-muted-foreground">No options found.</p>
        )}
        {shown.map((option) => (
          <label
            key={option._id}
            className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1.5 text-sm hover:bg-muted"
          >
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-input accent-primary"
              checked={selectedIds.includes(option._id)}
              onChange={() => toggle(option._id)}
            />
            <span className="min-w-0 truncate" title={option.label}>
              {option.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
