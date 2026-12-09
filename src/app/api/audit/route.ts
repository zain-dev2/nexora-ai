import { NextResponse } from "next/server";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { apiError, readJson, safeHandler } from "@/lib/api";
import { validatePublicUrl } from "@/lib/url-guard";
import { runBothStrategies, toPsiError, type PsiErrorCode } from "@/lib/pagespeed";
import { getClientIp, hashIp, isAuditRateLimited } from "@/lib/rate-limit";

export const runtime = "nodejs";
// PageSpeed can take 20-60 s. 60 s is the Vercel Hobby maximum; raise on Pro if needed.
export const maxDuration = 60;

const bodySchema = z.object({ url: z.string().min(1).max(2100) });

const FAIL_STATUS: Record<PsiErrorCode, number> = {
  QUOTA: 503,
  UNREACHABLE: 422,
  TIMEOUT: 504,
  UPSTREAM_ERROR: 502,
};

/**
 * POST /api/audit  { url }
 * Validates the URL, runs PageSpeed (mobile + desktop in parallel),
 * saves normalized results and returns { id, status }.
 */
export const POST = safeHandler("POST /api/audit", async (req: Request) => {
  const parsed = bodySchema.safeParse(await readJson(req));
  if (!parsed.success) return apiError("INVALID_URL", 400);

  const ipHash = hashIp(getClientIp(req));
  if (await isAuditRateLimited(ipHash)) return apiError("RATE_LIMITED", 429);

  const guard = await validatePublicUrl(parsed.data.url);
  if (!guard.ok) return apiError(guard.code, guard.code === "NOT_FOUND_DNS" ? 422 : 400);

  const audit = await prisma.audit.create({ data: { url: guard.url, ipHash, status: "PENDING" } });

  const { mobile, desktop } = await runBothStrategies(guard.url);

  const mobileOk = mobile.status === "fulfilled";
  const desktopOk = desktop.status === "fulfilled";
  const firstError =
    mobile.status === "rejected" ? toPsiError(mobile.reason) : desktop.status === "rejected" ? toPsiError(desktop.reason) : null;

  // Real error details stay in the server log only.
  if (mobile.status === "rejected") console.error(`[audit ${audit.id}] mobile failed:`, toPsiError(mobile.reason).message);
  if (desktop.status === "rejected") console.error(`[audit ${audit.id}] desktop failed:`, toPsiError(desktop.reason).message);

  const status = mobileOk && desktopOk ? "COMPLETED" : mobileOk || desktopOk ? "PARTIAL" : "FAILED";

  await prisma.audit.update({
    where: { id: audit.id },
    data: {
      status,
      mobile: mobileOk ? (mobile.value as unknown as Prisma.InputJsonValue) : undefined,
      desktop: desktopOk ? (desktop.value as unknown as Prisma.InputJsonValue) : undefined,
      errorCode: firstError?.code ?? null,
    },
  });

  if (status === "FAILED" && firstError) {
    return apiError(firstError.code, FAIL_STATUS[firstError.code]);
  }

  return NextResponse.json({ id: audit.id, status }, { status: 201 });
});
