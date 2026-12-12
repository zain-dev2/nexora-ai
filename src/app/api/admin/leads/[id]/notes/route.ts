import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { apiError, readJson, safeHandler } from "@/lib/api";
import { apiRequireUser } from "@/lib/auth";
import { CUID_RE } from "@/lib/audits";

export const runtime = "nodejs";

const noteSchema = z.object({ body: z.string().trim().min(1).max(2000) });

/** POST /api/admin/leads/[id]/notes { body } - internal note, 1-2000 chars. */
export const POST = safeHandler(
  "POST /api/admin/leads/[id]/notes",
  async (req: Request, ctx: RouteContext<"/api/admin/leads/[id]/notes">) => {
    const auth = await apiRequireUser(req, { mutating: true });
    if (!auth.ok) return auth.response;
    const { id } = await ctx.params;
    if (!CUID_RE.test(id)) return apiError("NOT_FOUND", 404);

    const parsed = noteSchema.safeParse(await readJson(req));
    if (!parsed.success) return apiError("INVALID_INPUT", 400, "A note must be between 1 and 2,000 characters.");

    const lead = await prisma.lead.findUnique({ where: { id }, select: { id: true } });
    if (!lead) return apiError("NOT_FOUND", 404);

    const note = await prisma.note.create({
      data: { body: parsed.data.body, leadId: id, authorId: auth.user.id },
      include: { author: { select: { name: true } } },
    });
    return NextResponse.json(note, { status: 201 });
  },
);
