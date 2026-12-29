import { beforeEach, describe, expect, spyOn, test, vi } from "bun:test";

import { ScriptedD1 } from "./test-env";

const fetchMock = vi.fn(async () => new Response("ok"));
const tickMock = vi.fn(async () => {});

vi.mock("vinext/server/app-router-entry", () => ({
  default: { fetch: fetchMock },
}));

vi.mock("../lib/auto-analyze", () => ({
  runAutoAnalyzeTick: tickMock,
}));

describe("worker-entry", () => {
  beforeEach(() => {
    fetchMock.mockClear();
    tickMock.mockClear();
  });

  test("GET /api/live short-circuits before vinext app-router-entry", async () => {
    const worker = await import("../../worker-entry");
    const db = new ScriptedD1([[{ ok: 1 }]]);
    const request = new Request("http://127.0.0.1/api/live");
    const env = { DB: db } as unknown as Cloudflare.Env;
    const ctx = { waitUntil() {}, passThroughOnException() {} };

    const response = await worker.default.fetch?.(request, env, ctx);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(response?.status).toBe(200);
    expect(response?.headers.get("content-type")).toBe("application/json; charset=utf-8");
    expect(response?.headers.get("cache-control")).toBe("no-store");
    expect(response?.headers.get("x-robots-tag")).toBe("noindex");
    expect(response?.headers.get("x-content-type-options")).toBe("nosniff");
    const body = await response?.json();
    expect(body).toMatchObject({ status: "ok", storage: "d1", checks: { db: "ok" } });
    expect(db.calls[0]?.sql).toBe("SELECT 1 AS ok");
  });

  test("GET /api/live/ with trailing slash also short-circuits before vinext", async () => {
    const worker = await import("../../worker-entry");
    const errSpy = spyOn(console, "error").mockImplementation(() => {});
    try {
      const request = new Request("http://127.0.0.1/api/live/");
      const env = {} as Cloudflare.Env;
      const ctx = { waitUntil() {}, passThroughOnException() {} };

      const response = await worker.default.fetch?.(request, env, ctx);
      expect(fetchMock).not.toHaveBeenCalled();
      expect(response?.status).toBe(503);
    } finally {
      errSpy.mockRestore();
    }
  });

  test("non-live requests delegate to the vinext app", async () => {
    const worker = await import("../../worker-entry");
    const request = new Request("http://127.0.0.1/api/me");
    const env = {} as Cloudflare.Env;
    const ctx = { waitUntil() {}, passThroughOnException() {} };
    const response = await worker.default.fetch?.(request, env, ctx);
    expect(fetchMock).toHaveBeenCalledWith(request, env, ctx);
    expect(response?.status).toBe(200);
  });

  test("non-GET /api/live delegates to the vinext app", async () => {
    const worker = await import("../../worker-entry");
    const request = new Request("http://127.0.0.1/api/live", { method: "POST" });
    const env = {} as Cloudflare.Env;
    const ctx = { waitUntil() {}, passThroughOnException() {} };
    const response = await worker.default.fetch?.(request, env, ctx);
    expect(fetchMock).toHaveBeenCalledWith(request, env, ctx);
    expect(response?.status).toBe(200);
  });

  test("scheduled awaits runAutoAnalyzeTick", async () => {
    const worker = await import("../../worker-entry");
    const controller = { scheduledTime: 1_700_000_000_000, cron: "0 * * * *", noRetry() {} };
    const env = {} as Cloudflare.Env;
    const ctx = { waitUntil() {}, passThroughOnException() {} };
    await worker.default.scheduled?.(controller, env, ctx);
    expect(tickMock).toHaveBeenCalledWith(env, 1_700_000_000_000);
  });

  test("scheduled surfaces tick failures", async () => {
    tickMock.mockRejectedValueOnce(new Error("auto-analyze failed for 1 user(s)"));
    const worker = await import("../../worker-entry");
    const controller = { scheduledTime: 1, cron: "0 * * * *", noRetry() {} };
    await expect(
      worker.default.scheduled?.(controller, {} as Cloudflare.Env, {
        waitUntil() {},
        passThroughOnException() {},
      }),
    ).rejects.toThrow("auto-analyze failed");
  });
});
