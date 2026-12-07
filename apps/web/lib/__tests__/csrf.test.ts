import { describe, expect, it } from "vitest";
import { csrfTokensMatch, generateCsrfToken } from "@/lib/auth/csrf";

describe("csrfTokensMatch", () => {
  it("matches when the cookie and header carry the same token", () => {
    const token = generateCsrfToken();
    expect(csrfTokensMatch(token, token)).toBe(true);
  });

  it("rejects a mismatched token", () => {
    expect(csrfTokensMatch(generateCsrfToken(), generateCsrfToken())).toBe(false);
  });

  it("rejects a missing cookie token", () => {
    expect(csrfTokensMatch(undefined, generateCsrfToken())).toBe(false);
  });

  it("rejects a missing header token", () => {
    expect(csrfTokensMatch(generateCsrfToken(), null)).toBe(false);
  });

  it("rejects both missing", () => {
    expect(csrfTokensMatch(undefined, null)).toBe(false);
  });
});

describe("generateCsrfToken", () => {
  it("produces a different token on every call", () => {
    expect(generateCsrfToken()).not.toBe(generateCsrfToken());
  });
});
