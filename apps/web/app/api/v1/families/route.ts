import { prisma } from "@baseball-academy/db";
import { NextResponse } from "next/server";
import { recordAudit } from "@/lib/audit";
import { apiError, isSameOrigin, parseJsonBody } from "@/lib/http";
import { getCurrentAccount, TERMS_CONSENT_TYPE } from "@/lib/guards";
import { createFamilySchema } from "@/lib/validation";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return apiError("FORBIDDEN", "Cross-site requests are not allowed.");

  const account = await getCurrentAccount();
  if (!account) return apiError("UNAUTHENTICATED", "You are not signed in.");
  if (account.role !== "guardian") return apiError("FORBIDDEN", "Only a guardian account can create a family.");

  const parsed = await parseJsonBody(request, createFamilySchema);
  if (parsed.error) return parsed.error;
  const { consentVersion } = parsed.data;

  const family = await prisma.$transaction(async (tx) => {
    const created = await tx.family.create({ data: { ownerId: account.id } });
    await tx.familyMember.create({
      data: { familyId: created.id, accountId: account.id, memberRole: "owner" },
    });
    await tx.consent.create({
      data: {
        familyId: created.id,
        guardianId: account.id,
        consentType: TERMS_CONSENT_TYPE,
        version: consentVersion,
        grantedAt: new Date(),
      },
    });
    return created;
  });

  await recordAudit({ actorId: account.id, familyId: family.id, action: "family.create", targetType: "family", targetId: family.id });
  await recordAudit({
    actorId: account.id,
    familyId: family.id,
    action: "consent.grant",
    targetType: "consent",
    targetId: TERMS_CONSENT_TYPE,
  });

  return NextResponse.json({ id: family.id, plan: family.plan, createdAt: family.createdAt }, { status: 201 });
}
