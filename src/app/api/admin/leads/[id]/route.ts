import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { apiError, readJson, safeHandler } from "@/lib/api";
import { apiRequireUser } from "@/lib/auth";
import { getLeadDetail } from "@/lib/admin-queries";
import { CUID_RE, toAuditView } from "@/lib/audits";
import { LEAD_STATUSES } from "@/lib/types";

export const runtime = "nodejs";

/** GET /api/admin/leads/[id] */
export const GET = safeHandler("GET /api/admin/leads/[id]", async (req: Request, ctx: RouteContext<"/api/admin/leads/[id]">) => {
  const auth = await apiRequireUser(req);
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  if (!CUID_RE.test(id)) return apiError("NOT_FOUND", 404);
  const lead = await getLeadDetail(id);
  if (!lead) return apiError("NOT_FOUND", 404);
  return NextResponse.json({ ...lead, audit: toAuditView(lead.audit) });
});

const patchSchema = z
  .object({
    status: z.enum(LEAD_STATUSES).optional(),
    assignedToId: z.string().regex(CUID_RE).nullable().optional(),
  })
  .refine((v) => v.status !== undefined || v.assignedToId !== undefined, "Nothing to update");

/** PATCH /api/admin/leads/[id] { status?, assignedToId? } - assignment requires ADMIN. */
export const PATCH = safeHandler("PATCH /api/admin/leads/[id]", async (req: Request, ctx: RouteContext<"/api/admin/leads/[id]">) => {
  const auth = await apiRequireUser(req, { mutating: true });
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  if (!CUID_RE.test(id)) return apiError("NOT_FOUND", 404);

  const parsed = patchSchema.safeParse(await readJson(req));
  if (!parsed.success) return apiError("INVALID_INPUT", 400);
  const { status, assignedToId } = parsed.data;

  if (assignedToId !== undefined && auth.user.role !== "ADMIN") return apiError("FORBIDDEN", 403);
  if (assignedToId) {
    const assignee = await prisma.user.findUnique({ where: { id: assignedToId }, select: { id: true } });
    if (!assignee) return apiError("INVALID_INPUT", 400, "That team member doesn't exist.");
  }

  const exists = await prisma.lead.findUnique({ where: { id }, select: { id: true } });
  if (!exists) return apiError("NOT_FOUND", 404);

  const lead = await prisma.lead.update({
    where: { id },
    data: { ...(status ? { status } : {}), ...(assignedToId !== undefined ? { assignedToId } : {}) },
    select: { id: true, status: true, assignedToId: true },
  });
  return NextResponse.json(lead);
});

/** DELETE /api/admin/leads/[id] - ADMIN only. */
export const DELETE = safeHandler("DELETE /api/admin/leads/[id]", async (req: Request, ctx: RouteContext<"/api/admin/leads/[id]">) => {
  const auth = await apiRequireUser(req, { role: "ADMIN", mutating: true });
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  if (!CUID_RE.test(id)) return apiError("NOT_FOUND", 404);
  const exists = await prisma.lead.findUnique({ where: { id }, select: { id: true } });
  if (!exists) return apiError("NOT_FOUND", 404);
  await prisma.lead.delete({ where: { id } });
  return NextResponse.json({ ok: true });
});
