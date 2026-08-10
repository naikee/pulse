# Pulse — Database Design

Full schema: `prisma/schema.prisma` (source of truth). Postgres 16.

## Conventions

- IDs: `cuid()` strings (URL-safe, sortable-ish, no enumeration).
- Timestamps: `createdAt`/`updatedAt` on all aggregates.
- Counters: engagement counts are denormalized `Int @default(0)` and are updated
  **inside the same transaction** as the write that mutates them, so they never
  drift. A reconciliation job (`workers/analytics.ts`) audits them nightly.
- Soft delete: `Post.deletedAt` for content; reports/audit trails are never purged.
- Polymorphism: `Report` keeps `targetType` + `targetId` for generic lookup and
  typed nullable FKs for referential integrity.
- Cascades: owned content cascades on user delete; references to content
  (`replyTo`, `quoteOf`, report targets) use `SetNull` so history survives.

## ERD (groups)

### Auth (Better Auth)
`User` — auth + RBAC (`role`, `banned`).
`Session` — per-device sessions (device management: list + revoke).
`Account` — OAuth/email credentials (password hash stored here).
`Verification` — email verification + password reset tokens.
`TwoFactor` — TOTP secret + backup codes (MFA).
`Authenticator` — passkeys (WebAuthn, optional).

### Identity & Social Graph
`Profile` (1:1) — username, display name, bio, website, location, birthday,
avatar, banner, `isVerified`, `isProtected`, follower/ing counters.
`Follow` — unique (follower, following).
`Block` — unique (blocker, blocked) — hard filter in queries.
`Mute` — unique (muter, muted), optional `expiresAt`.

### Content
`Post` — content, type (TEXT/IMAGE/VIDEO/GIF/POLL), visibility, reply privacy,
reply/quote self-relations, thread marker, drafts/scheduling, pinning, community
scope, denormalized counters, soft delete, edit timestamp.
`PostEdit` — immutable content snapshots for the edit-history UI.
`Media` — S3-backed; attachable to a post or a message; thumbnails + blurhash.
`PostPoll` / `PollOption` / `PollVote` — polls with end time + per-user votes.
`Hashtag` / `PostHashtag` — hashtag registry + join (unique per post/hashtag).

### Engagement
`Like`, `Repost`, `Bookmark` — unique (user, post), indexed for "who liked this"
and "what I liked" (the two hot directions).

### Lists / Communities
`List` / `ListMember` — public/private user lists.
`Community` / `CommunityMember` (roles) / `CommunityRule` / `CommunityPin` —
public/private/hidden communities with moderation roles.

### Messaging
`Conversation` (DIRECT/GROUP) → `ConversationMember` (lastReadAt for unread
counts + read receipts, muted) → `Message` (text/media, reply-to, soft delete).

### Notifications
`Notification` — recipient + optional actor + typed target refs
(post/reply/community/conversation), `readAt`.

### Moderation
`Report` — polymorphic targets, status workflow (PENDING → REVIEWING →
ACTIONED/DISMISSED), optional typed FKs.
`ModerationAction` — immutable audit of admin actions (warn/mute/suspend/…).

### Verification & Premium
`VerificationRequest` — application workflow with admin review.
`PremiumSubscription` — Stripe subscription mirror (tier, status, periods).
`PaymentEvent` — idempotent webhook log (unique `stripeEventId`).

### Analytics
`ProfileView`, `PostImpression` — raw events (TTL-purged).
`DailyStat` — platform rollup (DAU, new users, revenue, …).
`DailyPostStat` — per-post daily rollup (unique date+post).

### System
`AuditLog` — admin actions + sensitive operations.
`SearchHistory` — per-user recent searches.
`TrendingTopic` — trend snapshots per country/bucket.
`FeatureFlag` — runtime feature flags toggled from the admin dashboard.

## Full-text search (raw migration)

`Postgres` has no `@@fulltext` in Prisma, so a generated column + GIN index is
added in `migrations/<init>/migration.sql`:

```sql
ALTER TABLE "Post" ADD COLUMN "searchVector" tsvector GENERATED ALWAYS AS (
  to_tsvector('english', coalesce("content", ''))
) STORED;
CREATE INDEX "Post_searchVector_idx" ON "Post" USING GIN ("searchVector");
```

Queries rank with `ts_rank` and highlight matches (`ts_headline`). The same
pattern is applied to `Profile.bio` for user search.

## Cursor pagination

Feeds query `(parentId?, createdAt DESC)` composite indexes. The cursor encodes
`[createdAt, id]` (base64url `{t:ISO,id:cuid}`) so it is stable and index-backed:

```sql
WHERE (createdAt < $cursor.t OR (createdAt = $cursor.t AND id < $cursor.id))
ORDER BY createdAt DESC, id DESC LIMIT $size + 1
```

`hasMore = rows.length > size`; `nextCursor` from the last row.
