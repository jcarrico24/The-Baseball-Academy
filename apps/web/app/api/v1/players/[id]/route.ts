import { prisma } from "@baseball-academy/db";
import { NextResponse } from "next/server";
import { getAuthorizedPlayer, getCurrentAccount } from "@/lib/guards";
import { apiError } from "@/lib/http";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const account = await getCurrentAccount();
  if (!account) return apiError("UNAUTHENTICATED", "You are not signed in.");

  const { id } = await params;
  const player = await getAuthorizedPlayer(account.id, id);
  // Never leak existence of another family's player (engineering/API_CONTRACT.md).
  if (!player) return apiError("NOT_FOUND", "Player not found.");

  const preferences = await prisma.playerPreferences.findUnique({ where: { playerId: player.id } });

  return NextResponse.json({
    id: player.id,
    nickname: player.nickname,
    ageBand: player.ageBand,
    rulesetId: player.rulesetId,
    createdAt: player.createdAt,
    preferences: preferences
      ? {
          positions: preferences.positions,
          equipment: preferences.equipment,
          availableDays: preferences.availableDays,
          minutesPerSession: preferences.minutesPerSession,
        }
      : null,
  });
}
