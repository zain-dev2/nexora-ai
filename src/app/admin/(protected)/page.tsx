import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getStats } from "@/lib/admin-queries";
import { formatDate, hostOf } from "@/lib/format";
import { LEAD_STATUSES, LEAD_STATUS_LABELS } from "@/lib/types";
import { LeadStatusBadge } from "@/components/admin/StatusBadge";

/** Dashboard with simple analytics. */
export default async function DashboardPage({ searchParams }: PageProps<"/admin">) {
  await requireUser(); // per-page check, independent of the layout and proxy
  const sp = await searchParams;
  const stats = await getStats();
  const maxStatus = Math.max(1, ...Object.values(stats.leadsByStatus));

  const cards = [
    { label: "Total audits", value: stats.totalAudits },
    { label: "Audits in the last 7 days", value: stats.auditsLast7Days },
    { label: "New leads", value: stats.newLeads },
    { label: "Total leads", value: stats.totalLeads },
  ];

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>

      {sp.error === "forbidden" && (
        <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-900">
          You don&apos;t have permission to open that page.
        </p>
      )}

      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="rounded-xl border border-gray-200 bg-white p-5">
            <dt className="text-sm text-gray-600">{c.label}</dt>
            <dd className="mt-1 text-3xl font-bold text-gray-900">{c.value}</dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="status-heading" className="rounded-xl border border-gray-200 bg-white p-5">
          <h2 id="status-heading" className="font-semibold text-gray-900">
            Leads by status
          </h2>
          <ul className="mt-4 space-y-3">
            {LEAD_STATUSES.map((s) => (
              <li key={s}>
                <Link href={`/admin/leads?status=${s}`} className="block rounded hover:bg-gray-50">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-800">{LEAD_STATUS_LABELS[s]}</span>
                    <span className="font-semibold text-gray-900">{stats.leadsByStatus[s]}</span>
                  </div>
                  <div className="mt-1 h-2 rounded bg-gray-100" aria-hidden>
                    <div
                      className="h-2 rounded bg-brand-600"
                      style={{ width: `${(stats.leadsByStatus[s] / maxStatus) * 100}%` }}
                    />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="latest-heading" className="rounded-xl border border-gray-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 id="latest-heading" className="font-semibold text-gray-900">
              Latest leads
            </h2>
            <Link href="/admin/leads" className="text-sm text-brand-700 underline">
              View all
            </Link>
          </div>
          {stats.latestLeads.length === 0 ? (
            <p className="mt-4 text-gray-600">No leads yet. They appear here when visitors request a follow-up.</p>
          ) : (
            <ul className="mt-4 divide-y divide-gray-100">
              {stats.latestLeads.map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <Link href={`/admin/leads/${l.id}`} className="font-medium text-gray-900 hover:text-brand-700 hover:underline">
                      {l.name}
                    </Link>
                    <p className="truncate text-sm text-gray-600">
                      {l.businessName ? `${l.businessName} · ` : ""}
                      {hostOf(l.audit.url)} · {formatDate(l.createdAt)}
                    </p>
                  </div>
                  <LeadStatusBadge status={l.status} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
