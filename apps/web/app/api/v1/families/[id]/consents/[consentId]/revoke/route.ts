import { prisma } from "@baseball-academy/db";
import { NextResponse } from "next/server";
import { recordAudit } from "@/lib/audit";
import { getCurrentAccount, getFamilyMembership } from "@/lib/guards";
import { apiError, isSameOrigin } from "@/lib/http";

// Not in engineering/API_CONTRACT.md's route table as written, but
// engineering/IMPLEMENTATION_PLAN_FOR_CLAUDE.md's M1 acceptance criteria
// explicitly requires testable consent revocation, and consents.revoked_at
// already exists in engineering/schema.sql for exactly this.
export async function POST(request: Request, { params }: { params: Promise<{ id: string; consentId: string }> }) {
  if (!isSameOrigin(request)) return apiError("FORBIDDEN", "Cross-site requests are not allowed.");

  const account = await getCurrentAccount();
  if (!account) return apiError("UNAUTHENTICATED", "You are not signed in.");

  const { id: familyId, consentId } = await params;
  const membership = await getFamilyMembership(account.id, familyId);
  if (!membership) return apiError("NOT_FOUND", "Family not found.");

  const consent = await prisma.consent.findFirst({ where: { id: consentId, familyId } });
  if (!consent) return apiError("NOT_FOUND", "Consent record not found.");

  // Revoking twice is a no-op (idempotent), not an error.
  if (consent.revokedAt) {
    return NextResponse.json({ id: consent.id, type: consent.consentType, version: consent.version, revokedAt: consent.revokedAt });
  }

  const updated = await prisma.consent.update({ where: { id: consent.id }, data: { revokedAt: new Date() } });
  await recordAudit({ actorId: account.id, familyId, action: "consent.revoke", targetType: "consent", targetId: consent.id });

  return NextResponse.json({ id: updated.id, type: updated.consentType, version: updated.version, revokedAt: updated.revokedAt });
}
