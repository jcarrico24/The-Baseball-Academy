import { prisma } from "@baseball-academy/db";
import { NextResponse } from "next/server";
import { recordAudit } from "@/lib/audit";
import { getAuthorizedPlayer, getCurrentAccount } from "@/lib/guards";
import { apiError, isSameOrigin, parseJsonBody } from "@/lib/http";
import { createCheckinSchema } from "@/lib/validation";

// POST /api/v1/players/:id/checkins — "pain/fatigue/heat/restriction
// booleans ... no diagnoses" (API_CONTRACT.md). This route only records
// what the guardian reports; it never interprets or diagnoses anything —
// that interpretation (blocking a plan) happens in lib/planner.ts, reading
// the *latest* check-in back out of this table.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(request)) return apiError("FORBIDDEN", "Cross-site requests are not allowed.");

  const account = await getCurrentAccount();
  if (!account) return apiError("UNAUTHENTICATED", "You are not signed in.");

  const { id: playerId } = await params;
  const player = await getAuthorizedPlayer(account.id, playerId);
  if (!player) return apiError("NOT_FOUND", "Player not found.");

  const parsed = await parseJsonBody(request, createCheckinSchema);
  if (parsed.error) return parsed.error;

  const checkin = await prisma.safetyCheckin.create({
    data: {
      playerId: player.id,
      guardianId: account.id,
      activityType: parsed.data.activityType,
      painFlag: parsed.data.painFlag,
      fatigueFlag: parsed.data.fatigueFlag,
      heatFlag: parsed.data.heatFlag,
      medicalRestrictionFlag: parsed.data.medicalRestrictionFlag,
    },
  });

  await recordAudit({
    actorId: account.id,
    familyId: player.familyId,
    action: "checkin.create",
    targetType: "player",
    targetId: player.id,
  });

  return NextResponse.json(
    {
      id: checkin.id,
      playerId: checkin.playerId,
      activityType: checkin.activityType,
      painFlag: checkin.painFlag,
      fatigueFlag: checkin.fatigueFlag,
      heatFlag: checkin.heatFlag,
      medicalRestrictionFlag: checkin.medicalRestrictionFlag,
      createdAt: checkin.createdAt,
    },
    { status: 201 },
  );
}
