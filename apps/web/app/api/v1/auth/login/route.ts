import { prisma } from "@baseball-academy/db";
import { NextResponse } from "next/server";
import { recordAudit } from "@/lib/audit";
import { generateCsrfToken, setCsrfCookie } from "@/lib/auth/csrf";
import { verifyPassword } from "@/lib/auth/password";
import { setSessionCookie } from "@/lib/auth/session";
import { apiError, checkRateLimit, clientKeyFromRequest, isSameOrigin, parseJsonBody } from "@/lib/http";
import { loginSchema } from "@/lib/validation";

// Same split as /auth/register and for the same reason: the IP-side
// bucket is shared by every caller lacking a real client IP (no reverse
// proxy in front of this app), so it has to stay generous, while the
// email-side bucket protects one specific target and can stay tight.
const IP_RATE_LIMIT = { attempts: 30, windowMs: 15 * 60 * 1000 };
const EMAIL_RATE_LIMIT = { attempts: 8, windowMs: 15 * 60 * 1000 };

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return apiError("FORBIDDEN", "Cross-site requests are not allowed.");
  }

  const parsed = await parseJsonBody(request, loginSchema);
  if (parsed.error) return parsed.error;
  const { email, password } = parsed.data;

  const ipLimit = checkRateLimit(`login-ip:${clientKeyFromRequest(request)}`, IP_RATE_LIMIT.attempts, IP_RATE_LIMIT.windowMs);
  const emailLimit = checkRateLimit(`login-email:${email}`, EMAIL_RATE_LIMIT.attempts, EMAIL_RATE_LIMIT.windowMs);
  if (!ipLimit.allowed || !emailLimit.allowed) {
    return apiError("RATE_LIMITED", "Too many login attempts. Please try again later.");
  }

  const account = await prisma.account.findUnique({ where: { email } });
  const genericFailure = () => apiError("UNAUTHENTICATED", "Invalid email or password.");

  if (!account) return genericFailure();
  if (!(await verifyPassword(password, account.passwordHash))) return genericFailure();

  await recordAudit({ actorId: account.id, familyId: null, action: "account.login", targetType: "account", targetId: account.id });

  const response = NextResponse.json({ accountId: account.id });
  setSessionCookie(response, account.id);
  setCsrfCookie(response, generateCsrfToken());
  return response;
}
