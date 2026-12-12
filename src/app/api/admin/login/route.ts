import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { apiError, readJson, safeHandler } from "@/lib/api";
import { hashPassword, isSameOrigin, verifyPassword } from "@/lib/auth";
import { SESSION_COOKIE, sessionCookieOptions, signSession } from "@/lib/session";
import { getClientIp, hashIp, isEventRateLimited, recordEvent } from "@/lib/rate-limit";

export const runtime = "nodejs";

const loginSchema = z.object({
  email: z.email().max(254),
  password: z.string().min(1).max(200),
});

// Used to keep response time similar when the email doesn't exist (no user enumeration by timing).
let dummyHash: Promise<string> | null = null;
const getDummyHash = () => (dummyHash ??= hashPassword("nexora-dummy-password"));

/** POST /api/admin/login - same generic error for wrong email or password. */
export const POST = safeHandler("POST /api/admin/login", async (req: Request) => {
  if (!isSameOrigin(req)) return apiError("BAD_ORIGIN", 403);

  const ipHash = hashIp(getClientIp(req));
  if (await isEventRateLimited("login_fail", ipHash)) return apiError("LOGIN_RATE_LIMITED", 429);

  const parsed = loginSchema.safeParse(await readJson(req));
  if (!parsed.success) {
    await recordEvent("login_fail", ipHash);
    return apiError("INVALID_LOGIN", 401);
  }

  const user = await prisma.user.findUnique({ where: { email: parsed.data.email.toLowerCase() } });
  const valid = await verifyPassword(parsed.data.password, user?.passwordHash ?? (await getDummyHash()));
  if (!user || !valid) {
    await recordEvent("login_fail", ipHash);
    return apiError("INVALID_LOGIN", 401);
  }

  const token = await signSession({ sub: user.id, role: user.role });
  const res = NextResponse.json({ ok: true, user: { name: user.name, role: user.role } });
  res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
  return res;
});
