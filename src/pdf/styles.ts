import { StyleSheet } from "@react-pdf/renderer";
import { BRAND } from "@/lib/brand";

// Shared PDF styles for the audit report and the proposal (one brand look).
export const pdfColors = {
  brand: BRAND.color,
  brandDark: BRAND.colorDark,
  brandLight: BRAND.colorLight,
  text: "#1F2937",
  muted: "#6B7280",
  border: "#E5E7EB",
  good: "#15803D",
  average: "#B45309",
  poor: "#B91C1C",
};

export function scoreColor(score: number | undefined) {
  if (score === undefined) return pdfColors.muted;
  if (score >= 90) return pdfColors.good;
  if (score >= 50) return pdfColors.average;
  return pdfColors.poor;
}

export const s = StyleSheet.create({
  page: {
    paddingTop: 36,
    paddingBottom: 64,
    paddingHorizontal: 40,
    fontFamily: "Helvetica",
    fontSize: 10,
    color: pdfColors.text,
    lineHeight: 1.4,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    borderBottomWidth: 3,
    borderBottomColor: pdfColors.brand,
    paddingBottom: 10,
    marginBottom: 18,
  },
  logo: { fontFamily: "Helvetica-Bold", fontSize: 16, color: pdfColors.brand },
  logoSub: { fontSize: 8, color: pdfColors.muted, marginTop: 2 },
  docTitle: { fontFamily: "Helvetica-Bold", fontSize: 20, color: pdfColors.text },
  meta: { fontSize: 9, color: pdfColors.muted, marginTop: 2 },
  metaStrong: { fontSize: 10, color: pdfColors.text, marginTop: 4 },
  h2: {
    fontFamily: "Helvetica-Bold",
    fontSize: 13,
    color: pdfColors.brandDark,
    marginTop: 16,
    marginBottom: 6,
  },
  h3: { fontFamily: "Helvetica-Bold", fontSize: 11, marginTop: 8, marginBottom: 3 },
  p: { marginBottom: 4 },
  small: { fontSize: 8, color: pdfColors.muted },
  bold: { fontFamily: "Helvetica-Bold" },
  table: { borderWidth: 1, borderColor: pdfColors.border, borderRadius: 3 },
  tr: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: pdfColors.border },
  trLast: { flexDirection: "row" },
  th: {
    flex: 1,
    padding: 6,
    fontFamily: "Helvetica-Bold",
    backgroundColor: pdfColors.brandLight,
    color: pdfColors.brandDark,
  },
  thWide: {
    flex: 2,
    padding: 6,
    fontFamily: "Helvetica-Bold",
    backgroundColor: pdfColors.brandLight,
    color: pdfColors.brandDark,
  },
  td: { flex: 1, padding: 6 },
  tdWide: { flex: 2, padding: 6 },
  card: {
    borderWidth: 1,
    borderColor: pdfColors.border,
    borderLeftWidth: 3,
    borderRadius: 3,
    padding: 8,
    marginBottom: 6,
  },
  badge: {
    fontSize: 7,
    fontFamily: "Helvetica-Bold",
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 2,
    color: "#FFFFFF",
  },
  aiBox: {
    borderWidth: 1,
    borderColor: pdfColors.brand,
    borderStyle: "dashed",
    borderRadius: 4,
    padding: 10,
    marginTop: 4,
  },
  notice: {
    backgroundColor: "#FEF3C7",
    borderRadius: 3,
    padding: 8,
    marginTop: 6,
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
    color: "#78350F",
  },
  footer: {
    position: "absolute",
    bottom: 24,
    left: 40,
    right: 40,
    borderTopWidth: 1,
    borderTopColor: pdfColors.border,
    paddingTop: 6,
    fontSize: 7.5,
    color: pdfColors.muted,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  footerLeft: { maxWidth: "80%" },
});

export const severityColor = { high: pdfColors.poor, medium: pdfColors.average, low: pdfColors.good } as const;
