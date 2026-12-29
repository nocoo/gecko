# Gecko

Screen-time tracker: native macOS agent (`apps/mac-client/`, macOS 14+, SwiftUI/AppKit, XcodeGen, SwiftLint, SQLite, Keychain) and CF Workers/D1 web dashboard (`apps/web-dashboard/`, React/vinext, CF Access).
Docs: [README](README.md) · [English](docs/README.en.md) · [Docs](docs/README.md) · [CI/CD](docs/15-github-cicd.md) · [Gates & Release](docs/16-quality-gates-and-release.md) · [Retrospective](Retrospective.md)

## Commands & Pitfalls

- Install both graphs (`bun install --frozen-lockfile` + `bun install --cwd apps/web-dashboard --frozen-lockfile`); activate hooks once via `git config core.hooksPath .githooks`.
- Dev: `bun run dev` (`https://gecko.dev.hexly.ai` -> `127.0.0.1:7018`); env templates in `apps/web-dashboard/{.env.example,.dev.vars.example}`.
- Check: `bun run check` (`bun fmt --check --no-script` + `bun lint --no-script --max-warnings=0` + `cf workers types && vinext typegen && bun check --no-script` + `-p tsconfig.tools.json`); auto-fix via `bun run format:write` / `bun run lint:fix`.
- Tests: `bun run test:l1` (L1 `bun test` + LCOV), `bun run test:l2` (L3 `:17018`, `bunfig.l2.toml`), `bun run test:l3` (L4 Playwright `:27018`), `bun run gate:l1-selftest` (hook probe).
- Build & security: `bun run --cwd apps/web-dashboard build` (B1); `bun run --cwd apps/web-dashboard gate:security` (`gitleaks` + `osv-scanner`).
- Native (Xcode + SwiftLint; `DEVELOPER_DIR` if CLT active): `(cd apps/mac-client && swiftlint --strict)` and `xcodebuild test -scheme Gecko`.
- Resolve Swift deps with `-scmProvider system`; keep `:7018` idle before `test:l2`/`test:l3` (vinext dev lock) without killing a user's server.
- Unset `CF_ACCOUNT_ID`, `CF_API_TOKEN`, `CF_D1_DATABASE_ID` for tests; harnesses reject remote fallback and need no `-test` Worker/DB.

## Invariants

- Load prod vinext (`cloudflare.config.ts`) with Node (Bun handles install/build/test); CD ([pipeline.yml](.github/workflows/pipeline.yml)) deploys `gecko`.
- Worker deploy uses `cf` (`GECKO_DEPLOY_STAGE=cron`, reusing `b1-dist`) on `main` after `Z1`; never PATCH prod Worker settings via script API.
- Script API PATCH sets `last_deployed_from=api` and breaks `cf deploy --strict`; keep Dove secrets on Worker `gecko` via `cf` inherit.
- Dashboard `user_id` is verified lowercase CF Access email (Access Allow gates entry); machine APIs use device keys and Backy webhook keys.
- Keep native device keys in Keychain and queue sessions offline; tests use local SQLite, fake providers, and injected prefs—never real data/paid models.
- Use a stable Apple Development signature for TCC-sensitive builds; Xcode test host runs only its test loop (no prod settings, Keychain, or permissions).
- Store injected `UserDefaults` in every setter; resume suspended GCD sources before cancel; put menubar startup in `MenuBarExtra`/`AppDelegate`.
- Wire prod schedulers into bundled route startup (vinext dev instrumentation is skipped in prod); rebuild native SQLite deps after Node upgrades.
- Preserve intentional React effect triggers (e.g. `pathname`); never drop a trigger or apply unsafe exhaustive-deps autofixes.
- Sync versions across root & web `package.json`, `apps/mac-client/project.yml` (`MARKETING_VERSION`), `AboutView.swift`, and `Gecko.xcodeproj`.
- For `/api/live` and monitoring setup, use `system1-live` (`B2` required D1; `worker-entry.ts` short-circuits `GET /api/live` before Vinext).
- Releases/deploys need authorization; check `main` ruleset before `bun run release` and verify SHA CI/Release, `/api/live`, and Cron `0 * * * *`.

## Quality Exceptions

Follows `system1-quality` ([quality-slots.yml](.github/workflows/quality-slots.yml), `quality / Z1: Gate` required on `main`).

- `L2 Runtime` and `P1 Package`: `N/A` (Worker/app); native Release/DMG (`scripts/build-dmg.sh`) is `manual`.
- `planned`: native test/coverage CI (SwiftLint in CI; local floors 26% lines/38% fns), GRDB audit, exhaustive L3 matrix, native E2E, pre-push ref scoping.
- Web `L1 Unit`: Bun 1.5 `bun test` + aggregate LCOV gate (`base-ci` `bun-test` `lcov_gate.ts`, >=90% lines/fns, 0 unimported files across `src/app/api/**/*.ts`, `src/lib/**/*.ts`, `src/services/**/*.ts`, `worker-entry.ts`; `bunfig.toml` mirrors exclusions for views/pages/hooks/scripts/palette/chart-config/prompt-defaults). Bun 1.5 LCOV lacks `BRF/BRH` branch records.
- Lint gaps vs Biome: `bun lint` has no `css/*` rules (e.g. `noDescendingSpecificity`, `noDuplicateProperties` on `src/app/globals.css`), no `performance/noDelete` equivalent, and no `security/noSecrets` (covered by G1 `gitleaks`).
- Hooks (`.githooks/`, zero-dep, 8-min timeout) stay check-only: `pre-commit` runs staged `bun fmt --check --no-script` + `bun lint --no-script --max-warnings=0`, staged `scripts/pre-commit.py` (web + fail-closed native), and `gitleaks git --staged --no-banner --redact`; `pre-push` runs `test:l2` + security.

## Resources & Isolation

| Lane | Endpoint / State | Boundary |
| --- | --- | --- |
| Daily web | `127.0.0.1:7018` (`gecko.dev.hexly.ai`), local Miniflare D1 | Persistent local data; preserve user session, never target prod |
| L3 API (`test:l2`) | `127.0.0.1:17018`, per-run temp persist + `_test_marker` | Local HTTP; do not overlap `:7018` or `:27018` |
| L4 E2E (`test:l3`) | `127.0.0.1:27018`, per-run temp persist + `_test_marker` | Isolated Playwright storage; do not overlap `:7018` or `:17018` |
| Prod | `https://gecko.hexly.ai`, Worker `gecko` (`production`) | Read-only `/api/live` unless release/deploy authorized |
