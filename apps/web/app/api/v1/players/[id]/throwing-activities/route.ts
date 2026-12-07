import { prisma } from "@baseball-academy/db";
import { NextResponse } from "next/server";
import { isValidIsoDate } from "@/lib/dates";
import { recordAudit } from "@/lib/audit";
import { getAuthorizedPlayer, getCurrentAccount } from "@/lib/guards";
import { apiError, isSameOrigin, parseJsonBody } from "@/lib/http";
import { createThrowingActivitySchema } from "@/lib/validation";

function serialize(activity: {
  id: string;
  playerId: string;
  occurredOn: Date;
  activityType: string;
  pitchCount: number | null;
  durationMinutes: number | null;
  intensity: string | null;
  notes: string | null;
  createdAt: Date;
}) {
  return {
    id: activity.id,
    playerId: activity.playerId,
    occurredOn: activity.occurredOn.toISOString().slice(0, 10),
    activityType: activity.activityType,
    pitchCount: activity.pitchCount,
    durationMinutes: activity.durationMinutes,
    intensity: activity.intensity,
    notes: activity.notes,
    createdAt: activity.createdAt,
  };
}

// POST /api/v1/players/:id/throwing-activities — "date/type/count/duration"
// (API_CONTRACT.md). Per engineering/TRAINING_ENGINE.md rule 4, this is
// recorded "for adult judgment, not falsely converted into game pitch
// counts": the planner only ever checks *whether* history exists, never
// sums pitch counts into a rest-day calculation no reviewed rule supports.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(request)) return apiError("FORBIDDEN", "Cross-site requests are not allowed.");

  const account = await getCurrentAccount();
  if (!account) return apiError("UNAUTHENTICATED", "You are not signed in.");

  const { id: playerId } = await params;
  const player = await getAuthorizedPlayer(account.id, playerId);
  if (!player) return apiError("NOT_FOUND", "Player not found.");

  const parsed = await parseJsonBody(request, createThrowingActivitySchema);
  if (parsed.error) return parsed.error;
  const { occurredOn, activityType, pitchCount, durationMinutes, intensity, notes } = parsed.data;

  const activity = await prisma.throwingActivity.create({
    data: {
      playerId: player.id,
      guardianId: account.id,
      occurredOn: new Date(`${occurredOn}T00:00:00.000Z`),
      activityType,
      pitchCount: pitchCount ?? null,
      durationMinutes: durationMinutes ?? null,
      intensity: intensity ?? null,
      notes: notes ?? null,
    },
  });

  await recordAudit({
    actorId: account.id,
    familyId: player.familyId,
    action: "throwing_activity.create",
    targetType: "player",
    targetId: player.id,
  });

  return NextResponse.json(serialize(activity), { status: 201 });
}

// GET /api/v1/players/:id/throwing-activities?from=&to=
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const account = await getCurrentAccount();
  if (!account) return apiError("UNAUTHENTICATED", "You are not signed in.");

  const { id: playerId } = await params;
  const player = await getAuthorizedPlayer(account.id, playerId);
  if (!player) return apiError("NOT_FOUND", "Player not found.");

  const url = new URL(request.url);
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  if (from && !isValidIsoDate(from)) return apiError("VALIDATION_ERROR", "from: must be a valid YYYY-MM-DD date.");
  if (to && !isValidIsoDate(to)) return apiError("VALIDATION_ERROR", "to: must be a valid YYYY-MM-DD date.");

  const activities = await prisma.throwingActivity.findMany({
    where: {
      playerId: player.id,
      ...(from || to
        ? {
            occurredOn: {
              ...(from ? { gte: new Date(`${from}T00:00:00.000Z`) } : {}),
              ...(to ? { lte: new Date(`${to}T00:00:00.000Z`) } : {}),
            },
          }
        : {}),
    },
    orderBy: { occurredOn: "desc" },
  });

  return NextResponse.json({ activities: activities.map(serialize) });
}
