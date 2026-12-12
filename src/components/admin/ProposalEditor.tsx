"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { ProposalService } from "@/lib/types";
import { Spinner } from "../Spinner";

export interface ProposalFields {
  title: string;
  objectives: string;
  services: ProposalService[];
  deliverables: string;
  timeline: string;
  budgetAmount: string; // kept as text in the form
  currency: string;
  status: "DRAFT" | "FINAL";
}

const input = "mt-1 block w-full rounded-lg border border-gray-400 bg-white px-3 py-2 text-gray-900";
const CURRENCIES = ["PKR", "USD", "EUR", "GBP", "AED", "SAR"];

/** Step 2: edit every field, save, mark final, download PDF. */
export function ProposalEditor({
  proposalId,
  initial,
  hasLead,
  leadAlreadySent,
}: {
  proposalId: string;
  initial: ProposalFields;
  hasLead: boolean;
  leadAlreadySent: boolean;
}) {
  const router = useRouter();
  const [f, setF] = useState<ProposalFields>(initial);
  const [markSent, setMarkSent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  function set<K extends keyof ProposalFields>(k: K, v: ProposalFields[K]) {
    setF((prev) => ({ ...prev, [k]: v }));
    setDirty(true);
  }
  function setService(i: number, key: keyof ProposalService, v: string) {
    set(
      "services",
      f.services.map((s, idx) => (idx === i ? { ...s, [key]: v } : s)),
    );
  }

  async function save() {
    setMsg(null);
    const budget = f.budgetAmount.trim() === "" ? null : Number(f.budgetAmount);
    if (budget !== null && (!Number.isFinite(budget) || budget < 0)) {
      setMsg({ ok: false, text: "Budget must be a number of 0 or more (or left empty)." });
      return;
    }
    if (f.services.some((s) => !s.name.trim())) {
      setMsg({ ok: false, text: "Every service needs a name (or remove the empty row)." });
      return;
    }
    setSaving(true);
    const res = await fetch(`/api/admin/proposals/${proposalId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...f, budgetAmount: budget, markLeadProposalSent: markSent || undefined }),
    }).catch(() => null);
    const data = await res?.json().catch(() => null);
    setSaving(false);
    if (!res?.ok) {
      setMsg({ ok: false, text: data?.error?.message ?? "Couldn't save. Please try again." });
      return;
    }
    setDirty(false);
    setMarkSent(false);
    setMsg({ ok: true, text: "Saved." });
    router.refresh();
  }

  return (
    <div className="pb-28">
      <div className="space-y-5 rounded-xl border border-gray-200 bg-white p-5">
        <div>
          <label htmlFor="p-title" className="text-sm font-medium text-gray-900">Title</label>
          <input id="p-title" maxLength={200} className={input} value={f.title} onChange={(e) => set("title", e.target.value)} />
        </div>
        <div>
          <label htmlFor="p-objectives" className="text-sm font-medium text-gray-900">Objectives</label>
          <textarea id="p-objectives" rows={4} maxLength={4000} className={input} value={f.objectives} onChange={(e) => set("objectives", e.target.value)} />
        </div>

        <fieldset>
          <legend className="text-sm font-medium text-gray-900">Proposed services</legend>
          <ul className="mt-2 space-y-3">
            {f.services.map((s, i) => (
              <li key={i} className="rounded-lg border border-gray-200 p-3">
                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <label htmlFor={`svc-name-${i}`} className="text-xs font-medium text-gray-700">Service {i + 1} name</label>
                    <input id={`svc-name-${i}`} maxLength={120} className={input} value={s.name} onChange={(e) => setService(i, "name", e.target.value)} />
                  </div>
                  <button
                    type="button"
                    onClick={() => set("services", f.services.filter((_, idx) => idx !== i))}
                    disabled={f.services.length <= 1}
                    className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-800 hover:bg-gray-100 disabled:opacity-50"
                    aria-label={`Remove service ${i + 1}`}
                  >
                    Remove
                  </button>
                </div>
                <label htmlFor={`svc-desc-${i}`} className="mt-2 block text-xs font-medium text-gray-700">Description</label>
                <textarea id={`svc-desc-${i}`} rows={2} maxLength={1000} className={input} value={s.description} onChange={(e) => setService(i, "description", e.target.value)} />
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => set("services", [...f.services, { name: "", description: "" }])}
            disabled={f.services.length >= 20}
            className="mt-3 rounded-lg border border-brand-600 px-3 py-1.5 text-sm font-medium text-brand-800 hover:bg-brand-50 disabled:opacity-50"
          >
            + Add service
          </button>
        </fieldset>

        <div>
          <label htmlFor="p-deliverables" className="text-sm font-medium text-gray-900">Deliverables (one per line)</label>
          <textarea id="p-deliverables" rows={5} maxLength={4000} className={input} value={f.deliverables} onChange={(e) => set("deliverables", e.target.value)} />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-3">
            <label htmlFor="p-timeline" className="text-sm font-medium text-gray-900">Estimated timeline</label>
            <input id="p-timeline" maxLength={200} className={input} value={f.timeline} onChange={(e) => set("timeline", e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="p-budget" className="text-sm font-medium text-gray-900">Estimated budget</label>
            <input id="p-budget" inputMode="decimal" placeholder="e.g. 150000" className={input} value={f.budgetAmount} onChange={(e) => set("budgetAmount", e.target.value)} />
          </div>
          <div>
            <label htmlFor="p-currency" className="text-sm font-medium text-gray-900">Currency</label>
            <select id="p-currency" className={input} value={f.currency} onChange={(e) => set("currency", e.target.value)}>
              {[...new Set([f.currency, ...CURRENCIES])].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <p className="text-sm text-amber-900 sm:col-span-3">
            Timeline and budget are printed as <strong>estimates</strong>: “Estimate only — not a binding quote. Final scope
            and pricing are confirmed after a discovery call.”
          </p>
        </div>

        <div className="flex flex-col gap-3 border-t border-gray-100 pt-4">
          <label className="flex items-center gap-3 text-sm text-gray-900">
            <input
              type="checkbox"
              checked={f.status === "FINAL"}
              onChange={(e) => set("status", e.target.checked ? "FINAL" : "DRAFT")}
              className="h-4 w-4 accent-brand-700"
            />
            Mark as final (removes the DRAFT label from the PDF)
          </label>
          {hasLead && !leadAlreadySent && (
            <label className="flex items-center gap-3 text-sm text-gray-900">
              <input type="checkbox" checked={markSent} onChange={(e) => { setMarkSent(e.target.checked); setDirty(true); }} className="h-4 w-4 accent-brand-700" />
              I have sent this proposal — move the lead to “Proposal Sent” when I save
            </label>
          )}
        </div>
      </div>

      {/* Sticky save bar */}
      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-gray-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div aria-live="polite" className="text-sm">
            {msg ? (
              <span className={msg.ok ? "text-green-800" : "text-red-800"}>{msg.text}</span>
            ) : dirty ? (
              <span className="text-amber-900">Unsaved changes</span>
            ) : (
              <span className="text-gray-600">All changes saved</span>
            )}
          </div>
          <div className="flex gap-3">
            <a
              href={`/api/admin/proposals/${proposalId}/pdf`}
              aria-disabled={dirty}
              onClick={(e) => {
                if (dirty) {
                  e.preventDefault();
                  setMsg({ ok: false, text: "Save your changes before downloading the PDF." });
                }
              }}
              className="rounded-lg border border-brand-600 px-4 py-2 text-sm font-semibold text-brand-800 hover:bg-brand-50"
            >
              Download PDF
            </a>
            <button
              type="button"
              onClick={save}
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-700 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-70"
            >
              {saving && <Spinner />} Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
