import { prisma } from "@baseball-academy/db";
import { NextResponse } from "next/server";
import { recordAudit } from "@/lib/audit";
import { getAuthorizedFamily, getCurrentAccount } from "@/lib/guards";
import { apiError, isSameOrigin, parseJsonBody } from "@/lib/http";
import { submitFeedbackSchema } from "@/lib/validation";

// POST /api/v1/families/:id/feedback — M7 pilot readiness. No route for
// this exists in engineering/API_CONTRACT.md (it predates the pilot
// milestone); this is the mechanism product/IMPLEMENTATION_PLAN_FOR_CLAUDE.md's
// M7 bullet ("usability feedback, parent comprehension") needs a pilot
// family to actually act on. Any guardian member may submit — unlike
// export/delete-request, this isn't owner-only, since any adult running a
// session with their kid can hit a confusing step.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(request)) return apiError("FORBIDDEN", "Cross-site requests are not allowed.");

  const account = await getCurrentAccount();
  if (!account) return apiError("UNAUTHENTICATED", "You are not signed in.");

  const { id: familyId } = await params;
  const family = await getAuthorizedFamily(account.id, familyId);
  if (!family) return apiError("NOT_FOUND", "Family not found.");

  const parsed = await parseJsonBody(request, submitFeedbackSchema);
  if (parsed.error) return parsed.error;
  const { category, playerId, understoodInstructions, rating, message } = parsed.data;

  // A playerId, if given, must actually belong to this family — otherwise
  // a guardian could attach feedback to a player they have no business
  // naming at all (not quite IDOR since it's additive, not a read, but no
  // reason to allow it either).
  if (playerId) {
    const player = await prisma.player.findFirst({ where: { id: playerId, familyId, deletedAt: null } });
    if (!player) return apiError("VALIDATION_ERROR", "playerId does not belong to this family.");
  }

  const created = await prisma.pilotFeedback.create({
    data: {
      familyId,
      submittedBy: account.id,
      playerId: playerId ?? null,
      category,
      understoodInstructions: understoodInstructions ?? null,
      rating: rating ?? null,
      message,
    },
  });

  await recordAudit({
    actorId: account.id,
    familyId,
    action: "pilot_feedback.create",
    targetType: "pilot_feedback",
    targetId: created.id,
  });

  return NextResponse.json(
    {
      id: created.id,
      category: created.category,
      createdAt: created.createdAt,
    },
    { status: 201 },
  );
}

// GET /api/v1/families/:id/feedback — lets a family see what it already
// submitted (so the UI can show a simple history, and a pilot parent isn't
// left wondering whether their last submission went through).
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const account = await getCurrentAccount();
  if (!account) return apiError("UNAUTHENTICATED", "You are not signed in.");

  const { id: familyId } = await params;
  const family = await getAuthorizedFamily(account.id, familyId);
  if (!family) return apiError("NOT_FOUND", "Family not found.");

  const feedback = await prisma.pilotFeedback.findMany({
    where: { familyId },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    feedback: feedback.map((item) => ({
      id: item.id,
      category: item.category,
      understoodInstructions: item.understoodInstructions,
      rating: item.rating,
      message: item.message,
      createdAt: item.createdAt,
    })),
  });
}
