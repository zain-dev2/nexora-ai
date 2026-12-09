import { AuditForm } from "./AuditForm";

export function Hero() {
  return (
    <section id="audit" className="bg-gradient-to-b from-brand-50 to-white">
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6 sm:py-24">
        <p className="text-sm font-semibold uppercase tracking-wide text-brand-700">Free website audit</p>
        <h1 className="mt-3 text-4xl font-bold tracking-tight text-gray-900 sm:text-5xl">
          Find out what&apos;s holding your website back
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-gray-700">
          Enter your URL to get real performance, SEO, accessibility and best-practice scores from Google PageSpeed
          Insights, plus plain-English recommendations and a PDF report.
        </p>
        <div className="mx-auto mt-8 max-w-xl text-left">
          <AuditForm />
        </div>
      </div>
    </section>
  );
}

const STEPS = [
  { title: "Enter your URL", text: "Paste any public website address. No sign-up needed." },
  { title: "Get measured scores", text: "We run Google PageSpeed Insights on mobile and desktop and show the real results." },
  { title: "Get your action plan", text: "Prioritised recommendations explained in plain language, plus a downloadable PDF." },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <h2 className="text-center text-2xl font-bold text-gray-900 sm:text-3xl">How it works</h2>
      <ol className="mt-10 grid gap-6 md:grid-cols-3">
        {STEPS.map((s, i) => (
          <li key={s.title} className="rounded-xl border border-gray-200 p-6">
            <span aria-hidden className="grid h-9 w-9 place-items-center rounded-full bg-brand-700 font-bold text-white">
              {i + 1}
            </span>
            <h3 className="mt-4 font-semibold text-gray-900">{s.title}</h3>
            <p className="mt-1 text-gray-700">{s.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

const CHECKS = [
  { title: "Performance", text: "How quickly your pages load and become usable, especially on phones." },
  { title: "SEO", text: "Whether search engines can find, read and understand your pages." },
  { title: "Accessibility", text: "Whether people using keyboards, screen readers or low vision can use your site." },
  { title: "Best Practices", text: "Security and modern web standards, like HTTPS and error-free pages." },
];

export function WhatWeCheck() {
  return (
    <section id="what-we-check" className="bg-gray-50">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="text-center text-2xl font-bold text-gray-900 sm:text-3xl">What we check</h2>
        <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {CHECKS.map((c) => (
            <li key={c.title} className="rounded-xl border border-gray-200 bg-white p-6">
              <h3 className="font-semibold text-brand-800">{c.title}</h3>
              <p className="mt-2 text-gray-700">{c.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function DataUseNote({ providerName }: { providerName: string }) {
  return (
    <section className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <div className="rounded-xl border border-brand-200 bg-brand-50 p-6">
        <h2 className="text-xl font-bold text-gray-900">Trust and data use</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-gray-800">
          <li>Scores come from Google PageSpeed Insights. AI is used only to explain the measured results.</li>
          <li>
            To write recommendations, the audit findings for your URL (no personal details) are sent to {providerName}.
          </li>
          <li>We never invent scores. If a category isn&apos;t returned, we show &ldquo;Not available&rdquo;.</li>
          <li>Your name and email are only stored if you ask us to follow up.</li>
        </ul>
      </div>
    </section>
  );
}
