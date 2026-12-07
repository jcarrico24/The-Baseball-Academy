import { prisma } from "@baseball-academy/db";
import { NextResponse } from "next/server";
import { getCurrentAccount, isStaffAccount } from "@/lib/guards";
import { apiError } from "@/lib/http";
import { lessonSummary } from "@/lib/lessons";

// GET /api/v1/admin/lessons — the M2 "admin-only review" queue: every
// lesson regardless of review_status, for admin/reviewer accounts only.
// Not in engineering/API_CONTRACT.md's route table (that document predates
// the admin content workflow in M5) but required by M2's acceptance
// criteria; scoped by role rather than by family since lessons aren't
// family-owned data.
export async function GET() {
  const account = await getCurrentAccount();
  if (!account) return apiError("UNAUTHENTICATED", "You are not signed in.");
  if (!isStaffAccount(account)) return apiError("FORBIDDEN", "Staff access only.");

  const lessons = await prisma.lesson.findMany({ orderBy: [{ reviewStatus: "asc" }, { title: "asc" }] });
  return NextResponse.json({
    lessons: lessons.map((lesson) => ({ ...lessonSummary(lesson), reviewStatus: lesson.reviewStatus })),
  });
}
