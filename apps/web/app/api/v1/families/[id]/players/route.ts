import { prisma } from "@baseball-academy/db";
import { NextResponse } from "next/server";
import { recordAudit } from "@/lib/audit";
import { getCurrentAccount, getFamilyMembership, hasActiveConsent, TERMS_CONSENT_TYPE } from "@/lib/guards";
import { apiError, isSameOrigin, parseJsonBody } from "@/lib/http";
import { createPlayerSchema } from "@/lib/validation";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(request)) return apiError("FORBIDDEN", "Cross-site requests are not allowed.");

  const account = await getCurrentAccount();
  if (!account) return apiError("UNAUTHENTICATED", "You are not signed in.");

  const { id: familyId } = await params;
  const membership = await getFamilyMembership(account.id, familyId);
  if (!membership) return apiError("NOT_FOUND", "Family not found.");

  if (!(await hasActiveConsent(familyId, TERMS_CONSENT_TYPE))) {
    return apiError("FORBIDDEN", "This family's consent has been withdrawn; a player cannot be added until consent is granted again.");
  }

  const parsed = await parseJsonBody(request, createPlayerSchema);
  if (parsed.error) return parsed.error;
  const { nickname, ageBand, rulesetId } = parsed.data;

  if (rulesetId) {
    const ruleset = await prisma.ruleset.findUnique({ where: { id: rulesetId } });
    if (!ruleset) return apiError("VALIDATION_ERROR", "rulesetId: no such ruleset.");
  }

  const player = await prisma.$transaction(async (tx) => {
    const created = await tx.player.create({
      data: { familyId, nickname, ageBand, rulesetId: rulesetId ?? null },
    });
    const preferences = await tx.playerPreferences.create({ data: { playerId: created.id } });
    return { ...created, preferences };
  });

  await recordAudit({ actorId: account.id, familyId, action: "player.create", targetType: "player", targetId: player.id });

  return NextResponse.json(
    {
      id: player.id,
      nickname: player.nickname,
      ageBand: player.ageBand,
      rulesetId: player.rulesetId,
      createdAt: player.createdAt,
      preferences: {
        positions: player.preferences.positions,
        equipment: player.preferences.equipment,
        availableDays: player.preferences.availableDays,
        minutesPerSession: player.preferences.minutesPerSession,
      },
    },
    { status: 201 },
  );
}
