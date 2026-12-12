import "server-only";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Role } from "@prisma/client";
import { prisma } from "./db";
import { apiError } from "./api";
import { env } from "./env";
import { SESSION_COOKIE, verifySession } from "./session";

/**
 * Authentication + authorization helpers.
 * Layer 1: proxy.ts redirects visitors without a valid cookie away from /admin pages.
 * Layer 2 (this file): every admin page, API route and action re-verifies the cookie
 * AND reloads the user from the database, so a deleted user or changed role takes
 * effect immediately and nothing relies on the proxy alone.
 */

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export function hashPassword(plain: string) {
  return bcrypt.hash(plain, 12);
}

export function verifyPassword(plain: string, hash: string) {
  return bcrypt.compare(plain, hash);
}

/** Current signed-in user, or null. Reloads the user from the DB on every call. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const session = await verifySession(token);
  if (!session) return null;
  const user = await prisma.user.findUnique({
    where: { id: session.sub },
    select: { id: true, name: true, email: true, role: true },
  });
  return user;
}

/** For server components/pages: redirect to login if not signed in. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");
  return user;
}

/** For server components/pages: require a specific role. */
export async function requireRole(role: Role): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== role) redirect("/admin?error=forbidden");
  return user;
}

/**
 * Simple CSRF protection for mutating requests (in addition to SameSite=Lax):
 * the Origin header must match this site.
 */
export function isSameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    return false;
  }
  const allowed = new Set<string>();
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (host) allowed.add(host);
  const appUrl = env().APP_URL;
  if (appUrl) {
    try {
      allowed.add(new URL(appUrl).host);
    } catch {
      /* ignore malformed APP_URL */
    }
  }
  return allowed.has(originHost);
}

type ApiAuthResult = { ok: true; user: SessionUser } | { ok: false; response: Response };

/**
 * For API route handlers: returns the user, or a ready-made 401/403 JSON response.
 * Pass mutating: true for POST/PATCH/DELETE to enforce the Origin check.
 */
export async function apiRequireUser(
  req: Request,
  opts: { role?: Role; mutating?: boolean } = {},
): Promise<ApiAuthResult> {
  const user = await getSessionUser();
  if (!user) return { ok: false, response: apiError("UNAUTHORIZED", 401) };
  if (opts.role && user.role !== opts.role) return { ok: false, response: apiError("FORBIDDEN", 403) };
  if (opts.mutating && !isSameOrigin(req)) return { ok: false, response: apiError("BAD_ORIGIN", 403) };
  return { ok: true, user };
}
