import { NextResponse, type NextRequest } from "next/server";
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME, csrfTokensMatch } from "@/lib/auth/csrf";
import { SESSION_COOKIE_NAME } from "@/lib/auth/constants";

// M6 — double-submit CSRF check, centralized here instead of duplicated
// into every mutating route (which already do their own same-origin check
// via lib/http.ts's isSameOrigin; this is a second, independent layer —
// see lib/auth/csrf.ts for why both exist).
const UNSAFE_METHODS = new Set(["POST", "PATCH", "PUT", "DELETE"]);

// Session-creating routes have no CSRF cookie yet to check against (the
// cookie is only ever set alongside a session, by these same routes).
// They still get isSameOrigin's check, plus their own rate limits.
const EXEMPT_PATHS = new Set(["/api/v1/auth/register", "/api/v1/auth/login"]);

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (!UNSAFE_METHODS.has(request.method) || EXEMPT_PATHS.has(pathname)) {
    return NextResponse.next();
  }

  // No session cookie at all: the route itself will 401. Nothing here to
  // protect yet, so there's nothing to reject on CSRF grounds.
  if (!request.cookies.get(SESSION_COOKIE_NAME)?.value) {
    return NextResponse.next();
  }

  const cookieToken = request.cookies.get(CSRF_COOKIE_NAME)?.value;
  const headerToken = request.headers.get(CSRF_HEADER_NAME);
  if (!csrfTokensMatch(cookieToken, headerToken)) {
    return NextResponse.json({ error: { code: "FORBIDDEN", message: "Missing or invalid CSRF token." } }, { status: 403 });
  }

  return NextResponse.next();
}

export const config = { matcher: "/api/v1/:path*" };
