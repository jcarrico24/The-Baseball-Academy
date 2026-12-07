import { prisma } from "@baseball-academy/db";
import { afterAll, describe, expect, it, vi } from "vitest";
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
  return `10.2.0.${Math.floor(Math.random() * 250) + 1}`;
}

const { POST: register } = await import("../auth/register/route");
const { POST: createFamily } = await import("../families/route");
const { POST: createPlayer } = await import("../families/[id]/players/route");
const { PATCH: updatePreferences } = await import("../players/[id]/preferences/route");
const { POST: createCheckin } = await import("../players/[id]/checkins/route");
const { POST: generatePlan } = await import("../players/[id]/plans/generate/route");
const { POST: recordResult } = await import("../plan-items/[id]/results/route");
const { GET: getProgress } = await import("../players/[id]/progress/route");

async function registerAccount(label: string) {
  const email = uniqueEmail(label);
  const password = "correct-horse-battery-staple";
  const response = await register(jsonRequest("/api/v1/auth/register", "POST", { email, password }, { "x-forwarded-for": freshIp() }));
  expect(response.status).toBe(201);
  const token = response.cookies.get("session")?.value;
  if (!token) throw new Error("register did not set a session cookie");
  return { token };
}

async function createFamilyWithPlayer(label: string) {
  const { token } = await registerAccount(label);
  setActiveSession(token);
  const familyResponse = await createFamily(jsonRequest("/api/v1/families", "POST", { consentVersion: "prototype-0.1" }));
  const familyId = (await familyResponse.json()).id as string;

  const playerResponse = await createPlayer(
    jsonRequest(`/api/v1/families/${familyId}/players`, "POST", { nickname: "Fixture", ageBand: "9-12" }),
    { params: Promise.resolve({ id: familyId }) },
  );
  const playerId = (await playerResponse.json()).id as string;
  return { token, familyId, playerId };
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

// Same teardown pattern as planner-routes.test.ts — see that file's comment
// on the cross-run database pollution bug this prevents.
const createdLessonIds: string[] = [];

async function createPublishedLesson(track: string) {
  const lesson = await prisma.lesson.create({
    data: {
      id: `TEST-${crypto.randomUUID()}`,
      version: "0.0.1",
      title: `Fixture ${track} lesson`,
      track,
      skillBand: "Foundation",
      ageBands: ["9-12"],
      content: MINIMAL_CONTENT,
      reviewStatus: "PUBLISHED",
      publishedAt: new Date(),
    },
  });
  createdLessonIds.push(lesson.id);
  return lesson;
}

async function completeASession(playerId: string) {
  await updatePreferences(jsonRequest(`/api/v1/players/${playerId}/preferences`, "PATCH", { availableDays: ["mon"] }), {
    params: Promise.resolve({ id: playerId }),
  });
  await createPublishedLesson("WELL");
  await createCheckin(
    jsonRequest(`/api/v1/players/${playerId}/checkins`, "POST", { activityType: "general", painFlag: false, fatigueFlag: false }),
    { params: Promise.resolve({ id: playerId }) },
  );
  const generateResponse = await generatePlan(jsonRequest(`/api/v1/players/${playerId}/plans/generate`, "POST", { weekStart: "2026-12-07" }), {
    params: Promise.resolve({ id: playerId }),
  });
  const generated = await generateResponse.json();
  const planItemId = generated.items[0].id as string;

  const resultResponse = await recordResult(
    jsonRequest(`/api/v1/plan-items/${planItemId}/results`, "POST", {
      completed: true,
      outcome: { countsOrObservations: "8 of 10 clean catches", oneThingLearned: "soft hands" },
    }),
    { params: Promise.resolve({ id: planItemId }) },
  );
  expect(resultResponse.status).toBe(201);
  return planItemId;
}

describe("progress route (M4)", () => {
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

  it("requires authentication", async () => {
    setActiveSession(undefined);
    const response = await getProgress(getRequest("/api/v1/players/x/progress"), { params: Promise.resolve({ id: "x" }) });
    expect(response.status).toBe(401);
  });

  it("IDOR: another family cannot read someone else's player's progress", async () => {
    const victim = await createFamilyWithPlayer("progress-victim");
    const attacker = await createFamilyWithPlayer("progress-attacker");
    setActiveSession(attacker.token);
    const response = await getProgress(getRequest(`/api/v1/players/${victim.playerId}/progress`), {
      params: Promise.resolve({ id: victim.playerId }),
    });
    expect(response.status).toBe(404);
  });

  it("returns an empty-but-valid summary, disclaimer included, for a player with no recorded sessions", async () => {
    const { token, playerId } = await createFamilyWithPlayer("progress-empty");
    setActiveSession(token);
    const response = await getProgress(getRequest(`/api/v1/players/${playerId}/progress`), {
      params: Promise.resolve({ id: playerId }),
    });
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.weeklyCounts.every((week: { completedCount: number }) => week.completedCount === 0)).toBe(true);
    expect(body.practicedLessons).toEqual([]);
    expect(body.recentResults).toEqual([]);
    expect(body.disclaimer).toMatch(/not a validated measure/i);
  });

  it("reflects a completed session in weeklyCounts, practicedLessons, and recentResults", async () => {
    const { token, playerId } = await createFamilyWithPlayer("progress-recorded");
    setActiveSession(token);
    await completeASession(playerId);

    const response = await getProgress(getRequest(`/api/v1/players/${playerId}/progress`), {
      params: Promise.resolve({ id: playerId }),
    });
    expect(response.status).toBe(200);
    const body = await response.json();

    expect(body.weeklyCounts.some((week: { completedCount: number }) => week.completedCount > 0)).toBe(true);
    expect(body.practicedLessons).toHaveLength(1);
    expect(body.practicedLessons[0].timesCompleted).toBe(1);
    expect(body.recentResults).toHaveLength(1);
    expect(body.recentResults[0].oneThingLearned).toBe("soft hands");
    expect(body.recentResults[0].notes).toBe("8 of 10 clean catches");
  });
});
