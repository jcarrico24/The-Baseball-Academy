import { prisma } from "@baseball-academy/db";
import { NextResponse } from "next/server";
import { recordAudit } from "@/lib/audit";
import { getCurrentAccount, getFamilyMembership } from "@/lib/guards";
import { apiError, isSameOrigin, parseJsonBody } from "@/lib/http";
import { createConsentSchema } from "@/lib/validation";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(request)) return apiError("FORBIDDEN", "Cross-site requests are not allowed.");

  const account = await getCurrentAccount();
  if (!account) return apiError("UNAUTHENTICATED", "You are not signed in.");

  const { id: familyId } = await params;
  const membership = await getFamilyMembership(account.id, familyId);
  // Treat "not a member" the same as "doesn't exist" so a request can't be
  // used to probe for another family's id.
  if (!membership) return apiError("NOT_FOUND", "Family not found.");

  const parsed = await parseJsonBody(request, createConsentSchema);
  if (parsed.error) return parsed.error;
  const { type, version } = parsed.data;

  const consent = await prisma.consent.create({
    data: { familyId, guardianId: account.id, consentType: type, version, grantedAt: new Date() },
  });

  await recordAudit({ actorId: account.id, familyId, action: "consent.grant", targetType: "consent", targetId: consent.id });

  return NextResponse.json(
    { id: consent.id, type: consent.consentType, version: consent.version, grantedAt: consent.grantedAt },
    { status: 201 },
  );
}
