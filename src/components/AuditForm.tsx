"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Spinner } from "./Spinner";

const STAGES = [
  { at: 0, text: "Checking the URL…" },
  { at: 3, text: "Running mobile audit…" },
  { at: 15, text: "Running desktop audit…" },
  { at: 38, text: "Saving results…" },
];

/** Quick client-side sanity check only; the server's URL guard is the real check. */
function looksLikeUrl(value: string): boolean {
  const v = value.trim();
  if (!v || v.length > 2048 || /\s/.test(v)) return false;
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(v) ? v : `https://${v}`);
    return (u.protocol === "http:" || u.protocol === "https:") && u.hostname.includes(".");
  } catch {
    return false;
  }
}

export function AuditForm() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearInterval(timer.current);
  }, []);

  const stage = [...STAGES].reverse().find((s) => elapsed >= s.at)!;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!looksLikeUrl(url)) {
      setError("Please enter a valid website address, like example.com.");
      return;
    }
    setLoading(true);
    setElapsed(0);
    timer.current = setInterval(() => setElapsed((s) => s + 1), 1000);

    try {
      const res = await fetch("/api/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim() }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.id) {
        setError(data?.error?.message ?? "Something went wrong. Please try again.");
        setLoading(false);
      } else {
        router.push(`/audit/${data.id}`);
        // keep the loading state while the results page loads
      }
    } catch {
      setError("We couldn't reach the server. Check your connection and try again.");
      setLoading(false);
    } finally {
      if (timer.current) clearInterval(timer.current);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="w-full" aria-describedby="audit-help">
      <label htmlFor="audit-url" className="block text-sm font-medium text-gray-900">
        Website address
      </label>
      <div className="mt-2 flex flex-col gap-3 sm:flex-row">
        <input
          id="audit-url"
          name="url"
          type="text"
          inputMode="url"
          autoComplete="url"
          placeholder="example.com"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          disabled={loading}
          aria-invalid={!!error}
          aria-describedby={error ? "audit-error audit-help" : "audit-help"}
          className="min-w-0 flex-1 rounded-lg border border-gray-400 bg-white px-4 py-3 text-base text-gray-900 placeholder:text-gray-500 disabled:bg-gray-100"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-700 px-6 py-3 font-semibold text-white hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {loading && <Spinner />}
          {loading ? "Auditing…" : "Run free audit"}
        </button>
      </div>
      <p id="audit-help" className="mt-2 text-sm text-gray-600">
        Public websites only. Audits usually take 20–60 seconds.
      </p>

      <div aria-live="polite" className="mt-3 min-h-6">
        {loading && (
          <p className="flex items-center gap-2 text-sm font-medium text-brand-800">
            <Spinner className="text-brand-700" />
            {stage.text} <span className="text-gray-600">({elapsed}s — this can take up to a minute)</span>
          </p>
        )}
        {error && !loading && (
          <div id="audit-error" role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">
            <p>{error}</p>
            <button type="submit" className="mt-2 font-semibold underline hover:no-underline">
              Try again
            </button>
          </div>
        )}
      </div>
    </form>
  );
}
