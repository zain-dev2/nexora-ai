import { NextResponse } from "next/server";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { apiError, readJson, safeHandler } from "@/lib/api";
import { apiRequireUser } from "@/lib/auth";
import { allFindings, CUID_RE, toAuditView } from "@/lib/audits";
import { buildDraft, resolveSelection } from "@/lib/proposal-templates";

export const runtime = "nodejs";

const createSchema = z.object({
  leadId: z.string().regex(CUID_RE).optional(),
  auditId: z.string().regex(CUID_RE),
  selectedFindingIds: z.array(z.string().max(200)).min(1).max(100),
});

/** POST /api/admin/proposals { leadId?, auditId, selectedFindingIds } - creates a DRAFT from the template map. */
export const POST = safeHandler("POST /api/admin/proposals", async (req: Request) => {
  const auth = await apiRequireUser(req, { mutating: true });
  if (!auth.ok) return auth.response;

  const parsed = createSchema.safeParse(await readJson(req));
  if (!parsed.success) return apiError("INVALID_INPUT", 400, "Pick at least one finding to include.");
  const { leadId, auditId, selectedFindingIds } = parsed.data;

  const row = await prisma.audit.findUnique({ where: { id: auditId }, include: { lead: true } });
  if (!row) return apiError("AUDIT_NOT_FOUND", 404);
  if (leadId && row.lead?.id !== leadId) return apiError("INVALID_INPUT", 400, "That lead doesn't belong to this audit.");

  const audit = toAuditView(row);
  const findings = allFindings(audit);
  const selected = resolveSelection(selectedFindingIds, findings, audit.aiRecs);
  if (!selected.length) return apiError("INVALID_INPUT", 400, "None of the selected findings exist in this audit.");

  const draft = buildDraft({
    siteUrl: audit.url,
    businessName: row.lead?.businessName,
    selected,
    findings,
    aiRecs: audit.aiRecs,
  });

  const proposal = await prisma.proposal.create({
    data: {
      title: draft.title,
      objectives: draft.objectives,
      services: draft.services as unknown as Prisma.InputJsonValue,
      deliverables: draft.deliverables,
      timeline: draft.timeline,
      selectedFindings: draft.selectedFindings as unknown as Prisma.InputJsonValue,
      leadId: leadId ?? row.lead?.id ?? null,
      auditId,
      createdById: auth.user.id,
    },
  });
  return NextResponse.json({ id: proposal.id }, { status: 201 });
});
