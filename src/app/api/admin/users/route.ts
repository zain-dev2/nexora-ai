import { NextResponse } from "next/server";
import { safeHandler } from "@/lib/api";
import { apiRequireUser } from "@/lib/auth";
import { listUsers } from "@/lib/admin-queries";

export const runtime = "nodejs";

/** GET /api/admin/users - team members for the assign dropdown (no emails or hashes). */
export const GET = safeHandler("GET /api/admin/users", async (req: Request) => {
  const auth = await apiRequireUser(req);
  if (!auth.ok) return auth.response;
  return NextResponse.json(await listUsers());
});
