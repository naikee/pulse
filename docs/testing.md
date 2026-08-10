# Testing Strategy

## Overview

Tests are split into three layers, mirroring the classic test pyramid:

```
        ┌────────────┐
        │   E2E      │  Playwright — full browser flows
        ├────────────┤
        │ Integration│  Vitest — feature functions against real Postgres
        ├────────────┤
        │    Unit    │  Vitest — pure functions, schemas, utilities
        └────────────┘
```

| Layer | Runner | DB required | Typical runtime |
|-------|--------|-------------|-----------------|
| Unit | Vitest (node env) | No | < 5 s |
| Integration | Vitest (node env) | Yes (localhost:5432) | < 15 s |
| E2E | Playwright (chromium) | Yes + running app | < 60 s |

## Running tests

```bash
# Unit + integration (requires running Postgres from docker-compose)
npm test

# E2E (requires Postgres + `npm run dev` already running)
npm run test:e2e
```

`playwright.config.ts` starts `npm run dev` automatically via its `webServer` block
when no dev server is listening on port 3000.

## What each layer covers

### Unit tests (`tests/unit/`)

Pure logic with no database or network calls:

- **lib/utils** — `cn`, `formatCount`, `formatDate`, `formatRelativeTime`
- **lib/api/errors** — `ApiError` constructors, `toApiError` normalization, `apiError` envelope
- **lib/api/pagination** — cursor encode/decode round-trip, `normalizeLimit` bounds, `buildPageInfo` slicing
- **lib/api/validate** — `parseQuery`, `parseParams`, `parseJson` success + error cases
- **server/schemas** — Zod schema validation for auth params, post creation, premium tiers, analytics query, reports, verification

### Integration tests (`tests/integration/`)

Feature functions tested against a real Postgres database. Each test file
creates its own isolated test users (prefixed with a unique stem) and cleans
them up in `afterAll` to avoid cross-run interference.

| File | What it covers |
|------|----------------|
| `posts.test.ts` | Hashtag counter correctness: create increments new hashtags to 1; edit keeps / adds / removes hashtags without double-counting or negative counts. Edit permission: rejects non-author, expired window, zero-window, maxLength. |
| `premium.test.ts` | Subscribe / cancel state transitions, badge grant, limit escalation, Conflict on double-subscribe. |
| `verification.test.ts` | Request creates PENDING row, Conflict on duplicate pending request, state reflects request status. |
| `analytics.test.ts` | Impression tracking: viewer increments viewCount, author's own view skipped, same-IP rapid repeat de-duped. Profile analytics totals, series length, and topPosts shape. |

### E2E tests (`tests/e2e/`)

Full browser flows using Playwright:

- **auth.spec.ts** — Register a new user, compose a post, verify it appears in the feed, log out.

## CI

The GitHub Actions workflow (`.github/workflows/ci.yml`) runs automatically on
pushes and pull requests to `main`:

1. **quality** — lint → typecheck → unit + integration tests → production build
2. **e2e** — install chromium, run Playwright tests (runs only after `quality` passes)

Service containers (Postgres 15, Redis 7) are started automatically by the
workflow and match the local `docker-compose.yml` configuration.

## Conventions

- **Isolation**: every integration test cleans up after itself using
  `tests/factories/users.ts` helpers (`createTestUser`, `cleanupUsers`).
- **No mocks in integration tests**: real Postgres is the source of truth for
  feature logic correctness.
- **E2E runs last**: the `e2e` job requires `quality` to pass first, preventing
  slow browser tests from masking quick failures.
- **Flaky test policy**: E2E tests use `retries: 1` to tolerate intermittent UI
  timing issues; unit and integration tests have zero retries by design.
