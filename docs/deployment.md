# Deployment Guide

Pulse can be deployed as a single Docker container (Next.js standalone) backed by
PostgreSQL and Redis. This guide covers production deployment.

## Prerequisites

- Docker 24+ and Docker Compose v2
- A PostgreSQL 15+ database (managed or self-hosted)
- Redis 7+ (managed or self-hosted)
- A domain name with TLS termination (via reverse proxy or cloud load balancer)

## Quick start (Docker)

### 1. Build the image

```bash
docker build -t pulse .
```

The multi-stage Dockerfile produces a minimal runner image with:
- Next.js standalone server (`server.js`)
- Prisma client + migrations
- Static assets and public files

### 2. Create a `.env` file

Copy `.env.example` and fill in production values. **Never bake secrets into
the image.**

Critical variables for production:

```env
NODE_ENV=production
DATABASE_URL=postgresql://user:password@db-host:5432/pulse?schema=public
REDIS_URL=redis://redis-host:6379
BETTER_AUTH_SECRET=<long-random-string>
BETTER_AUTH_URL=https://your-domain.com
NEXT_PUBLIC_APP_URL=https://your-domain.com

# Stripe
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_PRICE_PREMIUM=price_...
STRIPE_PRICE_PREMIUM_PLUS=price_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_...

# Email
RESEND_API_KEY=re_...
EMAIL_FROM=Pulse <noreply@your-domain.com>

# AWS S3
S3_REGION=us-east-1
S3_BUCKET=your-media-bucket
S3_ACCESS_KEY_ID=...
S3_SECRET_ACCESS_KEY=...
S3_PUBLIC_BASE_URL=https://your-media.cdn.com
```

### 3. Run with Docker Compose

For a complete stack (app + Postgres + Redis):

```bash
# Start all services
docker compose -f docker-compose.prod.yml up -d

# View logs
docker compose -f docker-compose.prod.yml logs -f app
```

### 4. Run database migrations

Migrations run automatically on container start via the entrypoint script. To
run manually:

```bash
docker compose -f docker-compose.prod.yml exec app node node_modules/prisma/build/index.js migrate deploy
```

## Production Docker Compose

Save this as `docker-compose.prod.yml`:

```yaml
services:
  app:
    image: pulse
    restart: unless-stopped
    ports:
      - "3000:3000"
    env_file: .env
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy

  postgres:
    image: postgres:15
    restart: unless-stopped
    environment:
      POSTGRES_USER: pulse
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:-changeme}
      POSTGRES_DB: pulse
    volumes:
      - pulse-postgres-data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U pulse -d pulse"]
      interval: 5s
      timeout: 5s
      retries: 10

  redis:
    image: redis:7-alpine
    restart: unless-stopped
    command: redis-server --appendonly yes
    volumes:
      - pulse-redis-data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      timeout: 5s
      retries: 10

volumes:
  pulse-postgres-data:
  pulse-redis-data:
```

## Reverse proxy (nginx / Caddy / Traefik)

Pulse runs on port 3000 and expects TLS termination upstream. Recommended
headers are already set by the Next.js middleware:

| Header | Value |
|--------|-------|
| `X-Frame-Options` | `DENY` |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=()` |

### Nginx example

```nginx
server {
    listen 443 ssl http2;
    server_name your-domain.com;

    ssl_certificate     /etc/letsencrypt/live/your-domain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/your-domain.com/privkey.pem;

    client_max_body_size 10m;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 86400;
    }
}
```

## Workers

Background workers (trends, analytics, notifications, emails) run as separate
processes. In production, start them alongside the app or in their own
containers:

```bash
# Analytics rollup (daily, run via cron or scheduler)
docker compose exec app npm run worker:analytics

# Trends refresh
docker compose exec app npm run worker:trends

# Notifications / emails (BullMQ workers — run continuously)
docker compose exec app npm run worker:notifications &
docker compose exec app npm run worker:emails &
```

For long-running workers, add them as separate Docker Compose services with
`command: npm run worker:notifications` and the same `env_file`.

## Database

### Backups

```bash
# Dump
docker compose exec postgres pg_dump -U pulse pulse > backup.sql

# Restore
cat backup.sql | docker compose exec -T postgres psql -U pulse pulse
```

### Monitoring

Key tables to monitor:

- `DailyStat` — platform-wide daily aggregates (DAU, revenue, posts)
- `DailyPostStat` — per-post daily analytics
- `PostImpression` — raw view events
- `AuditLog` — admin action audit trail

## Health checks

The application doesn't expose a dedicated health endpoint. To verify the
service is running:

```bash
curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/login
# Should return 200
```

## Environment variables reference

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `REDIS_URL` | Yes | Redis connection string |
| `BETTER_AUTH_SECRET` | Yes | Secret for session signing (32+ chars) |
| `BETTER_AUTH_URL` | Yes | Canonical URL for auth callbacks |
| `NEXT_PUBLIC_APP_URL` | Yes | Public URL shown in the browser |
| `NODE_ENV` | Yes | `production` for deployed builds |
| `STRIPE_SECRET_KEY` | For premium | Stripe API key |
| `STRIPE_WEBHOOK_SECRET` | For premium | Stripe webhook signing secret |
| `STRIPE_PRICE_PREMIUM` | For premium | Stripe price ID for Premium tier |
| `STRIPE_PRICE_PREMIUM_PLUS` | For premium | Stripe price ID for Premium+ tier |
| `RESEND_API_KEY` | For email | Resend API key for transactional email |
| `S3_ACCESS_KEY_ID` | For media | AWS S3 access key |
| `S3_SECRET_ACCESS_KEY` | For media | AWS S3 secret key |
| `S3_BUCKET` | For media | S3 bucket name |
| `AUTH_REQUIRE_EMAIL_VERIFICATION` | No | Set `false` for local dev without SMTP |

## Troubleshooting

### "P1001: Can't reach database server"

The database is not yet available. In Docker Compose, the `depends_on` +
`healthcheck` configuration waits for Postgres to be ready. If running outside
Compose, wait for the health check to pass before starting the app.

### "P3009: migrate found failed migrations"

Run `npx prisma migrate reset` (dev only) or inspect the `Migration` table
and mark failed migrations as rolled back.

### Build fails with "prisma generate" errors

Ensure `DATABASE_URL` is set (even to a dummy value) during the Docker build.
The standalone output only needs the generated client, not a live connection.
