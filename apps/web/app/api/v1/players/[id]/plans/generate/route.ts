import { type Weekday, WEEKDAYS } from "@/lib/dates";
import { prisma } from "@baseball-academy/db";
import { NextResponse } from "next/server";
import { recordAudit } from "@/lib/audit";
import { getAuthorizedPlayer, getCurrentAccount } from "@/lib/guards";
import { apiError, isSameOrigin, parseJsonBody } from "@/lib/http";
import { generateWeeklyPlan } from "@/lib/planner";
import { generatePlanSchema } from "@/lib/validation";

// POST /api/v1/players/:id/plans/generate — the deterministic safety +
// training planner (engineering/TRAINING_ENGINE.md). The request body is
// only ever `{ weekStart, gameDates? }` (see lib/validation.ts's comment on
// gameDates) — there is no flag of any kind a client could send to bypass a
// safety block; the block is entirely a function of data already on file
// (the latest check-in, the ruleset's review status, throwing history).
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(request)) return apiError("FORBIDDEN", "Cross-site requests are not allowed.");

  const account = await getCurrentAccount();
  if (!account) return apiError("UNAUTHENTICATED", "You are not signed in.");

  const { id: playerId } = await params;
  const player = await getAuthorizedPlayer(account.id, playerId);
  if (!player) return apiError("NOT_FOUND", "Player not found.");

  const parsed = await parseJsonBody(request, generatePlanSchema);
  if (parsed.error) return parsed.error;
  const { weekStart, gameDates } = parsed.data;

  const [ruleset, latestCheckin, throwingHistoryCount, preferences, catalog] = await Promise.all([
    player.rulesetId ? prisma.ruleset.findUnique({ where: { id: player.rulesetId } }) : null,
    prisma.safetyCheckin.findFirst({ where: { playerId: player.id }, orderBy: { createdAt: "desc" } }),
    prisma.throwingActivity.count({ where: { playerId: player.id } }),
    prisma.playerPreferences.findUnique({ where: { playerId: player.id } }),
    prisma.lesson.findMany({ where: { reviewStatus: "PUBLISHED" } }),
  ]);

  const availableDays = ((preferences?.availableDays as string[] | undefined) ?? []).filter(
    (day): day is Weekday => (WEEKDAYS as readonly string[]).includes(day),
  );
  const equipment = ((preferences?.equipment as string[] | undefined) ?? []).map((item) => item.toLowerCase());

  const result = generateWeeklyPlan({
    weekStart,
    ageBand: player.ageBand,
    ruleset: ruleset ? { verifiedAt: ruleset.verifiedAt, reviewedBy: ruleset.reviewedBy } : null,
    latestCheckin: latestCheckin
      ? {
          painFlag: latestCheckin.painFlag,
          fatigueFlag: latestCheckin.fatigueFlag,
          heatFlag: latestCheckin.heatFlag,
          medicalRestrictionFlag: latestCheckin.medicalRestrictionFlag,
        }
      : null,
    hasThrowingHistory: throwingHistoryCount > 0,
    catalog: catalog.map((lesson) => ({
      id: lesson.id,
      title: lesson.title,
      track: lesson.track,
      ageBands: lesson.ageBands as string[],
      equipment: (lesson.content as { equipment?: string }).equipment ?? "",
      reviewStatus: lesson.reviewStatus,
    })),
    availableDays,
    equipment,
    gameDates,
  });

  if (result.blocked) {
    await recordAudit({
      actorId: account.id,
      familyId: player.familyId,
      action: "plan.generate.blocked",
      targetType: "player",
      targetId: player.id,
    });
    return apiError("SAFETY_BLOCKED", `${result.reason} ${result.nextStep}`);
  }

  const { plan, createdItems } = await prisma.$transaction(async (tx) => {
    const weekStartDate = new Date(`${weekStart}T00:00:00.000Z`);
    const created = await tx.trainingPlan.upsert({
      where: { playerId_weekStart: { playerId: player.id, weekStart: weekStartDate } },
      update: { status: "draft", generatedAt: new Date() },
      create: { playerId: player.id, weekStart: weekStartDate, status: "draft" },
    });
    await tx.planItem.deleteMany({ where: { planId: created.id } });
    // Created one at a time (instead of createMany) so we get each row's id
    // back, in the planner's exact order, to link the UI straight to a
    // guided session for that item.
    const items = [];
    for (const item of result.items) {
      items.push(
        await tx.planItem.create({
          data: {
            planId: created.id,
            lessonId: item.lessonId,
            scheduledOn: new Date(`${item.date}T00:00:00.000Z`),
          },
        }),
      );
    }
    return { plan: created, createdItems: items };
  });

  await recordAudit({
    actorId: account.id,
    familyId: player.familyId,
    action: "plan.generate",
    targetType: "training_plan",
    targetId: plan.id,
  });

  return NextResponse.json({
    weekStart,
    status: plan.status,
    items: result.items.map((item, index) => ({ ...item, id: createdItems[index].id })),
    excluded: result.excluded,
    disclaimer: "Prototype plan; parent supervision required.",
  });
}
