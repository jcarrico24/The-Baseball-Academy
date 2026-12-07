import { prisma } from "@baseball-academy/db";
import { afterAll, describe, expect, it, vi } from "vitest";
import type { LessonContent } from "@/lib/lessons";

// Same next/headers mocking pattern as authorization.test.ts.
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

function jsonRequest(path: string, method: string, body?: unknown, headers: Record<string, string> = {}) {
  return new Request(`${BASE_URL}${path}`, {
    method,
    headers: { "content-type": "application/json", origin: BASE_URL, ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function getRequest(path: string) {
  return new Request(`${BASE_URL}${path}`, { headers: { origin: BASE_URL } });
}

function uniqueEmail(label: string) {
  return `${label}-${crypto.randomUUID()}@example.com`;
}

function freshIp() {
  return `10.1.0.${Math.floor(Math.random() * 250) + 1}`;
}

const { POST: register } = await import("../auth/register/route");
const { POST: createFamily } = await import("../families/route");
const { POST: createPlayer } = await import("../families/[id]/players/route");
const { PATCH: updatePreferences } = await import("../players/[id]/preferences/route");
const { POST: createCheckin } = await import("../players/[id]/checkins/route");
const { POST: createThrowingActivity, GET: listThrowingActivities } = await import("../players/[id]/throwing-activities/route");
const { POST: generatePlan } = await import("../players/[id]/plans/generate/route");
const { GET: getPlan } = await import("../players/[id]/plans/[weekStart]/route");
const { POST: recordResult } = await import("../plan-items/[id]/results/route");

async function registerAccount(label: string) {
  const email = uniqueEmail(label);
  const password = "correct-horse-battery-staple";
  const response = await register(jsonRequest("/api/v1/auth/register", "POST", { email, password }, { "x-forwarded-for": freshIp() }));
  expect(response.status).toBe(201);
  const token = response.cookies.get("session")?.value;
  if (!token) throw new Error("register did not set a session cookie");
  return { token };
}

async function createFamilyWithPlayer(label: string, ageBand = "9-12") {
  const { token } = await registerAccount(label);
  setActiveSession(token);
  const familyResponse = await createFamily(jsonRequest("/api/v1/families", "POST", { consentVersion: "prototype-0.1" }));
  const familyId = (await familyResponse.json()).id as string;

  const playerResponse = await createPlayer(
    jsonRequest(`/api/v1/families/${familyId}/players`, "POST", { nickname: "Fixture", ageBand }),
    { params: Promise.resolve({ id: familyId }) },
  );
  const playerId = (await playerResponse.json()).id as string;
  return { token, familyId, playerId };
}

async function setAvailableDays(playerId: string, availableDays: string[]) {
  const response = await updatePreferences(jsonRequest(`/api/v1/players/${playerId}/preferences`, "PATCH", { availableDays }), {
    params: Promise.resolve({ id: playerId }),
  });
  expect(response.status).toBe(200);
}

async function postCheckin(playerId: string, flags: Partial<Record<"painFlag" | "fatigueFlag" | "heatFlag" | "medicalRestrictionFlag", boolean>> = {}) {
  const response = await createCheckin(
    jsonRequest(`/api/v1/players/${playerId}/checkins`, "POST", {
      activityType: "general",
      painFlag: false,
      fatigueFlag: false,
      ...flags,
    }),
    { params: Promise.resolve({ id: playerId }) },
  );
  expect(response.status).toBe(201);
  return response;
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

// Tracked and deleted in afterAll below — without this, lesson fixtures
// accumulate in the shared test database across every test run (they did:
// 31 leftover rows were found and cleaned up while writing this file) and
// pollute every other test's "published catalog" with lessons that have
// nothing to do with it.
const createdLessonIds: string[] = [];

async function createPublishedLesson(track: string, ageBands: string[] = ["9-12"]) {
  const lesson = await prisma.lesson.create({
    data: {
      id: `TEST-${crypto.randomUUID()}`,
      version: "0.0.1",
      title: `Fixture ${track} lesson`,
      track,
      skillBand: "Foundation",
      ageBands,
      content: MINIMAL_CONTENT,
      reviewStatus: "PUBLISHED",
      publishedAt: new Date(),
    },
  });
  createdLessonIds.push(lesson.id);
  return lesson;
}

describe("planner routes (M3)", () => {
  afterAll(async () => {
    setActiveSession(undefined);
    if (createdLessonIds.length > 0) {
      const planItemIds = (await prisma.planItem.findMany({ where: { lessonId: { in: createdLessonIds } }, select: { id: true } })).map(
        (item) => item.id,
      );
      await prisma.sessionResult.deleteMany({ where: { planItemId: { in: planItemIds } } });
      await prisma.planItem.deleteMany({ where: { lessonId: { in: createdLessonIds } } });
      await prisma.lesson.deleteMany({ where: { id: { in: createdLessonIds } } });
    }
  });

  it("every M3 route requires authentication", async () => {
    setActiveSession(undefined);
    expect((await createCheckin(jsonRequest("/api/v1/players/x/checkins", "POST", {}), { params: Promise.resolve({ id: "x" }) })).status).toBe(401);
    expect(
      (await createThrowingActivity(jsonRequest("/api/v1/players/x/throwing-activities", "POST", {}), { params: Promise.resolve({ id: "x" }) })).status,
    ).toBe(401);
    expect((await listThrowingActivities(getRequest("/api/v1/players/x/throwing-activities"), { params: Promise.resolve({ id: "x" }) })).status).toBe(
      401,
    );
    expect(
      (await generatePlan(jsonRequest("/api/v1/players/x/plans/generate", "POST", {}), { params: Promise.resolve({ id: "x" }) })).status,
    ).toBe(401);
    expect((await getPlan(getRequest("/api/v1/players/x/plans/2026-12-07"), { params: Promise.resolve({ id: "x", weekStart: "2026-12-07" }) })).status).toBe(
      401,
    );
    expect((await recordResult(jsonRequest("/api/v1/plan-items/x/results", "POST", { completed: true }), { params: Promise.resolve({ id: "x" }) })).status).toBe(
      401,
    );
  });

  it("IDOR: another family cannot check in, log throwing, generate a plan, or read one for someone else's player", async () => {
    const victim = await createFamilyWithPlayer("planner-victim");
    const attacker = await createFamilyWithPlayer("planner-attacker");
    setActiveSession(attacker.token);

    expect((await createCheckin(jsonRequest(`/api/v1/players/${victim.playerId}/checkins`, "POST", { activityType: "general", painFlag: false, fatigueFlag: false }), { params: Promise.resolve({ id: victim.playerId }) })).status).toBe(404);
    expect(
      (
        await createThrowingActivity(
          jsonRequest(`/api/v1/players/${victim.playerId}/throwing-activities`, "POST", { occurredOn: "2026-12-07", activityType: "other" }),
          { params: Promise.resolve({ id: victim.playerId }) },
        )
      ).status,
    ).toBe(404);
    expect(
      (await generatePlan(jsonRequest(`/api/v1/players/${victim.playerId}/plans/generate`, "POST", { weekStart: "2026-12-07" }), { params: Promise.resolve({ id: victim.playerId }) })).status,
    ).toBe(404);
    expect(
      (await getPlan(getRequest(`/api/v1/players/${victim.playerId}/plans/2026-12-07`), { params: Promise.resolve({ id: victim.playerId, weekStart: "2026-12-07" }) })).status,
    ).toBe(404);
  });

  it("invalid date: a malformed or calendar-invalid weekStart is rejected with 400, not passed through", async () => {
    const { token, playerId } = await createFamilyWithPlayer("planner-invalid-date");
    setActiveSession(token);
    const response = await generatePlan(jsonRequest(`/api/v1/players/${playerId}/plans/generate`, "POST", { weekStart: "2026-02-30" }), {
      params: Promise.resolve({ id: playerId }),
    });
    expect(response.status).toBe(400);
  });

  it("SAFETY_BLOCKED (422): generating a plan before any check-in exists is blocked, and no plan is persisted", async () => {
    const { token, playerId } = await createFamilyWithPlayer("planner-no-checkin");
    setActiveSession(token);
    const response = await generatePlan(jsonRequest(`/api/v1/players/${playerId}/plans/generate`, "POST", { weekStart: "2026-12-07" }), {
      params: Promise.resolve({ id: playerId }),
    });
    expect(response.status).toBe(422);
    const body = await response.json();
    expect(body.error.code).toBe("SAFETY_BLOCKED");

    const getResponse = await getPlan(getRequest(`/api/v1/players/${playerId}/plans/2026-12-07`), {
      params: Promise.resolve({ id: playerId, weekStart: "2026-12-07" }),
    });
    expect(getResponse.status).toBe(404);
  });

  it("repeated logs: only the most recent check-in is considered, not an earlier blocking one", async () => {
    const { playerId } = await createFamilyWithPlayer("planner-latest-checkin");
    await setAvailableDays(playerId, ["mon"]);
    const lesson = await createPublishedLesson("HIT");

    await postCheckin(playerId, { painFlag: true }); // older, blocking
    await new Promise((resolve) => setTimeout(resolve, 5));
    await postCheckin(playerId, {}); // latest, clean

    const response = await generatePlan(jsonRequest(`/api/v1/players/${playerId}/plans/generate`, "POST", { weekStart: "2026-12-07" }), {
      params: Promise.resolve({ id: playerId }),
    });
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.items.some((item: { lessonId: string }) => item.lessonId === lesson.id)).toBe(true);
  });

  it("generates a draft plan, persists it, and GET returns the same items", async () => {
    const { token, playerId } = await createFamilyWithPlayer("planner-generate");
    setActiveSession(token);
    await setAvailableDays(playerId, ["mon"]);
    const lesson = await createPublishedLesson("WELL");
    await postCheckin(playerId);

    const generateResponse = await generatePlan(jsonRequest(`/api/v1/players/${playerId}/plans/generate`, "POST", { weekStart: "2026-12-07" }), {
      params: Promise.resolve({ id: playerId }),
    });
    expect(generateResponse.status).toBe(200);
    const generated = await generateResponse.json();
    expect(generated.status).toBe("draft");
    expect(generated.items.some((item: { lessonId: string }) => item.lessonId === lesson.id)).toBe(true);
    expect(generated.disclaimer).toMatch(/parent supervision required/i);

    const getResponse = await getPlan(getRequest(`/api/v1/players/${playerId}/plans/2026-12-07`), {
      params: Promise.resolve({ id: playerId, weekStart: "2026-12-07" }),
    });
    expect(getResponse.status).toBe(200);
    const fetched = await getResponse.json();
    expect(fetched.items.some((item: { lessonId: string }) => item.lessonId === lesson.id)).toBe(true);
  });

  it("duplicate completion: a second result on the same plan item is rejected with 409, not recorded twice", async () => {
    const { token, playerId } = await createFamilyWithPlayer("planner-duplicate");
    setActiveSession(token);
    await setAvailableDays(playerId, ["mon"]);
    await createPublishedLesson("WELL");
    await postCheckin(playerId);
    const generateResponse = await generatePlan(jsonRequest(`/api/v1/players/${playerId}/plans/generate`, "POST", { weekStart: "2026-12-07" }), {
      params: Promise.resolve({ id: playerId }),
    });
    const generated = await generateResponse.json();
    expect(generated.items.length).toBeGreaterThan(0);

    const plan = await prisma.trainingPlan.findFirstOrThrow({ where: { playerId } });
    const planItem = await prisma.planItem.findFirstOrThrow({ where: { planId: plan.id } });

    const first = await recordResult(jsonRequest(`/api/v1/plan-items/${planItem.id}/results`, "POST", { completed: true, outcome: { note: "went well" } }), {
      params: Promise.resolve({ id: planItem.id }),
    });
    expect(first.status).toBe(201);

    const second = await recordResult(jsonRequest(`/api/v1/plan-items/${planItem.id}/results`, "POST", { completed: true, outcome: { note: "again?" } }), {
      params: Promise.resolve({ id: planItem.id }),
    });
    expect(second.status).toBe(409);

    const resultCount = await prisma.sessionResult.count({ where: { planItemId: planItem.id } });
    expect(resultCount).toBe(1);
  });

  it("IDOR: another family cannot post a result for someone else's plan item", async () => {
    const victim = await createFamilyWithPlayer("planner-result-victim");
    setActiveSession(victim.token);
    await setAvailableDays(victim.playerId, ["mon"]);
    await createPublishedLesson("WELL");
    await postCheckin(victim.playerId);
    const generateResponse = await generatePlan(jsonRequest(`/api/v1/players/${victim.playerId}/plans/generate`, "POST", { weekStart: "2026-12-07" }), {
      params: Promise.resolve({ id: victim.playerId }),
    });
    const generated = await generateResponse.json();
    expect(generated.items.length).toBeGreaterThan(0);
    const plan = await prisma.trainingPlan.findFirstOrThrow({ where: { playerId: victim.playerId } });
    const planItem = await prisma.planItem.findFirstOrThrow({ where: { planId: plan.id } });

    const attacker = await createFamilyWithPlayer("planner-result-attacker");
    setActiveSession(attacker.token);
    const response = await recordResult(jsonRequest(`/api/v1/plan-items/${planItem.id}/results`, "POST", { completed: true }), {
      params: Promise.resolve({ id: planItem.id }),
    });
    expect(response.status).toBe(404);
  });

  it("throwing activities are logged and listed back for the caller's own player only", async () => {
    const { token, playerId } = await createFamilyWithPlayer("planner-throwing-log");
    setActiveSession(token);
    const createResponse = await createThrowingActivity(
      jsonRequest(`/api/v1/players/${playerId}/throwing-activities`, "POST", {
        occurredOn: "2026-12-07",
        activityType: "practice_throwing",
        pitchCount: 20,
        durationMinutes: 15,
      }),
      { params: Promise.resolve({ id: playerId }) },
    );
    expect(createResponse.status).toBe(201);

    const listResponse = await listThrowingActivities(getRequest(`/api/v1/players/${playerId}/throwing-activities`), {
      params: Promise.resolve({ id: playerId }),
    });
    expect(listResponse.status).toBe(200);
    const body = await listResponse.json();
    expect(body.activities).toHaveLength(1);
    expect(body.activities[0].pitchCount).toBe(20);
  });

  it("rejects an out-of-range pitch count (schema.sql's CHECK constraint, enforced before it ever reaches the database)", async () => {
    const { token, playerId } = await createFamilyWithPlayer("planner-bad-pitchcount");
    setActiveSession(token);
    const response = await createThrowingActivity(
      jsonRequest(`/api/v1/players/${playerId}/throwing-activities`, "POST", {
        occurredOn: "2026-12-07",
        activityType: "bullpen",
        pitchCount: 301,
      }),
      { params: Promise.resolve({ id: playerId }) },
    );
    expect(response.status).toBe(400);
  });
});
