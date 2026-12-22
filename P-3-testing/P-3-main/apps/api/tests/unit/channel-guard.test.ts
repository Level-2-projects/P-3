import { describe, expect, it, vi } from "vitest";
import {
  channelGuard,
  isChatbotAllowed,
} from "../../src/core/auth/channel-guard.js";

describe("isChatbotAllowed", () => {
  it.each([
    "/me",
    "/requests",
    "/requests/00000000-0000-4000-8000-000000000001",
    "/inbox/requests",
    "/inventory",
    "/inventory/expired",
    "/public/centers",
  ])("allows GET %s", (path) => {
    expect(isChatbotAllowed("GET", path)).toBe(true);
  });

  it.each([
    "/donors/lookup",
    "/patients/lookup",
    "/offers/00000000-0000-4000-8000-000000000001/patient-identity",
    "/kb/published",
    "/audit",
    "/users",
    "/requests/00000000-0000-4000-8000-000000000001/form",
    "/inventory/extra",
  ])("blocks GET %s", (path) => {
    expect(isChatbotAllowed("GET", path)).toBe(false);
  });

  it("blocks every non-GET, even on allow-listed paths", () => {
    for (const method of ["POST", "PATCH", "PUT", "DELETE"]) {
      expect(isChatbotAllowed(method, "/requests")).toBe(false);
      expect(isChatbotAllowed(method, "/me")).toBe(false);
    }
  });
});

describe("channelGuard middleware", () => {
  function run(headers: Record<string, string>, method = "POST", path = "/requests") {
    const res = {
      statusCode: 0,
      body: undefined as unknown,
      status(code: number) {
        res.statusCode = code;
        return res;
      },
      json(body: unknown) {
        res.body = body;
        return res;
      },
    };
    const next = vi.fn();
    channelGuard(
      {
        method,
        path,
        header: (name: string) => headers[name.toLowerCase()],
      } as never,
      res as never,
      next,
    );
    return { res, next };
  }

  it("lets normal browser traffic through untouched", () => {
    expect(run({}).next).toHaveBeenCalledOnce();
    expect(run({ "x-channel": "web" }).next).toHaveBeenCalledOnce();
  });

  it("rejects chatbot writes with 403 CHANNEL_NOT_ALLOWED", () => {
    const { res, next } = run({ "x-channel": "chatbot" });
    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(403);
    expect(res.body).toMatchObject({ error: { code: "CHANNEL_NOT_ALLOWED" } });
  });

  it("lets allow-listed chatbot reads through to auth/role checks", () => {
    expect(run({ "x-channel": "chatbot" }, "GET", "/inventory").next).toHaveBeenCalledOnce();
  });
});
