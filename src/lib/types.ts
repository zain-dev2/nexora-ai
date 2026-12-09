// Shared types used by both server and client code (no secrets here).

export type Strategy = "mobile" | "desktop";
export type Severity = "high" | "medium" | "low";
export type CategoryKey = "performance" | "seo" | "accessibility" | "bestPractices";

export const CATEGORY_LABELS: Record<CategoryKey, string> = {
  performance: "Performance",
  seo: "SEO",
  accessibility: "Accessibility",
  bestPractices: "Best Practices",
};

export const CATEGORY_KEYS: CategoryKey[] = ["performance", "seo", "accessibility", "bestPractices"];

export interface Metric {
  displayValue?: string;
  numericValue?: number;
}

export type MetricKey = "lcp" | "cls" | "tbt" | "fcp" | "speedIndex";

export const METRIC_LABELS: Record<MetricKey, string> = {
  lcp: "Largest Contentful Paint",
  cls: "Cumulative Layout Shift",
  tbt: "Total Blocking Time",
  fcp: "First Contentful Paint",
  speedIndex: "Speed Index",
};

export const METRIC_KEYS: MetricKey[] = ["lcp", "cls", "tbt", "fcp", "speedIndex"];

export interface Finding {
  id: string;
  category: CategoryKey;
  title: string;
  description: string;
  learnMoreUrl?: string;
  score: number; // 0-1 as returned by Lighthouse
  displayValue?: string;
  severity: Severity; // derived from the Lighthouse score
}

/** Our own compact shape of one PageSpeed Insights run. */
export interface NormalizedResult {
  strategy: Strategy;
  fetchedAt: string;
  finalUrl: string;
  scores: Partial<Record<CategoryKey, number>>; // 0-100, only categories PSI returned
  metrics: Partial<Record<MetricKey, Metric>>;
  findings: Finding[];
}

export interface AiRecommendation {
  priority: Severity;
  title: string;
  action: string;
  businessReason: string;
  linkedFindingIds: string[];
}

export const LEAD_STATUSES = ["NEW", "CONTACTED", "PROPOSAL_SENT", "WON", "CLOSED"] as const;
export type LeadStatusValue = (typeof LEAD_STATUSES)[number];

export const LEAD_STATUS_LABELS: Record<LeadStatusValue, string> = {
  NEW: "New",
  CONTACTED: "Contacted",
  PROPOSAL_SENT: "Proposal Sent",
  WON: "Won",
  CLOSED: "Closed",
};

export interface ProposalService {
  name: string;
  description: string;
}

export interface SelectedFinding {
  id: string;
  title: string;
  category: CategoryKey | "ai";
  severity?: Severity;
}
