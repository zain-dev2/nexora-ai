import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { listAudits } from "@/lib/admin-queries";
import { formatDateTime, scoreBand } from "@/lib/format";
import { AuditStatusBadge } from "@/components/admin/StatusBadge";
import { Pagination } from "@/components/admin/Pagination";

function Score({ value }: { value: number | null }) {
  if (value === null) return <span className="text-gray-600">N/A</span>;
  const band = scoreBand(value);
  const cls = band === "good" ? "text-green-800" : band === "average" ? "text-amber-800" : "text-red-800";
  return <span className={`font-semibold ${cls}`}>{value}</span>;
}

/** Every audit, including those without a lead. */
export default async function AuditsPage({ searchParams }: PageProps<"/admin/audits">) {
  await requireUser();
  const sp = await searchParams;
  const pageRaw = Array.isArray(sp.page) ? sp.page[0] : sp.page;
  const page = Math.max(1, Math.min(10_000, Number(pageRaw) || 1));
  const { items, total, pageCount } = await listAudits({ page });

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900">Audits</h1>
      <p className="mt-2 text-sm text-gray-600">{total} audit{total === 1 ? "" : "s"} · scores shown are mobile</p>

      {items.length === 0 ? (
        <p className="mt-4 rounded-xl border border-gray-200 bg-white p-6 text-gray-700">No audits yet.</p>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-xl border border-gray-200 bg-white">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-gray-50 text-gray-700">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">URL</th>
                <th scope="col" className="px-4 py-3 font-semibold">Status</th>
                <th scope="col" className="px-4 py-3 font-semibold">Performance</th>
                <th scope="col" className="px-4 py-3 font-semibold">SEO</th>
                <th scope="col" className="px-4 py-3 font-semibold">Lead</th>
                <th scope="col" className="px-4 py-3 font-semibold">Date</th>
                <th scope="col" className="px-4 py-3 font-semibold"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {items.map((a) => (
                <tr key={a.id} className="hover:bg-gray-50">
                  <td className="max-w-xs truncate px-4 py-3 text-gray-900" title={a.url}>{a.url}</td>
                  <td className="px-4 py-3"><AuditStatusBadge status={a.status} /></td>
                  <td className="px-4 py-3"><Score value={a.performance} /></td>
                  <td className="px-4 py-3"><Score value={a.seo} /></td>
                  <td className="px-4 py-3">
                    {a.lead ? (
                      <Link href={`/admin/leads/${a.lead.id}`} className="text-brand-800 underline">{a.lead.name}</Link>
                    ) : (
                      <span className="text-gray-600">—</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-gray-700">{formatDateTime(a.createdAt)}</td>
                  <td className="px-4 py-3">
                    <Link href={`/audit/${a.id}`} className="text-brand-800 underline">
                      View results
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination basePath="/admin/audits" page={page} pageCount={pageCount} params={{}} />
    </div>
  );
}
