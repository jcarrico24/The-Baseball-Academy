import { prisma } from "@baseball-academy/db";
import { NextResponse } from "next/server";
import { recordAudit } from "@/lib/audit";
import { getCurrentAccount, isStaffAccount } from "@/lib/guards";
import { apiError, isSameOrigin, parseJsonBody } from "@/lib/http";
import { type LessonReviewStatus, lessonDetail } from "@/lib/lessons";
import { type StaffRole, bumpVersion, evaluateTransition } from "@/lib/publication";
import { reviewLessonSchema } from "@/lib/validation";

// GET /api/v1/admin/lessons/:id — full lesson record (including drafts) for
// staff review.
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const account = await getCurrentAccount();
  if (!account) return apiError("UNAUTHENTICATED", "You are not signed in.");
  if (!isStaffAccount(account)) return apiError("FORBIDDEN", "Staff access only.");

  const { id } = await params;
  const lesson = await prisma.lesson.findUnique({
    where: { id },
    include: {
      evidence: { include: { source: true } },
      reviews: { include: { reviewer: { select: { email: true, role: true } } }, orderBy: { reviewedAt: "desc" } },
    },
  });
  if (!lesson) return apiError("NOT_FOUND", "Lesson not found.");

  return NextResponse.json({
    ...lessonDetail(lesson),
    evidence: lesson.evidence.map((link) => ({
      claim: link.claim,
      evidenceGrade: link.evidenceGrade,
      source: { url: link.source.url, title: link.source.title, accessStatus: link.source.accessStatus },
    })),
    reviews: lesson.reviews.map((review) => ({
      reviewerEmail: review.reviewer.email,
      reviewerRole: review.reviewer.role,
      reviewerQualification: review.reviewerQualification,
      outcome: review.outcome,
      comments: review.comments,
      reviewedAt: review.reviewedAt,
    })),
  });
}

// PATCH /api/v1/admin/lessons/:id — the publication gate (M5). Every call
// records a lesson_reviews row (an "approvals" audit trail, per
// SCREENS_AND_FLOWS.md screen 12), whether or not it also changes
// review_status; lib/publication.ts's evaluateTransition decides whether
// the requested status change is allowed for this lesson's current status
// and the caller's staff role.
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(request)) return apiError("FORBIDDEN", "Cross-site requests are not allowed.");

  const account = await getCurrentAccount();
  if (!account) return apiError("UNAUTHENTICATED", "You are not signed in.");
  if (!isStaffAccount(account)) return apiError("FORBIDDEN", "Staff access only.");

  const { id } = await params;
  const lesson = await prisma.lesson.findUnique({ where: { id } });
  if (!lesson) return apiError("NOT_FOUND", "Lesson not found.");

  const parsed = await parseJsonBody(request, reviewLessonSchema);
  if (parsed.error) return parsed.error;
  const { outcome, reviewerQualification, comments, requestedStatus } = parsed.data;

  const verdict = evaluateTransition({
    currentStatus: lesson.reviewStatus as LessonReviewStatus,
    requestedStatus,
    outcome,
    actorRole: account.role as StaffRole,
  });
  if (!verdict.allowed) return apiError(verdict.code, verdict.reason);

  const movingToPublished = requestedStatus === "PUBLISHED" && lesson.reviewStatus !== "PUBLISHED";

  const updated = await prisma.$transaction(async (tx) => {
    await tx.lessonReview.create({
      data: { lessonId: lesson.id, reviewerId: account.id, reviewerQualification, outcome, comments: comments ?? null },
    });
    return tx.lesson.update({
      where: { id: lesson.id },
      data: {
        reviewStatus: requestedStatus,
        ...(movingToPublished ? { publishedAt: new Date(), version: bumpVersion(lesson.version) } : {}),
      },
    });
  });

  await recordAudit({
    actorId: account.id,
    familyId: null,
    action: "lesson.review",
    targetType: "lesson",
    targetId: lesson.id,
  });

  return NextResponse.json({
    ...lessonDetail(updated),
  });
}
