import { createHmac } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { createSessionToken, verifySessionToken } from "../session";

const SECRET = "test-secret-do-not-use-in-prod";

beforeAll(() => {
  process.env.SESSION_SECRET = SECRET;
});

function signPayload(payload: object): string {
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", SECRET).update(encoded).digest("base64url");
  return `${encoded}.${signature}`;
}

describe("session tokens", () => {
  it("round-trips the account id", () => {
    const token = createSessionToken("account-123");
    const payload = verifySessionToken(token);
    expect(payload?.sub).toBe("account-123");
  });

  it("rejects a tampered payload even with a correctly-shaped signature", () => {
    const token = createSessionToken("account-123");
    const [, signature] = token.split(".");
    const tamperedPayload = Buffer.from(
      JSON.stringify({ sub: "someone-else", iat: 0, exp: 9_999_999_999 }),
    ).toString("base64url");
    expect(verifySessionToken(`${tamperedPayload}.${signature}`)).toBeNull();
  });

  it("rejects a missing or malformed token", () => {
    expect(verifySessionToken(undefined)).toBeNull();
    expect(verifySessionToken("not-a-real-token")).toBeNull();
  });

  it("rejects a correctly-signed but expired token", () => {
    const expired = signPayload({ sub: "account-123", iat: 0, exp: Math.floor(Date.now() / 1000) - 10 });
    expect(verifySessionToken(expired)).toBeNull();
  });
});
