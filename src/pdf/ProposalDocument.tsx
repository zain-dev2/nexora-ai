import { Document, Page, Text, View } from "@react-pdf/renderer";
import { BRAND } from "@/lib/brand";
import { CATEGORY_LABELS, type ProposalService, type SelectedFinding } from "@/lib/types";
import { pdfColors, s } from "./styles";

export interface ProposalDocumentProps {
  reference: string;
  title: string;
  clientName: string;
  website: string;
  date: string;
  auditDate: string;
  objectives: string;
  selectedFindings: SelectedFinding[];
  services: ProposalService[];
  deliverables: string;
  timeline: string;
  budget: string | null; // already formatted, e.g. "PKR 150,000.00"
  status: "DRAFT" | "FINAL";
}

const ESTIMATE_NOTE =
  "Estimate only — not a binding quote. Final scope and pricing are confirmed after a discovery call.";

function fmt(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { dateStyle: "long", timeZone: "UTC" });
}

/** Branded proposal PDF; timeline and budget are always labelled as estimates. */
export function ProposalDocument(p: ProposalDocumentProps) {
  return (
    <Document title={`Service Proposal - ${p.clientName}`} author={BRAND.company} creator={BRAND.product}>
      <Page size="A4" style={s.page} wrap>
        <View style={s.header}>
          <View>
            <Text style={s.logo}>{BRAND.company}</Text>
            <Text style={s.logoSub}>{BRAND.product} · Service proposal</Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={s.meta}>Ref: {p.reference}</Text>
            <Text style={s.meta}>{fmt(p.date)}</Text>
            {p.status === "DRAFT" && <Text style={[s.meta, { color: pdfColors.poor }]}>DRAFT</Text>}
          </View>
        </View>

        <Text style={s.docTitle}>Service Proposal</Text>
        <Text style={s.metaStrong}>{p.title}</Text>
        <Text style={s.meta}>
          Prepared for {p.clientName} · {p.website}
        </Text>

        <Text style={s.h2}>Objectives</Text>
        <Text style={s.p}>{p.objectives}</Text>

        <Text style={s.h2}>Findings addressed</Text>
        <Text style={[s.small, { marginBottom: 4 }]}>
          From the automated audit by Google PageSpeed Insights (Lighthouse) on {fmt(p.auditDate)}.
        </Text>
        {p.selectedFindings.map((f) => (
          <View key={f.id} style={{ flexDirection: "row", marginBottom: 2 }}>
            <Text style={{ width: 10 }}>•</Text>
            <Text style={{ flex: 1 }}>
              {f.title}
              <Text style={s.small}>
                {"  "}({f.category === "ai" ? "AI recommendation" : CATEGORY_LABELS[f.category]}
                {f.severity ? `, ${f.severity}` : ""})
              </Text>
            </Text>
          </View>
        ))}

        <Text style={s.h2}>Proposed services</Text>
        {p.services.map((svc, i) => (
          <View key={i} style={[s.card, { borderLeftColor: pdfColors.brand }]} wrap={false}>
            <Text style={s.bold}>{svc.name}</Text>
            {svc.description ? <Text>{svc.description}</Text> : null}
          </View>
        ))}

        <Text style={s.h2}>Deliverables</Text>
        {p.deliverables.split("\n").map((line, i) => (
          <Text key={i} style={s.p}>
            {line}
          </Text>
        ))}

        <View wrap={false}>
          <Text style={s.h2}>Estimated timeline</Text>
          <Text style={s.p}>{p.timeline}</Text>
          <Text style={s.notice}>{ESTIMATE_NOTE}</Text>
        </View>

        <View wrap={false}>
          <Text style={s.h2}>Estimated budget</Text>
          <Text style={[s.p, s.bold, { fontSize: 13 }]}>
            {p.budget ?? "To be confirmed after the discovery call"}
          </Text>
          <Text style={s.notice}>{ESTIMATE_NOTE}</Text>
        </View>

        <View style={s.footer} fixed>
          <Text style={s.footerLeft}>
            Based on an automated audit by Google PageSpeed Insights on {fmt(p.auditDate)}. Results may change over time.{" "}
            {BRAND.contactLine}
          </Text>
          <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
