import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getLeadDetail, listUsers } from "@/lib/admin-queries";
import { allFindings, CUID_RE, toAuditView } from "@/lib/audits";
import { formatDate, formatDateTime } from "@/lib/format";
import { CATEGORY_KEYS, CATEGORY_LABELS } from "@/lib/types";
import { LeadActions } from "@/components/admin/LeadActions";
import { NoteForm } from "@/components/admin/NoteForm";
import { LeadStatusBadge } from "@/components/admin/StatusBadge";
import { SeverityBadge } from "@/components/SeverityBadge";

export default async function LeadDetailPage({ params }: PageProps<"/admin/leads/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  if (!CUID_RE.test(id)) notFound();
  const lead = await getLeadDetail(id);
  if (!lead) notFound();

  const isAdmin = user.role === "ADMIN";
  const users = isAdmin ? await listUsers() : [];
  const audit = toAuditView(lead.audit);
  const topFindings = allFindings(audit).slice(0, 5);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/admin/leads" className="text-sm text-brand-700 underline">
            ← All leads
          </Link>
          <h1 className="mt-1 flex items-center gap-3 text-2xl font-bold text-gray-900">
            {lead.name} <LeadStatusBadge status={lead.status} />
          </h1>
        </div>
        <Link
          href={`/admin/proposals/new?leadId=${lead.id}`}
          className="rounded-lg bg-brand-700 px-4 py-2 font-semibold text-white hover:bg-brand-800"
        >
          Create proposal
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left: contact + audit */}
        <div className="space-y-6 lg:col-span-2">
          <section className="rounded-xl border border-gray-200 bg-white p-5">
            <h2 className="font-semibold text-gray-900">Contact details</h2>
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="text-gray-600">Email</dt><dd><a className="text-brand-800 underline" href={`mailto:${lead.email}`}>{lead.email}</a></dd></div>
              <div><dt className="text-gray-600">Business</dt><dd className="text-gray-900">{lead.businessName ?? "—"}</dd></div>
              <div><dt className="text-gray-600">Submitted</dt><dd className="text-gray-900">{formatDateTime(lead.createdAt)}</dd></div>
              <div><dt className="text-gray-600">Consent to contact</dt><dd className="text-gray-900">{lead.consent ? "Yes" : "No"}</dd></div>
              <div><dt className="text-gray-600">Assigned to</dt><dd className="text-gray-900">{lead.assignedTo?.name ?? "Unassigned"}</dd></div>
              <div className="sm:col-span-2"><dt className="text-gray-600">Message</dt><dd className="whitespace-pre-wrap text-gray-900">{lead.message ?? "—"}</dd></div>
            </dl>
          </section>

          <section className="rounded-xl border border-gray-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold text-gray-900">Audit summary</h2>
              <Link href={`/audit/${audit.id}`} className="text-sm text-brand-800 underline">
                Open full audit
              </Link>
            </div>
            <p className="mt-1 break-all text-sm text-gray-700">{audit.url} · {formatDateTime(audit.createdAt)}</p>

            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="text-gray-600">
                  <tr><th scope="col" className="py-1 pr-4 font-medium">Category</th><th scope="col" className="py-1 pr-4 font-medium">Mobile</th><th scope="col" className="py-1 font-medium">Desktop</th></tr>
                </thead>
                <tbody>
                  {CATEGORY_KEYS.map((k) => (
                    <tr key={k} className="border-t border-gray-100">
                      <td className="py-1.5 pr-4 text-gray-900">{CATEGORY_LABELS[k]}</td>
                      <td className="py-1.5 pr-4 font-semibold">{audit.mobile?.scores[k] ?? "N/A"}</td>
                      <td className="py-1.5 font-semibold">{audit.desktop?.scores[k] ?? "N/A"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <h3 className="mt-5 text-sm font-semibold text-gray-900">Top findings</h3>
            {topFindings.length === 0 ? (
              <p className="mt-1 text-sm text-gray-600">No findings.</p>
            ) : (
              <ul className="mt-2 space-y-1.5 text-sm">
                {topFindings.map((f) => (
                  <li key={f.id} className="flex items-center justify-between gap-3">
                    <span className="text-gray-900">{f.title}</span>
                    <SeverityBadge severity={f.severity} />
                  </li>
                ))}
              </ul>
            )}

            <h3 className="mt-5 text-sm font-semibold text-gray-900">AI summary <span className="font-normal text-gray-600">(AI-generated)</span></h3>
            <p className="mt-1 text-sm text-gray-800">
              {audit.aiStatus === "COMPLETED" && audit.aiSummary ? audit.aiSummary : "Not generated yet — open the full audit to generate it."}
            </p>
          </section>

          <section className="rounded-xl border border-gray-200 bg-white p-5">
            <h2 className="font-semibold text-gray-900">Proposals</h2>
            {lead.proposals.length === 0 ? (
              <p className="mt-2 text-sm text-gray-600">No proposals yet.</p>
            ) : (
              <ul className="mt-2 divide-y divide-gray-100 text-sm">
                {lead.proposals.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-2">
                    <Link href={`/admin/proposals/${p.id}`} className="text-brand-800 underline">{p.title}</Link>
                    <span className="whitespace-nowrap text-gray-600">{p.status === "FINAL" ? "Final" : "Draft"} · {formatDate(p.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Right: actions + notes */}
        <div className="space-y-6">
          <section className="rounded-xl border border-gray-200 bg-white p-5">
            <h2 className="mb-3 font-semibold text-gray-900">Manage lead</h2>
            <LeadActions
              leadId={lead.id}
              status={lead.status}
              assignedToId={lead.assignedToId}
              isAdmin={isAdmin}
              users={users}
            />
          </section>

          <section className="rounded-xl border border-gray-200 bg-white p-5">
            <h2 className="mb-3 font-semibold text-gray-900">Notes</h2>
            <NoteForm leadId={lead.id} />
            {lead.notes.length === 0 ? (
              <p className="mt-4 text-sm text-gray-600">No notes yet.</p>
            ) : (
              <ol className="mt-4 space-y-3 border-l-2 border-brand-200 pl-4">
                {lead.notes.map((n) => (
                  <li key={n.id}>
                    <p className="whitespace-pre-wrap text-sm text-gray-900">{n.body}</p>
                    <p className="mt-0.5 text-xs text-gray-600">
                      {n.author.name} · {formatDateTime(n.createdAt)}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
