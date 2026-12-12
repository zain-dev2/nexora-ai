import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { listLeads } from "@/lib/admin-queries";
import { formatDate, hostOf } from "@/lib/format";
import { LEAD_STATUSES, LEAD_STATUS_LABELS, type LeadStatusValue } from "@/lib/types";
import { LeadStatusBadge } from "@/components/admin/StatusBadge";
import { Pagination } from "@/components/admin/Pagination";

export default async function LeadsPage({ searchParams }: PageProps<"/admin/leads">) {
  await requireUser();
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

  const statusParam = one(sp.status);
  const status = LEAD_STATUSES.includes(statusParam as LeadStatusValue) ? (statusParam as LeadStatusValue) : undefined;
  const q = one(sp.q)?.trim().slice(0, 200) || undefined;
  const page = Math.max(1, Math.min(10_000, Number(one(sp.page)) || 1));

  const { items, total, pageCount } = await listLeads({ status, q, page });

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900">Leads</h1>

      <form method="get" className="mt-6 flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label htmlFor="q" className="text-sm font-medium text-gray-900">
            Search name, email, business or URL
          </label>
          <input id="q" name="q" defaultValue={q} maxLength={200} className="mt-1 block w-full rounded-lg border border-gray-400 px-3 py-2" />
        </div>
        <div>
          <label htmlFor="status" className="text-sm font-medium text-gray-900">
            Status
          </label>
          <select id="status" name="status" defaultValue={status ?? ""} className="mt-1 block w-full rounded-lg border border-gray-400 bg-white px-3 py-2">
            <option value="">All statuses</option>
            {LEAD_STATUSES.map((s) => (
              <option key={s} value={s}>
                {LEAD_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="rounded-lg bg-brand-700 px-4 py-2 font-semibold text-white hover:bg-brand-800">
          Filter
        </button>
        {(q || status) && (
          <Link href="/admin/leads" className="rounded-lg px-3 py-2 text-sm text-gray-700 underline">
            Clear
          </Link>
        )}
      </form>

      <p className="mt-4 text-sm text-gray-600">{total} lead{total === 1 ? "" : "s"}</p>

      {items.length === 0 ? (
        <p className="mt-4 rounded-xl border border-gray-200 bg-white p-6 text-gray-700">
          {q || status ? "No leads match these filters." : "No leads yet."}
        </p>
      ) : (
        <div className="mt-2 overflow-x-auto rounded-xl border border-gray-200 bg-white">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-gray-50 text-gray-700">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">Name</th>
                <th scope="col" className="px-4 py-3 font-semibold">Email</th>
                <th scope="col" className="px-4 py-3 font-semibold">Business</th>
                <th scope="col" className="px-4 py-3 font-semibold">Website</th>
                <th scope="col" className="px-4 py-3 font-semibold">Status</th>
                <th scope="col" className="px-4 py-3 font-semibold">Assigned to</th>
                <th scope="col" className="px-4 py-3 font-semibold">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {items.map((l) => (
                <tr key={l.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <Link href={`/admin/leads/${l.id}`} className="font-medium text-brand-800 underline">
                      {l.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-gray-800">{l.email}</td>
                  <td className="px-4 py-3 text-gray-800">{l.businessName ?? "—"}</td>
                  <td className="px-4 py-3 text-gray-800">{hostOf(l.audit.url)}</td>
                  <td className="px-4 py-3"><LeadStatusBadge status={l.status} /></td>
                  <td className="px-4 py-3 text-gray-800">{l.assignedTo?.name ?? "Unassigned"}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-gray-700">{formatDate(l.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pagination basePath="/admin/leads" page={page} pageCount={pageCount} params={{ q, status }} />
    </div>
  );
}
