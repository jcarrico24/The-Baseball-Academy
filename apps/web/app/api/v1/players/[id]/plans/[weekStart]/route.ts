import { prisma } from "@baseball-academy/db";
import { NextResponse } from "next/server";
import { isValidIsoDate } from "@/lib/dates";
import { getAuthorizedPlayer, getCurrentAccount } from "@/lib/guards";
import { apiError } from "@/lib/http";

// GET /api/v1/players/:id/plans/:weekStart
export async function GET(_request: Request, { params }: { params: Promise<{ id: string; weekStart: string }> }) {
  const account = await getCurrentAccount();
  if (!account) return apiError("UNAUTHENTICATED", "You are not signed in.");

  const { id: playerId, weekStart } = await params;
  if (!isValidIsoDate(weekStart)) return apiError("VALIDATION_ERROR", "weekStart must be a valid YYYY-MM-DD date.");

  const player = await getAuthorizedPlayer(account.id, playerId);
  if (!player) return apiError("NOT_FOUND", "Player not found.");

  const plan = await prisma.trainingPlan.findUnique({
    where: { playerId_weekStart: { playerId: player.id, weekStart: new Date(`${weekStart}T00:00:00.000Z`) } },
    include: { items: { include: { lesson: { select: { title: true } } }, orderBy: { scheduledOn: "asc" } } },
  });
  if (!plan) return apiError("NOT_FOUND", "No plan found for that week.");

  return NextResponse.json({
    weekStart,
    status: plan.status,
    generatedAt: plan.generatedAt,
    items: plan.items.map((item) => ({
      id: item.id,
      date: item.scheduledOn.toISOString().slice(0, 10),
      lessonId: item.lessonId,
      lessonTitle: item.lesson.title,
      status: item.status,
    })),
  });
}
