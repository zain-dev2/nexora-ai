import "server-only";
import type { LeadStatus, Prisma } from "@prisma/client";
import { prisma } from "./db";
import { LEAD_STATUSES, type NormalizedResult } from "./types";

/**
 * Read queries shared by admin pages (server components) and admin API routes.
 * Callers MUST have checked auth (requireUser / apiRequireUser) first.
 */

export const PAGE_SIZE = 20;

export async function getStats() {
  const weekAgo = new Date(Date.now() - 7 * 24 * 3600_000);
  const [totalAudits, auditsLast7Days, totalLeads, grouped, latestLeads, auditsByStatus] = await Promise.all([
    prisma.audit.count(),
    prisma.audit.count({ where: { createdAt: { gte: weekAgo } } }),
    prisma.lead.count(),
    prisma.lead.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.lead.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { id: true, name: true, email: true, businessName: true, status: true, createdAt: true, audit: { select: { url: true } } },
    }),
    prisma.audit.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);

  const leadsByStatus = Object.fromEntries(LEAD_STATUSES.map((s) => [s, 0])) as Record<LeadStatus, number>;
  for (const g of grouped) leadsByStatus[g.status] = g._count._all;

  return {
    totalAudits,
    auditsLast7Days,
    totalLeads,
    newLeads: leadsByStatus.NEW,
    leadsByStatus,
    auditsByStatus: Object.fromEntries(auditsByStatus.map((g) => [g.status, g._count._all])),
    latestLeads,
  };
}

export async function listLeads(params: { status?: LeadStatus; q?: string; page?: number }) {
  const page = Math.max(1, params.page ?? 1);
  const where: Prisma.LeadWhereInput = {};
  if (params.status) where.status = params.status;
  if (params.q) {
    const q = params.q;
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { email: { contains: q, mode: "insensitive" } },
      { businessName: { contains: q, mode: "insensitive" } },
      { audit: { url: { contains: q, mode: "insensitive" } } },
    ];
  }
  const [total, items] = await Promise.all([
    prisma.lead.count({ where }),
    prisma.lead.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
        email: true,
        businessName: true,
        status: true,
        createdAt: true,
        audit: { select: { id: true, url: true } },
        assignedTo: { select: { id: true, name: true } },
      },
    }),
  ]);
  return { items, total, page, pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function listAudits(params: { page?: number }) {
  const page = Math.max(1, params.page ?? 1);
  const [total, rows] = await Promise.all([
    prisma.audit.count(),
    prisma.audit.findMany({
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: { id: true, url: true, status: true, mobile: true, createdAt: true, lead: { select: { id: true, name: true } } },
    }),
  ]);
  const items = rows.map((r) => {
    const m = r.mobile as unknown as NormalizedResult | null;
    return {
      id: r.id,
      url: r.url,
      status: r.status,
      createdAt: r.createdAt,
      performance: m?.scores.performance ?? null,
      seo: m?.scores.seo ?? null,
      lead: r.lead,
    };
  });
  return { items, total, page, pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function getLeadDetail(id: string) {
  return prisma.lead.findUnique({
    where: { id },
    include: {
      audit: true,
      assignedTo: { select: { id: true, name: true } },
      notes: { orderBy: { createdAt: "desc" }, include: { author: { select: { name: true } } } },
      proposals: { orderBy: { createdAt: "desc" }, select: { id: true, title: true, status: true, createdAt: true } },
    },
  });
}

export async function listUsers() {
  return prisma.user.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, role: true } });
}
