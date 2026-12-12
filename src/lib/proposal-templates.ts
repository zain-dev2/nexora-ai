import type { CategoryKey, Finding, ProposalService, SelectedFinding, AiRecommendation } from "./types";
import { CATEGORY_LABELS, CATEGORY_KEYS } from "./types";

/**
 * Deterministic finding-category -> service map used to pre-fill proposal drafts.
 * No AI here on purpose: drafts are predictable and every word is editable.
 */
export const SERVICE_TEMPLATES: Record<CategoryKey, { service: string; description: string; deliverable: string; weeks: number }> = {
  performance: {
    service: "Performance optimization",
    description: "Speed up page loads by compressing and resizing images, adding caching, and cleaning up render-blocking scripts.",
    deliverable: "Image compression, caching, script cleanup",
    weeks: 2,
  },
  seo: {
    service: "Technical SEO fixes",
    description: "Fix the technical issues that stop search engines from understanding and ranking your pages.",
    deliverable: "Meta tags, crawlability, structured data",
    weeks: 1,
  },
  accessibility: {
    service: "Accessibility remediation",
    description: "Make the site usable for everyone, including keyboard and screen-reader users.",
    deliverable: "Contrast, labels, keyboard navigation",
    weeks: 1,
  },
  bestPractices: {
    service: "Security and best-practice hardening",
    description: "Resolve browser warnings and security issues so the site is safe and trustworthy.",
    deliverable: "HTTPS, console errors, outdated libraries",
    weeks: 1,
  },
};

export interface ProposalDraft {
  title: string;
  objectives: string;
  services: ProposalService[];
  deliverables: string;
  timeline: string;
  selectedFindings: SelectedFinding[];
}

/**
 * Resolve picked ids into SelectedFinding records.
 * Ids are either Lighthouse finding ids or "ai:<index>" for AI recommendations.
 * Anything not present in this audit is ignored.
 */
export function resolveSelection(ids: string[], findings: Finding[], aiRecs: AiRecommendation[] | null): SelectedFinding[] {
  const byId = new Map(findings.map((f) => [f.id, f]));
  const out: SelectedFinding[] = [];
  for (const id of new Set(ids)) {
    if (id.startsWith("ai:")) {
      const rec = aiRecs?.[Number(id.slice(3))];
      if (rec) out.push({ id, title: rec.title, category: "ai", severity: rec.priority });
    } else {
      const f = byId.get(id);
      if (f) out.push({ id: f.id, title: f.title, category: f.category, severity: f.severity });
    }
  }
  return out;
}

export function buildDraft(opts: {
  siteUrl: string;
  businessName?: string | null;
  selected: SelectedFinding[];
  findings: Finding[];
  aiRecs: AiRecommendation[] | null;
}): ProposalDraft {
  const byId = new Map(opts.findings.map((f) => [f.id, f]));

  // Categories covered: direct findings + findings linked from picked AI recommendations.
  const categories = new Set<CategoryKey>();
  for (const s of opts.selected) {
    if (s.category !== "ai") categories.add(s.category);
    else {
      const rec = opts.aiRecs?.[Number(s.id.slice(3))];
      for (const fid of rec?.linkedFindingIds ?? []) {
        const f = byId.get(fid);
        if (f) categories.add(f.category);
      }
    }
  }
  const ordered = CATEGORY_KEYS.filter((k) => categories.has(k));
  const templates = ordered.map((k) => SERVICE_TEMPLATES[k]);

  const site = (() => {
    try {
      return new URL(opts.siteUrl).hostname.replace(/^www\./, "");
    } catch {
      return opts.siteUrl;
    }
  })();
  const client = opts.businessName?.trim() || site;

  const weeks = Math.max(1, templates.reduce((sum, t) => sum + t.weeks, 0));
  const focus = ordered.map((k) => CATEGORY_LABELS[k].toLowerCase()).join(", ") || "overall quality";

  return {
    title: `Website improvement proposal for ${client}`,
    objectives:
      `Improve ${site}'s ${focus} based on the issues found in the automated audit, ` +
      `so visitors get a faster, clearer and more trustworthy experience.`,
    services: templates.length
      ? templates.map((t) => ({ name: t.service, description: t.description }))
      : [{ name: "Website review", description: "Review the audit findings together and agree on priorities." }],
    deliverables: templates.length
      ? templates.map((t) => `• ${t.service}: ${t.deliverable}`).join("\n") + "\n• Before/after audit report"
      : "• Prioritised action plan\n• Before/after audit report",
    timeline: `${weeks}-${weeks + 1} weeks (estimate)`,
    selectedFindings: opts.selected,
  };
}
