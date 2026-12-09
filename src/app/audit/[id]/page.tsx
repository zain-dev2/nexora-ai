import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { CUID_RE, toAuditView } from "@/lib/audits";
import { currentProviderName } from "@/lib/ai-provider";
import { formatDateTime, hostOf } from "@/lib/format";
import { ERROR_MESSAGES, type ErrorCode } from "@/lib/errors";
import { SiteHeader } from "@/components/SiteHeader";
import { Footer } from "@/components/Footer";
import { AuditResults } from "@/components/AuditResults";
import { LeadForm } from "@/components/LeadForm";

async function loadAudit(id: string) {
  if (!CUID_RE.test(id)) return null;
  const row = await prisma.audit.findUnique({ where: { id } });
  return row ? toAuditView(row) : null;
}

export async function generateMetadata({ params }: PageProps<"/audit/[id]">): Promise<Metadata> {
  const { id } = await params;
  const audit = await loadAudit(id);
  return { title: audit ? `Audit of ${hostOf(audit.url)}` : "Audit not found", robots: { index: false } };
}

/** Results page (server component): loads the saved audit from the database. */
export default async function AuditPage({ params }: PageProps<"/audit/[id]">) {
  const { id } = await params;
  const audit = await loadAudit(id);
  if (!audit) notFound();

  const hasResults = !!(audit.mobile || audit.desktop);
  const initialAi =
    audit.aiStatus === "COMPLETED" && audit.aiSummary
      ? { summary: audit.aiSummary, recommendations: audit.aiRecs ?? [], model: audit.aiModel }
      : null;

  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1 bg-gray-50">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
          <header className="flex flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div className="min-w-0">
              <p className="text-sm font-medium text-brand-700">Website audit</p>
              <h1 className="mt-1 break-all text-2xl font-bold text-gray-900">{audit.url}</h1>
              <p className="mt-1 text-sm text-gray-600">
                Audited {formatDateTime(audit.createdAt)} · Measured by Google PageSpeed Insights (Lighthouse)
              </p>
            </div>
            {hasResults && (
              <a
                href={`/api/audit/${audit.id}/pdf`}
                className="inline-flex shrink-0 items-center justify-center rounded-lg bg-brand-700 px-5 py-3 font-semibold text-white hover:bg-brand-800"
              >
                Download PDF report
              </a>
            )}
          </header>

          <div className="mt-8">
            {hasResults ? (
              <AuditResults
                auditId={audit.id}
                url={audit.url}
                status={audit.status}
                mobile={audit.mobile}
                desktop={audit.desktop}
                initialAi={initialAi}
                providerName={currentProviderName()}
              />
            ) : (
              <div role="alert" className="rounded-2xl border border-red-300 bg-red-50 p-6 text-red-900">
                <h2 className="text-lg font-bold">This audit couldn&apos;t be completed</h2>
                <p className="mt-1">
                  {ERROR_MESSAGES[(audit.errorCode as ErrorCode) ?? "UPSTREAM_ERROR"] ?? ERROR_MESSAGES.UPSTREAM_ERROR}
                </p>
                <Link href="/#audit" className="mt-3 inline-block font-semibold underline">
                  Try another audit
                </Link>
              </div>
            )}
          </div>

          {hasResults && (
            <div className="mt-10">
              <LeadForm auditId={audit.id} />
            </div>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
