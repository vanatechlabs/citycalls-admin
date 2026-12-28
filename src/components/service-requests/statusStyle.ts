import { stageForStatus } from '@/lib/hooks/useServiceRequests';

// Service request status pills, coloured by stage (Open → Assigned → In Progress → Resolved).
const STAGE_STYLE: Record<string, string> = {
  Open: 'border-[#fca5a5] bg-[#fee2e2] text-[#b91c1c]',
  Assigned: 'border-[#bfdbfe] bg-[#eff6ff] text-[#1d4ed8]',
  'In Progress': 'border-[#ffe082] bg-[#fff8e1] text-[#b78103]',
  Resolved: 'border-[#a5d6a7] bg-[#e8f5e9] text-[#23714a]',
};
const CANCELLED_STYLE = 'border-gray-300 bg-gray-100 text-gray-600';

// "ASSIGNED_TO_BRANCH" → "Assigned To Branch"
export const statusText = (status: string) => status.toLowerCase().replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
export const statusStyle = (status: string) => (status === 'CANCELLED' ? CANCELLED_STYLE : STAGE_STYLE[stageForStatus(status) ?? ''] ?? CANCELLED_STYLE);
