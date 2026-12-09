import Link from "next/link";
import { BRAND } from "@/lib/brand";

export function SiteHeader() {
  return (
    <header className="border-b border-gray-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 rounded">
          <span aria-hidden className="grid h-8 w-8 place-items-center rounded-lg bg-brand-700 text-sm font-bold text-white">
            N
          </span>
          <span className="font-semibold tracking-tight text-gray-900">
            {BRAND.product}
            <span className="ml-2 hidden text-sm font-normal text-gray-600 sm:inline">by {BRAND.company}</span>
          </span>
        </Link>
        <nav aria-label="Main" className="flex items-center gap-5 text-sm text-gray-700">
          <Link href="/#how-it-works" className="hidden rounded hover:text-brand-700 sm:inline">
            How it works
          </Link>
          <Link href="/#what-we-check" className="hidden rounded hover:text-brand-700 sm:inline">
            What we check
          </Link>
          <Link
            href="/admin/login"
            className="rounded-lg border border-brand-700 px-3 py-2 font-medium text-brand-800 hover:bg-brand-50"
          >
            Admin login
          </Link>
          <Link href="/#audit" className="rounded-lg bg-brand-700 px-3 py-2 font-medium text-white hover:bg-brand-800">
            Run free audit
          </Link>
        </nav>
      </div>
    </header>
  );
}
