import { prisma } from "@baseball-academy/db";
import { NextResponse } from "next/server";
import { getCurrentAccount } from "@/lib/guards";
import { apiError } from "@/lib/http";
import { lessonSummary } from "@/lib/lessons";

// GET /api/v1/lessons?track=&band= — per engineering/API_CONTRACT.md, "published,
// age-appropriate catalog". Never returns a DRAFT_NOT_FOR_PUBLICATION,
// EXPERT_REVIEWED (not yet published), or RETIRED lesson — only admin/lessons
// (staff-only) sees those. Requires sign-in since this is a guardian-facing
// prototype, not a public marketing catalog.
export async function GET(request: Request) {
  const account = await getCurrentAccount();
  if (!account) return apiError("UNAUTHENTICATED", "You are not signed in.");

  const url = new URL(request.url);
  const track = url.searchParams.get("track");
  const band = url.searchParams.get("band");

  const lessons = await prisma.lesson.findMany({
    where: {
      reviewStatus: "PUBLISHED",
      ...(track ? { track } : {}),
      ...(band ? { ageBands: { path: [], array_contains: band } } : {}),
    },
    orderBy: { title: "asc" },
  });

  return NextResponse.json({ lessons: lessons.map(lessonSummary) });
}
