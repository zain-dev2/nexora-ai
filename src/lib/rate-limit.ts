import "server-only";
import { createHash } from "node:crypto";
import { prisma } from "./db";
import { env } from "./env";

/**
 * Simple database-backed rate limiting.
 * We never store raw IPs - only a salted SHA-256 hash (salt = SESSION_SECRET).
 * Limitation (documented in README): counting rows is basic; a Redis/Upstash
 * limiter would be better at high traffic.
 */

export const LIMITS = {
  audit: { max: 5, windowMs: 10 * 60_000 },
  lead: { max: 5, windowMs: 10 * 60_000 },
  loginFail: { max: 5, windowMs: 15 * 60_000 },
} as const;

/** Best-effort client IP. On Vercel, x-forwarded-for is set by the platform. */
export function getClientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

export function hashIp(ip: string): string {
  return createHash("sha256").update(`${env().SESSION_SECRET}:ip:${ip}`).digest("hex");
}

/** Audits: count recent Audit rows from this IP hash. */
export async function isAuditRateLimited(ipHash: string): Promise<boolean> {
  const since = new Date(Date.now() - LIMITS.audit.windowMs);
  const count = await prisma.audit.count({ where: { ipHash, createdAt: { gte: since } } });
  return count >= LIMITS.audit.max;
}

/** Leads / failed logins: count events in the RateLimitEvent table. */
export async function isEventRateLimited(kind: "lead" | "login_fail", ipHash: string): Promise<boolean> {
  const limit = kind === "lead" ? LIMITS.lead : LIMITS.loginFail;
  const since = new Date(Date.now() - limit.windowMs);
  const count = await prisma.rateLimitEvent.count({ where: { kind, ipHash, createdAt: { gte: since } } });
  return count >= limit.max;
}

export async function recordEvent(kind: "lead" | "login_fail", ipHash: string): Promise<void> {
  await prisma.rateLimitEvent.create({ data: { kind, ipHash } });
  // Opportunistic cleanup of old rows so the table stays small.
  if (Math.random() < 0.05) {
    await prisma.rateLimitEvent.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 24 * 3600_000) } } });
  }
}
