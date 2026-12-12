import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { CUID_RE } from "@/lib/audits";
import { formatDateTime } from "@/lib/format";
import { CATEGORY_LABELS, type ProposalService, type SelectedFinding } from "@/lib/types";
import { ProposalEditor } from "@/components/admin/ProposalEditor";

/** Proposal builder step 2: edit the draft. */
export default async function ProposalPage({ params }: PageProps<"/admin/proposals/[id]">) {
  await requireUser();
  const { id } = await params;
  if (!CUID_RE.test(id)) notFound();

  const p = await prisma.proposal.findUnique({
    where: { id },
    include: {
      audit: { select: { id: true, url: true, createdAt: true } },
      lead: { select: { id: true, name: true, status: true } },
      createdBy: { select: { name: true } },
    },
  });
  if (!p) notFound();

  const selected = p.selectedFindings as unknown as SelectedFinding[];

  return (
    <div className="max-w-4xl">
      {p.lead && (
        <Link href={`/admin/leads/${p.lead.id}`} className="text-sm text-brand-700 underline">
          ← Back to {p.lead.name}
        </Link>
      )}
      <h1 className="mt-1 text-2xl font-bold text-gray-900">Edit proposal</h1>
      <p className="mt-1 text-sm text-gray-600">
        Ref NX-{p.id.slice(-8).toUpperCase()} · created by {p.createdBy.name} · last saved {formatDateTime(p.updatedAt)} ·{" "}
        <Link href={`/audit/${p.audit.id}`} className="underline">audit of {p.audit.url}</Link>
      </p>

      <section className="mt-6 rounded-xl border border-gray-200 bg-white p-5">
        <h2 className="font-semibold text-gray-900">Findings addressed</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-gray-800">
          {selected.map((s) => (
            <li key={s.id}>
              {s.title}{" "}
              <span className="text-gray-600">
                ({s.category === "ai" ? "AI recommendation" : CATEGORY_LABELS[s.category]}
                {s.severity ? `, ${s.severity}` : ""})
              </span>
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-6">
        <ProposalEditor
          proposalId={p.id}
          hasLead={!!p.lead}
          leadAlreadySent={p.lead?.status === "PROPOSAL_SENT"}
          initial={{
            title: p.title,
            objectives: p.objectives,
            services: p.services as unknown as ProposalService[],
            deliverables: p.deliverables,
            timeline: p.timeline,
            budgetAmount: p.budgetAmount?.toString() ?? "",
            currency: p.currency,
            status: p.status,
          }}
        />
      </div>
    </div>
  );
}
