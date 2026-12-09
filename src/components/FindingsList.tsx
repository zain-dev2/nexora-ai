import { CATEGORY_KEYS, CATEGORY_LABELS, type Finding } from "@/lib/types";
import { SeverityBadge } from "./SeverityBadge";

/** Findings grouped by category. Each item has an anchor id so AI recommendations can link to it. */
export function FindingsList({ findings, highlightId }: { findings: Finding[]; highlightId?: string | null }) {
  if (!findings.length) {
    return <p className="rounded-lg border border-gray-200 bg-white p-4 text-gray-700">No significant issues found. Nice work!</p>;
  }
  return (
    <div className="space-y-8">
      {CATEGORY_KEYS.map((cat) => {
        const items = findings.filter((f) => f.category === cat);
        if (!items.length) return null;
        return (
          <section key={cat} aria-labelledby={`cat-${cat}`}>
            <h3 id={`cat-${cat}`} className="text-lg font-semibold text-gray-900">
              {CATEGORY_LABELS[cat]} <span className="text-sm font-normal text-gray-600">({items.length})</span>
            </h3>
            <ul className="mt-3 space-y-3">
              {items.map((f) => (
                <li
                  key={f.id}
                  id={`finding-${f.id}`}
                  tabIndex={-1}
                  className={`scroll-mt-24 rounded-lg border bg-white p-4 transition ${
                    highlightId === f.id ? "border-brand-600 ring-2 ring-brand-200" : "border-gray-200"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="font-medium text-gray-900">{f.title}</p>
                    <SeverityBadge severity={f.severity} suffix="· based on Lighthouse score" />
                  </div>
                  {f.displayValue && <p className="mt-1 text-sm font-medium text-gray-800">Value: {f.displayValue}</p>}
                  {f.description && <p className="mt-1 text-sm text-gray-700">{f.description}</p>}
                  <p className="mt-2 flex flex-wrap gap-x-4 text-xs text-gray-600">
                    <span>Check id: {f.id}</span>
                    {f.learnMoreUrl && (
                      <a href={f.learnMoreUrl} target="_blank" rel="noopener noreferrer" className="text-brand-700 underline">
                        Learn more<span className="sr-only"> about {f.title} (opens in a new tab)</span>
                      </a>
                    )}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
