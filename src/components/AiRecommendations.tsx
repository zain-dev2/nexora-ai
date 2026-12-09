"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AiRecommendation, Finding, Severity } from "@/lib/types";
import { Spinner } from "./Spinner";

export interface AiData {
  summary: string;
  recommendations: AiRecommendation[];
  model: string | null;
}

type State = { kind: "loading" } | { kind: "ready"; data: AiData } | { kind: "error"; message: string };

const GROUPS: { key: Severity; label: string; style: string }[] = [
  { key: "high", label: "High priority", style: "border-red-300 bg-red-50 text-red-900" },
  { key: "medium", label: "Medium priority", style: "border-amber-300 bg-amber-50 text-amber-900" },
  { key: "low", label: "Low priority", style: "border-green-300 bg-green-50 text-green-900" },
];

/**
 * AI panel. Loads AFTER the measured results are on screen; if it fails,
 * the measured results are untouched and the user can retry.
 */
export function AiRecommendations({
  auditId,
  initial,
  findingsById,
  onFindingClick,
  providerName,
}: {
  auditId: string;
  initial: AiData | null;
  findingsById: Map<string, Finding>;
  onFindingClick: (id: string) => void;
  providerName: string;
}) {
  const [state, setState] = useState<State>(initial ? { kind: "ready", data: initial } : { kind: "loading" });
  const started = useRef(false);

  const load = useCallback(async () => {
    setState({ kind: "loading" });
    try {
      const res = await fetch(`/api/audit/${auditId}/recommendations`, { method: "POST" });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.summary) {
        setState({
          kind: "error",
          message:
            data?.error?.message ??
            "AI recommendations are temporarily unavailable. Your measured results above are unaffected.",
        });
        return;
      }
      setState({ kind: "ready", data: { summary: data.summary, recommendations: data.recommendations, model: data.model } });
    } catch {
      setState({
        kind: "error",
        message: "AI recommendations are temporarily unavailable. Your measured results above are unaffected.",
      });
    }
  }, [auditId]);

  useEffect(() => {
    if (initial || started.current) return;
    started.current = true;
    void load();
  }, [initial, load]);

  return (
    <section
      aria-labelledby="ai-heading"
      className="rounded-2xl border-2 border-dashed border-brand-600 bg-brand-50/50 p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded bg-brand-700 px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-white">AI</span>
        <h2 id="ai-heading" className="text-xl font-bold text-gray-900">
          AI-generated recommendations
        </h2>
      </div>
      <p className="mt-1 text-sm text-gray-700">
        <strong>AI-generated interpretation</strong> of the measured findings — not a measurement, and it may be imperfect.
        {state.kind === "ready" && state.data.model ? ` Model: ${state.data.model}.` : ""} To write these, the audit findings
        for your URL (no personal details) are sent to {providerName}.
      </p>

      <div aria-live="polite" className="mt-4">
        {state.kind === "loading" && (
          <div>
            <p className="flex items-center gap-2 text-sm text-brand-800">
              <Spinner /> Writing recommendations from your measured results…
            </p>
            <div className="mt-4 space-y-3" aria-hidden>
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-16 animate-pulse rounded-lg bg-gray-200" />
              ))}
            </div>
          </div>
        )}

        {state.kind === "error" && (
          <div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-900">
            <p>{state.message}</p>
            <button
              type="button"
              onClick={() => void load()}
              className="mt-3 rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800"
            >
              Retry
            </button>
          </div>
        )}

        {state.kind === "ready" && (
          <div>
            <p className="text-gray-900">{state.data.summary}</p>
            {state.data.recommendations.length === 0 && (
              <p className="mt-3 text-gray-700">No recommendations — the audit found no significant issues.</p>
            )}
            {GROUPS.map((g) => {
              const recs = state.data.recommendations.filter((r) => r.priority === g.key);
              if (!recs.length) return null;
              return (
                <div key={g.key} className="mt-5">
                  <h3 className="font-semibold text-gray-900">{g.label}</h3>
                  <ul className="mt-2 space-y-3">
                    {recs.map((r, i) => (
                      <li key={i} className={`rounded-lg border p-4 ${g.style}`}>
                        <p className="font-semibold">{r.title}</p>
                        <p className="mt-1 text-gray-900">{r.action}</p>
                        <p className="mt-1 text-sm text-gray-800">
                          <span className="font-medium">Why it matters:</span> {r.businessReason}
                        </p>
                        <p className="mt-2 text-sm text-gray-800">
                          <span className="font-medium">Based on measured findings: </span>
                          {r.linkedFindingIds.map((id, idx) => (
                            <span key={id}>
                              {idx > 0 && ", "}
                              <button
                                type="button"
                                onClick={() => onFindingClick(id)}
                                className="text-brand-800 underline hover:no-underline"
                              >
                                {findingsById.get(id)?.title ?? id}
                              </button>
                            </span>
                          ))}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
