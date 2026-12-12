import { LEAD_STATUS_LABELS, type LeadStatusValue } from "@/lib/types";

const STYLES: Record<LeadStatusValue, string> = {
  NEW: "bg-blue-100 text-blue-900",
  CONTACTED: "bg-purple-100 text-purple-900",
  PROPOSAL_SENT: "bg-amber-100 text-amber-900",
  WON: "bg-green-100 text-green-900",
  CLOSED: "bg-gray-200 text-gray-800",
};

export function LeadStatusBadge({ status }: { status: LeadStatusValue }) {
  return (
    <span className={`inline-block rounded px-2 py-0.5 text-xs font-semibold ${STYLES[status]}`}>
      {LEAD_STATUS_LABELS[status]}
    </span>
  );
}

const AUDIT_STYLES: Record<string, string> = {
  COMPLETED: "bg-green-100 text-green-900",
  PARTIAL: "bg-amber-100 text-amber-900",
  FAILED: "bg-red-100 text-red-900",
  PENDING: "bg-gray-200 text-gray-800",
};

export function AuditStatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-block rounded px-2 py-0.5 text-xs font-semibold ${AUDIT_STYLES[status] ?? AUDIT_STYLES.PENDING}`}>
      {status[0] + status.slice(1).toLowerCase()}
    </span>
  );
}
