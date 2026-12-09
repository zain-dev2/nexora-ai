"use client";

import { useState } from "react";
import { BRAND } from "@/lib/brand";
import { Spinner } from "./Spinner";

const inputClass =
  "mt-1 block w-full rounded-lg border border-gray-400 bg-white px-3 py-2 text-gray-900 placeholder:text-gray-500";

/** "Request a follow-up" form. Creates (or updates) the lead for this audit. */
export function LeadForm({ auditId }: { auditId: string }) {
  const [form, setForm] = useState({ name: "", email: "", businessName: "", message: "", consent: false });
  const [status, setStatus] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [msg, setMsg] = useState("");

  function update<K extends keyof typeof form>(k: K, v: (typeof form)[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) {
      setStatus("error");
      setMsg("Please enter your name and email.");
      return;
    }
    if (!form.consent) {
      setStatus("error");
      setMsg("Please tick the consent box so we can contact you.");
      return;
    }
    setStatus("sending");
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ auditId, ...form }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setStatus("error");
        setMsg(data?.error?.message ?? "Something went wrong. Please try again.");
        return;
      }
      setStatus("done");
      setMsg(data.message);
    } catch {
      setStatus("error");
      setMsg("We couldn't reach the server. Please try again.");
    }
  }

  return (
    <section aria-labelledby="lead-heading" className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6">
      <h2 id="lead-heading" className="text-xl font-bold text-gray-900">
        Request a follow-up
      </h2>
      <p className="mt-1 text-sm text-gray-700">
        Want help fixing these issues? Leave your details and the {BRAND.company} team will get in touch. We use these
        details only to contact you about this audit — they are never included in the PDF or sent to the AI.
      </p>

      {status === "done" ? (
        <p role="status" className="mt-4 rounded-lg border border-green-300 bg-green-50 p-4 font-medium text-green-900">
          {msg}
        </p>
      ) : (
        <form onSubmit={submit} noValidate className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="lead-name" className="text-sm font-medium text-gray-900">
              Name <span aria-hidden>*</span>
            </label>
            <input id="lead-name" required maxLength={100} autoComplete="name" className={inputClass} value={form.name} onChange={(e) => update("name", e.target.value)} />
          </div>
          <div>
            <label htmlFor="lead-email" className="text-sm font-medium text-gray-900">
              Email <span aria-hidden>*</span>
            </label>
            <input id="lead-email" type="email" required maxLength={254} autoComplete="email" className={inputClass} value={form.email} onChange={(e) => update("email", e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="lead-business" className="text-sm font-medium text-gray-900">
              Business name <span className="font-normal text-gray-600">(optional)</span>
            </label>
            <input id="lead-business" maxLength={120} autoComplete="organization" className={inputClass} value={form.businessName} onChange={(e) => update("businessName", e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="lead-message" className="text-sm font-medium text-gray-900">
              Message <span className="font-normal text-gray-600">(optional)</span>
            </label>
            <textarea id="lead-message" rows={3} maxLength={1000} className={inputClass} value={form.message} onChange={(e) => update("message", e.target.value)} />
          </div>
          <div className="flex items-start gap-3 sm:col-span-2">
            <input
              id="lead-consent"
              type="checkbox"
              checked={form.consent}
              onChange={(e) => update("consent", e.target.checked)}
              className="mt-1 h-4 w-4 accent-brand-700"
            />
            <label htmlFor="lead-consent" className="text-sm text-gray-800">
              I agree {BRAND.company} may contact me about this audit.
            </label>
          </div>
          <div className="sm:col-span-2" aria-live="polite">
            {status === "error" && (
              <p role="alert" className="mb-3 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">
                {msg}
              </p>
            )}
            <button
              type="submit"
              disabled={status === "sending"}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-700 px-5 py-2.5 font-semibold text-white hover:bg-brand-800 disabled:opacity-70"
            >
              {status === "sending" && <Spinner />}
              {status === "sending" ? "Sending…" : "Request follow-up"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
