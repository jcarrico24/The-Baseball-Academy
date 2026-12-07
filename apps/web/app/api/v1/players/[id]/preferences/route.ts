import { prisma } from "@baseball-academy/db";
import { NextResponse } from "next/server";
import { recordAudit } from "@/lib/audit";
import { getAuthorizedPlayer, getCurrentAccount } from "@/lib/guards";
import { apiError, isSameOrigin, parseJsonBody } from "@/lib/http";
import { updatePreferencesSchema } from "@/lib/validation";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(request)) return apiError("FORBIDDEN", "Cross-site requests are not allowed.");

  const account = await getCurrentAccount();
  if (!account) return apiError("UNAUTHENTICATED", "You are not signed in.");

  const { id } = await params;
  const player = await getAuthorizedPlayer(account.id, id);
  if (!player) return apiError("NOT_FOUND", "Player not found.");

  const parsed = await parseJsonBody(request, updatePreferencesSchema);
  if (parsed.error) return parsed.error;

  const updated = await prisma.playerPreferences.upsert({
    where: { playerId: player.id },
    create: { playerId: player.id, ...parsed.data },
    update: parsed.data,
  });

  await recordAudit({
    actorId: account.id,
    familyId: player.familyId,
    action: "player.preferences_update",
    targetType: "player",
    targetId: player.id,
  });

  return NextResponse.json({
    positions: updated.positions,
    equipment: updated.equipment,
    availableDays: updated.availableDays,
    minutesPerSession: updated.minutesPerSession,
  });
}
