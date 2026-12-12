import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/session";

/**
 * First layer of admin protection (Next.js 16 "proxy", formerly middleware).
 * Redirects visitors without a valid session cookie away from /admin pages.
 *
 * This is NOT the only check: proxies can be misconfigured or bypassed by a
 * matcher mistake, so every admin page and API route also calls
 * requireUser()/apiRequireUser() itself (see src/lib/auth.ts).
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/admin/login") return NextResponse.next();

  const session = await verifySession(request.cookies.get(SESSION_COOKIE)?.value);
  if (session) return NextResponse.next();

  if (pathname.startsWith("/api/admin")) {
    // Login/logout must stay reachable without a session.
    if (pathname === "/api/admin/login" || pathname === "/api/admin/logout") return NextResponse.next();
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Please sign in to continue." } }, { status: 401 });
  }

  const loginUrl = new URL("/admin/login", request.url);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*"],
};
