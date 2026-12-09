"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CATEGORY_KEYS, CATEGORY_LABELS, type Finding, type NormalizedResult, type Strategy } from "@/lib/types";
import { ScoreCard } from "./ScoreCard";
import { MetricsRow } from "./MetricsRow";
import { FindingsList } from "./FindingsList";
import { StrategyTabs } from "./StrategyTabs";
import { AiRecommendations, type AiData } from "./AiRecommendations";
import { Spinner } from "./Spinner";

/** Interactive part of the results page: tabs, scores, findings, AI panel. */
export function AuditResults({
  auditId,
  url,
  status,
  mobile,
  desktop,
  initialAi,
  providerName,
}: {
  auditId: string;
  url: string;
  status: "COMPLETED" | "PARTIAL" | "FAILED" | "PENDING";
  mobile: NormalizedResult | null;
  desktop: NormalizedResult | null;
  initialAi: AiData | null;
  providerName: string;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<Strategy>(mobile ? "mobile" : "desktop");
  const [highlight, setHighlight] = useState<string | null>(null);
  const [rerunning, setRerunning] = useState(false);
  const [rerunError, setRerunError] = useState<string | null>(null);

  const result = tab === "mobile" ? mobile : desktop;

  const findingsById = useMemo(() => {
    const m = new Map<string, Finding>();
    for (const r of [mobile, desktop]) for (const f of r?.findings ?? []) if (!m.has(f.id)) m.set(f.id, f);
    return m;
  }, [mobile, desktop]);

  function goToFinding(id: string) {
    const inCurrent = result?.findings.some((f) => f.id === id);
    if (!inCurrent) {
      const other: Strategy = tab === "mobile" ? "desktop" : "mobile";
      const otherResult = other === "mobile" ? mobile : desktop;
      if (otherResult?.findings.some((f) => f.id === id)) setTab(other);
    }
    setHighlight(id);
    // Wait for the tab to render, then scroll and move focus for keyboard users.
    setTimeout(() => {
      const el = document.getElementById(`finding-${id}`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      el?.focus({ preventScroll: true });
    }, 50);
  }

  async function rerun() {
    setRerunning(true);
    setRerunError(null);
    try {
      const res = await fetch("/api/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.id) {
        setRerunError(data?.error?.message ?? "The re-run failed. Please try again later.");
        setRerunning(false);
        return;
      }
      router.push(`/audit/${data.id}`);
    } catch {
      setRerunError("We couldn't reach the server. Please try again.");
      setRerunning(false);
    }
  }

  const missing = !mobile ? "Mobile" : !desktop ? "Desktop" : null;

  return (
    <div className="space-y-10">
      {status === "PARTIAL" && missing && (
        <div role="status" className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-900">
          <p>
            {missing} results couldn&apos;t be retrieved. {missing === "Mobile" ? "Desktop" : "Mobile"} results are shown.
          </p>
          <button
            type="button"
            onClick={rerun}
            disabled={rerunning}
            className="mt-2 inline-flex items-center gap-2 font-semibold underline disabled:opacity-70"
          >
            {rerunning && <Spinner />} {rerunning ? "Re-running full audit (up to a minute)…" : "Re-run the full audit"}
          </button>
          {rerunError && <p className="mt-2 text-sm text-red-800">{rerunError}</p>}
        </div>
      )}

      {/* ---- Measured results ---- */}
      <section aria-labelledby="measured-heading">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="measured-heading" className="text-xl font-bold text-gray-900">
              Measured results
            </h2>
            <p className="text-sm text-gray-600">Measured by Google PageSpeed Insights (Lighthouse).</p>
          </div>
          <StrategyTabs value={tab} onChange={setTab} available={{ mobile: !!mobile, desktop: !!desktop }} />
        </div>

        <div id="strategy-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="mt-6 space-y-8">
          {!result ? (
            <p className="rounded-lg border border-gray-200 bg-gray-50 p-4 text-gray-700">
              {tab === "mobile" ? "Mobile" : "Desktop"} results are not available for this audit.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {CATEGORY_KEYS.map((k) => (
                  <ScoreCard key={k} label={CATEGORY_LABELS[k]} score={result.scores[k]} />
                ))}
              </div>
              <p className="text-xs text-gray-600">90–100 good · 50–89 needs improvement · 0–49 poor</p>

              <div>
                <h3 className="mb-3 text-lg font-semibold text-gray-900">Core metrics</h3>
                <MetricsRow metrics={result.metrics} />
              </div>

              <div>
                <h3 className="mb-1 text-lg font-semibold text-gray-900">Findings</h3>
                <p className="mb-4 text-sm text-gray-600">
                  Checks that scored below 90. Severity is based on the Lighthouse score (below 50 = high, 50–89 = medium).
                </p>
                <FindingsList findings={result.findings} highlightId={highlight} />
              </div>
            </>
          )}
        </div>
      </section>

      {/* ---- AI interpretation (clearly separate) ---- */}
      <AiRecommendations
        auditId={auditId}
        initial={initialAi}
        findingsById={findingsById}
        onFindingClick={goToFinding}
        providerName={providerName}
      />
    </div>
  );
}
