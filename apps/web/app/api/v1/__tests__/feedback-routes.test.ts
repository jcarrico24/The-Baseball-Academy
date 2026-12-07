import { prisma } from "@baseball-academy/db";
import { afterAll, describe, expect, it, vi } from "vitest";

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

function uniqueEmail(label: string) {
  return `${label}-${crypto.randomUUID()}@example.com`;
}

function freshIp() {
  return `10.4.0.${Math.floor(Math.random() * 250) + 1}`;
}

const { POST: register } = await import("../auth/register/route");
const { POST: createFamily } = await import("../families/route");
const { POST: createPlayer } = await import("../families/[id]/players/route");
const { POST: submitFeedback, GET: listOwnFeedback } = await import("../families/[id]/feedback/route");
const { GET: listAllFeedback } = await import("../admin/feedback/route");

async function registerAccount(label: string) {
  const email = uniqueEmail(label);
  const password = "correct-horse-battery-staple";
  const response = await register(jsonRequest("/api/v1/auth/register", "POST", { email, password }, { "x-forwarded-for": freshIp() }));
  expect(response.status).toBe(201);
  const token = response.cookies.get("session")?.value;
  if (!token) throw new Error("register did not set a session cookie");
  return { email, token };
}

async function createFamilyWithPlayer(label: string) {
  const { email, token } = await registerAccount(label);
  setActiveSession(token);
  const familyResponse = await createFamily(jsonRequest("/api/v1/families", "POST", { consentVersion: "prototype-0.1" }));
  const familyId = (await familyResponse.json()).id as string;

  const playerResponse = await createPlayer(
    jsonRequest(`/api/v1/families/${familyId}/players`, "POST", { nickname: "Fixture", ageBand: "9-12" }),
    { params: Promise.resolve({ id: familyId }) },
  );
  const playerId = (await playerResponse.json()).id as string;
  return { email, token, familyId, playerId };
}

async function createReviewerAccount() {
  const { hashPassword } = await import("@/lib/auth/password");
  const { createSessionToken } = await import("@/lib/auth/session");
  const passwordHash = await hashPassword("whatever-not-checked-here");
  const account = await prisma.account.create({ data: { email: uniqueEmail("feedback-reviewer"), passwordHash, role: "reviewer" } });
  return { id: account.id, token: createSessionToken(account.id) };
}

describe("pilot feedback routes (M7)", () => {
  afterAll(() => {
    setActiveSession(undefined);
  });

  it("requires authentication, then family membership", async () => {
    const victim = await createFamilyWithPlayer("feedback-victim");

    setActiveSession(undefined);
    expect(
      (
        await submitFeedback(jsonRequest(`/api/v1/families/${victim.familyId}/feedback`, "POST", { category: "usability", message: "hi" }), {
          params: Promise.resolve({ id: victim.familyId }),
        })
      ).status,
    ).toBe(401);

    const attacker = await createFamilyWithPlayer("feedback-attacker");
    setActiveSession(attacker.token);
    expect(
      (
        await submitFeedback(jsonRequest(`/api/v1/families/${victim.familyId}/feedback`, "POST", { category: "usability", message: "hi" }), {
          params: Promise.resolve({ id: victim.familyId }),
        })
      ).status,
    ).toBe(404); // another family's id reads identically to a nonexistent one
  });

  it("rejects an invalid category and an out-of-range rating", async () => {
    const { token, familyId } = await createFamilyWithPlayer("feedback-validation");
    setActiveSession(token);

    const badCategory = await submitFeedback(
      jsonRequest(`/api/v1/families/${familyId}/feedback`, "POST", { category: "not-a-real-category", message: "hi" }),
      { params: Promise.resolve({ id: familyId }) },
    );
    expect(badCategory.status).toBe(400);

    const badRating = await submitFeedback(
      jsonRequest(`/api/v1/families/${familyId}/feedback`, "POST", { category: "usability", message: "hi", rating: 9 }),
      { params: Promise.resolve({ id: familyId }) },
    );
    expect(badRating.status).toBe(400);
  });

  it("rejects a playerId that does not belong to the caller's family", async () => {
    const outsider = await createFamilyWithPlayer("feedback-outsider-player");
    const { token, familyId } = await createFamilyWithPlayer("feedback-own-family");
    setActiveSession(token);

    const response = await submitFeedback(
      jsonRequest(`/api/v1/families/${familyId}/feedback`, "POST", {
        category: "usability",
        message: "hi",
        playerId: outsider.playerId,
      }),
      { params: Promise.resolve({ id: familyId }) },
    );
    expect(response.status).toBe(400);
  });

  it("accepts a full submission, including the comprehension flag, and the family can read it back", async () => {
    const { token, familyId, playerId } = await createFamilyWithPlayer("feedback-happy");
    setActiveSession(token);

    const submitted = await submitFeedback(
      jsonRequest(`/api/v1/families/${familyId}/feedback`, "POST", {
        category: "comprehension",
        playerId,
        understoodInstructions: false,
        rating: 2,
        message: "The drill steps were not clear on a phone screen.",
      }),
      { params: Promise.resolve({ id: familyId }) },
    );
    expect(submitted.status).toBe(201);

    const history = await listOwnFeedback(jsonRequest(`/api/v1/families/${familyId}/feedback`, "GET"), {
      params: Promise.resolve({ id: familyId }),
    });
    expect(history.status).toBe(200);
    const body = await history.json();
    expect(body.feedback).toHaveLength(1);
    expect(body.feedback[0].understoodInstructions).toBe(false);
    expect(body.feedback[0].rating).toBe(2);
  });

  it("the staff triage queue is staff-only and shows every family's feedback", async () => {
    const { token, familyId } = await createFamilyWithPlayer("feedback-staff-visible");
    setActiveSession(token);
    await submitFeedback(
      jsonRequest(`/api/v1/families/${familyId}/feedback`, "POST", { category: "technical", message: "Export button did nothing." }),
      { params: Promise.resolve({ id: familyId }) },
    );

    // The submitting guardian cannot read the staff-wide queue.
    const guardianAttempt = await listAllFeedback();
    expect(guardianAttempt.status).toBe(403);

    const reviewer = await createReviewerAccount();
    setActiveSession(reviewer.token);
    const staffResponse = await listAllFeedback();
    expect(staffResponse.status).toBe(200);
    const staffBody = await staffResponse.json();
    expect(staffBody.feedback.some((item: { familyId: string }) => item.familyId === familyId)).toBe(true);
  });
});
