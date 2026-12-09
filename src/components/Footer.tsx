import { BRAND } from "@/lib/brand";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-gray-200 bg-gray-50">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 text-sm text-gray-700 sm:px-6 md:grid-cols-3">
        <div>
          <p className="font-semibold text-gray-900">{BRAND.company}</p>
          <p className="mt-1">{BRAND.product} — free website audits with clear, prioritised next steps.</p>
        </div>
        <div>
          <p className="font-semibold text-gray-900">Privacy</p>
          <p className="mt-1">
            We store the URL you audit and its results. Contact details are only saved if you ask for a follow-up, and are
            used only to contact you about that audit. Your IP address is stored only as a one-way hash for abuse
            prevention.
          </p>
        </div>
        <div>
          <p className="font-semibold text-gray-900">Credits</p>
          <p className="mt-1">
            Scores and findings come from{" "}
            <a
              className="text-brand-700 underline hover:text-brand-800"
              href="https://developers.google.com/speed/docs/insights/v5/about"
              target="_blank"
              rel="noopener noreferrer"
            >
              Google PageSpeed Insights
            </a>{" "}
            (Lighthouse). AI is used only to explain measured results.
          </p>
          <p className="mt-3 text-gray-600">© {new Date().getFullYear()} {BRAND.company}</p>
        </div>
      </div>
    </footer>
  );
}
