'use client';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { UserCheck } from 'lucide-react';
import { useVendorTechnicians } from '@/lib/hooks/useVendors';
import { apiClient } from '@/lib/api/client';
import { apiErrorMessage } from '@/lib/hooks/useStorefront';
import { ActionButton, INPUT, LABEL, SELECT, SELECT_ARROW } from '@/components/admin-kit/AdminKit';

// Which of the vendor's own technicians goes to this job.
export function VendorTechnicianAllocation({ jobId, vendorId, assigned }: { jobId: string; vendorId: string; assigned?: string }) {
  const { data: staff, isLoading } = useVendorTechnicians(vendorId);
  const [selected, setSelected] = useState(assigned ?? '');
  const [reason, setReason] = useState('');
  const client = useQueryClient();
  const save = useMutation({
    mutationFn: () => apiClient.patch(`/service-requests/${jobId}/vendor-technician`, { technicianUserId: selected || null, reason }),
    onSuccess: () => {
      toast.success(selected ? 'Technician allocated' : 'Allocation cleared — the vendor manager will pick someone');
      void client.invalidateQueries({ queryKey: ['service-requests'] });
      void client.invalidateQueries({ queryKey: ['service-request', jobId] });
      void client.invalidateQueries({ queryKey: ['gate-access', jobId] });
    },
    onError: (err) => toast.error(apiErrorMessage(err, 'Could not allocate. Check the technician and add a reason for an active job.')),
  });
  const active = (staff ?? []).filter((t) => t.active);
  return (
    <section className="border-2 border-gray-100 bg-gray-50/60 p-4">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#233D4D]"><UserCheck className="h-4 w-4 text-[#3e8914]" />Vendor technician</h3>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div>
          <label className={LABEL} htmlFor={`vt-${jobId}`}>Technician</label>
          <select id={`vt-${jobId}`} className={SELECT} style={{ backgroundImage: SELECT_ARROW }} value={selected} disabled={isLoading || save.isPending} onChange={(e) => setSelected(e.target.value)}>
            <option value="">{isLoading ? 'Loading…' : active.length ? 'Unassigned — vendor manager will allocate' : 'No technicians added by this vendor'}</option>
            {active.map((t) => <option key={t._id} value={typeof t.userId === 'string' ? t.userId : t.userId._id}>{typeof t.userId === 'string' ? t.userId : t.userId.name}</option>)}
          </select>
        </div>
        <div>
          <label className={LABEL} htmlFor={`vr-${jobId}`}>Reason / handover note</label>
          <input id={`vr-${jobId}`} className={INPUT} placeholder="e.g. Nearest technician" value={reason} disabled={save.isPending} onChange={(e) => setReason(e.target.value)} />
        </div>
      </div>
      <div className="mt-3 flex justify-end">
        <ActionButton tone="green" size="sm" loading={save.isPending} disabled={selected === (assigned ?? '')} onClick={() => save.mutate()}>
          {save.isPending ? 'Saving…' : 'Save allocation'}
        </ActionButton>
      </div>
    </section>
  );
}
