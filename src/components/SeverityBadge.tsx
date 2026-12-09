import type { Severity } from "@/lib/types";

const STYLES: Record<Severity, string> = {
  high: "bg-red-100 text-red-800 border-red-300",
  medium: "bg-amber-100 text-amber-900 border-amber-300",
  low: "bg-green-100 text-green-800 border-green-300",
};

export function SeverityBadge({ severity, suffix }: { severity: Severity; suffix?: string }) {
  return (
    <span className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-semibold ${STYLES[severity]}`}>
      {severity[0].toUpperCase() + severity.slice(1)}
      {suffix ? <span className="ml-1 font-normal">{suffix}</span> : null}
    </span>
  );
}
