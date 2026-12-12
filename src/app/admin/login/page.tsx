import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { LoginForm } from "@/components/admin/LoginForm";

export const metadata: Metadata = { title: "Staff sign in", robots: { index: false } };

export default async function LoginPage() {
  // Already signed in? Go straight to the dashboard.
  if (await getSessionUser()) redirect("/admin");
  return (
    <main id="main" className="flex flex-1 items-center justify-center bg-gray-50 px-4 py-16">
      <div className="w-full max-w-sm rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-semibold text-brand-700">{BRAND.product}</p>
        <h1 className="mt-1 text-2xl font-bold text-gray-900">Staff sign in</h1>
        <p className="mt-1 text-sm text-gray-600">{BRAND.company} team only.</p>
        <LoginForm />
      </div>
    </main>
  );
}
