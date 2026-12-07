import { NextResponse } from "next/server";
import { recordAudit } from "@/lib/audit";
import { clearCsrfCookie } from "@/lib/auth/csrf";
import { clearSessionCookie } from "@/lib/auth/session";
import { apiError } from "@/lib/http";
import { getCurrentAccount } from "@/lib/guards";

export async function POST() {
  const account = await getCurrentAccount();
  if (!account) return apiError("UNAUTHENTICATED", "You are not signed in.");

  await recordAudit({ actorId: account.id, familyId: null, action: "account.logout", targetType: "account", targetId: account.id });

  const response = new NextResponse(null, { status: 204 });
  clearSessionCookie(response);
  clearCsrfCookie(response);
  return response;
}
