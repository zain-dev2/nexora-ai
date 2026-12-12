import { NextResponse } from "next/server";
import { safeHandler } from "@/lib/api";
import { apiRequireUser } from "@/lib/auth";
import { getStats } from "@/lib/admin-queries";

export const runtime = "nodejs";

/** GET /api/admin/stats - dashboard counts. */
export const GET = safeHandler("GET /api/admin/stats", async (req: Request) => {
  const auth = await apiRequireUser(req);
  if (!auth.ok) return auth.response;
  return NextResponse.json(await getStats());
});
