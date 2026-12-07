import { prisma } from "@baseball-academy/db";
import { NextResponse } from "next/server";
import { getAuthorizedPlayer, getCurrentAccount } from "@/lib/guards";
import { apiError } from "@/lib/http";
import { summarizeProgress } from "@/lib/progress";

// GET /api/v1/players/:id/progress — engineering/API_CONTRACT.md:
// "track trends and history | guardian". Participation only — see
// lib/progress.ts's disclaimer, which this response always includes.
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const account = await getCurrentAccount();
  if (!account) return apiError("UNAUTHENTICATED", "You are not signed in.");

  const { id: playerId } = await params;
  const player = await getAuthorizedPlayer(account.id, playerId);
  if (!player) return apiError("NOT_FOUND", "Player not found.");

  const results = await prisma.sessionResult.findMany({
    where: { playerId: player.id },
    include: { planItem: { include: { lesson: { select: { title: true, track: true } } } } },
  });

  const summary = summarizeProgress(
    results.map((result) => ({
      lessonId: result.planItem.lessonId,
      lessonTitle: result.planItem.lesson.title,
      track: result.planItem.lesson.track,
      completedAt: result.completedAt,
      outcome: (result.outcome ?? {}) as Record<string, unknown>,
    })),
    new Date(),
  );

  return NextResponse.json(summary);
}
