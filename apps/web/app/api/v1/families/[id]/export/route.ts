import { prisma } from "@baseball-academy/db";
import { NextResponse } from "next/server";
import { recordAudit } from "@/lib/audit";
import { getCurrentAccount, getOwnedFamily } from "@/lib/guards";
import { apiError, isSameOrigin } from "@/lib/http";

// POST /api/v1/families/:id/export — engineering/API_CONTRACT.md: "async
// export job ID | owner". There is no job queue or exports table anywhere
// in engineering/schema.sql to back a real async job, and one family's
// data is small enough in this MVP to build and return synchronously — so
// this returns a jobId for shape compatibility with the contract, but
// status is always "completed" and the export itself is the response
// body. A deployment with real export volume would need an actual job
// queue and a signed download URL; that's infrastructure to add later; see
// the README's M6 section.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(request)) return apiError("FORBIDDEN", "Cross-site requests are not allowed.");

  const account = await getCurrentAccount();
  if (!account) return apiError("UNAUTHENTICATED", "You are not signed in.");

  const { id: familyId } = await params;
  const family = await getOwnedFamily(account.id, familyId);
  if (!family) return apiError("NOT_FOUND", "Family not found.");

  const [members, consents, players] = await Promise.all([
    prisma.familyMember.findMany({
      where: { familyId },
      include: { account: { select: { email: true, role: true, createdAt: true } } },
    }),
    prisma.consent.findMany({ where: { familyId } }),
    // Not filtered by deletedAt: a data export covers what was collected
    // about the family, including a player removed from everyday views —
    // a different purpose than the app's own scoped queries.
    prisma.player.findMany({
      where: { familyId },
      include: {
        preferences: true,
        checkins: true,
        throwingActivities: true,
        trainingPlans: { include: { items: { include: { sessionResults: true } } } },
      },
    }),
  ]);

  await recordAudit({ actorId: account.id, familyId, action: "family.export", targetType: "family", targetId: familyId });

  return NextResponse.json({
    jobId: crypto.randomUUID(),
    status: "completed",
    generatedAt: new Date().toISOString(),
    data: {
      family: { id: family.id, plan: family.plan, createdAt: family.createdAt },
      members: members.map((member) => ({
        email: member.account.email,
        accountRole: member.account.role,
        familyRole: member.memberRole,
        accountCreatedAt: member.account.createdAt,
      })),
      consents,
      players: players.map((player) => ({
        id: player.id,
        nickname: player.nickname,
        ageBand: player.ageBand,
        createdAt: player.createdAt,
        deletedAt: player.deletedAt,
        preferences: player.preferences,
        checkins: player.checkins,
        throwingActivities: player.throwingActivities,
        trainingPlans: player.trainingPlans.map((plan) => ({
          weekStart: plan.weekStart,
          status: plan.status,
          items: plan.items.map((item) => ({
            lessonId: item.lessonId,
            scheduledOn: item.scheduledOn,
            status: item.status,
            results: item.sessionResults,
          })),
        })),
      })),
    },
  });
}
