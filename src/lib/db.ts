import "server-only";
import { PrismaClient } from "@prisma/client";

/**
 * Prisma client singleton.
 * In development Next.js hot-reloads modules, which would create a new
 * PrismaClient (and a new connection pool) on every edit. Storing the client
 * on globalThis keeps a single instance across reloads.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
