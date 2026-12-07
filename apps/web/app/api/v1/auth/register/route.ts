import { Prisma, prisma } from "@baseball-academy/db";
import { NextResponse } from "next/server";
import { recordAudit } from "@/lib/audit";
import { generateCsrfToken, setCsrfCookie } from "@/lib/auth/csrf";
import { hashPassword } from "@/lib/auth/password";
import { setSessionCookie } from "@/lib/auth/session";
import { apiError, checkRateLimit, clientKeyFromRequest, isSameOrigin, parseJsonBody } from "@/lib/http";
import { registerSchema } from "@/lib/validation";

// M6 fix: this used to key solely on clientKeyFromRequest, which falls back
// to one shared "unknown" bucket whenever x-forwarded-for is absent — true
// of any direct connection with no reverse proxy in front of it (this
// sandbox's `next start` for E2E tests included). The fix isn't one
// threshold, it's two different ones for two different threats: the
// IP-side bucket has to stay generous, because *every* caller lacking a
// real client IP shares it — many unrelated legitimate signups, not one
// attacker — so a tight limit there punishes strangers for each other's
// traffic. The email-side bucket can and should stay tight, since one
// email address really is one target, whether that's a real signup or
// someone trying to spam/claim it. A single attacker IP hammering many
// different emails is still capped by the IP-side bucket; one email get
// hammered from many rotating IPs is still capped by the email-side one.
// The remaining gap — this in-memory limiter not holding its counts across
// multiple server processes — still needs a shared store behind a real
// reverse proxy for a multi-instance deployment; that's an infrastructure
// change, not something fixable by key choice or threshold alone.
const IP_RATE_LIMIT = { attempts: 30, windowMs: 15 * 60 * 1000 };
const EMAIL_RATE_LIMIT = { attempts: 8, windowMs: 15 * 60 * 1000 };

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return apiError("FORBIDDEN", "Cross-site requests are not allowed.");
  }

  const parsed = await parseJsonBody(request, registerSchema);
  if (parsed.error) return parsed.error;
  const { email, password } = parsed.data;

  const ipLimit = checkRateLimit(`register-ip:${clientKeyFromRequest(request)}`, IP_RATE_LIMIT.attempts, IP_RATE_LIMIT.windowMs);
  const emailLimit = checkRateLimit(`register-email:${email}`, EMAIL_RATE_LIMIT.attempts, EMAIL_RATE_LIMIT.windowMs);
  if (!ipLimit.allowed || !emailLimit.allowed) {
    return apiError("RATE_LIMITED", "Too many signup attempts. Please try again later.");
  }

  const passwordHash = await hashPassword(password);

  try {
    const account = await prisma.account.create({
      data: { email, passwordHash, role: "guardian" },
    });

    await recordAudit({ actorId: account.id, familyId: null, action: "account.register", targetType: "account", targetId: account.id });

    const response = NextResponse.json({ accountId: account.id }, { status: 201 });
    setSessionCookie(response, account.id);
    setCsrfCookie(response, generateCsrfToken());
    return response;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return apiError("CONFLICT", "An account with that email already exists.");
    }
    throw error;
  }
}
