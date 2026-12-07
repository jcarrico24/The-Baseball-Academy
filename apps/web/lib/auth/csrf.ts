import type { NextResponse } from "next/server";
import { SESSION_MAX_AGE_SECONDS } from "./constants";

// M6 — a real (double-submit cookie) CSRF defense, on top of the Origin
// check lib/http.ts's isSameOrigin already does on every mutating route.
// Origin-header checking fails open when a browser omits the header (rare,
// but it happens); this doesn't depend on a header a request could omit —
// it depends on a token an attacker's cross-site page can neither read
// (SOP blocks reading another origin's cookies) nor set on our behalf.
//
// No node:crypto here on purpose: this module is also imported by
// middleware.ts, which runs on Next's Edge runtime by default.
export const CSRF_COOKIE_NAME = "csrf_token";
export const CSRF_HEADER_NAME = "x-csrf-token";

export function generateCsrfToken(): string {
  return crypto.randomUUID();
}

export function setCsrfCookie(response: NextResponse, token: string): void {
  response.cookies.set(CSRF_COOKIE_NAME, token, {
    httpOnly: false, // must be readable by client JS — that's the point of a double-submit token
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export function clearCsrfCookie(response: NextResponse): void {
  response.cookies.set(CSRF_COOKIE_NAME, "", {
    httpOnly: false,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

// Plain equality, not a timing-safe compare: this token isn't a secret
// checked against a stored signature (lib/auth/session.ts's sign() does
// that, with timingSafeEqual) — it's an anti-forgery value an attacker's
// page cannot read or set in the first place, so there's no secret for a
// timing side-channel to leak.
export function csrfTokensMatch(cookieToken: string | undefined, headerToken: string | null): boolean {
  return Boolean(cookieToken) && cookieToken === headerToken;
}
