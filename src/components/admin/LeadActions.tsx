"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LEAD_STATUSES, LEAD_STATUS_LABELS, type LeadStatusValue } from "@/lib/types";

interface UserOption {
  id: string;
  name: string;
  role: string;
}

/** Status dropdown (everyone), assign dropdown + delete (ADMIN only - also enforced by the API). */
export function LeadActions({
  leadId,
  status,
  assignedToId,
  isAdmin,
  users,
}: {
  leadId: string;
  status: LeadStatusValue;
  assignedToId: string | null;
  isAdmin: boolean;
  users: UserOption[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function patch(body: Record<string, unknown>, success: string) {
    setBusy(true);
    setMsg(null);
    const res = await fetch(`/api/admin/leads/${leadId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => null);
    const data = await res?.json().catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      setMsg({ ok: false, text: data?.error?.message ?? "Couldn't save. Please try again." });
      return;
    }
    setMsg({ ok: true, text: success });
    router.refresh();
  }

  async function remove() {
    if (!confirm("Delete this lead and its notes? The audit itself is kept.")) return;
    setBusy(true);
    const res = await fetch(`/api/admin/leads/${leadId}`, { method: "DELETE" }).catch(() => null);
    setBusy(false);
    if (res?.ok) {
      router.push("/admin/leads");
      router.refresh();
    } else {
      setMsg({ ok: false, text: "Couldn't delete the lead." });
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="lead-status" className="text-sm font-medium text-gray-900">
          Status
        </label>
        <select
          id="lead-status"
          defaultValue={status}
          disabled={busy}
          onChange={(e) => patch({ status: e.target.value }, "Status updated.")}
          className="mt-1 block w-full rounded-lg border border-gray-400 bg-white px-3 py-2"
        >
          {LEAD_STATUSES.map((s) => (
            <option key={s} value={s}>
              {LEAD_STATUS_LABELS[s]}
            </option>
          ))}
        </select>
      </div>

      {isAdmin && (
        <div>
          <label htmlFor="lead-assign" className="text-sm font-medium text-gray-900">
            Assigned to
          </label>
          <select
            id="lead-assign"
            defaultValue={assignedToId ?? ""}
            disabled={busy}
            onChange={(e) => patch({ assignedToId: e.target.value || null }, "Assignment updated.")}
            className="mt-1 block w-full rounded-lg border border-gray-400 bg-white px-3 py-2"
          >
            <option value="">Unassigned</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.role.toLowerCase()})
              </option>
            ))}
          </select>
        </div>
      )}

      <div aria-live="polite" className="min-h-5 text-sm">
        {msg && <p className={msg.ok ? "text-green-800" : "text-red-800"}>{msg.text}</p>}
      </div>

      {isAdmin && (
        <button
          type="button"
          onClick={remove}
          disabled={busy}
          className="rounded-lg border border-red-300 px-3 py-1.5 text-sm font-medium text-red-800 hover:bg-red-50 disabled:opacity-60"
        >
          Delete lead
        </button>
      )}
    </div>
  );
}
