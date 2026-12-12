import { NextResponse } from "next/server";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { apiError, readJson, safeHandler } from "@/lib/api";
import { apiRequireUser } from "@/lib/auth";
import { CUID_RE } from "@/lib/audits";

export const runtime = "nodejs";

/** GET /api/admin/proposals/[id] */
export const GET = safeHandler("GET /api/admin/proposals/[id]", async (req: Request, ctx: RouteContext<"/api/admin/proposals/[id]">) => {
  const auth = await apiRequireUser(req);
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  if (!CUID_RE.test(id)) return apiError("NOT_FOUND", 404);
  const proposal = await prisma.proposal.findUnique({ where: { id } });
  if (!proposal) return apiError("NOT_FOUND", 404);
  return NextResponse.json({ ...proposal, budgetAmount: proposal.budgetAmount?.toString() ?? null });
});

const patchSchema = z.object({
  title: z.string().trim().min(1).max(200),
  objectives: z.string().trim().min(1).max(4000),
  services: z
    .array(z.object({ name: z.string().trim().min(1).max(120), description: z.string().trim().max(1000) }))
    .min(1)
    .max(20),
  deliverables: z.string().trim().min(1).max(4000),
  timeline: z.string().trim().min(1).max(200),
  budgetAmount: z.number().min(0).max(1_000_000_000).nullable(),
  currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/),
  status: z.enum(["DRAFT", "FINAL"]),
  // Only moves the lead to PROPOSAL_SENT when the admin explicitly confirms.
  markLeadProposalSent: z.boolean().optional(),
});

/** PATCH /api/admin/proposals/[id] - save every editable field. */
export const PATCH = safeHandler("PATCH /api/admin/proposals/[id]", async (req: Request, ctx: RouteContext<"/api/admin/proposals/[id]">) => {
  const auth = await apiRequireUser(req, { mutating: true });
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  if (!CUID_RE.test(id)) return apiError("NOT_FOUND", 404);

  const parsed = patchSchema.safeParse(await readJson(req));
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path.join(".") ?? "input";
    return apiError("INVALID_INPUT", 400, `Please check the "${field}" field.`);
  }
  const existing = await prisma.proposal.findUnique({ where: { id }, select: { id: true, leadId: true } });
  if (!existing) return apiError("NOT_FOUND", 404);

  const { markLeadProposalSent, services, ...fields } = parsed.data;

  const updated = await prisma.$transaction(async (tx) => {
    const p = await tx.proposal.update({
      where: { id },
      data: { ...fields, services: services as unknown as Prisma.InputJsonValue },
    });
    if (markLeadProposalSent && existing.leadId) {
      await tx.lead.update({ where: { id: existing.leadId }, data: { status: "PROPOSAL_SENT" } });
    }
    return p;
  });

  return NextResponse.json({ ...updated, budgetAmount: updated.budgetAmount?.toString() ?? null });
});
