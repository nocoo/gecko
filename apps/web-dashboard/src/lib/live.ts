import { APP_VERSION } from "./version";

export const LIVE_TIMEOUT_MS = 2_000;

const COMPONENT = "gecko-dashboard";
const LIVE_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex",
} as const;

export interface LiveEnv {
  DB?: D1Database;
  RESOURCE_ENV?: unknown;
  TEST_RUN_ID?: unknown;
}

// Limits handler wait time against a shared deadline; does not cancel in-flight D1 queries.
export async function withDeadline<T>(promise: Promise<T>, deadline: number): Promise<T> {
  const remaining = deadline - Date.now();
  if (remaining <= 0) throw new Error("live_timeout");
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("live_timeout")), remaining);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

export async function handleLiveRequest(
  env: LiveEnv,
  timeoutMs: number = LIVE_TIMEOUT_MS,
): Promise<Response> {
  const deadline = Date.now() + timeoutMs;
  const checks: { db: "ok" | "error" } = { db: "error" };
  let healthy = true;

  if (!env.DB) {
    healthy = false;
    console.error("live_check_missing_binding", "DB");
  } else {
    try {
      const row = await withDeadline(
        env.DB.prepare("SELECT 1 AS ok").first<{ ok: number }>(),
        deadline,
      );
      if (row?.ok !== 1) throw new Error("unexpected_result");
      checks.db = "ok";
    } catch (err) {
      healthy = false;
      console.error("live_check_db_failed", err instanceof Error ? err.message : String(err));
    }
  }

  const runId =
    env.RESOURCE_ENV === "test" && typeof env.TEST_RUN_ID === "string" ? env.TEST_RUN_ID : "";

  return Response.json(
    {
      status: healthy ? "ok" : "down",
      version: APP_VERSION,
      checks,
      component: COMPONENT,
      timestamp: new Date().toISOString(),
      storage: "d1",
      database: { connected: healthy },
      ...(runId ? { runId } : {}),
    },
    {
      status: healthy ? 200 : 503,
      headers: LIVE_HEADERS,
    },
  );
}
