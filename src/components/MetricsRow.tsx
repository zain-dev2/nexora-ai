import { METRIC_KEYS, METRIC_LABELS, type NormalizedResult } from "@/lib/types";

export function MetricsRow({ metrics }: { metrics: NormalizedResult["metrics"] }) {
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {METRIC_KEYS.map((k) => (
        <div key={k} className="rounded-lg border border-gray-200 bg-white p-3">
          <dt className="text-xs font-medium text-gray-600">
            {METRIC_LABELS[k]} <span className="uppercase">({k === "speedIndex" ? "SI" : k})</span>
          </dt>
          <dd className="mt-1 text-lg font-semibold text-gray-900">{metrics[k]?.displayValue ?? "Not available"}</dd>
        </div>
      ))}
    </dl>
  );
}
