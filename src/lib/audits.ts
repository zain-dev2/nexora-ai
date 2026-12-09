import "server-only";
import type { Audit } from "@prisma/client";
import type { AiRecommendation, Finding, NormalizedResult } from "./types";

/** Typed view of an Audit row: JSON columns cast to our shapes, ipHash removed. */
export interface AuditView {
  id: string;
  url: string;
  status: Audit["status"];
  errorCode: string | null;
  source: string;
  createdAt: string;
  mobile: NormalizedResult | null;
  desktop: NormalizedResult | null;
  aiStatus: Audit["aiStatus"];
  aiSummary: string | null;
  aiRecs: AiRecommendation[] | null;
  aiModel: string | null;
  aiGeneratedAt: string | null;
}

export function toAuditView(a: Audit): AuditView {
  return {
    id: a.id,
    url: a.url,
    status: a.status,
    errorCode: a.errorCode,
    source: a.source,
    createdAt: a.createdAt.toISOString(),
    mobile: (a.mobile as unknown as NormalizedResult) ?? null,
    desktop: (a.desktop as unknown as NormalizedResult) ?? null,
    aiStatus: a.aiStatus,
    aiSummary: a.aiSummary,
    aiRecs: (a.aiRecs as unknown as AiRecommendation[]) ?? null,
    aiModel: a.aiModel,
    aiGeneratedAt: a.aiGeneratedAt?.toISOString() ?? null,
  };
}

/** All unique findings across both strategies (mobile first), worst first. */
export function allFindings(a: Pick<AuditView, "mobile" | "desktop">): Finding[] {
  const map = new Map<string, Finding>();
  for (const r of [a.mobile, a.desktop]) {
    for (const f of r?.findings ?? []) {
      const prev = map.get(f.id);
      if (!prev || f.score < prev.score) map.set(f.id, f);
    }
  }
  return [...map.values()].sort((x, y) => x.score - y.score);
}

/** Domain used for PDF filenames. */
export function domainOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "").replace(/[^a-z0-9.-]/gi, "-");
  } catch {
    return "website";
  }
}

export const CUID_RE = /^[a-z0-9]{20,40}$/i;
