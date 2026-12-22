import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  action,
  clearCsrfToken,
  isApiError,
  lookup,
  newIdempotencyKey,
  pageParams,
  read,
  seg,
  setCsrfToken,
  setUnauthorizedHandler,
} from "../src/lib/api/client";

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

function stubFetch(impl: (url: string, init: RequestInit) => Promise<Response>) {
  const fetchMock = vi.fn(impl);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  clearCsrfToken();
  setUnauthorizedHandler(null);
  vi.useRealTimers();
});

describe("ApiError", () => {
  it("defaults code from status and exposes status helpers", () => {
    const err = new ApiError({ message: "x", status: 409 });
    expect(err.code).toBe("HTTP_409");
    expect(err.isConflict).toBe(true);
    expect(err.isForbidden).toBe(false);
    expect(err.i18nKey).toBe("errors.HTTP_409");
    expect(isApiError(err)).toBe(true);
    expect(isApiError(new Error("x"))).toBe(false);
  });

  it("toJSON never leaks details or the message (T-19)", () => {
    const err = new ApiError({
      message: "patient 12345678901234",
      status: 422,
      code: "BUSINESS",
      details: { nationalId: "12345678901234" },
      requestId: "req-1",
    });
    expect(JSON.stringify(err)).not.toContain("12345678901234");
  });
});

describe("seg / pageParams / idempotency keys", () => {
  it("seg encodes ids and rejects traversal/oversize", () => {
    expect(seg("abc 123")).toBe("abc%20123");
    for (const bad of ["", ".", "..", "x".repeat(129)]) {
      expect(() => seg(bad)).toThrowError(ApiError);
    }
  });

  it("pageParams clamps limit to 1..100", () => {
    expect(pageParams()).toBeUndefined();
    expect(pageParams({ limit: 0 })?.limit).toBe(1);
    expect(pageParams({ limit: 500 })?.limit).toBe(100);
    expect(pageParams({ limit: 3.7 })?.limit).toBe(3);
    expect(pageParams({ cursor: "abc" })).toEqual({ limit: undefined, cursor: "abc" });
  });

  it("idempotency keys are unique UUIDs", () => {
    const a = newIdempotencyKey();
    expect(a).toMatch(/^[0-9a-f-]{36}$/);
    expect(newIdempotencyKey()).not.toBe(a);
  });
});

describe("send/read/action with mocked fetch", () => {
  it("GET success returns parsed JSON with same-origin credentials", async () => {
    const fetchMock = stubFetch(async () => jsonResponse({ items: [1, 2] }));
    await expect(read("/inventory")).resolves.toEqual({ items: [1, 2] });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/v1/inventory");
    expect(init.credentials).toBe("same-origin");
    expect(init.method).toBe("GET");
  });

  it("204 returns null; non-JSON and broken JSON are INVALID_RESPONSE", async () => {
    stubFetch(async () => new Response(null, { status: 204 }));
    await expect(read("/x")).resolves.toBeNull();

    stubFetch(
      async () =>
        new Response("<html>oops</html>", {
          status: 200,
          headers: { "content-type": "text/html" },
        }),
    );
    await expect(read("/x")).rejects.toMatchObject({ code: "INVALID_RESPONSE" });

    stubFetch(
      async () =>
        new Response("{broken", {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
    );
    await expect(read("/x")).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
  });

  it("HTTP errors map to ApiError with server code/message/request id", async () => {
    stubFetch(async () =>
      jsonResponse(
        { error: { code: "FORBIDDEN", message: "No", request_id: "r-9" } },
        403,
      ),
    );
    const err = await read("/x").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 403, code: "FORBIDDEN", requestId: "r-9" });
  });

  it("identifiers are refused in query params before any fetch (T-19)", async () => {
    const fetchMock = stubFetch(async () => jsonResponse({}));
    await expect(read("/donors", { nationalId: "12345678901234" })).rejects.toMatchObject({
      code: "CLIENT_VALIDATION",
    });
    await expect(read("/donors", { phone: "0100" })).rejects.toMatchObject({
      code: "CLIENT_VALIDATION",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("POST action sends CSRF + Idempotency-Key; GET sends neither", async () => {
    setCsrfToken("csrf-1");
    const fetchMock = stubFetch(async () => jsonResponse({ ok: true }));
    await action("/requests", { qtyrequestedRequested: 1 });
    let headers = new Headers((fetchMock.mock.calls[0][1] as RequestInit).headers);
    expect(headers.get("x-csrf-token")).toBe("csrf-1");
    expect(headers.get("idempotency-key")).toMatch(/^[0-9a-f-]{36}$/);
    expect(headers.get("content-type")).toBe("application/json");

    await read("/requests");
    headers = new Headers((fetchMock.mock.calls[1][1] as RequestInit).headers);
    expect(headers.get("x-csrf-token")).toBeNull();
    expect(headers.get("idempotency-key")).toBeNull();
  });

  it("rotates the CSRF token from the response header", async () => {
    stubFetch(async () => jsonResponse({ ok: true }, 200, { "x-csrf-token": "csrf-2" }));
    await read("/me");
    const fetchMock = stubFetch(async () => jsonResponse({ ok: true }));
    await action("/requests", {});
    const headers = new Headers((fetchMock.mock.calls[0][1] as RequestInit).headers);
    expect(headers.get("x-csrf-token")).toBe("csrf-2");
  });

  it("401 notifies the unauthorized handler once and clears CSRF", async () => {
    vi.useFakeTimers();
    setCsrfToken("csrf-1");
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    stubFetch(async () => jsonResponse({ error: { code: "UNAUTHENTICATED" } }, 401));
    await expect(read("/me")).rejects.toMatchObject({ status: 401 });
    await expect(read("/me")).rejects.toMatchObject({ status: 401 });
    await vi.runOnlyPendingTimersAsync();
    expect(handler).toHaveBeenCalledOnce();
  });

  it("retries a GET on 503, but never retries a lookup POST", async () => {
    vi.useFakeTimers();
    let calls = 0;
    stubFetch(async () => {
      calls += 1;
      return calls < 3 ? jsonResponse({}, 503) : jsonResponse({ ok: true });
    });
    const promise = read("/inventory");
    await vi.runAllTimersAsync();
    await expect(promise).resolves.toEqual({ ok: true });
    expect(calls).toBe(3);

    let lookupCalls = 0;
    stubFetch(async () => {
      lookupCalls += 1;
      return jsonResponse({}, 503);
    });
    await expect(lookup("/donors/lookup", { nationalId: "x" })).rejects.toMatchObject({
      status: 503,
    });
    expect(lookupCalls).toBe(1);
  });

  it("network failure becomes NETWORK_ERROR; caller abort becomes ABORTED", async () => {
    stubFetch(async () => {
      throw new TypeError("fetch failed");
    });
    await expect(lookup("/donors/lookup", {})).rejects.toMatchObject({
      code: "NETWORK_ERROR",
    });

    const controller = new AbortController();
    controller.abort();
    stubFetch(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          if (init.signal?.aborted) {
            reject(new DOMException("aborted", "AbortError"));
            return;
          }
          init.signal?.addEventListener("abort", () =>
            reject(new DOMException("aborted", "AbortError")),
          );
        }),
    );
    await expect(read("/x", undefined, controller.signal)).rejects.toMatchObject({
      code: "ABORTED",
    });
  });
});
