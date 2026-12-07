import { prisma } from "@baseball-academy/db";
import { NextResponse } from "next/server";
import { recordAudit } from "@/lib/audit";
import { getCurrentAccount, isStaffAccount } from "@/lib/guards";
import { apiError, isSameOrigin, parseJsonBody } from "@/lib/http";
import { addLessonEvidenceSchema } from "@/lib/validation";

// POST /api/v1/admin/lessons/:id/evidence — staff cites a source for a
// specific claim the lesson makes (SCREENS_AND_FLOWS.md screen 12: "evidence
// citations"). Reuses an existing evidence_sources row by URL instead of
// duplicating it, same as packages/db/seed.ts does.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(request)) return apiError("FORBIDDEN", "Cross-site requests are not allowed.");

  const account = await getCurrentAccount();
  if (!account) return apiError("UNAUTHENTICATED", "You are not signed in.");
  if (!isStaffAccount(account)) return apiError("FORBIDDEN", "Staff access only.");

  const { id: lessonId } = await params;
  const lesson = await prisma.lesson.findUnique({ where: { id: lessonId } });
  if (!lesson) return apiError("NOT_FOUND", "Lesson not found.");

  const parsed = await parseJsonBody(request, addLessonEvidenceSchema);
  if (parsed.error) return parsed.error;
  const { sourceUrl, sourceTitle, sourceType, accessStatus, claim, evidenceGrade } = parsed.data;

  const link = await prisma.$transaction(async (tx) => {
    const source =
      (await tx.evidenceSource.findFirst({ where: { url: sourceUrl } })) ??
      (await tx.evidenceSource.create({
        data: { url: sourceUrl, title: sourceTitle, sourceType, accessStatus },
      }));
    return tx.lessonEvidence.upsert({
      where: { lessonId_sourceId_claim: { lessonId: lesson.id, sourceId: source.id, claim } },
      update: { evidenceGrade: evidenceGrade ?? null },
      create: { lessonId: lesson.id, sourceId: source.id, claim, evidenceGrade: evidenceGrade ?? null },
      include: { source: true },
    });
  });

  await recordAudit({
    actorId: account.id,
    familyId: null,
    action: "lesson.evidence.add",
    targetType: "lesson",
    targetId: lesson.id,
  });

  return NextResponse.json(
    {
      claim: link.claim,
      evidenceGrade: link.evidenceGrade,
      source: { url: link.source.url, title: link.source.title, accessStatus: link.source.accessStatus },
    },
    { status: 201 },
  );
}
