import { prisma } from "@baseball-academy/db";
import { NextResponse } from "next/server";
import { getCurrentAccount, isStaffAccount } from "@/lib/guards";
import { apiError } from "@/lib/http";

// GET /api/v1/admin/feedback — M7 staff triage queue: every pilot
// family's feedback, across families, newest first. Staff-only (same
// isStaffAccount gate as the M2/M5 lesson-review queue) since this is the
// mechanism for a real person to actually read and act on what pilot
// families report, which is the point of M7's "revise before paid
// rollout" — code can collect the feedback, it can't read and act on it.
export async function GET() {
  const account = await getCurrentAccount();
  if (!account) return apiError("UNAUTHENTICATED", "You are not signed in.");
  if (!isStaffAccount(account)) return apiError("FORBIDDEN", "Staff access only.");

  const feedback = await prisma.pilotFeedback.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      family: { select: { id: true } },
      submitter: { select: { email: true } },
      player: { select: { nickname: true } },
    },
  });

  return NextResponse.json({
    feedback: feedback.map((item) => ({
      id: item.id,
      familyId: item.familyId,
      submittedByEmail: item.submitter.email,
      playerNickname: item.player?.nickname ?? null,
      category: item.category,
      understoodInstructions: item.understoodInstructions,
      rating: item.rating,
      message: item.message,
      createdAt: item.createdAt,
    })),
  });
}
