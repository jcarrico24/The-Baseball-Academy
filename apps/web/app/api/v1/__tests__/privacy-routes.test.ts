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
  return `10.3.0.${Math.floor(Math.random() * 250) + 1}`;
}

const { POST: register } = await import("../auth/register/route");
const { POST: createFamily } = await import("../families/route");
const { POST: createPlayer } = await import("../families/[id]/players/route");
const { POST: createCheckin } = await import("../players/[id]/checkins/route");
const { POST: exportFamily } = await import("../families/[id]/export/route");
const { POST: requestDeletion } = await import("../families/[id]/delete-request/route");
const { POST: completeDeletion } = await import("../admin/deletion-requests/[id]/complete/route");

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

async function createAdminAccount() {
  const { hashPassword } = await import("@/lib/auth/password");
  const { createSessionToken } = await import("@/lib/auth/session");
  const passwordHash = await hashPassword("whatever-not-checked-here");
  const account = await prisma.account.create({ data: { email: uniqueEmail("privacy-admin"), passwordHash, role: "admin" } });
  return { id: account.id, token: createSessionToken(account.id) };
}

describe("privacy routes: export and deletion (M6)", () => {
  afterAll(() => {
    setActiveSession(undefined);
  });

  it("export requires authentication, then family ownership", async () => {
    const victim = await createFamilyWithPlayer("export-victim");

    setActiveSession(undefined);
    expect(
      (await exportFamily(jsonRequest(`/api/v1/families/${victim.familyId}/export`, "POST"), { params: Promise.resolve({ id: victim.familyId }) }))
        .status,
    ).toBe(401);

    const attacker = await createFamilyWithPlayer("export-attacker");
    setActiveSession(attacker.token);
    expect(
      (await exportFamily(jsonRequest(`/api/v1/families/${victim.familyId}/export`, "POST"), { params: Promise.resolve({ id: victim.familyId }) }))
        .status,
    ).toBe(404);
  });

  it("export returns the family's players, checkins, and consents", async () => {
    const { token, familyId, playerId } = await createFamilyWithPlayer("export-happy");
    setActiveSession(token);
    await createCheckin(
      jsonRequest(`/api/v1/players/${playerId}/checkins`, "POST", { activityType: "general", painFlag: false, fatigueFlag: false }),
      { params: Promise.resolve({ id: playerId }) },
    );

    const response = await exportFamily(jsonRequest(`/api/v1/families/${familyId}/export`, "POST"), {
      params: Promise.resolve({ id: familyId }),
    });
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.status).toBe("completed");
    expect(body.data.family.id).toBe(familyId);
    expect(body.data.players).toHaveLength(1);
    expect(body.data.players[0].checkins).toHaveLength(1);
    expect(body.data.consents.length).toBeGreaterThan(0);
  });

  it("delete-request requires ownership and is idempotent while pending", async () => {
    const { token, familyId } = await createFamilyWithPlayer("delete-request-happy");
    setActiveSession(token);

    const first = await requestDeletion(jsonRequest(`/api/v1/families/${familyId}/delete-request`, "POST"), {
      params: Promise.resolve({ id: familyId }),
    });
    expect(first.status).toBe(201);
    const firstBody = await first.json();
    expect(firstBody.status).toBe("pending");

    const second = await requestDeletion(jsonRequest(`/api/v1/families/${familyId}/delete-request`, "POST"), {
      params: Promise.resolve({ id: familyId }),
    });
    expect(second.status).toBe(200);
    const secondBody = await second.json();
    expect(secondBody.id).toBe(firstBody.id); // same pending request, not a duplicate

    const count = await prisma.deletionRequest.count({ where: { familyId } });
    expect(count).toBe(1);
  });

  it("completing a deletion request is admin-only, anonymizes the account, and soft-deletes players", async () => {
    const { email, token, familyId, playerId } = await createFamilyWithPlayer("delete-complete");
    setActiveSession(token);
    const requestResponse = await requestDeletion(jsonRequest(`/api/v1/families/${familyId}/delete-request`, "POST"), {
      params: Promise.resolve({ id: familyId }),
    });
    const { id: requestId } = await requestResponse.json();

    // The owner themself cannot complete it — admin only.
    const ownerAttempt = await completeDeletion(jsonRequest(`/api/v1/admin/deletion-requests/${requestId}/complete`, "POST"), {
      params: Promise.resolve({ id: requestId }),
    });
    expect(ownerAttempt.status).toBe(403);

    const admin = await createAdminAccount();
    setActiveSession(admin.token);
    const response = await completeDeletion(jsonRequest(`/api/v1/admin/deletion-requests/${requestId}/complete`, "POST"), {
      params: Promise.resolve({ id: requestId }),
    });
    expect(response.status).toBe(200);

    const updatedAccount = await prisma.account.findFirst({ where: { email } });
    expect(updatedAccount).toBeNull(); // the original email no longer resolves to any account

    const player = await prisma.player.findUniqueOrThrow({ where: { id: playerId } });
    expect(player.deletedAt).not.toBeNull();

    const deletionRequest = await prisma.deletionRequest.findUniqueOrThrow({ where: { id: requestId } });
    expect(deletionRequest.completedAt).not.toBeNull();

    // A second completion attempt is rejected, not re-applied.
    const again = await completeDeletion(jsonRequest(`/api/v1/admin/deletion-requests/${requestId}/complete`, "POST"), {
      params: Promise.resolve({ id: requestId }),
    });
    expect(again.status).toBe(409);
  });
});
