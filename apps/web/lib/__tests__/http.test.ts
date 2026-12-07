import { describe, expect, it } from "vitest";
import { checkRateLimit, isSameOrigin } from "../http";

describe("checkRateLimit", () => {
  it("allows up to the limit then blocks within the window", () => {
    const key = `test-${crypto.randomUUID()}`;
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    const third = checkRateLimit(key, 2, 60_000);
    expect(third.allowed).toBe(false);
    expect(third.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("tracks keys independently", () => {
    const keyA = `test-${crypto.randomUUID()}`;
    const keyB = `test-${crypto.randomUUID()}`;
    expect(checkRateLimit(keyA, 1, 60_000).allowed).toBe(true);
    expect(checkRateLimit(keyA, 1, 60_000).allowed).toBe(false);
    expect(checkRateLimit(keyB, 1, 60_000).allowed).toBe(true);
  });
});

describe("isSameOrigin", () => {
  it("allows a matching Origin header", () => {
    const request = new Request("https://app.example.com/api/v1/families", {
      method: "POST",
      headers: { origin: "https://app.example.com" },
    });
    expect(isSameOrigin(request)).toBe(true);
  });

  it("rejects a mismatched Origin header", () => {
    const request = new Request("https://app.example.com/api/v1/families", {
      method: "POST",
      headers: { origin: "https://evil.example.com" },
    });
    expect(isSameOrigin(request)).toBe(false);
  });

  it("allows a request with no Origin header", () => {
    const request = new Request("https://app.example.com/api/v1/families", { method: "POST" });
    expect(isSameOrigin(request)).toBe(true);
  });
});
