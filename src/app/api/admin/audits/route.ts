import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, safeHandler } from "@/lib/api";
import { apiRequireUser } from "@/lib/auth";
import { listAudits } from "@/lib/admin-queries";

export const runtime = "nodejs";

const querySchema = z.object({ page: z.coerce.number().int().min(1).max(10_000).optional() });

/** GET /api/admin/audits?page= */
export const GET = safeHandler("GET /api/admin/audits", async (req: Request) => {
  const auth = await apiRequireUser(req);
  if (!auth.ok) return auth.response;
  const parsed = querySchema.safeParse({ page: new URL(req.url).searchParams.get("page") || undefined });
  if (!parsed.success) return apiError("INVALID_INPUT", 400);
  return NextResponse.json(await listAudits(parsed.data));
});
