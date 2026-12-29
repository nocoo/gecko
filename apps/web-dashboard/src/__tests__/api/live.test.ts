import { describe, expect, spyOn, test } from "bun:test";

import { setD1 } from "../../lib/d1";
import { handleLiveRequest, withDeadline } from "../../lib/live";
import { mockD1 } from "../test-env";

async function callGET() {
  const { GET } = await import("../../app/api/live/route");
  return GET();
}

describe("/api/live", () => {
  test("returns 200 with B2 contract fields and headers when healthy without logging", async () => {
    const { calls } = mockD1([[{ ok: 1 }]]);
    const logSpy = spyOn(console, "log").mockImplementation(() => {});
    const infoSpy = spyOn(console, "info").mockImplementation(() => {});
    try {
      const res = await callGET();
      expect(res.status).toBe(200);
      expect(res.headers.get("content-type")).toBe("application/json; charset=utf-8");
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(res.headers.get("x-content-type-options")).toBe("nosniff");
      expect(res.headers.get("x-robots-tag")).toBe("noindex");

      const data = await res.json();
      expect(data.status).toBe("ok");
      expect(data.version).toMatch(/^\d+\.\d+\.\d+$/);
      expect(data.checks).toEqual({ db: "ok" });
      expect(data.component).toBe("gecko-dashboard");
      expect(data.storage).toBe("d1");
      expect(data.database).toEqual({ connected: true });
      expect(data.runId).toBe("l1");
      expect(Number.isNaN(new Date(data.timestamp).getTime())).toBe(false);
      expect(Object.keys(data).sort()).toEqual(
        [
          "checks",
          "component",
          "database",
          "runId",
          "status",
          "storage",
          "timestamp",
          "version",
        ].sort(),
      );
      expect(calls).toHaveLength(1);
      expect(calls[0]?.sql).toBe("SELECT 1 AS ok");
      expect(logSpy).not.toHaveBeenCalled();
      expect(infoSpy).not.toHaveBeenCalled();
    } finally {
      logSpy.mockRestore();
      infoSpy.mockRestore();
    }
  });

  test("returns 503 down without leaking raw DB error messages", async () => {
    const { db } = mockD1([[]]);
    db.throwOn = () => new Error("secret connection string refused");
    const errSpy = spyOn(console, "error").mockImplementation(() => {});
    try {
      const res = await callGET();
      expect(res.status).toBe(503);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(res.headers.get("x-robots-tag")).toBe("noindex");
      expect(res.headers.get("x-content-type-options")).toBe("nosniff");

      const body = await res.text();
      expect(body).not.toContain("secret connection string");
      const data = JSON.parse(body);
      expect(data.status).toBe("down");
      expect(data.checks).toEqual({ db: "error" });
      expect(data.database).toEqual({ connected: false });
      expect(errSpy).toHaveBeenCalledWith(
        "live_check_db_failed",
        "secret connection string refused",
      );
    } finally {
      errSpy.mockRestore();
    }
  });

  test("returns 503 down when DB binding is missing", async () => {
    setD1(undefined);
    const errSpy = spyOn(console, "error").mockImplementation(() => {});
    try {
      const res = await callGET();
      expect(res.status).toBe(503);
      const data = await res.json();
      expect(data.status).toBe("down");
      expect(data.checks).toEqual({ db: "error" });
      expect(data.database).toEqual({ connected: false });
      expect(errSpy).toHaveBeenCalledWith("live_check_missing_binding", "DB");
    } finally {
      errSpy.mockRestore();
    }
  });

  test("returns 503 down when SELECT 1 AS ok returns unexpected row", async () => {
    mockD1([[{ ok: 0 }]]);
    const errSpy = spyOn(console, "error").mockImplementation(() => {});
    try {
      const res = await callGET();
      expect(res.status).toBe(503);
      const data = await res.json();
      expect(data.status).toBe("down");
      expect(data.checks).toEqual({ db: "error" });
      expect(errSpy).toHaveBeenCalledWith("live_check_db_failed", "unexpected_result");
    } finally {
      errSpy.mockRestore();
    }
  });

  test("returns 503 down when DB probe exceeds shared deadline", async () => {
    const hangingDb = {
      prepare: () => ({
        bind() {
          return this;
        },
        first: () => new Promise<null>(() => {}),
        all: () => new Promise<D1Result>(() => {}),
        run: () => new Promise<D1Result>(() => {}),
      }),
      batch: () => Promise.resolve([]),
    } as unknown as D1Database;

    const errSpy = spyOn(console, "error").mockImplementation(() => {});
    try {
      const res = await handleLiveRequest({ DB: hangingDb }, 20);
      expect(res.status).toBe(503);
      const data = await res.json();
      expect(data.status).toBe("down");
      expect(data.checks).toEqual({ db: "error" });
      expect(data.database).toEqual({ connected: false });
      expect(data.runId).toBeUndefined();
      expect(errSpy).toHaveBeenCalledWith("live_check_db_failed", "live_timeout");
    } finally {
      errSpy.mockRestore();
    }
  });

  test("withDeadline rejects immediately when deadline already elapsed", async () => {
    await expect(withDeadline(Promise.resolve("late"), Date.now() - 1)).rejects.toThrow(
      "live_timeout",
    );
  });

  test("handles non-Error rejection from DB probe", async () => {
    const failingDb = {
      prepare: () => ({
        bind() {
          return this;
        },
        first: () => Promise.reject("boom"),
        all: () => Promise.reject("boom"),
        run: () => Promise.reject("boom"),
      }),
      batch: () => Promise.resolve([]),
    } as unknown as D1Database;

    const errSpy = spyOn(console, "error").mockImplementation(() => {});
    try {
      const res = await handleLiveRequest({ DB: failingDb });
      expect(res.status).toBe(503);
      expect(errSpy).toHaveBeenCalledWith("live_check_db_failed", "boom");
    } finally {
      errSpy.mockRestore();
    }
  });
});
