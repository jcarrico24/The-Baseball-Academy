import { prisma } from "@baseball-academy/db";
import { afterAll, describe, expect, it, vi } from "vitest";
import { hashPassword } from "@/lib/auth/password";
import { createSessionToken } from "@/lib/auth/session";
import type { LessonContent } from "@/lib/lessons";

// Same next/headers mocking pattern as authorization.test.ts: drive the real
// route handlers directly instead of needing a running server.
const sessionStore = vi.hoisted(() => ({ token: undefined as string | undefined }));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (name === "session" && sessionStore.token ? { name, value: sessionStore.token } : undefined),
  }),
}));

function setActiveSession(token: string | undefined) {
  sessionStore.token = token;
}

const BASE_URL = "http://localhost:3100";

function getRequest(path: string) {
  return new Request(`${BASE_URL}${path}`, { headers: { origin: BASE_URL } });
}

function uniqueEmail(label: string) {
  return `${label}-${crypto.randomUUID()}@example.com`;
}

async function createAccount(role: "guardian" | "admin" | "reviewer", label: string) {
  const passwordHash = await hashPassword("whatever-not-checked-here");
  const account = await prisma.account.create({ data: { email: uniqueEmail(label), passwordHash, role } });
  return { id: account.id, token: createSessionToken(account.id) };
}

// Tests create their own lesson fixtures rather than depending on
// packages/db/seed.ts having already run against whichever database .env.test
// points at — hermetic, like every other test in this suite.
const MINIMAL_CONTENT: LessonContent = {
  estimated_minutes: 5,
  equipment: "none",
  environment: "test fixture",
  prerequisites: [],
  objective: "test objective",
  coach_audio_script: "test coach script",
  parent_instructions: "test parent instructions",
  coaching_cues: ["cue"],
  setup: "none",
  steps: ["step"],
  measurement: "n/a",
  easier: "n/a",
  harder: "n/a",
  stop_conditions: "n/a",
  rep_dose: "n/a",
  evidence_refs: [],
  video_asset_id: null,
  video_status: "none",
  medical_claims: "none",
  rights_status: "test fixture",
};

// Tracked and deleted in afterAll below so these don't accumulate in — and
// pollute every other test's view of — the shared test database.
const createdLessonIds: string[] = [];

async function createLesson(reviewStatus: "DRAFT_NOT_FOR_PUBLICATION" | "PUBLISHED", title: string) {
  const lesson = await prisma.lesson.create({
    data: {
      id: `TEST-${crypto.randomUUID()}`,
      version: "0.0.1",
      title,
      track: "IQ",
      skillBand: "Foundation",
      ageBands: ["9-12"],
      content: MINIMAL_CONTENT,
      reviewStatus,
      publishedAt: reviewStatus === "PUBLISHED" ? new Date() : null,
    },
  });
  createdLessonIds.push(lesson.id);
  return lesson;
}

const { GET: listLessons } = await import("../lessons/route");
const { GET: getLesson } = await import("../lessons/[id]/route");
const { GET: listAdminLessons } = await import("../admin/lessons/route");
const { GET: getAdminLesson } = await import("../admin/lessons/[id]/route");

describe("lesson catalog + admin review (M2)", () => {
  afterAll(async () => {
    setActiveSession(undefined);
    if (createdLessonIds.length > 0) {
      // Two of this file's fixtures are PUBLISHED, which makes them
      // eligible for any concurrently-running test file's plan generation
      // to schedule against — vitest runs test files in parallel against
      // the same shared test database, and planner-routes.test.ts,
      // progress-routes.test.ts, and admin-lessons-review.test.ts all call
      // generate-plan too. Without deleting plan_items/session_results
      // first, a lesson picked up by one of those while this file's
      // fixtures briefly existed makes this deleteMany fail on
      // plan_items_lesson_id_fkey — the same category of cross-run
      // pollution planner-routes.test.ts's comment already documents, here
      // showing up as a race within one run instead.
      const planItemIds = (await prisma.planItem.findMany({ where: { lessonId: { in: createdLessonIds } }, select: { id: true } })).map(
        (item) => item.id,
      );
      await prisma.sessionResult.deleteMany({ where: { planItemId: { in: planItemIds } } });
      await prisma.planItem.deleteMany({ where: { lessonId: { in: createdLessonIds } } });
      await prisma.lessonReview.deleteMany({ where: { lessonId: { in: createdLessonIds } } });
      await prisma.lesson.deleteMany({ where: { id: { in: createdLessonIds } } });
    }
  });

  it("GET /lessons requires authentication", async () => {
    setActiveSession(undefined);
    const response = await listLessons(getRequest("/api/v1/lessons"));
    expect(response.status).toBe(401);
  });

  it("GET /lessons returns only PUBLISHED lessons, never a draft", async () => {
    const { token } = await createAccount("guardian", "catalog");
    const draft = await createLesson("DRAFT_NOT_FOR_PUBLICATION", "Catalog draft fixture");
    const published = await createLesson("PUBLISHED", "Catalog published fixture");
    setActiveSession(token);

    const response = await listLessons(getRequest("/api/v1/lessons"));
    expect(response.status).toBe(200);
    const body = await response.json();
    const ids: string[] = body.lessons.map((l: { id: string }) => l.id);
    expect(ids).toContain(published.id);
    expect(ids).not.toContain(draft.id);
  });

  it("GET /lessons/:id 404s for a draft even when signed in, 200s for a published lesson", async () => {
    const { token } = await createAccount("guardian", "lesson-detail");
    const draft = await createLesson("DRAFT_NOT_FOR_PUBLICATION", "Detail draft fixture");
    const published = await createLesson("PUBLISHED", "Detail published fixture");
    setActiveSession(token);

    const draftResponse = await getLesson(getRequest(`/api/v1/lessons/${draft.id}`), {
      params: Promise.resolve({ id: draft.id }),
    });
    expect(draftResponse.status).toBe(404);

    const publishedResponse = await getLesson(getRequest(`/api/v1/lessons/${published.id}`), {
      params: Promise.resolve({ id: published.id }),
    });
    expect(publishedResponse.status).toBe(200);
    const body = await publishedResponse.json();
    expect(body.title).toBe("Detail published fixture");
    expect(body.coach_audio_script).toBe(MINIMAL_CONTENT.coach_audio_script);
  });

  it("GET /admin/lessons is staff-only: 401 signed out, 403 for a guardian, 200 (with drafts) for admin/reviewer", async () => {
    const draft = await createLesson("DRAFT_NOT_FOR_PUBLICATION", "Admin list draft fixture");

    setActiveSession(undefined);
    expect((await listAdminLessons()).status).toBe(401);

    const { token: guardianToken } = await createAccount("guardian", "not-staff");
    setActiveSession(guardianToken);
    expect((await listAdminLessons()).status).toBe(403);

    const { token: adminToken } = await createAccount("admin", "admin");
    setActiveSession(adminToken);
    const response = await listAdminLessons();
    expect(response.status).toBe(200);
    const body = await response.json();
    const ids: string[] = body.lessons.map((l: { id: string }) => l.id);
    expect(ids).toContain(draft.id); // drafts ARE visible to staff
  });

  it("GET /admin/lessons/:id returns full content + review history for staff, 403 for a guardian, 404 for an unknown id", async () => {
    const lesson = await createLesson("PUBLISHED", "Admin detail fixture");
    const { id: reviewerId, token: reviewerToken } = await createAccount("reviewer", "reviewer-detail");
    await prisma.lessonReview.create({
      data: {
        lessonId: lesson.id,
        reviewerId,
        reviewerQualification: "test fixture reviewer",
        outcome: "approved_for_non_public_prototype",
      },
    });

    const { token: guardianToken } = await createAccount("guardian", "not-staff-detail");
    setActiveSession(guardianToken);
    const forbidden = await getAdminLesson(getRequest(`/api/v1/admin/lessons/${lesson.id}`), {
      params: Promise.resolve({ id: lesson.id }),
    });
    expect(forbidden.status).toBe(403);

    setActiveSession(reviewerToken);
    const response = await getAdminLesson(getRequest(`/api/v1/admin/lessons/${lesson.id}`), {
      params: Promise.resolve({ id: lesson.id }),
    });
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.reviews).toHaveLength(1);
    expect(body.reviews[0].outcome).toBe("approved_for_non_public_prototype");

    const missing = await getAdminLesson(getRequest("/api/v1/admin/lessons/NOT-REAL"), {
      params: Promise.resolve({ id: "NOT-REAL" }),
    });
    expect(missing.status).toBe(404);
  });
});
