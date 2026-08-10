import { db } from "@/server/db/prisma";
import type { Prisma, SensitiveType } from "@prisma/client";
import type { ModerationUser, PaginatedResult } from "@/types";
import { encodeCursor, Conflict, Forbidden, NotFound, requireValidCursor } from "@/lib/api";

type TargetType = "POST" | "USER" | "PROFILE" | "COMMUNITY" | "MESSAGE";
type Reason =
  | "SPAM" | "HARASSMENT" | "HATE_SPEECH" | "NUDITY" | "VIOLENCE"
  | "ILLEGAL" | "COPYRIGHT" | "MISINFORMATION" | "SELF_HARM" | "OTHER";

async function resolveUserByUsername(username: string): Promise<{ id: string }> {
  const profile = await db.profile.findUnique({
    where: { username: username.toLowerCase() },
    select: { userId: true },
  });
  if (!profile) throw NotFound("User not found");
  return { id: profile.userId };
}

// ─── Block ───────────────────────────────────────────────────────────────────

export async function blockUser(actorId: string, username: string): Promise<void> {
  const target = await resolveUserByUsername(username);
  if (target.id === actorId) throw Forbidden("You cannot block yourself");

  const existing = await db.block.findUnique({
    where: { blockerId_blockedId: { blockerId: actorId, blockedId: target.id } },
  });
  if (existing) return;

  await db.$transaction([
    db.block.create({ data: { blockerId: actorId, blockedId: target.id } }),
    // Unfollow in both directions when blocking
    db.follow.deleteMany({
      where: {
        OR: [
          { followerId: actorId, followingId: target.id },
          { followerId: target.id, followingId: actorId },
        ],
      },
    }),
  ]);
}

export async function unblockUser(actorId: string, username: string): Promise<void> {
  const target = await resolveUserByUsername(username);
  await db.block.deleteMany({
    where: { blockerId: actorId, blockedId: target.id },
  });
}

export async function getBlockedUsers(
  actorId: string,
  cursor?: string,
  limit = 20
): Promise<PaginatedResult<ModerationUser>> {
  const where: Prisma.BlockWhereInput = { blockerId: actorId };
  if (cursor) where.createdAt = { lt: requireValidCursor(cursor) };

  const rows = await db.block.findMany({
    where,
    select: {
      createdAt: true,
      blocked: {
        select: {
          id: true,
          profile: { select: { username: true, displayName: true, avatarUrl: true, isVerified: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: limit + 1,
  });

  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  return {
    items: items
      .filter((r) => r.blocked.profile)
      .map((r) => ({
        userId: r.blocked.id,
        username: r.blocked.profile!.username,
        displayName: r.blocked.profile!.displayName,
        avatarUrl: r.blocked.profile!.avatarUrl,
        isVerified: r.blocked.profile!.isVerified,
        createdAt: r.createdAt.toISOString(),
      })),
    hasMore,
    nextCursor: hasMore && items.length > 0 ? encodeCursor(items[items.length - 1]!.createdAt) : null,
  };
}

// ─── Mute ────────────────────────────────────────────────────────────────────

export async function muteUser(
  actorId: string,
  username: string,
  expiresInDays?: number
): Promise<void> {
  const target = await resolveUserByUsername(username);
  if (target.id === actorId) throw Forbidden("You cannot mute yourself");

  const existing = await db.mute.findUnique({
    where: { muterId_mutedId: { muterId: actorId, mutedId: target.id } },
  });
  if (existing) return;

  const expiresAt = expiresInDays ? new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000) : null;
  await db.mute.create({ data: { muterId: actorId, mutedId: target.id, expiresAt } });
}

export async function unmuteUser(actorId: string, username: string): Promise<void> {
  const target = await resolveUserByUsername(username);
  await db.mute.deleteMany({
    where: { muterId: actorId, mutedId: target.id },
  });
}

export async function getMutedUsers(
  actorId: string,
  cursor?: string,
  limit = 20
): Promise<PaginatedResult<ModerationUser>> {
  const where: Prisma.MuteWhereInput = {
    muterId: actorId,
    OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
  };
  if (cursor) where.createdAt = { lt: requireValidCursor(cursor) };

  const rows = await db.mute.findMany({
    where,
    select: {
      createdAt: true,
      muted: {
        select: {
          id: true,
          profile: { select: { username: true, displayName: true, avatarUrl: true, isVerified: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: limit + 1,
  });

  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  return {
    items: items
      .filter((r) => r.muted.profile)
      .map((r) => ({
        userId: r.muted.id,
        username: r.muted.profile!.username,
        displayName: r.muted.profile!.displayName,
        avatarUrl: r.muted.profile!.avatarUrl,
        isVerified: r.muted.profile!.isVerified,
        createdAt: r.createdAt.toISOString(),
      })),
    hasMore,
    nextCursor: hasMore && items.length > 0 ? encodeCursor(items[items.length - 1]!.createdAt) : null,
  };
}

// ─── Reports ─────────────────────────────────────────────────────────────────

export async function createReport(
  reporterId: string,
  input: { targetType: TargetType; targetId: string; reason: Reason; details?: string }
): Promise<void> {
  const data: Prisma.ReportUncheckedCreateInput = {
    reporterId,
    targetType: input.targetType,
    targetId: input.targetId,
    reason: input.reason,
    details: input.details ?? null,
  };

  switch (input.targetType) {
    case "POST": {
      const post = await db.post.findUnique({ where: { id: input.targetId }, select: { id: true } });
      if (!post) throw NotFound("Post not found");
      data.postId = input.targetId;
      break;
    }
    case "USER":
    case "PROFILE": {
      const user = await db.user.findUnique({ where: { id: input.targetId }, select: { id: true } });
      if (!user) throw NotFound("User not found");
      data.reportedUserId = input.targetId;
      break;
    }
    case "COMMUNITY": {
      const community = await db.community.findUnique({ where: { id: input.targetId }, select: { id: true } });
      if (!community) throw NotFound("Community not found");
      data.communityId = input.targetId;
      break;
    }
    case "MESSAGE": {
      const message = await db.message.findUnique({ where: { id: input.targetId }, select: { id: true } });
      if (!message) throw NotFound("Message not found");
      data.messageId = input.targetId;
      break;
    }
  }

  const duplicate = await db.report.findFirst({
    where: {
      reporterId,
      targetType: input.targetType,
      targetId: input.targetId,
      status: "PENDING",
    },
    select: { id: true },
  });
  if (duplicate) throw Conflict("You already reported this");

  await db.report.create({ data });
}

// ─── Sensitive content ───────────────────────────────────────────────────────

export async function setSensitive(
  postId: string,
  authorId: string,
  sensitiveType: SensitiveType | null
): Promise<{ sensitiveType: SensitiveType | null }> {
  const post = await db.post.findUnique({
    where: { id: postId },
    select: { authorId: true },
  });
  if (!post) throw NotFound("Post not found");
  if (post.authorId !== authorId) throw Forbidden("Only the author can set sensitive labels");

  await db.post.update({ where: { id: postId }, data: { sensitiveType } });
  return { sensitiveType };
}
