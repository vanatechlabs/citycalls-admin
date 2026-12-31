'use client';

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { DataTable } from '@/components/ui/DataTable';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertTriangle, Download, Plus, Search, Trash2 } from 'lucide-react';

import { confirmAction } from '@/components/partners/confirmAction';
import { PartnerSheet } from '@/components/partners/PartnerSheet';
import { labelOf } from '@/components/partners/ProfileFields';
import { VendorForm } from '@/components/partners/VendorForm';
import { usePermission } from '@/lib/hooks/useAuth';
import { useIsSuperAdmin, useOnboardingOptions } from '@/lib/hooks/useSkills';
import { useVendors, Vendor, useDeleteVendor, useVendorPerformance } from '@/lib/hooks/useVendors';
import { downloadCsv } from '@/lib/csv';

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

export default function VendorsPage() {
  const router = useRouter();
  const { data: vendors, isLoading, isError } = useVendors();
  const deleteVendor = useDeleteVendor();
  const [searchTerm, setSearchTerm] = useState('');
  const [status, setStatus] = useState<StatusFilter>('ALL');
  const [category, setCategory] = useState('');
  const [adding, setAdding] = useState(false);
  const canAdd = usePermission('vendors', 'create');
  const superAdmin = useIsSuperAdmin();
  const { data: options } = useOnboardingOptions();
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
      if (category && !v.partnerProfile?.businessCategories.includes(category)) return false;
      if (!lowerQ) return true;
      return (
        v.companyName.toLowerCase().includes(lowerQ) ||
        v.contactPersons?.some((p) => p.name.toLowerCase().includes(lowerQ) || p.mobile.includes(lowerQ)) ||
        v.serviceAreas?.pinCodes?.some((pin) => pin.includes(lowerQ)) ||
        v.skills?.some((s) => s.toLowerCase().includes(lowerQ))
      );
    });
  }, [vendors, searchTerm, status, category]);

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

  const handleDelete = async (vendor: Vendor) => {
    // The answer of the server, also when it refuses, is shown by the shared API client.
    if (await confirmAction({ title: `Delete ${vendor.companyName}?`, text: 'It is removed for good. A vendor with jobs, payments or logins can only be switched off.', confirm: 'Delete' })) deleteVendor.mutate(vendor._id);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-1 mb-1.5 border-b border-border/50">
        <div>
          <h1 className="text-lg font-medium tracking-tight text-foreground">Vendors</h1>
          <p className="text-[13px] text-muted-foreground">Partner companies that do jobs with their own technicians.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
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
          {canAdd && <Button size="sm" className="h-8 gap-1.5" onClick={() => setAdding(true)}><Plus className="h-4 w-4" /> Add vendor</Button>}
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
          <div className="flex flex-wrap items-center gap-2">
            <select aria-label="Business category" className="h-8 rounded-md border border-input bg-background px-2 text-xs font-semibold" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">Every kind of work</option>
              {(options?.businessCategories ?? []).map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
            </select>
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
                {
                  key: 'work',
                  header: 'Work',
                  render: (item) => {
                    const work = item.partnerProfile?.businessCategories ?? [];
                    return work.length ? <span className="text-xs">{work.map((k) => labelOf(options?.businessCategories, k)).join(', ')}</span> : <span className="text-xs font-medium text-amber-700">Not filled in</span>;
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
                ...(superAdmin ? [{
                  key: 'actions',
                  header: 'Action',
                  render: (item: Vendor) => (
                    <Button variant="ghost" size="icon" aria-label={`Delete ${item.companyName}`} className="h-8 w-8 text-red-600 hover:text-red-700 hover:bg-red-50" onClick={(e) => { e.stopPropagation(); void handleDelete(item); }} disabled={deleteVendor.isPending}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  ),
                }] : []),
              ]}
            />
            </>
          )}
        </CardContent>
      </Card>

      <PartnerSheet open={adding} onClose={() => setAdding(false)} title="Add vendor" description="The company and the owner's login for the Vendor app are made together.">
        <VendorForm onClose={() => setAdding(false)} onSaved={(id) => router.push(`/dashboard/vendors/${id}`)} />
      </PartnerSheet>
    </div>
  );
}
