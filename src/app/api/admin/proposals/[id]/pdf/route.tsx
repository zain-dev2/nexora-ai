import { renderToBuffer } from "@react-pdf/renderer";
import { prisma } from "@/lib/db";
import { apiError, safeHandler } from "@/lib/api";
import { apiRequireUser } from "@/lib/auth";
import { CUID_RE, domainOf } from "@/lib/audits";
import { formatMoney } from "@/lib/format";
import type { ProposalService, SelectedFinding } from "@/lib/types";
import { ProposalDocument } from "@/pdf/ProposalDocument";

export const runtime = "nodejs";

/** GET /api/admin/proposals/[id]/pdf - branded proposal PDF (auth required). */
export const GET = safeHandler(
  "GET /api/admin/proposals/[id]/pdf",
  async (req: Request, ctx: RouteContext<"/api/admin/proposals/[id]/pdf">) => {
    const auth = await apiRequireUser(req);
    if (!auth.ok) return auth.response;
    const { id } = await ctx.params;
    if (!CUID_RE.test(id)) return apiError("NOT_FOUND", 404);

    const p = await prisma.proposal.findUnique({
      where: { id },
      include: { audit: { select: { url: true, createdAt: true } }, lead: { select: { name: true, businessName: true } } },
    });
    if (!p) return apiError("NOT_FOUND", 404);

    const website = p.audit.url;
    const buffer = await renderToBuffer(
      <ProposalDocument
        reference={`NX-${p.id.slice(-8).toUpperCase()}`}
        title={p.title}
        clientName={p.lead?.businessName || p.lead?.name || domainOf(website)}
        website={website}
        date={p.updatedAt.toISOString()}
        auditDate={p.audit.createdAt.toISOString()}
        objectives={p.objectives}
        selectedFindings={p.selectedFindings as unknown as SelectedFinding[]}
        services={p.services as unknown as ProposalService[]}
        deliverables={p.deliverables}
        timeline={p.timeline}
        budget={p.budgetAmount !== null ? formatMoney(p.budgetAmount.toString(), p.currency) : null}
        status={p.status}
      />,
    );

    return new Response(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="nexora-proposal-${domainOf(website)}-${p.id.slice(-6)}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  },
);
