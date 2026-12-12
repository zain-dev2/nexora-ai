import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { allFindings, CUID_RE, toAuditView } from "@/lib/audits";
import { FindingPicker } from "@/components/admin/FindingPicker";

/** Proposal builder step 1: pick findings. /admin/proposals/new?leadId=... */
export default async function NewProposalPage({ searchParams }: PageProps<"/admin/proposals/new">) {
  await requireUser();
  const sp = await searchParams;
  const leadId = Array.isArray(sp.leadId) ? sp.leadId[0] : sp.leadId;
  if (!leadId || !CUID_RE.test(leadId)) notFound();

  const lead = await prisma.lead.findUnique({ where: { id: leadId }, include: { audit: true } });
  if (!lead) notFound();
  const audit = toAuditView(lead.audit);

  return (
    <div className="max-w-3xl">
      <Link href={`/admin/leads/${lead.id}`} className="text-sm text-brand-700 underline">
        ← Back to {lead.name}
      </Link>
      <h1 className="mt-1 text-2xl font-bold text-gray-900">New proposal</h1>
      <p className="mt-1 text-gray-700">
        Step 1 of 2: choose which findings the proposal should address for <span className="break-all">{audit.url}</span>.
        High-severity findings are pre-selected. A draft is then built from a fixed service template — you can edit everything.
      </p>
      <div className="mt-6">
        <FindingPicker leadId={lead.id} auditId={audit.id} findings={allFindings(audit)} aiRecs={audit.aiRecs} />
      </div>
    </div>
  );
}
