import "server-only";
import { env } from "./env";
import type { CategoryKey, Finding, Metric, MetricKey, NormalizedResult, Severity, Strategy } from "./types";

/**
 * Google PageSpeed Insights v5 client + normalizer.
 * We store our own compact shape (NormalizedResult), never the raw ~1 MB PSI response.
 */

const PSI_ENDPOINT = "https://www.googleapis.com/pagespeedonline/v5/runPagespeed";
const TIMEOUT_MS = 55_000;

export type PsiErrorCode = "QUOTA" | "UNREACHABLE" | "TIMEOUT" | "UPSTREAM_ERROR";

export class PsiError extends Error {
  constructor(
    public code: PsiErrorCode,
    detail: string,
  ) {
    super(detail);
    this.name = "PsiError";
  }
}

// PSI category id -> our key
const CATEGORY_MAP: Record<string, CategoryKey> = {
  performance: "performance",
  seo: "seo",
  accessibility: "accessibility",
  "best-practices": "bestPractices",
};

const METRIC_AUDITS: Record<MetricKey, string> = {
  lcp: "largest-contentful-paint",
  cls: "cumulative-layout-shift",
  tbt: "total-blocking-time",
  fcp: "first-contentful-paint",
  speedIndex: "speed-index",
};

const SKIP_DISPLAY_MODES = new Set(["notApplicable", "manual", "informative", "error"]);

// Minimal typing of the parts of the PSI response we read.
interface PsiAudit {
  id: string;
  title?: string;
  description?: string;
  score: number | null;
  scoreDisplayMode?: string;
  displayValue?: string;
  numericValue?: number;
}
interface PsiCategory {
  id: string;
  score: number | null;
  auditRefs?: { id: string; group?: string }[];
}
interface PsiResponse {
  lighthouseResult?: {
    fetchTime?: string;
    finalUrl?: string;
    finalDisplayedUrl?: string;
    requestedUrl?: string;
    runtimeError?: { code?: string; message?: string };
    categories?: Record<string, PsiCategory>;
    audits?: Record<string, PsiAudit>;
  };
  error?: { code?: number; message?: string };
}

/** Severity is derived from the Lighthouse score (labelled as such in the UI). */
export function severityFromScore(score: number): Severity {
  if (score < 0.5) return "high";
  if (score < 0.9) return "medium";
  return "low";
}

/** Turn Lighthouse markdown into plain text and pull out the first "Learn more" link. */
export function cleanDescription(md: string | undefined): { text: string; learnMoreUrl?: string } {
  if (!md) return { text: "" };
  let learnMoreUrl: string | undefined;
  const text = md
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, (_m, label: string, href: string) => {
      if (!learnMoreUrl) learnMoreUrl = href;
      return /learn more/i.test(label) ? "" : label;
    })
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\s+/g, " ")
    .replace(/\s+\./g, ".")
    .trim();
  return { text, learnMoreUrl };
}

export function normalizePsi(strategy: Strategy, data: PsiResponse): NormalizedResult {
  const lr = data.lighthouseResult;
  if (!lr) throw new PsiError("UPSTREAM_ERROR", "Missing lighthouseResult");

  const audits = lr.audits ?? {};
  const scores: NormalizedResult["scores"] = {};
  const findings: Finding[] = [];
  const seen = new Set<string>();

  for (const [psiKey, cat] of Object.entries(lr.categories ?? {})) {
    const key = CATEGORY_MAP[psiKey];
    if (!key) continue;
    // Only record a score PSI actually returned - never default to 0.
    if (typeof cat.score === "number") scores[key] = Math.round(cat.score * 100);

    for (const ref of cat.auditRefs ?? []) {
      if (ref.group === "hidden" || seen.has(ref.id)) continue;
      const a = audits[ref.id];
      if (!a || a.score === null || a.score === undefined) continue;
      if (a.scoreDisplayMode && SKIP_DISPLAY_MODES.has(a.scoreDisplayMode)) continue;
      if (a.score >= 0.9) continue;
      seen.add(ref.id);
      const { text, learnMoreUrl } = cleanDescription(a.description);
      findings.push({
        id: a.id,
        category: key,
        title: a.title ?? a.id,
        description: text,
        learnMoreUrl,
        score: a.score,
        displayValue: a.displayValue || undefined,
        severity: severityFromScore(a.score),
      });
    }
  }

  // Worst first.
  findings.sort((x, y) => x.score - y.score);

  const metrics: NormalizedResult["metrics"] = {};
  for (const [key, auditId] of Object.entries(METRIC_AUDITS) as [MetricKey, string][]) {
    const a = audits[auditId];
    if (!a) continue;
    const m: Metric = {};
    if (a.displayValue) m.displayValue = a.displayValue;
    if (typeof a.numericValue === "number") m.numericValue = a.numericValue;
    if (m.displayValue || m.numericValue !== undefined) metrics[key] = m;
  }

  return {
    strategy,
    fetchedAt: lr.fetchTime ?? new Date().toISOString(),
    finalUrl: lr.finalDisplayedUrl ?? lr.finalUrl ?? lr.requestedUrl ?? "",
    scores,
    metrics,
    findings,
  };
}

function classifyMessage(msg: string): PsiErrorCode {
  if (/quota|rate limit|too many requests/i.test(msg)) return "QUOTA";
  if (
    /FAILED_DOCUMENT_REQUEST|ERRORED_DOCUMENT_REQUEST|DNS_FAILURE|NO_FCP|unable to (reliably )?load|ERR_NAME_NOT_RESOLVED|ERR_CONNECTION|ERR_TIMED_OUT|ERR_CERT|NOT_HTML|NO_DOCUMENT_REQUEST|PROTOCOL_TIMEOUT/i.test(
      msg,
    )
  )
    return "UNREACHABLE";
  return "UPSTREAM_ERROR";
}

export async function runPageSpeed(url: string, strategy: Strategy): Promise<NormalizedResult> {
  const params = new URLSearchParams({ url, strategy, key: env().PAGESPEED_API_KEY });
  for (const c of ["PERFORMANCE", "SEO", "ACCESSIBILITY", "BEST_PRACTICES"]) params.append("category", c);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${PSI_ENDPOINT}?${params.toString()}`, {
      signal: controller.signal,
      cache: "no-store",
    });
  } catch (err) {
    if (controller.signal.aborted) throw new PsiError("TIMEOUT", `PSI ${strategy} aborted after ${TIMEOUT_MS}ms`);
    throw new PsiError("UPSTREAM_ERROR", `PSI ${strategy} network error: ${String(err)}`);
  } finally {
    clearTimeout(timer);
  }

  let data: PsiResponse;
  try {
    data = (await res.json()) as PsiResponse;
  } catch {
    throw new PsiError("UPSTREAM_ERROR", `PSI ${strategy} returned non-JSON (HTTP ${res.status})`);
  }

  if (!res.ok || data.error) {
    const msg = data.error?.message ?? `HTTP ${res.status}`;
    if (res.status === 429) throw new PsiError("QUOTA", msg);
    throw new PsiError(classifyMessage(msg), `PSI ${strategy}: ${msg}`);
  }

  const rt = data.lighthouseResult?.runtimeError;
  if (rt?.code && rt.code !== "NO_ERROR") {
    throw new PsiError(classifyMessage(`${rt.code} ${rt.message ?? ""}`), `Lighthouse ${strategy}: ${rt.code}`);
  }

  return normalizePsi(strategy, data);
}

/** Run mobile and desktop in parallel; one failing doesn't lose the other. */
export async function runBothStrategies(url: string) {
  const [mobile, desktop] = await Promise.allSettled([runPageSpeed(url, "mobile"), runPageSpeed(url, "desktop")]);
  return { mobile, desktop };
}

export function toPsiError(reason: unknown): PsiError {
  return reason instanceof PsiError ? reason : new PsiError("UPSTREAM_ERROR", String(reason));
}
