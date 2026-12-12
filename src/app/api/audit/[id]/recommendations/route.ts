import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { apiError, safeHandler } from "@/lib/api";
import { CUID_RE, toAuditView } from "@/lib/audits";
import { generateRecommendations } from "@/lib/ai";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * POST /api/audit/[id]/recommendations
 * Returns cached AI recommendations if they exist; otherwise generates, saves and returns them.
 * The audit page never waits on this - it calls it after rendering measured results.
 */
export const POST = safeHandler(
  "POST /api/audit/[id]/recommendations",
  async (_req: Request, ctx: RouteContext<"/api/audit/[id]/recommendations">) => {
    const { id } = await ctx.params;
    if (!CUID_RE.test(id)) return apiError("AUDIT_NOT_FOUND", 404);
    const row = await prisma.audit.findUnique({ where: { id } });
    if (!row) return apiError("AUDIT_NOT_FOUND", 404);

    const audit = toAuditView(row);

    // Cached: no second AI call, no extra cost.
    if (audit.aiStatus === "COMPLETED" && audit.aiSummary) {
      return NextResponse.json({
        summary: audit.aiSummary,
        recommendations: audit.aiRecs ?? [],
        model: audit.aiModel,
        generatedAt: audit.aiGeneratedAt,
        cached: true,
      });
    }

    if (!audit.mobile && !audit.desktop) return apiError("AI_UNAVAILABLE", 422);

    try {
      const result = await generateRecommendations(audit);
      const saved = await prisma.audit.update({
        where: { id },
        data: {
          aiStatus: "COMPLETED",
          aiSummary: result.summary,
          aiRecs: result.recommendations as unknown as Prisma.InputJsonValue,
          aiModel: result.model,
          aiGeneratedAt: new Date(),
        },
      });
      return NextResponse.json({
        summary: result.summary,
        recommendations: result.recommendations,
        model: result.model,
        generatedAt: saved.aiGeneratedAt?.toISOString(),
        cached: false,
      });
    } catch (err) {
      console.error(`[recommendations ${id}]`, err);
      await prisma.audit.update({ where: { id }, data: { aiStatus: "FAILED" } });
      return apiError("AI_UNAVAILABLE", 503);
    }
  },
);
