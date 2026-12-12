"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function NoteForm({ leadId }: { leadId: string }) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/admin/leads/${leadId}/notes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body }),
    }).catch(() => null);
    const data = await res?.json().catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      setError(data?.error?.message ?? "Couldn't save the note.");
      return;
    }
    setBody("");
    router.refresh();
  }

  return (
    <form onSubmit={submit}>
      <label htmlFor="note-body" className="text-sm font-medium text-gray-900">
        Add an internal note
      </label>
      <textarea
        id="note-body"
        rows={3}
        maxLength={2000}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        className="mt-1 block w-full rounded-lg border border-gray-400 px-3 py-2"
      />
      <div className="mt-2 flex items-center justify-between">
        <span className="text-xs text-gray-600">{body.length}/2000</span>
        <button
          type="submit"
          disabled={busy || !body.trim()}
          className="rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-60"
        >
          {busy ? "Saving…" : "Add note"}
        </button>
      </div>
      <div aria-live="polite">{error && <p className="mt-2 text-sm text-red-800">{error}</p>}</div>
    </form>
  );
}
