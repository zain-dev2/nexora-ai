"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CATEGORY_LABELS, type AiRecommendation, type Finding } from "@/lib/types";
import { SeverityBadge } from "../SeverityBadge";
import { Spinner } from "../Spinner";

/** Step 1 of the proposal builder: tick the findings to address (high severity pre-ticked). */
export function FindingPicker({
  leadId,
  auditId,
  findings,
  aiRecs,
}: {
  leadId: string;
  auditId: string;
  findings: Finding[];
  aiRecs: AiRecommendation[] | null;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(findings.filter((f) => f.severity === "high").map((f) => f.id)),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function createDraft() {
    if (!selected.size) {
      setError("Pick at least one finding to include.");
      return;
    }
    setBusy(true);
    setError(null);
    const res = await fetch("/api/admin/proposals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ leadId, auditId, selectedFindingIds: [...selected] }),
    }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (!res?.ok || !data?.id) {
      setBusy(false);
      setError(data?.error?.message ?? "Couldn't create the draft. Please try again.");
      return;
    }
    router.push(`/admin/proposals/${data.id}`);
  }

  return (
    <div className="space-y-6">
      <fieldset className="rounded-xl border border-gray-200 bg-white p-5">
        <legend className="px-1 font-semibold text-gray-900">Measured findings</legend>
        {findings.length === 0 && <p className="text-sm text-gray-600">This audit has no findings.</p>}
        <ul className="mt-2 space-y-2">
          {findings.map((f) => (
            <li key={f.id} className="flex items-start gap-3">
              <input
                id={`f-${f.id}`}
                type="checkbox"
                checked={selected.has(f.id)}
                onChange={() => toggle(f.id)}
                className="mt-1 h-4 w-4 accent-brand-700"
              />
              <label htmlFor={`f-${f.id}`} className="flex flex-1 flex-wrap items-center gap-2 text-sm text-gray-900">
                {f.title}
                <span className="text-gray-600">({CATEGORY_LABELS[f.category]})</span>
                <SeverityBadge severity={f.severity} />
              </label>
            </li>
          ))}
        </ul>
      </fieldset>

      {aiRecs && aiRecs.length > 0 && (
        <fieldset className="rounded-xl border border-dashed border-brand-600 bg-white p-5">
          <legend className="px-1 font-semibold text-gray-900">AI recommendations (AI-generated)</legend>
          <ul className="mt-2 space-y-2">
            {aiRecs.map((r, i) => {
              const id = `ai:${i}`;
              return (
                <li key={id} className="flex items-start gap-3">
                  <input
                    id={`f-${id}`}
                    type="checkbox"
                    checked={selected.has(id)}
                    onChange={() => toggle(id)}
                    className="mt-1 h-4 w-4 accent-brand-700"
                  />
                  <label htmlFor={`f-${id}`} className="flex flex-1 flex-wrap items-center gap-2 text-sm text-gray-900">
                    {r.title} <SeverityBadge severity={r.priority} />
                  </label>
                </li>
              );
            })}
          </ul>
        </fieldset>
      )}

      <div aria-live="polite">{error && <p className="text-sm text-red-800">{error}</p>}</div>
      <button
        type="button"
        onClick={createDraft}
        disabled={busy}
        className="inline-flex items-center gap-2 rounded-lg bg-brand-700 px-5 py-2.5 font-semibold text-white hover:bg-brand-800 disabled:opacity-70"
      >
        {busy && <Spinner />} Create draft from {selected.size} selected
      </button>
    </div>
  );
}
