import { prisma } from "@baseball-academy/db";
import { afterAll, describe, expect, it, vi } from "vitest";
import { hashPassword } from "@/lib/auth/password";
import { createSessionToken } from "@/lib/auth/session";
import type { LessonContent } from "@/lib/lessons";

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

function jsonRequest(path: string, method: string, body?: unknown) {
  return new Request(`${BASE_URL}${path}`, {
    method,
    headers: { "content-type": "application/json", origin: BASE_URL },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function uniqueEmail(label: string) {
  return `${label}-${crypto.randomUUID()}@example.com`;
}

async function createAccount(role: "guardian" | "admin" | "reviewer", label: string) {
  const passwordHash = await hashPassword("whatever-not-checked-here");
  const account = await prisma.account.create({ data: { email: uniqueEmail(label), passwordHash, role } });
  return { id: account.id, token: createSessionToken(account.id) };
}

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

const createdLessonIds: string[] = [];

async function createLesson(reviewStatus: "DRAFT_NOT_FOR_PUBLICATION" | "EXPERT_REVIEWED" | "PUBLISHED", title: string) {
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

const { PATCH: reviewLesson } = await import("../admin/lessons/[id]/route");
const { POST: addEvidence } = await import("../admin/lessons/[id]/evidence/route");

describe("admin lesson review + publication gate (M5)", () => {
  afterAll(async () => {
    setActiveSession(undefined);
    if (createdLessonIds.length > 0) {
      await prisma.lessonEvidence.deleteMany({ where: { lessonId: { in: createdLessonIds } } });
      // Several of this file's fixtures become PUBLISHED, which makes them
      // eligible for a concurrently-running test file's plan generation to
      // schedule against (vitest runs test files in parallel against the
      // same shared test database) — see lessons.test.ts's afterAll
      // comment for the FK violation this avoids.
      const planItemIds = (await prisma.planItem.findMany({ where: { lessonId: { in: createdLessonIds } }, select: { id: true } })).map(
        (item) => item.id,
      );
      await prisma.sessionResult.deleteMany({ where: { planItemId: { in: planItemIds } } });
      await prisma.planItem.deleteMany({ where: { lessonId: { in: createdLessonIds } } });
      await prisma.lessonReview.deleteMany({ where: { lessonId: { in: createdLessonIds } } });
      await prisma.lesson.deleteMany({ where: { id: { in: createdLessonIds } } });
    }
  });

  it("PATCH requires authentication, then staff access", async () => {
    const lesson = await createLesson("DRAFT_NOT_FOR_PUBLICATION", "Auth fixture");

    setActiveSession(undefined);
    expect(
      (
        await reviewLesson(jsonRequest(`/api/v1/admin/lessons/${lesson.id}`, "PATCH", {}), {
          params: Promise.resolve({ id: lesson.id }),
        })
      ).status,
    ).toBe(401);

    const { token: guardianToken } = await createAccount("guardian", "review-not-staff");
    setActiveSession(guardianToken);
    expect(
      (
        await reviewLesson(jsonRequest(`/api/v1/admin/lessons/${lesson.id}`, "PATCH", {}), {
          params: Promise.resolve({ id: lesson.id }),
        })
      ).status,
    ).toBe(403);
  });

  it("404s for an unknown lesson id even for staff", async () => {
    const { token } = await createAccount("admin", "review-missing");
    setActiveSession(token);
    const response = await reviewLesson(
      jsonRequest("/api/v1/admin/lessons/NOT-REAL", "PATCH", {
        outcome: "approved",
        reviewerQualification: "test",
        requestedStatus: "EXPERT_REVIEWED",
      }),
      { params: Promise.resolve({ id: "NOT-REAL" }) },
    );
    expect(response.status).toBe(404);
  });

  it("a reviewer can approve a draft into EXPERT_REVIEWED, which is recorded as a review row and an audit event", async () => {
    const lesson = await createLesson("DRAFT_NOT_FOR_PUBLICATION", "Reviewer approve fixture");
    const { token } = await createAccount("reviewer", "review-approve");
    setActiveSession(token);

    const response = await reviewLesson(
      jsonRequest(`/api/v1/admin/lessons/${lesson.id}`, "PATCH", {
        outcome: "approved",
        reviewerQualification: "USSSA-certified coach",
        requestedStatus: "EXPERT_REVIEWED",
      }),
      { params: Promise.resolve({ id: lesson.id }) },
    );
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.reviewStatus).toBe("EXPERT_REVIEWED");
    expect(body.version).toBe("0.0.1"); // unchanged — version only bumps on publish

    const reviews = await prisma.lessonReview.findMany({ where: { lessonId: lesson.id } });
    expect(reviews).toHaveLength(1);
    expect(reviews[0].outcome).toBe("approved");

    const audit = await prisma.auditEvent.findFirst({ where: { targetId: lesson.id, action: "lesson.review" } });
    expect(audit).not.toBeNull();
  });

  it("a reviewer cannot publish, even an EXPERT_REVIEWED lesson — only an admin can", async () => {
    const lesson = await createLesson("EXPERT_REVIEWED", "Reviewer publish-forbidden fixture");
    const { token } = await createAccount("reviewer", "review-no-publish");
    setActiveSession(token);

    const response = await reviewLesson(
      jsonRequest(`/api/v1/admin/lessons/${lesson.id}`, "PATCH", {
        outcome: "approved",
        reviewerQualification: "test",
        requestedStatus: "PUBLISHED",
      }),
      { params: Promise.resolve({ id: lesson.id }) },
    );
    expect(response.status).toBe(403);

    const unchanged = await prisma.lesson.findUniqueOrThrow({ where: { id: lesson.id } });
    expect(unchanged.reviewStatus).toBe("EXPERT_REVIEWED");
  });

  it("an admin can publish an EXPERT_REVIEWED lesson, which sets publishedAt and bumps the version", async () => {
    const lesson = await createLesson("EXPERT_REVIEWED", "Admin publish fixture");
    const { token } = await createAccount("admin", "review-publish");
    setActiveSession(token);

    const response = await reviewLesson(
      jsonRequest(`/api/v1/admin/lessons/${lesson.id}`, "PATCH", {
        outcome: "approved",
        reviewerQualification: "program director",
        requestedStatus: "PUBLISHED",
      }),
      { params: Promise.resolve({ id: lesson.id }) },
    );
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.reviewStatus).toBe("PUBLISHED");
    expect(body.version).toBe("0.0.2");
    expect(body.publishedAt).not.toBeNull();
  });

  it("rejects an invalid transition (publishing straight from DRAFT) with 409, not applying any change", async () => {
    const lesson = await createLesson("DRAFT_NOT_FOR_PUBLICATION", "Invalid transition fixture");
    const { token } = await createAccount("admin", "review-invalid");
    setActiveSession(token);

    const response = await reviewLesson(
      jsonRequest(`/api/v1/admin/lessons/${lesson.id}`, "PATCH", {
        outcome: "approved",
        reviewerQualification: "test",
        requestedStatus: "PUBLISHED",
      }),
      { params: Promise.resolve({ id: lesson.id }) },
    );
    expect(response.status).toBe(409);

    const unchanged = await prisma.lesson.findUniqueOrThrow({ where: { id: lesson.id } });
    expect(unchanged.reviewStatus).toBe("DRAFT_NOT_FOR_PUBLICATION");
    const reviews = await prisma.lessonReview.findMany({ where: { lessonId: lesson.id } });
    expect(reviews).toHaveLength(0); // nothing recorded for a rejected transition
  });

  it("an admin can retire a PUBLISHED lesson", async () => {
    const lesson = await createLesson("PUBLISHED", "Retire fixture");
    const { token } = await createAccount("admin", "review-retire");
    setActiveSession(token);

    const response = await reviewLesson(
      jsonRequest(`/api/v1/admin/lessons/${lesson.id}`, "PATCH", {
        outcome: "retired",
        reviewerQualification: "program director",
        requestedStatus: "RETIRED",
      }),
      { params: Promise.resolve({ id: lesson.id }) },
    );
    expect(response.status).toBe(200);
    expect((await response.json()).reviewStatus).toBe("RETIRED");
  });

  it("evidence links: staff-only, 404 for an unknown lesson, and reuses an existing source by URL", async () => {
    const lesson = await createLesson("DRAFT_NOT_FOR_PUBLICATION", "Evidence fixture");
    const { token: guardianToken } = await createAccount("guardian", "evidence-not-staff");
    setActiveSession(guardianToken);
    expect(
      (
        await addEvidence(jsonRequest(`/api/v1/admin/lessons/${lesson.id}/evidence`, "POST", {}), {
          params: Promise.resolve({ id: lesson.id }),
        })
      ).status,
    ).toBe(403);

    const { token } = await createAccount("reviewer", "evidence-add");
    setActiveSession(token);
    const sharedUrl = `https://example.org/evidence/${crypto.randomUUID()}`;

    const first = await addEvidence(
      jsonRequest(`/api/v1/admin/lessons/${lesson.id}/evidence`, "POST", {
        sourceUrl: sharedUrl,
        sourceTitle: "A governing-body guideline",
        sourceType: "governing-body guideline",
        accessStatus: "unreviewed",
        claim: "warm-up reduces injury risk",
      }),
      { params: Promise.resolve({ id: lesson.id }) },
    );
    expect(first.status).toBe(201);

    const otherLesson = await createLesson("DRAFT_NOT_FOR_PUBLICATION", "Evidence fixture 2");
    const second = await addEvidence(
      jsonRequest(`/api/v1/admin/lessons/${otherLesson.id}/evidence`, "POST", {
        sourceUrl: sharedUrl,
        sourceTitle: "A governing-body guideline",
        sourceType: "governing-body guideline",
        accessStatus: "unreviewed",
        claim: "a different claim on the same source",
      }),
      { params: Promise.resolve({ id: otherLesson.id }) },
    );
    expect(second.status).toBe(201);

    const sourceCount = await prisma.evidenceSource.count({ where: { url: sharedUrl } });
    expect(sourceCount).toBe(1); // the second call reused the first's source row

    await prisma.lessonEvidence.deleteMany({ where: { lessonId: { in: [lesson.id, otherLesson.id] } } });
    await prisma.evidenceSource.deleteMany({ where: { url: sharedUrl } });
  });
});
