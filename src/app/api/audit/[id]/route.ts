import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { apiError, safeHandler } from "@/lib/api";
import { CUID_RE, toAuditView } from "@/lib/audits";

export const runtime = "nodejs";

/** GET /api/audit/[id] - the saved audit, without the ipHash. */
export const GET = safeHandler("GET /api/audit/[id]", async (_req: Request, ctx: RouteContext<"/api/audit/[id]">) => {
  const { id } = await ctx.params;
  if (!CUID_RE.test(id)) return apiError("AUDIT_NOT_FOUND", 404);
  const audit = await prisma.audit.findUnique({ where: { id } });
  if (!audit) return apiError("AUDIT_NOT_FOUND", 404);
  return NextResponse.json(toAuditView(audit));
});
