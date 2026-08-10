# Pulse — Project Structure

Feature-first architecture. Dependencies flow inward:

```
features/ ─┐
components/─┼─► lib/ · server/ · actions/ · types/ · hooks/
app/ ───────┘
server/ never imports UI. features/ never imports other features directly.
```

## Top-level layout

```
.
├── app/                        # Next.js App Router (routes = URLs)
│   ├── (auth)/                 # login, register, forgot-password, reset,
│   │                           # email verification, MFA challenge
│   ├── (main)/                 # authenticated app shell (sidebar nav)
│   │   ├── home/               # "For you" / Following feeds
│   │   ├── explore/            # trending + search entry
│   │   ├── notifications/
│   │   ├── messages/
│   │   ├── bookmarks/
│   │   ├── lists/
│   │   ├── communities/
│   │   ├── search/
│   │   ├── profile/[username]/
│   │   ├── post/[id]/          # detail + replies thread
│   │   ├── settings/           # account, profile, privacy, notifications,
│   │   │                       # sessions/devices, security, verification, premium
│   │   └── admin/              # dashboard, users, moderation, reports,
│   │                           # verification, subscriptions, feature flags, audit
│   ├── api/                    # REST route handlers (see API section)
│   ├── layout.tsx              # root layout (fonts, theme, providers)
│   ├── globals.css             # design tokens + base styles
│   ├── sitemap.ts / robots.ts  # SEO
│   └── error.tsx / loading.tsx # global error boundaries
│
├── components/
│   ├── ui/                     # shadcn/ui primitives (button, dialog, ...)
│   ├── layout/                 # AppShell, SidebarNav, MobileNav, Header
│   ├── post/                   # PostCard, PostComposer, MediaGallery,
│   │                           # PollView, QuoteCard, EngagementBar, ...
│   ├── feed/                   # FeedView, InfiniteScroll, FeedSkeleton, EmptyState
│   ├── profile/                # ProfileHeader, BannerEditor, StatsRow, ...
│   ├── auth/                   # AuthForm, OAuthButtons, MfaChallenge, ...
│   ├── notifications/
│   ├── messages/
│   ├── communities/
│   ├── lists/
│   ├── admin/
│   ├── analytics/              # charts (views/impressions/engagement)
│   └── common/                 # Avatar, VerifiedBadge, ErrorBoundary,
│                               # Skeleton, MediaLightbox, ...
│
├── features/                   # feature modules: api hooks + client state
│   ├── posts/  timeline/  search/  notifications/  messages/
│   ├── communities/  lists/  profiles/  auth/  analytics/
│   ├── admin/  moderation/  premium/
│   └── (each: api.ts, hooks.ts, store.ts, components.tsx, types.ts)
│
├── hooks/                      # shared react hooks (useInfiniteFeed, usePresence,
│                               # useOnClickOutside, useDebounce, ...)
│
├── actions/                    # "use server" mutations, one file per feature
│   ├── auth.ts  posts.ts  profile.ts  follow.ts  engagement.ts
│   ├── notifications.ts  messages.ts  search.ts  lists.ts
│   ├── communities.ts  moderation.ts  verification.ts  premium.ts  admin.ts
│
├── server/
│   ├── db/                     # prisma client singleton, extensions
│   ├── auth/                   # Better Auth config, session helpers
│   ├── services/               # business logic (posts, feeds, ranking, trends,
│   │                           # notifications, messages, moderation, analytics)
│   ├── schemas/                # Zod schemas shared by actions + REST
│   ├── realtime/               # socket server setup + emit helpers
│   ├── queue/                  # BullMQ clients + job definitions
│   └── cache/                  # redis client, cache helpers, single-flight
│
├── workers/                    # BullMQ workers (tsx entry points)
│   ├── media.ts  notifications.ts  emails.ts
│   ├── trends.ts  analytics.ts  scheduler.ts  realtime.ts
│   └── worker-common.ts        # shared connection/bootstrapping
│
├── lib/
│   ├── utils.ts                # cn(), formatters, cursor helpers
│   ├── api/                    # envelope, errors, pagination, rate-limit guard
│   ├── rate-limit/             # redis sliding-window limiter
│   ├── s3/                     # presign, keys, cleanup
│   ├── redis.ts  queue.ts
│   ├── search/                 # tsvector query builders
│   ├── trends/                 # ranking + time decay
│   └── validation.ts           # sanitization, content safety checks
│
├── emails/                     # transactional email (React Email templates)
│   ├── templates/  (verify, reset, notification, digest)
│   └── send.ts
│
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts
│
├── types/                      # shared TS types (server/client)
│   ├── index.ts  api.ts  cursor.ts  notifications.ts  messages.ts ...
│
├── middleware.ts               # auth guard, CSP headers, bot detection, rate limit
│
├── tests/
│   ├── unit/                   # vitest
│   ├── integration/            # vitest + testcontainers
│   ├── e2e/                    # playwright
│   ├── setup/
│   └── factories/              # fixtures (user, post, feed)
│
├── public/                     # static assets
├── scripts/                    # dev/ops helpers
├── docs/                       # architecture, db, deployment, testing docs
├── docker/                     # Dockerfile, nginx, prod compose (Step 16)
└── .github/workflows/          # CI/CD (Step 17)
```

## REST API surface (`app/api/**`)

Implemented under `/api/v1` (see `lib/api/` for the envelope, error, pagination,
validation, guard, and rate-limit helpers):

```
/api/auth/*           → delegated to Better Auth (login, register, oauth, mfa, sessions)
/api/v1/health        GET  liveness/readiness (DB ping)
/api/v1/users/[username]                    GET profile
/api/v1/users/[username]/followers · following  GET (paginated)
/api/v1/feeds         GET  ?tab=following|recommended|trending|latest&cursor=...
/api/v1/posts         GET/POST (create), /[id] GET, PATCH, DELETE
/api/v1/posts/[id]/likes · reposts · bookmarks · replies · quote
/api/v1/search        GET ?q=&type=users|posts|hashtags|media&cursor=
/api/v1/trends        GET
/api/v1/messages      GET/POST conversations, /[id]/messages
/api/v1/communities   GET/POST, /[slug] members/rules/pins
/api/v1/lists         GET/POST, /[id]/members
/api/v1/notifications GET
/api/v1/analytics     GET /me (user) | /admin/* (admin)
/api/v1/admin/*       users, moderation, reports, verification, premium, flags, audit
/api/v1/upload        GET presigned-url (media)
/webhooks/stripe      POST Stripe events (idempotent)
```

All reads return the cursor envelope `{ data, meta: { nextCursor, hasMore, count } }`;
all mutations are rate-limited and validated with shared Zod schemas.
