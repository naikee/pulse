# Pulse — System Architecture

Pulse is an original social networking platform inspired by modern micro-blogging
products. It is designed from the ground up as a **modular monolith** deployed as a
Next.js 15 application, with a small number of long-running worker processes and a
realtime gateway. This document is the source of truth for how the system fits
together and why.

---

## 1. Goals & Non-Goals

**Goals**

- Production-quality: secure by default, observable, tested, deployable to both
  Vercel (serverless) and Docker (containerized) without code changes.
- Feature-parity with modern social platforms: feeds, posts with rich media,
  engagement, search, notifications, DMs, communities, lists, trends, moderation,
  verification, premium subscriptions, analytics.
- Predictable performance: cursor pagination, denormalized counters, Redis caching,
  queue-backed async work, and realtime where users expect it.

**Non-goals**

- Fully decentralized federation (ActivityPub, etc.).
- Multi-region active-active data at launch (documented as a roadmap item).

---

## 2. High-Level Architecture

```
                        ┌─────────────────────────────────────────────┐
                        │                   Browser                    │
                        │  React 19 RSC + TanStack Query + Socket.io   │
                        └──────────────────┬──────────────────────────┘
                                           │ HTTPS / WSS
                        ┌──────────────────▼──────────────────────────┐
                        │              Next.js 15 App                  │
                        │  ┌────────────┐ ┌────────────┐ ┌──────────┐ │
                        │  │ RSC / PPR  │ │ Server     │ │ REST API │ │
                        │  │  reads     │ │ Actions    │ │  /api/*  │ │
                        │  └────────────┘ └────────────┘ └──────────┘ │
                        │  ┌────────────────────────────────────────┐ │
                        │  │        Socket.io server (realtime)     │ │
                        │  └────────────────────────────────────────┘ │
                        └───────┬──────────────┬──────────────┬───────┘
                                │              │              │
                      ┌─────────▼──────┐ ┌─────▼──────┐ ┌─────▼────────┐
                      │  PostgreSQL    │ │   Redis    │ │   AWS S3     │
                      │  (Prisma ORM)  │ │ cache/queues│ │ media files  │
                      └─────────┬──────┘ └─────┬──────┘ └──────────────┘
                                │              │
                     ┌──────────▼──────────────▼──────────┐
                     │       BullMQ Worker processes       │
                     │  media · notifications · emails ·   │
                     │  trends · analytics · scheduler     │
                     └─────────────────────────────────────┘
```

### Runtime topology

| Component               | Process            | Notes                                                       |
| ----------------------- | ------------------ | ----------------------------------------------------------- |
| Next.js web app         | `next start` / Vercel | RSC reads, Server Actions (writes), REST `/api/*` handlers |
| Socket.io server        | bundled into Next (dev) / standalone (prod) | Realtime fan-out + presence                         |
| BullMQ workers          | `workers/*.ts` (tsx) | Long-running Node processes, Docker-managed in prod         |
| PostgreSQL              | Managed / Docker   | Primary store                                                |
| Redis                   | Managed / Docker   | Cache, rate limits, BullMQ brokers, presence, trends        |
| AWS S3                  | Managed            | Media objects + presigned uploads                            |

---

## 3. Technology Decisions

| Concern              | Choice              | Rationale                                                                 |
| -------------------- | ------------------- | ------------------------------------------------------------------------- |
| Framework            | Next.js 15 (App Router) | RSC + Server Actions + Route Handlers in one deployment unit       |
| UI                   | React 19 + Tailwind v4 + shadcn/ui | Design tokens via CSS variables; WCAG AA baseline         |
| Client data          | TanStack Query      | Server-state cache, optimistic updates, infinite queries                   |
| Forms                | React Hook Form + Zod | Schema-first validation shared with API layer                          |
| Motion               | Framer Motion       | Declarative, respects `prefers-reduced-motion`                             |
| ORM                  | Prisma 6            | Type-safe queries, migrations, generated client                            |
| DB                   | PostgreSQL 16       | Full-text search, JSON, constraints, GIN indexes                           |
| Cache/queue broker   | Redis 7 (ioredis)   | Single dependency for cache + BullMQ + presence                            |
| Queues               | BullMQ              | Durable jobs, retries, delayed jobs (scheduling)                           |
| Realtime             | Socket.io           | Rooms per user, presence, typing indicators, notifications                 |
| Auth                 | Better Auth         | Email + OAuth + MFA + sessions + device management out of the box          |
| Media                | AWS S3 + presigned URLs | Direct browser upload, no proxy through app servers                  |
| Payments             | Stripe              | Subscriptions, webhooks, idempotent event log                              |
| Testing              | Vitest + Testing Library + Playwright | Unit/integration at unit-speed, E2E in CI                  |
| Email                | Resend              | Transactional email (verification, reset, notifications)                   |

---

## 4. Data Layer

### 4.1 Primary store — PostgreSQL via Prisma

The schema (`prisma/schema.prisma`) is normalized. Hot-read paths are optimized with:

- **Denormalized counters** on `Post` (`likeCount`, `repostCount`, …) and `Profile`
  (`followersCount`, …) updated transactionally alongside the mutating write.
- **Cursor pagination**: every feed/list query is backed by a composite index on
  `(parentId, createdAt DESC)` and returns a `cursor` + `hasMore` envelope.
- **Full-text search**: a generated `tsvector` column + GIN index on `Post.content`
  (added via a hand-written migration — Prisma has no `@@fulltext` for Postgres).
- **Soft deletes** on `Post` (`deletedAt`) so moderation/unpublish never breaks
  existing replies, bookmarks, or share links.

### 4.2 Caching — Redis

Cache layers (keys namespaced `pulse:`):

| Cache                    | Key                                      | TTL    | Invalidation                       |
| ------------------------ | ---------------------------------------- | ------ | ---------------------------------- |
| Auth sessions (Better Auth) | managed by Better Auth                | –      | on revoke                          |
| Feed pages               | `feed:{type}:{userId}:{cursor}`          | 30–60s | queue `invalidate.user:{id}`       |
| Trending snapshot        | `trends:{country}:{bucket}`              | 15min  | trends worker rebuild              |
| Search suggestions       | `search:suggest:{q}`                     | 1h     | –                                  |
| Rate-limit counters      | `ratelimit:{scope}:{key}`                | window| –                                  |
| Presence (online users)  | `presence:user:{id}`                     | 90s    | heartbeat                          |
| Idempotency              | `idem:{action}:{hash}`                   | 24h    | –                                  |

Cache-aside with a **single-flight** guard (Redis SET NX lock) so concurrent
cache misses do not stampede the database.

### 4.3 Queues — BullMQ

| Queue            | Jobs                                      | Consumed by             |
| ---------------- | ----------------------------------------- | ----------------------- |
| `media`          | compress, transcode, thumbnail, blurhash  | workers/media.ts        |
| `notifications`  | create + fan-out notification             | workers/notifications.ts|
| `emails`         | verification, reset, digest, notification | workers/emails.ts       |
| `trends`         | recompute trending topics/users           | workers/trends.ts       |
| `analytics`      | rollup DailyStat/DailyPostStat            | workers/analytics.ts    |
| `scheduler`      | publish scheduled posts, close polls      | workers/scheduler.ts    |
| `realtime`       | socket fan-out (if sockets are down)      | workers/realtime.ts     |

Workers are long-running Node processes started with `tsx` in development and as
separate containers in production. Job idempotency is guaranteed by job IDs
derived from payload hashes (`idem:` keys above).

---

## 5. API Surface

Two complementary paths, both validated with the **same Zod schemas** (defined in
`server/schemas/` and re-exported for the client).

### 5.1 Server Actions (mutations)

Used for form-driven writes: create post, like, follow, edit profile, etc.
- `"use server"` functions in `actions/<feature>.ts`.
- Authenticated via Better Auth session; authorized via `requireUser()` /
  `requireRole()` helpers.
- Return a discriminated union `{ ok: true, data } | { ok: false, error: { code, message, fieldErrors? } }`.
- Always rate-limited (Redis sliding window) and CSRF-protected (Better Auth origin
  checks + SameSite cookies).

### 5.2 REST Route Handlers (`app/api/**`)

Used for reads and third-party-style access: feeds, search, admin queries.
- `GET/POST/PUT/DELETE` per resource, cursor pagination envelope:

```json
{
  "data": [],
  "meta": { "nextCursor": "cjs_...", "hasMore": true, "count": 20 }
}
```

- Standard error shape:

```json
{ "error": { "code": "RATE_LIMITED", "message": "...", "details": {} } }
```

- `lib/api/errors.ts` maps exceptions → HTTP status codes (Zod → 422, auth → 401,
  RBAC → 403, not found → 404, rate limit → 429).
- Rate limiting is enforced per-route via `assertRateLimit()` (`lib/api/rate-limit.ts`)
  with per-IP and per-user buckets over Redis (memory fallback in dev). It lives in
  Route Handlers rather than middleware because the Redis client requires the Node
  runtime; the middleware handles auth + headers only.
- Route Handlers are wrapped with `withApi()` and parse input via shared Zod schemas
  (`server/schemas/`) — `parseParams` for route params, `parseQuery` for search
  params, `parseJson` for bodies. Cursor pagination is centralized in
  `lib/api/pagination.ts` (base64 ISO cursors, `buildPageInfo`, `normalizeLimit`).

---

## 6. Realtime Architecture

- **Socket.io server** is mounted on the Next.js custom server in production
  (`server.ts`) and on the dev server; the client connects to
  `NEXT_PUBLIC_SOCKET_URL` with an auth token.
- Every user joins room `user:{id}` (authenticated via JWT/session handshake).
- Server Actions and REST writes emit events through the **socket service**
  (`server/realtime/emit.ts`): `post:new`, `notification:new`, `message:new`,
  `typing`, `presence:update`, etc.
- If the socket layer is unavailable (serverless replica without socket),
  events are enqueued to the `realtime` BullMQ queue; workers fan out via the
  gateway, and clients also poll deltas as a fallback.
- **Presence**: heartbeats written to Redis with TTL; online status is a Redis read.

---

## 7. Media Pipeline

1. Client requests presigned S3 POST/upload URL (`lib/s3/presign.ts`), sized to
   the file's declared type.
2. Browser uploads directly to S3 (bucket CORS configured accordingly).
3. A `media` queue job verifies the object, runs `sharp` compression,
   generates thumbnails + blurhash placeholder, and for video triggers
   transcoding (HLS) with status polling.
4. On success the media row is linked to the post/message. Rows whose parent never
   materializes are swept by a TTL cleanup job.

Supported: images (jpg/png/webp/avif/gif → webp/avif), video (mp4/webm →
hls + poster), GIF (animated, converted to mp4 loop + poster).

---

## 8. Security

| Threat            | Mitigation                                                              |
| ----------------- | ----------------------------------------------------------------------- |
| CSRF              | SameSite=Lax cookies + origin/referer checks (Better Auth)              |
| XSS               | React escaping + `sanitize-html` for rendered post/message HTML         |
| SQL injection     | Prisma parameterized queries only; raw SQL only in migrations           |
| Media abuse       | File-type sniffing, size caps, presigned URLs with key patterns         |
| Brute force       | Per-IP + per-account rate limits on auth endpoints                      |
| Bot traffic       | Middleware fingerprinting + challenge on suspicious patterns            |
| Session theft     | Secure/HttpOnly cookies, rotation on privilege change, device list UI   |
| SSRF/upload       | S3 only, no arbitrary URLs; signed URLs short-lived                     |
| RBAC              | `requireRole("ADMIN")` guards on actions/API; role stored on session    |
| CSP               | Strict CSP header via middleware (self + configured S3/media host)      |

---

## 9. Performance Strategy

- **RSC by default**: list shells are server components; only interactive islands
  (composer, engagement buttons) are client components.
- **Partial Prerendering**: static shell for timeline routes; dynamic content
  streamed via Suspense.
- **Virtualized feeds**: `@tanstack/react-virtual` for long lists; windowing with
  `content-visibility` CSS as a progressive fallback.
- **Optimistic UI**: TanStack Query mutations roll back on error.
- **Infinite scroll**: cursor-based `useInfiniteQuery` with IntersectionObserver
  sentinel.
- **Image optimization**: Next `Image` + AVIF/WebP, blurhash placeholders.
- **Route caching**: `unstable_cache`/`cacheComponents` for expensive RSC reads
  with tag-based revalidation on writes.

---

## 10. Folder Structure (Feature-First)

See `docs/project-structure.md` for the annotated tree. Highlights:

```
app/           routes, route handlers, root layouts
components/    ui/ (shadcn) + feature component libraries
features/      per-feature modules (state, api hooks, client logic)
actions/       server actions (one file per feature)
server/        db client, auth config, services, schemas, realtime, queue
workers/       BullMQ workers
lib/           platform utilities (redis, s3, rate-limit, api envelope)
emails/        transactional email templates
prisma/        schema, migrations, seed
tests/         unit, integration, e2e
```

Dependency rule: `features/` and `components/` may import from `lib/`, `server/`,
`actions/`, and `types/`; `server/` never imports UI. All cross-feature access goes
through `server/services/*`.

---

## 11. Testing Strategy

| Layer           | Tool              | Scope                                             |
| --------------- | ----------------- | ------------------------------------------------- |
| Unit            | Vitest            | utils, validators, ranking algorithm, services    |
| Integration     | Vitest + testcontainers | services against Postgres/Redis (schema applied) |
| Component       | Vitest + Testing Library | UI behavior, forms, optimistic updates      |
| E2E             | Playwright        | auth, posting, feed, messaging (isolated DB)      |
| CI              | GitHub Actions    | lint → typecheck → unit → integration → build → e2e |

See `docs/testing.md` (Step 15) for the full matrix and fixtures strategy.

---

## 12. Observability

- Structured JSON logs (`pino`) from app + workers with request IDs.
- Sentry for errors (optional `SENTRY_DSN`).
- Custom metrics: queue depth, feed latency p95, socket connections — exposed on
  a `/api/internal/metrics` route guarded by a service token.

---

## 13. Deployment

Two supported targets with one codebase (see Step 18 guide):

1. **Vercel** — web app; workers run on a small always-on VM (Docker) or a
   managed queue host; Postgres/Redis/S3 managed.
2. **Docker** — full-stack containers (`docker-compose.prod.yml`): web, workers,
   socket gateway, nginx TLS termination.

CI/CD via GitHub Actions (Step 17): lint/typecheck/tests/build, then deploy.

---

## 14. Scaling Roadmap

- Read replicas + query splitting when P95 query time degrades.
- Partition trending/analytics into a separate Postgres/ClickHouse when > 10M rows.
- Multi-region Redis replication for presence/feeds.
- Federation-ready boundary on the post model if desired later.
