import { beforeEach, describe, expect, it, vi } from "vitest";

const findSessionByToken = vi.fn();
vi.mock("../../src/core/auth/session-service.js", () => ({
  findSessionByToken: (...args: unknown[]) => findSessionByToken(...args),
  createSession: vi.fn(),
  revokeSession: vi.fn(),
  getSessionExpiry: () => new Date(Date.now() + 86_400_000),
}));

import { requireAuth } from "../../src/core/auth/require-auth.js";
import { requireRole } from "../../src/core/auth/require-role.js";
import {
  clearSessionCookie,
  getSessionToken,
  setSessionCookie,
} from "../../src/core/auth/session-cookie.js";
import {
  createSessionToken,
  hashSessionToken,
  hashUserAgent,
} from "../../src/core/auth/session-token.js";
import { checkUserStatus, LoginError } from "../../src/modules/identity/errors.js";

function fakeResponse() {
  const res = {
    statusCode: 0,
    body: undefined as unknown,
    headers: {} as Record<string, string>,
    status(code: number) {
      res.statusCode = code;
      return res;
    },
    json(body: unknown) {
      res.body = body;
      return res;
    },
    setHeader(name: string, value: string) {
      res.headers[name] = value;
    },
  };
  return res;
}

describe("session tokens", () => {
  it("creates a 64-char hex token and never repeats", () => {
    const a = createSessionToken();
    const b = createSessionToken();
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(a).not.toBe(b);
  });

  it("hashes deterministically per secret, so the DB never stores the token", () => {
    expect(hashSessionToken("tok", "s1")).toBe(hashSessionToken("tok", "s1"));
    expect(hashSessionToken("tok", "s1")).not.toBe(hashSessionToken("tok", "s2"));
    expect(hashSessionToken("tok", "s1")).not.toContain("tok");
    expect(hashUserAgent("Mozilla", "s1")).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("session cookie", () => {
  it("extracts the session cookie among other cookies", () => {
    expect(getSessionToken("theme=dark; bloodnet_session=abc123; x=1")).toBe("abc123");
    expect(getSessionToken("bloodnet_session=abc123")).toBe("abc123");
  });

  it("returns null when missing or empty", () => {
    expect(getSessionToken(undefined)).toBeNull();
    expect(getSessionToken("theme=dark")).toBeNull();
    expect(getSessionToken("bloodnet_session=")).toBeNull();

    expect(getSessionToken("xbloodnet_session=abc")).toBeNull();
  });

  it("sets HttpOnly + SameSite=Lax and only adds Secure in production", () => {
    const res = fakeResponse();
    setSessionCookie(res, "tok", new Date("2030-01-01T00:00:00Z"));
    expect(res.headers["Set-Cookie"]).toContain("bloodnet_session=tok");
    expect(res.headers["Set-Cookie"]).toContain("HttpOnly");
    expect(res.headers["Set-Cookie"]).toContain("SameSite=Lax");
    expect(res.headers["Set-Cookie"]).not.toContain("Secure");

    vi.stubEnv("APP_ENV", "production");
    const prod = fakeResponse();
    setSessionCookie(prod, "tok", new Date("2030-01-01T00:00:00Z"));
    expect(prod.headers["Set-Cookie"]).toContain("Secure");
    vi.unstubAllEnvs();
  });

  it("clears the cookie with Max-Age=0", () => {
    const res = fakeResponse();
    clearSessionCookie(res);
    expect(res.headers["Set-Cookie"]).toContain("bloodnet_session=;");
    expect(res.headers["Set-Cookie"]).toContain("Max-Age=0");
  });
});

describe("requireRole", () => {
  it("allows a listed role and blocks everyone else with 403 FORBIDDEN", () => {
    const next = vi.fn();
    requireRole("lab_tech")(
      { user: { role: "lab_tech" } } as never,
      fakeResponse() as never,
      next,
    );
    expect(next).toHaveBeenCalledOnce();

    for (const user of [{ role: "treating_doctor" }, undefined]) {
      const res = fakeResponse();
      const blockedNext = vi.fn();
      requireRole("lab_tech")({ user } as never, res as never, blockedNext);
      expect(blockedNext).not.toHaveBeenCalled();
      expect(res.statusCode).toBe(403);
      expect(res.body).toMatchObject({ error: { code: "FORBIDDEN" } });
    }
  });
});

describe("requireAuth", () => {
  beforeEach(() => findSessionByToken.mockReset());

  it("rejects a request with no cookie as 401 UNAUTHENTICATED", async () => {
    const res = fakeResponse();
    const next = vi.fn();
    await requireAuth({ headers: {} } as never, res as never, next);
    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(401);
    expect(res.body).toMatchObject({ error: { code: "UNAUTHENTICATED" } });
    expect(findSessionByToken).not.toHaveBeenCalled();
  });

  it("rejects an unknown/expired/revoked session as 401 INVALID_SESSION", async () => {
    findSessionByToken.mockResolvedValue(null);
    const res = fakeResponse();
    const next = vi.fn();
    await requireAuth(
      { headers: { cookie: "bloodnet_session=dead" } } as never,
      res as never,
      next,
    );
    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(401);
    expect(res.body).toMatchObject({ error: { code: "INVALID_SESSION" } });
  });

  it("attaches user + sessionId and continues for a valid session", async () => {
    const user = { id: "u1", role: "lab_tech", status: "active" };
    findSessionByToken.mockResolvedValue({ sessionId: "s1", user });
    const req = { headers: { cookie: "bloodnet_session=live" } } as Record<string, unknown>;
    const next = vi.fn();
    await requireAuth(req as never, fakeResponse() as never, next);
    expect(next).toHaveBeenCalledOnce();
    expect(req.user).toBe(user);
    expect(req.sessionId).toBe("s1");
  });
});

describe("checkUserStatus", () => {
  it("passes active users and rejects inactive/suspended ones", () => {
    expect(() =>
      checkUserStatus({ status: "active" } as never, new Date()),
    ).not.toThrow();
    for (const status of ["inactive", "suspended"]) {
      expect(() => checkUserStatus({ status } as never, new Date())).toThrowError(
        LoginError,
      );
      try {
        checkUserStatus({ status } as never, new Date());
      } catch (err) {
        expect((err as LoginError).code).toBe("ACCOUNT_INACTIVE");
      }
    }
  });
});
