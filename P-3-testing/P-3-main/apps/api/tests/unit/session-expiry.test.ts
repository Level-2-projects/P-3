import { afterEach, describe, expect, it, vi } from "vitest";
import { getSessionExpiry } from "../../src/core/auth/session-service.js";

describe("getSessionExpiry", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("defaults to one day when SESSION_TTL_DAYS is unset", () => {
    const saved = process.env.SESSION_TTL_DAYS;
    delete process.env.SESSION_TTL_DAYS;
    try {
      const expiry = getSessionExpiry().getTime();
      const expected = Date.now() + 86_400_000;
      expect(Math.abs(expiry - expected)).toBeLessThan(5_000);
    } finally {
      process.env.SESSION_TTL_DAYS = saved;
    }
  });

  it("honours SESSION_TTL_DAYS", () => {
    vi.stubEnv("SESSION_TTL_DAYS", "7");
    const expiry = getSessionExpiry().getTime();
    const expected = Date.now() + 7 * 86_400_000;
    expect(Math.abs(expiry - expected)).toBeLessThan(5_000);
  });

  it("rejects non-positive or non-numeric TTL values", () => {
    for (const bad of ["0", "-1", "abc"]) {
      vi.stubEnv("SESSION_TTL_DAYS", bad);
      expect(() => getSessionExpiry()).toThrowError(/SESSION_TTL_DAYS/);
    }
  });
});
