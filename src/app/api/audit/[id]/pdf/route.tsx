import { renderToBuffer } from "@react-pdf/renderer";
import { prisma } from "@/lib/db";
import { apiError, safeHandler } from "@/lib/api";
import { allFindings, CUID_RE, domainOf, toAuditView } from "@/lib/audits";
import { AuditReport } from "@/pdf/AuditReport";

export const runtime = "nodejs";

/** GET /api/audit/[id]/pdf - branded audit report (no visitor contact details). */
export const GET = safeHandler("GET /api/audit/[id]/pdf", async (_req: Request, ctx: RouteContext<"/api/audit/[id]/pdf">) => {
  const { id } = await ctx.params;
  if (!CUID_RE.test(id)) return apiError("AUDIT_NOT_FOUND", 404);
  const row = await prisma.audit.findUnique({ where: { id } });
  if (!row || (!row.mobile && !row.desktop)) return apiError("AUDIT_NOT_FOUND", 404);

  const audit = toAuditView(row);
  const buffer = await renderToBuffer(
    <AuditReport
      url={audit.url}
      createdAt={audit.createdAt}
      mobile={audit.mobile}
      desktop={audit.desktop}
      findings={allFindings(audit)}
      aiSummary={audit.aiStatus === "COMPLETED" ? audit.aiSummary : null}
      aiRecs={audit.aiStatus === "COMPLETED" ? audit.aiRecs : null}
      aiModel={audit.aiModel}
    />,
  );

  const date = audit.createdAt.slice(0, 10);
  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="nexora-audit-${domainOf(audit.url)}-${date}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
});
