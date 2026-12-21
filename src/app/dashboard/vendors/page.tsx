'use client';

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { DataTable } from '@/components/ui/DataTable';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AppFormField } from '@/components/ui/AppFormField';
import { FormSheet } from '@/components/ui/FormSheet';
import { Pencil, Trash2, Search, Download, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';

import { useVendors, useCreateVendor, Vendor, useDeleteVendor, useVendorPerformance } from '@/lib/hooks/useVendors';

type StatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE' | 'BLACKLISTED' | 'KYC_PENDING';

/** What is still missing before a vendor can be settled with (GST, PAN, bank). */
function kycGaps(v: Vendor): string[] {
  return [
    !v.gst && 'GST',
    !v.pan && 'PAN',
    !(v.bankDetails?.accountNumber && v.bankDetails?.ifsc) && 'Bank',
  ].filter(Boolean) as string[];
}

function commissionText(v: Vendor): string {
  if (v.commissionModel === 'SERVICE_WISE') return `Service-wise (${v.serviceCommissionRates?.length ?? 0})`;
  return `${v.commissionRate ?? 0}% flat`;
}

// Excel-friendly CSV; leading =,+,-,@ neutralised so Excel never runs a formula.
function downloadCsv(filename: string, header: string[], rows: (string | number)[][]) {
  const cell = (v: string | number) => {
    const text = String(v);
    const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const csv = [header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function splitList(value?: string): string[] {
  return (value ?? '').split(',').map((v) => v.trim()).filter(Boolean);
}

const createVendorSchema = z.object({
  companyName: z.string().min(2, 'Company name is required'),
  contactName: z.string().min(1, 'Contact name is required'),
  contactMobile: z.string().min(10, 'Enter a valid mobile number'),
  pinCodes: z.string().optional(),
  gst: z.string().optional(),
  pan: z.string().optional(),
  commissionModel: z.enum(['FIXED', 'SERVICE_WISE']),
  commissionRate: z.number().min(0).max(100).optional(),
});
type CreateVendorValues = z.infer<typeof createVendorSchema>;

function OnboardVendorForm({ onClose }: { onClose: () => void }) {
  const createVendor = useCreateVendor();
  const { register, handleSubmit, formState: { errors } } = useForm<CreateVendorValues>({
    resolver: zodResolver(createVendorSchema),
    defaultValues: { commissionModel: 'FIXED' },
  });

  const onSubmit = (values: CreateVendorValues) => {
    createVendor.mutate(
      {
        companyName: values.companyName,
        contactPersons: [{ name: values.contactName, mobile: values.contactMobile }],
        serviceAreas: { pinCodes: splitList(values.pinCodes) },
        gst: values.gst || undefined,
        pan: values.pan || undefined,
        commissionModel: values.commissionModel,
        commissionRate: values.commissionRate,
      },
      { onSuccess: onClose }
    );
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <AppFormField label="Company / Agency Name" error={errors.companyName?.message} {...register('companyName')} />
      <AppFormField label="Primary Contact Name" error={errors.contactName?.message} {...register('contactName')} />
      <AppFormField label="Primary Contact Mobile" error={errors.contactMobile?.message} {...register('contactMobile')} />
      <AppFormField label="Service Area Pincodes (comma-separated)" placeholder="110001, 110002" {...register('pinCodes')} />
      <div className="grid grid-cols-2 gap-4">
        <AppFormField label="GST (Optional)" {...register('gst')} />
        <AppFormField label="PAN (Optional)" {...register('pan')} />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-sm font-medium">Commission Model</label>
          <select className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm" {...register('commissionModel')}>
            <option value="FIXED">Fixed</option>
            <option value="SERVICE_WISE">Service-wise</option>
          </select>
        </div>
        <AppFormField label="Commission Rate (%)" type="number" {...register('commissionRate', { valueAsNumber: true })} />
      </div>
      {createVendor.isError && <p className="text-sm text-destructive">{createVendor.error.response?.data?.message ?? 'Failed to onboard vendor.'}</p>}
      <Button type="submit" className="w-full" disabled={createVendor.isPending}>
        {createVendor.isPending ? 'Onboarding...' : 'Onboard Vendor'}
      </Button>
    </form>
  );
}

export default function VendorsPage() {
  const router = useRouter();
  const { data: vendors, isLoading, isError } = useVendors();
  const deleteVendor = useDeleteVendor();
  const [searchTerm, setSearchTerm] = useState('');
  const [status, setStatus] = useState<StatusFilter>('ALL');
  const { data: performance } = useVendorPerformance();
  const perfById = useMemo(() => new Map((performance ?? []).map((p) => [p.vendorId, p])), [performance]);

  // PIN codes served by more than one active vendor — dispatch may pick
  // either, so the office should know where vendors overlap.
  const overlapPins = useMemo(() => {
    const count = new Map<string, number>();
    for (const v of vendors ?? []) {
      if (!v.active || v.blacklisted) continue;
      for (const pin of new Set(v.serviceAreas?.pinCodes ?? [])) count.set(pin, (count.get(pin) ?? 0) + 1);
    }
    return new Set([...count].filter(([, n]) => n > 1).map(([pin]) => pin));
  }, [vendors]);

  const counts = useMemo(() => {
    const list = vendors ?? [];
    return {
      ALL: list.length,
      ACTIVE: list.filter((v) => v.active && !v.blacklisted).length,
      INACTIVE: list.filter((v) => !v.active && !v.blacklisted).length,
      BLACKLISTED: list.filter((v) => v.blacklisted).length,
      KYC_PENDING: list.filter((v) => kycGaps(v).length > 0).length,
    } satisfies Record<StatusFilter, number>;
  }, [vendors]);

  const filteredVendors = useMemo(() => {
    if (!vendors) return [];
    const lowerQ = searchTerm.trim().toLowerCase();
    return vendors.filter((v) => {
      const statusOk =
        status === 'ALL' ||
        (status === 'ACTIVE' && v.active && !v.blacklisted) ||
        (status === 'INACTIVE' && !v.active && !v.blacklisted) ||
        (status === 'BLACKLISTED' && v.blacklisted) ||
        (status === 'KYC_PENDING' && kycGaps(v).length > 0);
      if (!statusOk) return false;
      if (!lowerQ) return true;
      return (
        v.companyName.toLowerCase().includes(lowerQ) ||
        v.contactPersons?.some((p) => p.name.toLowerCase().includes(lowerQ) || p.mobile.includes(lowerQ)) ||
        v.serviceAreas?.pinCodes?.some((pin) => pin.includes(lowerQ)) ||
        v.skills?.some((s) => s.toLowerCase().includes(lowerQ))
      );
    });
  }, [vendors, searchTerm, status]);

  const exportCsv = () => {
    const header = ['Agency', 'Contact', 'Mobile', 'Status', 'Commission', 'KYC missing', 'Jobs total', 'Active jobs', 'Completed', 'Declined', 'Completed (30 days)', 'PIN codes'];
    const rows = filteredVendors.map((v) => {
      const p = perfById.get(v._id);
      return [
        v.companyName,
        v.contactPersons?.[0]?.name ?? '',
        v.contactPersons?.[0]?.mobile ?? '',
        v.blacklisted ? 'Blacklisted' : v.active ? 'Active' : 'Inactive',
        commissionText(v),
        kycGaps(v).join(' / ') || 'Complete',
        p?.total ?? 0,
        p?.active ?? 0,
        p?.completed ?? 0,
        p?.declined ?? 0,
        p?.completedLast30 ?? 0,
        (v.serviceAreas?.pinCodes ?? []).join(' '),
      ];
    });
    downloadCsv(`vendors-${new Date().toISOString().slice(0, 10)}.csv`, header, rows);
  };

  const handleDelete = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    deleteVendor.mutate(id, {
      onSuccess: () => toast.success('Vendor deleted successfully'),
      onError: () => toast.error('Failed to delete vendor'),
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between pb-1 mb-1.5 border-b border-border/50">
        <div>
          <h1 className="text-lg font-medium tracking-tight text-foreground">Vendors</h1>
          <p className="text-[13px] text-muted-foreground">Manage third-party service agencies and partners.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-2.5 top-2 h-4 w-4 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Search vendors..."
              className="w-64 pl-9 bg-background h-8 text-sm"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <Button variant="outline" size="sm" className="h-8 gap-1.5" onClick={exportCsv} disabled={!filteredVendors.length}>
            <Download className="h-4 w-4" /> Export CSV
          </Button>
          <FormSheet triggerLabel="Onboard Vendor" title="Onboard Vendor" description="Register a new vendor company.">
            {(close) => <OnboardVendorForm onClose={close} />}
          </FormSheet>
        </div>
      </div>

      <Card>
        <CardHeader className="space-y-3">
          <CardTitle>Vendor Directory</CardTitle>
          <div className="flex flex-wrap gap-2">
            {([
              ['ALL', 'All'],
              ['ACTIVE', 'Active'],
              ['INACTIVE', 'Inactive'],
              ['BLACKLISTED', 'Blacklisted'],
              ['KYC_PENDING', 'KYC pending'],
            ] as [StatusFilter, string][]).map(([key, text]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatus(key)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${status === key ? 'border-foreground bg-foreground text-background' : 'border-border bg-background text-muted-foreground hover:text-foreground'}`}
              >
                {text} <span className="ml-1 opacity-70">{counts[key]}</span>
              </button>
            ))}
          </div>
          {overlapPins.size > 0 && (
            <p className="flex items-center gap-1.5 text-xs text-amber-700">
              <AlertTriangle className="h-3.5 w-3.5" />
              {overlapPins.size} PIN code{overlapPins.size === 1 ? ' is' : 's are'} served by more than one active vendor: {[...overlapPins].slice(0, 8).join(', ')}{overlapPins.size > 8 ? '…' : ''}
            </p>
          )}
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center p-8 text-muted-foreground">Loading vendors...</div>
          ) : isError ? (
            <div className="flex justify-center p-8 text-destructive">Failed to load vendors.</div>
          ) : (
            <>
            <DataTable<Vendor>
              data={filteredVendors}
              pageSize={10}
              onRowClick={(item) => router.push(`/dashboard/vendors/${item._id}`)}
              columns={[
                { key: 'companyName', header: 'Agency Name' },
                { key: 'contactPersons', header: 'Primary Contact', render: (item) => item.contactPersons?.[0]?.name || 'N/A' },
                { key: 'mobile', header: 'Mobile', render: (item) => item.contactPersons?.[0]?.mobile || 'N/A' },
                {
                  key: 'serviceAreas',
                  header: 'Pin Codes Served',
                  render: (item) => {
                    const pins = item.serviceAreas?.pinCodes ?? [];
                    if (!pins.length) return 'N/A';
                    const shared = pins.filter((pin) => overlapPins.has(pin)).length;
                    return (
                      <span className="text-xs">
                        {pins.slice(0, 4).join(', ')}{pins.length > 4 ? ` +${pins.length - 4}` : ''}
                        {shared > 0 && item.active && !item.blacklisted && <span className="ml-1.5 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">{shared} shared</span>}
                      </span>
                    );
                  },
                },
                { key: 'commission', header: 'Commission', render: (item) => <span className="text-xs font-medium">{commissionText(item)}</span> },
                {
                  key: 'kyc',
                  header: 'KYC',
                  render: (item) => {
                    const gaps = kycGaps(item);
                    return gaps.length
                      ? <span className="text-xs font-medium text-amber-700">Missing {gaps.join(', ')}</span>
                      : <span className="text-xs font-medium text-emerald-700">Complete</span>;
                  },
                },
                {
                  key: 'performance',
                  header: 'Jobs',
                  render: (item) => {
                    const p = perfById.get(item._id);
                    if (!p) return <span className="text-xs text-muted-foreground">No jobs yet</span>;
                    const rate = p.total ? Math.round((p.completed / p.total) * 100) : 0;
                    return (
                      <div className="text-xs leading-tight">
                        <div className="font-semibold">{p.completed}/{p.total} done · {rate}%</div>
                        <div className="text-muted-foreground">{p.active} active · {p.declined} declined · {p.completedLast30} in 30d</div>
                      </div>
                    );
                  },
                },
                {
                  key: 'active',
                  header: 'Status',
                  render: (item) => (
                    <StatusBadge
                      label={item.blacklisted ? 'BLACKLISTED' : item.active ? 'ACTIVE' : 'INACTIVE'}
                      category={item.blacklisted ? 'error' : item.active ? 'success' : 'default'}
                    />
                  ),
                },
                {
                  key: 'actions',
                  header: 'Action',
                  render: (item) => (
                    <div className="flex items-center gap-2">
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-blue-600 hover:text-blue-700 hover:bg-blue-50" onClick={(e) => { e.stopPropagation(); router.push(`/dashboard/vendors/${item._id}`); }}>
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-red-600 hover:text-red-700 hover:bg-red-50" onClick={(e) => handleDelete(e, item._id)} disabled={deleteVendor.isPending}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  ),
                },
              ]}
            />
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
