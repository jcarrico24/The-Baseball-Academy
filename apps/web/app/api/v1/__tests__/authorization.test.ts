import { prisma } from "@baseball-academy/db";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// next/headers' cookies() only works inside Next's own request-handling
// runtime. To unit-test route handlers directly (fast, no real server
// needed) we mock it with an in-memory "current request's cookie" the test
// sets right before each call, mirroring how a real incoming request would
// carry exactly one session cookie.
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

// A distinct fake IP per registration/login call keeps each test's rate-limit
// bucket isolated from every other test in this file.
function freshIp() {
  return `10.0.0.${Math.floor(Math.random() * 250) + 1}`;
}

const { POST: register } = await import("../auth/register/route");
const { POST: login } = await import("../auth/login/route");
const { GET: me } = await import("../me/route");
const { POST: createFamily } = await import("../families/route");
const { POST: createConsent } = await import("../families/[id]/consents/route");
const { POST: revokeConsent } = await import("../families/[id]/consents/[consentId]/revoke/route");
const { POST: createPlayer } = await import("../families/[id]/players/route");
const { GET: getPlayer } = await import("../players/[id]/route");
const { PATCH: updatePreferences } = await import("../players/[id]/preferences/route");

async function registerAccount(label: string) {
  const email = uniqueEmail(label);
  const password = "correct-horse-battery-staple";
  const response = await register(jsonRequest("/api/v1/auth/register", "POST", { email, password }, { "x-forwarded-for": freshIp() }));
  expect(response.status).toBe(201);
  const token = response.cookies.get("session")?.value;
  if (!token) throw new Error("register did not set a session cookie");
  const body = (await response.json()) as { accountId: string };
  return { accountId: body.accountId, email, password, token };
}

async function createFamilyFor(token: string) {
  setActiveSession(token);
  const response = await createFamily(jsonRequest("/api/v1/families", "POST", { consentVersion: "prototype-0.1" }));
  expect(response.status).toBe(201);
  const body = (await response.json()) as { id: string };
  return body.id;
}

async function addPlayer(token: string, familyId: string, nickname = "Casey") {
  setActiveSession(token);
  const response = await createPlayer(
    jsonRequest(`/api/v1/families/${familyId}/players`, "POST", { nickname, ageBand: "9-12" }),
    { params: Promise.resolve({ id: familyId }) },
  );
  expect(response.status).toBe(201);
  const body = (await response.json()) as { id: string };
  return body.id;
}

describe("auth + authorization (M1)", () => {
  afterAll(() => {
    setActiveSession(undefined);
  });

  it("rejects duplicate registration with 409 CONFLICT", async () => {
    const { email, password } = await registerAccount("dup");
    const response = await register(
      jsonRequest("/api/v1/auth/register", "POST", { email, password: `${password}-x` }, { "x-forwarded-for": freshIp() }),
    );
    expect(response.status).toBe(409);
  });

  it("logs in with correct credentials and rejects wrong ones with the same generic message", async () => {
    const { email, password } = await registerAccount("login");

    const good = await login(jsonRequest("/api/v1/auth/login", "POST", { email, password }, { "x-forwarded-for": freshIp() }));
    expect(good.status).toBe(200);

    const bad = await login(
      jsonRequest("/api/v1/auth/login", "POST", { email, password: "totally-wrong-password" }, { "x-forwarded-for": freshIp() }),
    );
    expect(bad.status).toBe(401);
    const unknownEmail = await login(
      jsonRequest("/api/v1/auth/login", "POST", { email: uniqueEmail("nouser"), password }, { "x-forwarded-for": freshIp() }),
    );
    expect(unknownEmail.status).toBe(401);
    expect((await bad.json()).error.message).toBe((await unknownEmail.json()).error.message);
  });

  it("rate-limits repeated login attempts from the same IP", async () => {
    const ip = freshIp();
    const email = uniqueEmail("ratelimit");
    let lastStatus = 0;
    for (let i = 0; i < 12; i++) {
      const response = await login(
        jsonRequest("/api/v1/auth/login", "POST", { email, password: "whatever-wrong" }, { "x-forwarded-for": ip }),
      );
      lastStatus = response.status;
    }
    expect(lastStatus).toBe(429);
  });

  it("/me requires authentication and reports the caller's family + players", async () => {
    const unauthenticated = await me();
    setActiveSession(undefined);
    expect((await me()).status).toBe(401);
    void unauthenticated;

    const { token } = await registerAccount("me");
    const familyId = await createFamilyFor(token);
    await addPlayer(token, familyId, "Riley");

    setActiveSession(token);
    const response = await me();
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.families).toHaveLength(1);
    expect(body.families[0].id).toBe(familyId);
    expect(body.families[0].players).toHaveLength(1);
    expect(body.families[0].players[0].nickname).toBe("Riley");
  });

  it("creating a family grants an active terms_and_privacy consent", async () => {
    const { token } = await registerAccount("consent");
    const familyId = await createFamilyFor(token);
    const consent = await prisma.consent.findFirst({ where: { familyId, consentType: "terms_and_privacy" } });
    expect(consent).not.toBeNull();
    expect(consent?.revokedAt).toBeNull();
  });

  it("IDOR: a second account cannot read, modify, or create under the first account's family", async () => {
    const victim = await registerAccount("victim");
    const familyId = await createFamilyFor(victim.token);
    const playerId = await addPlayer(victim.token, familyId);

    const attacker = await registerAccount("attacker");
    setActiveSession(attacker.token);

    const readPlayer = await getPlayer(jsonRequest(`/api/v1/players/${playerId}`, "GET"), {
      params: Promise.resolve({ id: playerId }),
    });
    // Never leak existence of another family's player: 404, not 403.
    expect(readPlayer.status).toBe(404);

    const patchPlayer = await updatePreferences(
      jsonRequest(`/api/v1/players/${playerId}/preferences`, "PATCH", { minutesPerSession: 90 }),
      { params: Promise.resolve({ id: playerId }) },
    );
    expect(patchPlayer.status).toBe(404);

    const createUnderVictimFamily = await createPlayer(
      jsonRequest(`/api/v1/families/${familyId}/players`, "POST", { nickname: "Intruder", ageBand: "9-12" }),
      { params: Promise.resolve({ id: familyId }) },
    );
    expect(createUnderVictimFamily.status).toBe(404);

    const grantConsentUnderVictimFamily = await createConsent(
      jsonRequest(`/api/v1/families/${familyId}/consents`, "POST", { type: "extra", version: "1", granted: true }),
      { params: Promise.resolve({ id: familyId }) },
    );
    expect(grantConsentUnderVictimFamily.status).toBe(404);

    // The legitimate owner can still read their own player.
    setActiveSession(victim.token);
    const ownRead = await getPlayer(jsonRequest(`/api/v1/players/${playerId}`, "GET"), {
      params: Promise.resolve({ id: playerId }),
    });
    expect(ownRead.status).toBe(200);
  });

  it("updates preferences for the caller's own player", async () => {
    const { token } = await registerAccount("prefs");
    const familyId = await createFamilyFor(token);
    const playerId = await addPlayer(token, familyId);

    setActiveSession(token);
    const response = await updatePreferences(
      jsonRequest(`/api/v1/players/${playerId}/preferences`, "PATCH", {
        positions: ["1B", "OF"],
        minutesPerSession: 40,
      }),
      { params: Promise.resolve({ id: playerId }) },
    );
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.positions).toEqual(["1B", "OF"]);
    expect(body.minutesPerSession).toBe(40);
  });

  it("revoking consent blocks adding a new player, and revoking twice is idempotent", async () => {
    const { token } = await registerAccount("revoke");
    const familyId = await createFamilyFor(token);

    const consent = await prisma.consent.findFirstOrThrow({ where: { familyId, consentType: "terms_and_privacy" } });

    setActiveSession(token);
    const first = await revokeConsent(jsonRequest(`/api/v1/families/${familyId}/consents/${consent.id}/revoke`, "POST"), {
      params: Promise.resolve({ id: familyId, consentId: consent.id }),
    });
    expect(first.status).toBe(200);
    const firstBody = await first.json();
    expect(firstBody.revokedAt).not.toBeNull();

    const blocked = await createPlayer(
      jsonRequest(`/api/v1/families/${familyId}/players`, "POST", { nickname: "TooLate", ageBand: "9-12" }),
      { params: Promise.resolve({ id: familyId }) },
    );
    expect(blocked.status).toBe(403);

    const second = await revokeConsent(jsonRequest(`/api/v1/families/${familyId}/consents/${consent.id}/revoke`, "POST"), {
      params: Promise.resolve({ id: familyId, consentId: consent.id }),
    });
    expect(second.status).toBe(200);
    const secondBody = await second.json();
    expect(secondBody.revokedAt).toBe(firstBody.revokedAt);
  });

  it("writes an audit event for every mutating action in the happy path", async () => {
    const { accountId, token } = await registerAccount("audit");
    const familyId = await createFamilyFor(token);
    await addPlayer(token, familyId);

    const actions = await prisma.auditEvent.findMany({ where: { actorId: accountId }, select: { action: true } });
    const actionNames = actions.map((a) => a.action).sort();
    expect(actionNames).toEqual(["account.register", "consent.grant", "family.create", "player.create"]);
  });
});
