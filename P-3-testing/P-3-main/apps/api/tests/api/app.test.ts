import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { app } from "../../src/app.js";
import { PROTECTED_ENDPOINTS } from "../helpers/endpoints.js";

describe("app shell", () => {
  it("unknown /api/v1 endpoints without a session answer 401, not 404", async () => {

    const res = await request(app).get("/api/v1/does-not-exist");
    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ error: { code: "UNAUTHENTICATED" } });
  });

  it("returns JSON 400 (not an HTML stack page) for malformed JSON", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const res = await request(app)
        .post("/api/v1/auth/login")
        .set("Content-Type", "application/json")
        .set("X-Request-Id", "test-request-1")
        .send("{not json");
      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({
        error: { code: "INVALID_REQUEST", request_id: "test-request-1" },
      });
      expect(res.headers["x-request-id"]).toBe("test-request-1");
      expect(JSON.stringify(res.body)).not.toMatch(/at .*\(|node_modules/);
    } finally {
      consoleSpy.mockRestore();
    }
  });

  it("login validation fails with 400 INVALID_INPUT before any DB work", async () => {
    for (const body of [
      {},
      { email: "not-an-email", password: "123456789012" },
      { email: "a@b.test", password: "short" },
    ]) {
      const res = await request(app).post("/api/v1/auth/login").send(body);
      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({ error: { code: "INVALID_INPUT" } });
    }
  });

  it("logout without a session is a clean 204 that clears the cookie", async () => {
    const res = await request(app).post("/api/v1/auth/logout");
    expect(res.status).toBe(204);
    expect(String(res.headers["set-cookie"])).toContain("Max-Age=0");
  });
});

describe("unauthenticated access (T-15, first half)", () => {
  it.each(PROTECTED_ENDPOINTS.map((e) => [e.method, e.path] as const))(
    "%s %s without a session cookie -> 401",
    async (method, path) => {
      const res = await request(app)
        [method.toLowerCase() as "get" | "post" | "patch"](`/api/v1${path}`)
        .send({});
      expect(res.status).toBe(401);
      expect(res.body).toMatchObject({ error: { code: "UNAUTHENTICATED" } });
    },
  );
});

describe("chatbot channel guard over HTTP (T-23)", () => {
  it.each(
    PROTECTED_ENDPOINTS.filter(
      (e) =>
        !(
          e.method === "GET" &&
          ["/me", "/requests", "/inbox/requests", "/inventory", "/inventory/expired"].includes(
            e.path,
          ) || /^\/requests\/[^/]+$/.test(e.path) && e.method === "GET"
        ),
    ).map((e) => [e.method, e.path] as const),
  )("%s %s with X-Channel: chatbot -> 403 CHANNEL_NOT_ALLOWED", async (method, path) => {
    const res = await request(app)
      [method.toLowerCase() as "get" | "post" | "patch"](`/api/v1${path}`)
      .set("X-Channel", "chatbot")
      .send({});
    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({ error: { code: "CHANNEL_NOT_ALLOWED" } });
  });

  it("allow-listed chatbot reads pass the guard and hit auth instead", async () => {
    for (const path of ["/me", "/requests", "/inbox/requests", "/inventory", "/inventory/expired"]) {
      const res = await request(app)
        .get(`/api/v1${path}`)
        .set("X-Channel", "chatbot");

      expect(res.status).toBe(401);
    }
  });

  it("identity lookups are blocked for the chatbot even as POST", async () => {
    for (const path of ["/donors/lookup", "/patients/lookup"]) {
      const res = await request(app)
        .post(`/api/v1${path}`)
        .set("X-Channel", "chatbot")
        .send({ nationalId: "12345678901234" });
      expect(res.status).toBe(403);
      expect(JSON.stringify(res.body)).not.toContain("12345678901234");
    }
  });
});
