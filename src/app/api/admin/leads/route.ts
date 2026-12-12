import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, safeHandler } from "@/lib/api";
import { apiRequireUser } from "@/lib/auth";
import { listLeads } from "@/lib/admin-queries";
import { LEAD_STATUSES } from "@/lib/types";

export const runtime = "nodejs";

const querySchema = z.object({
  status: z.enum(LEAD_STATUSES).optional(),
  q: z.string().trim().max(200).optional(),
  page: z.coerce.number().int().min(1).max(10_000).optional(),
});

/** GET /api/admin/leads?status=&q=&page= */
export const GET = safeHandler("GET /api/admin/leads", async (req: Request) => {
  const auth = await apiRequireUser(req);
  if (!auth.ok) return auth.response;

  const sp = new URL(req.url).searchParams;
  const parsed = querySchema.safeParse({
    status: sp.get("status") || undefined,
    q: sp.get("q") || undefined,
    page: sp.get("page") || undefined,
  });
  if (!parsed.success) return apiError("INVALID_INPUT", 400);
  return NextResponse.json(await listLeads(parsed.data));
});
