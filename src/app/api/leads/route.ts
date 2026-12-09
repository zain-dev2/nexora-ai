import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { apiError, readJson, safeHandler } from "@/lib/api";
import { CUID_RE } from "@/lib/audits";
import { getClientIp, hashIp, isEventRateLimited, recordEvent } from "@/lib/rate-limit";

export const runtime = "nodejs";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null));

const leadSchema = z.object({
  auditId: z.string().regex(CUID_RE),
  name: z.string().trim().min(1).max(100),
  email: z.email().max(254),
  businessName: optionalText(120),
  message: optionalText(1000),
  consent: z.literal(true),
});

/**
 * POST /api/leads - visitor asks for follow-up on an audit.
 * One lead per audit: a second submission updates the contact details.
 */
export const POST = safeHandler("POST /api/leads", async (req: Request) => {
  const parsed = leadSchema.safeParse(await readJson(req));
  if (!parsed.success) {
    const consentMissing = parsed.error.issues.some((i) => i.path[0] === "consent");
    return apiError(
      "INVALID_INPUT",
      400,
      consentMissing ? "Please tick the consent box so we can contact you." : undefined,
    );
  }

  const ipHash = hashIp(getClientIp(req));
  if (await isEventRateLimited("lead", ipHash)) return apiError("RATE_LIMITED", 429);

  const { auditId, ...contact } = parsed.data;
  const audit = await prisma.audit.findUnique({ where: { id: auditId }, select: { id: true } });
  if (!audit) return apiError("AUDIT_NOT_FOUND", 404);

  await prisma.lead.upsert({
    where: { auditId },
    create: { auditId, ...contact },
    update: { ...contact },
  });
  await recordEvent("lead", ipHash);

  return NextResponse.json({ ok: true, message: "Thanks — our team will contact you within 2 business days." });
});
