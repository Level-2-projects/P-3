import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const findSessionByToken = vi.fn();
vi.mock("../../src/core/auth/session-service.js", () => ({
  findSessionByToken: (...args: unknown[]) => findSessionByToken(...args),
  createSession: vi.fn(),
  revokeSession: vi.fn(),
  getSessionExpiry: () => new Date(Date.now() + 86_400_000),
}));

import { app } from "../../src/app.js";
import {
  ALL_ROLES,
  PROTECTED_ENDPOINTS,
  fakeUser,
  type Role,
} from "../helpers/endpoints.js";

const COOKIE = "bloodnet_session=test-token";

function actAs(role: Role) {
  findSessionByToken.mockResolvedValue({
    sessionId: "test-session",
    user: fakeUser(role),
  });
}

const wrongRoleCases = PROTECTED_ENDPOINTS.flatMap((endpoint) =>
  endpoint.roles === "any"
    ? []
    : ALL_ROLES.filter((role) => !endpoint.roles.includes(role)).map(
        (role) => [endpoint.method, endpoint.path, role] as const,
      ),
);

describe("role matrix: wrong role -> 403 (T-15)", () => {
  beforeEach(() => findSessionByToken.mockReset());

  it.each(wrongRoleCases)("%s %s as %s -> 403 FORBIDDEN", async (method, path, role) => {
    actAs(role);
    const res = await request(app)
      [method.toLowerCase() as "get" | "post" | "patch"](`/api/v1${path}`)
      .set("Cookie", COOKIE)
      .send({});
    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({ error: { code: "FORBIDDEN" } });
  });

  it("an invalid session cookie is 401 INVALID_SESSION, not 403", async () => {
    findSessionByToken.mockResolvedValue(null);
    const res = await request(app).get("/api/v1/me").set("Cookie", COOKIE);
    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ error: { code: "INVALID_SESSION" } });
  });

  it("GET /me returns the session user without secrets", async () => {
    actAs("lab_tech");
    const res = await request(app).get("/api/v1/me").set("Cookie", COOKIE);
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({
      email: "lab_tech@example.test",
      role: "lab_tech",
    });
    expect(JSON.stringify(res.body)).not.toMatch(/password|tokenHash/i);
  });
});
