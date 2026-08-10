# Pulse

An original social networking platform — feeds, posts, rich media, messaging,
communities, trends, moderation, verification, and premium subscriptions.

**Stack:** Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS v4 ·
shadcn/ui · Prisma · PostgreSQL · Redis · BullMQ · Socket.io · AWS S3 ·
Better Auth · Stripe · Vitest · Playwright

## Getting started (development)

```bash
# 1. Start local Postgres + Redis
docker compose up -d

# 2. Configure environment
cp .env.example .env          # fill in secrets

# 3. Install + migrate + seed
npm install
npm run db:migrate
npm run db:seed

# 4. Run the app (plus workers in separate terminals as needed)
npm run dev
```

## Scripts

| Command              | Purpose                                  |
| -------------------- | ---------------------------------------- |
| `npm run dev`        | Next.js dev server                       |
| `npm run build`      | Production build                         |
| `npm run lint` / `typecheck` | Static checks                    |
| `npm test`           | Vitest unit/integration                  |
| `npm run test:e2e`   | Playwright E2E                           |
| `npm run db:migrate` | Prisma migrate dev                       |
| `npm run db:seed`    | Seed demo data                           |
| `npm run worker:*`   | Run a BullMQ worker                      |

## Documentation

- `docs/architecture.md` — system architecture & decisions
- `docs/project-structure.md` — folder layout & REST surface
- `docs/database.md` — schema design notes
- `docs/deployment.md` — deployment guide (Step 18)
- `docs/testing.md` — testing strategy (Step 15)

## Status

Built incrementally:

- [x] Step 1 — Architecture, folder structure, Prisma schema, foundation
- [x] Step 2 — Authentication
- [x] Step 3 — API architecture
- [x] Step 4 — UI component library + design system
- [x] Step 5 — Core layouts
- [x] Step 6 — Timeline implementation
- [x] Step 7 — Post creation
- [x] Step 8 — User profiles
- [x] Step 9 — Notifications
- [x] Step 10 — Messaging
- [x] Step 11 — Search, lists, communities, trends
- [x] Step 12 — Moderation + admin dashboard
- [x] Step 13 — Verification + premium
- [x] Step 14 — Analytics
- [x] Step 15 — Testing
- [x] Step 16 — Docker
- [x] Step 17 — CI/CD
- [x] Step 18 — Deployment guide
