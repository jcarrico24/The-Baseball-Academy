import { prisma } from "@baseball-academy/db";
import { NextResponse } from "next/server";
import { getCurrentAccount } from "@/lib/guards";
import { apiError } from "@/lib/http";
import { lessonDetail } from "@/lib/lessons";

// GET /api/v1/lessons/:id — "published lesson with script... published only"
// (API_CONTRACT.md). A draft id returns 404 here even for a signed-in
// guardian; drafts are only visible through /api/v1/admin/lessons.
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const account = await getCurrentAccount();
  if (!account) return apiError("UNAUTHENTICATED", "You are not signed in.");

  const { id } = await params;
  const lesson = await prisma.lesson.findFirst({ where: { id, reviewStatus: "PUBLISHED" } });
  if (!lesson) return apiError("NOT_FOUND", "Lesson not found.");

  return NextResponse.json(lessonDetail(lesson));
}
