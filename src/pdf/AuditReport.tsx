import { Document, Link, Page, Text, View } from "@react-pdf/renderer";
import { BRAND } from "@/lib/brand";
import { CATEGORY_KEYS, CATEGORY_LABELS, METRIC_KEYS, METRIC_LABELS, type AiRecommendation, type Finding, type NormalizedResult } from "@/lib/types";
import { s, scoreColor, severityColor } from "./styles";

export interface AuditReportProps {
  url: string;
  createdAt: string;
  mobile: NormalizedResult | null;
  desktop: NormalizedResult | null;
  findings: Finding[]; // already merged + sorted worst first
  aiSummary: string | null;
  aiRecs: AiRecommendation[] | null;
  aiModel: string | null;
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString("en-GB", { dateStyle: "long", timeStyle: "short", timeZone: "UTC" }) + " UTC";
}

/** Branded audit PDF. Never contains the visitor's contact details. */
export function AuditReport(props: AuditReportProps) {
  const { url, createdAt, mobile, desktop, findings, aiSummary, aiRecs, aiModel } = props;
  const topFindings = findings.slice(0, 10);
  const groups: AiRecommendation["priority"][] = ["high", "medium", "low"];

  const scoreCell = (r: NormalizedResult | null, key: (typeof CATEGORY_KEYS)[number]) => {
    const v = r?.scores[key];
    return (
      <Text style={[s.td, { color: scoreColor(v), fontFamily: v === undefined ? "Helvetica" : "Helvetica-Bold" }]}>
        {v === undefined ? "Not available" : `${v} / 100`}
      </Text>
    );
  };

  return (
    <Document title={`Website Audit Report - ${url}`} author={BRAND.company} creator={BRAND.product}>
      <Page size="A4" style={s.page} wrap>
        {/* Cover header */}
        <View style={s.header}>
          <View>
            <Text style={s.logo}>{BRAND.company}</Text>
            <Text style={s.logoSub}>{BRAND.product} · Website audit</Text>
          </View>
          <Text style={s.meta}>{formatDate(createdAt)}</Text>
        </View>
        <Text style={s.docTitle}>Website Audit Report</Text>
        <Text style={s.metaStrong}>{url}</Text>
        <Text style={s.meta}>Audited {formatDate(createdAt)} · Measured by Google PageSpeed Insights (Lighthouse)</Text>

        {/* Scores */}
        <Text style={s.h2}>Scores</Text>
        <View style={s.table}>
          <View style={s.tr}>
            <Text style={s.thWide}>Category</Text>
            <Text style={s.th}>Mobile</Text>
            <Text style={s.th}>Desktop</Text>
          </View>
          {CATEGORY_KEYS.map((k, i) => (
            <View key={k} style={i === CATEGORY_KEYS.length - 1 ? s.trLast : s.tr}>
              <Text style={s.tdWide}>{CATEGORY_LABELS[k]}</Text>
              {scoreCell(mobile, k)}
              {scoreCell(desktop, k)}
            </View>
          ))}
        </View>
        <Text style={[s.small, { marginTop: 4 }]}>90-100 good · 50-89 needs improvement · 0-49 poor</Text>

        {/* Core metrics */}
        <Text style={s.h2}>Core metrics</Text>
        <View style={s.table}>
          <View style={s.tr}>
            <Text style={s.thWide}>Metric</Text>
            <Text style={s.th}>Mobile</Text>
            <Text style={s.th}>Desktop</Text>
          </View>
          {METRIC_KEYS.map((k, i) => (
            <View key={k} style={i === METRIC_KEYS.length - 1 ? s.trLast : s.tr}>
              <Text style={s.tdWide}>{METRIC_LABELS[k]}</Text>
              <Text style={s.td}>{mobile?.metrics[k]?.displayValue ?? "Not available"}</Text>
              <Text style={s.td}>{desktop?.metrics[k]?.displayValue ?? "Not available"}</Text>
            </View>
          ))}
        </View>

        {/* Key findings */}
        <Text style={s.h2} break={topFindings.length > 4}>
          Key findings
        </Text>
        <Text style={[s.small, { marginBottom: 6 }]}>
          Top {topFindings.length} issues, worst first. Severity is based on the Lighthouse score.
        </Text>
        {topFindings.length === 0 && <Text style={s.p}>No significant issues were found.</Text>}
        {topFindings.map((f) => (
          <View key={f.id} style={[s.card, { borderLeftColor: severityColor[f.severity] }]} wrap={false}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 2 }}>
              <Text style={[s.bold, { maxWidth: "75%" }]}>{f.title}</Text>
              <Text style={[s.badge, { backgroundColor: severityColor[f.severity] }]}>{f.severity.toUpperCase()}</Text>
            </View>
            <Text style={s.small}>
              {CATEGORY_LABELS[f.category]}
              {f.displayValue ? ` · ${f.displayValue}` : ""}
            </Text>
            <Text style={{ marginTop: 2 }}>{f.description.length > 260 ? f.description.slice(0, 257) + "..." : f.description}</Text>
          </View>
        ))}

        {/* AI recommendations */}
        <Text style={s.h2}>AI-generated recommendations</Text>
        <View style={s.aiBox}>
          <Text style={[s.small, { marginBottom: 6 }]}>
            AI-generated interpretation of the measured findings above{aiModel ? ` (model: ${aiModel})` : ""}. It is not a
            measurement and may be imperfect.
          </Text>
          {aiSummary && aiRecs ? (
            <>
              <Text style={s.p}>{aiSummary}</Text>
              {groups.map((g) => {
                const recs = aiRecs.filter((r) => r.priority === g);
                if (!recs.length) return null;
                return (
                  <View key={g}>
                    <Text style={[s.h3, { color: severityColor[g] }]}>{g[0].toUpperCase() + g.slice(1)} priority</Text>
                    {recs.map((r, i) => (
                      <View key={i} style={{ marginBottom: 5 }} wrap={false}>
                        <Text style={s.bold}>{r.title}</Text>
                        <Text>{r.action}</Text>
                        <Text style={s.small}>Why it matters: {r.businessReason}</Text>
                        <Text style={s.small}>Based on: {r.linkedFindingIds.join(", ")}</Text>
                      </View>
                    ))}
                  </View>
                );
              })}
            </>
          ) : (
            <Text>AI recommendations were not available when this report was generated.</Text>
          )}
        </View>

        <Text style={[s.small, { marginTop: 12 }]}>
          Learn more about these checks at <Link src="https://developers.google.com/speed/docs/insights/v5/about">Google PageSpeed Insights</Link>.
        </Text>

        {/* Footer on every page */}
        <View style={s.footer} fixed>
          <Text style={s.footerLeft}>
            Source: Google PageSpeed Insights (Lighthouse). Results may change over time and between runs. {BRAND.contactLine}
          </Text>
          <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
