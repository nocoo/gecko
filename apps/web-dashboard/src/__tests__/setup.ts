/**
 * Bun test preload — runs before each test file.
 *
 * Mocks modules that cannot run in the test env:
 * - cloudflare:workers: provides virtual Worker env binding stub
 * - server-only: throws at import time in Next.js, needs to be a no-op in tests
 * - @nocoo/next-ai/server: depends on server-only
 * - ai: top-level generateText controlled per-test via __testOverrides
 */

import { afterEach, beforeEach, expect, mock } from "bun:test";

import { env as workerEnvStub } from "./cloudflare-workers-stub";

mock.module("cloudflare:workers", () => ({
  env: workerEnvStub,
}));

const { setTestEnv } = await import("@/lib/runtime-env");
const { installHumanTestEnv } = await import("./test-env");

let unexpectedRequests = 0;
function installBlockedFetch(): void {
  unexpectedRequests = 0;
  globalThis.fetch = (async () => {
    unexpectedRequests += 1;
    throw new Error("Unit tests must mock fetch; outbound network is disabled");
  }) as typeof fetch;
}
installBlockedFetch();
beforeEach(() => {
  installBlockedFetch();
  installHumanTestEnv();
});

afterEach(() => {
  setTestEnv(undefined);
  const count = unexpectedRequests;
  unexpectedRequests = 0;
  expect(count, "Unmocked outbound fetch calls").toBe(0);
});

mock.module("server-only", () => ({}));

export const __testOverrides: {
  resolveAiConfig?: ((input: Record<string, unknown>) => unknown) | null;
  generateText?: ((opts: Record<string, unknown>) => Promise<unknown>) | null;
} = {};

const defaultResolveAiConfig = (input: Record<string, unknown>) => ({
  provider: input.provider,
  baseURL: input.baseURL ?? "https://api.example.com",
  apiKey: input.apiKey,
  model: input.model ?? "test-model",
  sdkType: input.sdkType ?? "anthropic",
});

mock.module("@nocoo/next-ai/server", () => ({
  resolveAiConfig: (input: Record<string, unknown>) => {
    const fn = __testOverrides.resolveAiConfig ?? defaultResolveAiConfig;
    return fn(input);
  },
  createAiModel: () => "mock-model",
}));

mock.module("ai", () => ({
  generateText: (opts: Record<string, unknown>) => {
    if (__testOverrides.generateText) {
      return __testOverrides.generateText(opts);
    }
    return Promise.reject(new Error("generateText not mocked"));
  },
}));
