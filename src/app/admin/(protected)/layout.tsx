import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { AdminNav } from "@/components/admin/AdminNav";
import { LogoutButton } from "@/components/admin/LogoutButton";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

/**
 * Auth guard for every page under /admin (except /admin/login).
 * requireUser() verifies the JWT cookie and reloads the user from the database;
 * unauthenticated visitors are redirected to the login page.
 */
export default async function ProtectedAdminLayout({ children }: LayoutProps<"/admin">) {
  const user = await requireUser();
  return (
    <div className="flex min-h-full flex-1 flex-col bg-gray-50">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/admin" className="font-semibold text-brand-800">
              {BRAND.product} <span className="font-normal text-gray-600">Admin</span>
            </Link>
            <AdminNav />
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-gray-800">
              {user.name}{" "}
              <span className="rounded bg-gray-100 px-1.5 py-0.5 text-xs font-semibold text-gray-700">{user.role}</span>
            </span>
            <LogoutButton />
          </div>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
        {children}
      </main>
    </div>
  );
}
