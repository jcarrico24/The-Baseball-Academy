import { Prisma, prisma } from "@baseball-academy/db";
import { NextResponse } from "next/server";
import { recordAudit } from "@/lib/audit";
import { getAuthorizedPlanItem, getCurrentAccount } from "@/lib/guards";
import { apiError, isSameOrigin, parseJsonBody } from "@/lib/http";
import { recordPlanItemResultSchema } from "@/lib/validation";

// POST /api/v1/plan-items/:id/results — "same family, completed item"
// (API_CONTRACT.md). API_CONTRACT.md also calls for an idempotency key on
// this write; full idempotency-key infrastructure doesn't exist yet
// (tracked for M6 alongside the rest of production hardening), so in the
// meantime this uses the plan_items.status column schema.sql already has:
// completing an already-completed item is rejected with 409 CONFLICT rather
// than silently recording a second result (TRAINING_ENGINE.md's test list
// calls out "duplicate completion" explicitly).
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(request)) return apiError("FORBIDDEN", "Cross-site requests are not allowed.");

  const account = await getCurrentAccount();
  if (!account) return apiError("UNAUTHENTICATED", "You are not signed in.");

  const { id: planItemId } = await params;
  const planItem = await getAuthorizedPlanItem(account.id, planItemId);
  if (!planItem) return apiError("NOT_FOUND", "Plan item not found.");

  if (planItem.status === "completed") {
    return apiError("CONFLICT", "This session has already been recorded.");
  }

  const parsed = await parseJsonBody(request, recordPlanItemResultSchema);
  if (parsed.error) return parsed.error;

  const result = await prisma.$transaction(async (tx) => {
    const created = await tx.sessionResult.create({
      data: {
        planItemId: planItem.id,
        playerId: planItem.plan.player.id,
        guardianId: account.id,
        outcome: parsed.data.outcome as Prisma.InputJsonValue,
      },
    });
    await tx.planItem.update({ where: { id: planItem.id }, data: { status: "completed" } });
    return created;
  });

  await recordAudit({
    actorId: account.id,
    familyId: planItem.plan.player.familyId,
    action: "session_result.create",
    targetType: "plan_item",
    targetId: planItem.id,
  });

  return NextResponse.json(
    { id: result.id, planItemId: result.planItemId, outcome: result.outcome, completedAt: result.completedAt },
    { status: 201 },
  );
}
