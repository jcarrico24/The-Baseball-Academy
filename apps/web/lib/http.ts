import { NextResponse } from "next/server";
import type { z } from "zod";

export type ApiErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "SAFETY_BLOCKED"
  | "RATE_LIMITED";

const STATUS_BY_CODE: Record<ApiErrorCode, number> = {
  VALIDATION_ERROR: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  SAFETY_BLOCKED: 422,
  RATE_LIMITED: 429,
};

export function apiError(code: ApiErrorCode, message: string) {
  return NextResponse.json({ error: { code, message } }, { status: STATUS_BY_CODE[code] });
}

// Basic same-origin check for state-changing requests. This is a minimal
// CSRF mitigation suitable for an MVP prototype, not the full audited CSRF
// protection engineering/IMPLEMENTATION_PLAN_FOR_CLAUDE.md schedules for M6.
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true; // same-origin requests don't always send Origin
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

// In-memory, single-process sliding-window limiter. Good enough to exercise
// the "rate-limit" guard engineering/API_CONTRACT.md lists on auth routes for
// this MVP prototype; a real deployment needs a shared store (e.g. Redis) so
// limits hold across multiple server instances — tracked for M6.
const attemptsByKey = new Map<string, number[]>();

export function checkRateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  const attempts = (attemptsByKey.get(key) ?? []).filter((t) => now - t < windowMs);

  if (attempts.length >= limit) {
    const retryAfterMs = windowMs - (now - attempts[0]!);
    attemptsByKey.set(key, attempts);
    return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil(retryAfterMs / 1000)) };
  }

  attempts.push(now);
  attemptsByKey.set(key, attempts);
  return { allowed: true, retryAfterSeconds: 0 };
}

export async function parseJsonBody<T>(
  request: Request,
  schema: z.ZodType<T>,
): Promise<{ data: T; error?: undefined } | { data?: undefined; error: NextResponse }> {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return { error: apiError("VALIDATION_ERROR", "Request body must be valid JSON.") };
  }
  const result = schema.safeParse(json);
  if (!result.success) {
    const message = result.error.issues.map((issue) => `${issue.path.join(".") || "body"}: ${issue.message}`).join("; ");
    return { error: apiError("VALIDATION_ERROR", message) };
  }
  return { data: result.data };
}

export function clientKeyFromRequest(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  return forwardedFor?.split(",")[0]?.trim() ?? "unknown";
}
