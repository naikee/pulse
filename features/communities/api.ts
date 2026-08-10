import { db } from "@/server/db/prisma";
import type { Prisma, CommunityMemberRole } from "@prisma/client";
import type {
  CommunityDetail,
  CommunityMemberWithProfile,
  CommunityPin,
  CommunitySummary,
  FeedPost,
  PaginatedResult,
} from "@/types";
import { encodeCursor, Forbidden, NotFound, requireValidCursor, Conflict } from "@/lib/api";
import { feedPostSelect, toFeedPost } from "@/features/posts/select";
import { withInteractionState } from "@/features/engagement/api";
import { publicPostWhere } from "@/features/timeline/api";

// ─── Slug ────────────────────────────────────────────────────────────────────

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

async function uniqueSlug(base: string): Promise<string> {
  let slug = base || "community";
  for (let i = 0; i < 10; i++) {
    const exists = await db.community.findUnique({ where: { slug }, select: { id: true } });
    if (!exists) return slug;
    slug = `${base}-${Math.floor(1000 + Math.random() * 9000)}`;
  }
  return `${slug}-${Date.now()}`;
}

// ─── Selects ─────────────────────────────────────────────────────────────────

const COMMUNITY_SELECT = {
  id: true,
  name: true,
  slug: true,
  description: true,
  avatarUrl: true,
  bannerUrl: true,
  visibility: true,
  memberCount: true,
  postCount: true,
  createdAt: true,
  updatedAt: true,
  ownerId: true,
  owner: {
    select: {
      profile: {
        select: { username: true, displayName: true, avatarUrl: true, isVerified: true },
      },
    },
  },
} as const;

type CommunityRow = Prisma.CommunityGetPayload<{ select: typeof COMMUNITY_SELECT }>;

function ownerFrom(row: CommunityRow) {
  return {
    username: row.owner.profile?.username ?? "unknown",
    displayName: row.owner.profile?.displayName ?? "User",
    avatarUrl: row.owner.profile?.avatarUrl ?? null,
    isVerified: row.owner.profile?.isVerified ?? false,
  };
}

function toSummary(row: CommunityRow, viewerId?: string, myMembership?: { role: CommunityMemberRole } | null): CommunitySummary {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    avatarUrl: row.avatarUrl,
    bannerUrl: row.bannerUrl,
    visibility: row.visibility,
    memberCount: row.memberCount,
    postCount: row.postCount,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    owner: ownerFrom(row),
    isOwner: viewerId ? row.ownerId === viewerId : false,
    isMember: myMembership !== undefined && myMembership !== null,
    myRole: myMembership?.role ?? null,
  };
}

// ─── Community access helpers ────────────────────────────────────────────────

async function getCommunityBySlug(slug: string) {
  const row = await db.community.findUnique({ where: { slug }, select: COMMUNITY_SELECT });
  if (!row) throw NotFound("Community not found");
  return row;
}

async function getMembership(communityId: string, userId: string) {
  return db.communityMember.findUnique({
    where: { communityId_userId: { communityId, userId } },
    select: { role: true, isMuted: true },
  });
}

function assertCanView(visibility: string, membership: { role: CommunityMemberRole } | null, isOwner: boolean) {
  if (visibility === "PUBLIC") return;
  if (isOwner || membership) return;
  throw NotFound("Community not found");
}

// ─── Browse / Detail ─────────────────────────────────────────────────────────

export async function getCommunities(
  viewerId: string | undefined,
  cursor?: string,
  limit = 20
): Promise<PaginatedResult<CommunitySummary>> {
  const where: Prisma.CommunityWhereInput = { visibility: "PUBLIC" };
  if (cursor) where.createdAt = { lt: requireValidCursor(cursor) };

  const rows = await db.community.findMany({
    where,
    select: COMMUNITY_SELECT,
    orderBy: { createdAt: "desc" },
    take: limit + 1,
  });

  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;

  let memberships: Map<string, { role: CommunityMemberRole }> = new Map();
  if (viewerId && items.length > 0) {
    const ids = items.map((r) => r.id);
    const m = await db.communityMember.findMany({
      where: { communityId: { in: ids }, userId: viewerId },
      select: { communityId: true, role: true },
    });
    memberships = new Map(m.map((x) => [x.communityId, { role: x.role }]));
  }

  return {
    items: items.map((row) => toSummary(row, viewerId, memberships.get(row.id) ?? null)),
    hasMore,
    nextCursor: hasMore && items.length > 0 ? encodeCursor(items[items.length - 1]!.createdAt) : null,
  };
}

export async function getCommunityBySlugFull(slug: string, viewerId?: string): Promise<CommunityDetail> {
  const row = await getCommunityBySlug(slug);
  const isOwner = viewerId ? row.ownerId === viewerId : false;
  const membership = viewerId ? await getMembership(row.id, viewerId) : null;
  assertCanView(row.visibility, membership, isOwner);

  const rules = await db.communityRule.findMany({
    where: { communityId: row.id },
    select: { id: true, text: true, position: true },
    orderBy: { position: "asc" },
  });

  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    avatarUrl: row.avatarUrl,
    bannerUrl: row.bannerUrl,
    visibility: row.visibility,
    memberCount: row.memberCount,
    postCount: row.postCount,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    ownerId: row.ownerId,
    owner: ownerFrom(row),
    isOwner,
    isMember: !!membership,
    myRole: membership?.role ?? null,
    rules,
  };
}

// ─── CRUD ────────────────────────────────────────────────────────────────────

export async function createCommunity(input: {
  ownerId: string;
  name: string;
  description?: string;
  visibility?: "PUBLIC" | "PRIVATE" | "HIDDEN";
}): Promise<CommunitySummary> {
  const slug = await uniqueSlug(slugify(input.name));
  const row = await db.$transaction(async (tx) => {
    const community = await tx.community.create({
      data: {
        ownerId: input.ownerId,
        name: input.name,
        slug,
        description: input.description ?? null,
        visibility: input.visibility ?? "PUBLIC",
        memberCount: 1,
      },
      select: COMMUNITY_SELECT,
    });
    await tx.communityMember.create({
      data: { communityId: community.id, userId: input.ownerId, role: "ADMIN" },
    });
    return community;
  });

  return toSummary(row, input.ownerId, { role: "ADMIN" });
}

export async function updateCommunity(
  slug: string,
  ownerId: string,
  input: {
    name?: string;
    description?: string;
    visibility?: "PUBLIC" | "PRIVATE" | "HIDDEN";
    avatarUrl?: string | null;
    bannerUrl?: string | null;
  }
): Promise<CommunitySummary> {
  const existing = await getCommunityBySlug(slug);
  if (existing.ownerId !== ownerId) throw Forbidden("Only the community owner can edit it");

  const row = await db.community.update({
    where: { slug },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description ?? null } : {}),
      ...(input.visibility !== undefined ? { visibility: input.visibility } : {}),
      ...(input.avatarUrl !== undefined ? { avatarUrl: input.avatarUrl ?? null } : {}),
      ...(input.bannerUrl !== undefined ? { bannerUrl: input.bannerUrl ?? null } : {}),
    },
    select: COMMUNITY_SELECT,
  });

  const membership = await getMembership(row.id, ownerId);
  return toSummary(row, ownerId, membership);
}

export async function deleteCommunity(slug: string, ownerId: string): Promise<void> {
  const row = await getCommunityBySlug(slug);
  if (row.ownerId !== ownerId) throw Forbidden("Only the community owner can delete it");
  await db.community.delete({ where: { slug } });
}

// ─── Membership ──────────────────────────────────────────────────────────────

export async function joinCommunity(
  slug: string,
  userId: string
): Promise<{ isMember: boolean; memberCount: number }> {
  const row = await getCommunityBySlug(slug);
  if (row.visibility === "HIDDEN") throw Forbidden("This community is invite-only");
  if (row.visibility === "PRIVATE") throw Forbidden("This community requires approval to join");

  const existing = await getMembership(row.id, userId);
  if (existing) {
    return { isMember: true, memberCount: row.memberCount };
  }

  const [, community] = await db.$transaction([
    db.communityMember.create({
      data: { communityId: row.id, userId, role: "MEMBER" },
    }),
    db.community.update({
      where: { id: row.id },
      data: { memberCount: { increment: 1 } },
    }),
  ]);
  return { isMember: true, memberCount: community.memberCount };
}

export async function leaveCommunity(
  slug: string,
  userId: string
): Promise<{ isMember: boolean; memberCount: number }> {
  const row = await getCommunityBySlug(slug);
  if (row.ownerId === userId) throw Forbidden("Community owners cannot leave their community");

  const existing = await getMembership(row.id, userId);
  if (!existing) return { isMember: false, memberCount: row.memberCount };

  const [, community] = await db.$transaction([
    db.communityMember.delete({
      where: { communityId_userId: { communityId: row.id, userId } },
    }),
    db.community.update({
      where: { id: row.id },
      data: { memberCount: { decrement: 1 } },
    }),
  ]);
  return { isMember: false, memberCount: Math.max(0, community.memberCount) };
}

// ─── Members list ────────────────────────────────────────────────────────────

export async function getCommunityMembers(
  slug: string,
  viewerId: string | undefined,
  cursor?: string,
  limit = 20
): Promise<PaginatedResult<CommunityMemberWithProfile>> {
  const row = await getCommunityBySlug(slug);
  const isOwner = viewerId ? row.ownerId === viewerId : false;
  const membership = viewerId ? await getMembership(row.id, viewerId) : null;
  assertCanView(row.visibility, membership, isOwner);

  const where: Prisma.CommunityMemberWhereInput = { communityId: row.id };
  if (cursor) where.joinedAt = { lt: requireValidCursor(cursor) };

  const rows = await db.communityMember.findMany({
    where,
    select: {
      id: true,
      communityId: true,
      userId: true,
      role: true,
      isMuted: true,
      joinedAt: true,
      user: {
        select: { profile: { select: { username: true, displayName: true, avatarUrl: true, isVerified: true } } },
      },
    },
    orderBy: { joinedAt: "desc" },
    take: limit + 1,
  });

  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  return {
    items: items
      .filter((r) => r.user.profile)
      .map((r) => ({
        id: r.id,
        communityId: r.communityId,
        userId: r.userId,
        role: r.role,
        isMuted: r.isMuted,
        joinedAt: r.joinedAt.toISOString(),
        user: {
          username: r.user.profile!.username,
          displayName: r.user.profile!.displayName,
          avatarUrl: r.user.profile!.avatarUrl,
          isVerified: r.user.profile!.isVerified,
        },
      })),
    hasMore,
    nextCursor: hasMore && items.length > 0 ? encodeCursor(items[items.length - 1]!.joinedAt) : null,
  };
}

// ─── Role / remove ───────────────────────────────────────────────────────────

export async function updateMemberRole(
  slug: string,
  actorId: string,
  targetUserId: string,
  role: CommunityMemberRole
): Promise<void> {
  const row = await getCommunityBySlug(slug);
  const actorMembership = await getMembership(row.id, actorId);
  if (!actorMembership || (row.ownerId !== actorId && actorMembership.role !== "ADMIN")) {
    throw Forbidden("Only the owner or admins can change roles");
  }
  if (targetUserId === row.ownerId) throw Forbidden("Cannot change the owner's role");

  const target = await getMembership(row.id, targetUserId);
  if (!target) throw NotFound("User is not a member");

  await db.communityMember.update({
    where: { communityId_userId: { communityId: row.id, userId: targetUserId } },
    data: { role },
  });
}

export async function removeMember(
  slug: string,
  actorId: string,
  targetUserId: string
): Promise<void> {
  const row = await getCommunityBySlug(slug);
  const actorMembership = await getMembership(row.id, actorId);
  if (!actorMembership) throw Forbidden("You are not a member");
  if (targetUserId === row.ownerId) throw Forbidden("Cannot remove the owner");

  const isOwner = row.ownerId === actorId;
  const isAdmin = actorMembership.role === "ADMIN";
  const isModerator = actorMembership.role === "MODERATOR";
  if (!isOwner && !isAdmin && !isModerator) throw Forbidden("Only owners, admins, and moderators can remove members");

  const target = await getMembership(row.id, targetUserId);
  if (!target) return;

  await db.$transaction([
    db.communityMember.delete({
      where: { communityId_userId: { communityId: row.id, userId: targetUserId } },
    }),
    db.community.update({
      where: { id: row.id },
      data: { memberCount: { decrement: 1 } },
    }),
  ]);
}

// ─── Posts ───────────────────────────────────────────────────────────────────

export async function getCommunityPosts(
  slug: string,
  viewerId: string | undefined,
  cursor?: string,
  limit = 20
): Promise<PaginatedResult<FeedPost>> {
  const row = await getCommunityBySlug(slug);
  const isOwner = viewerId ? row.ownerId === viewerId : false;
  const membership = viewerId ? await getMembership(row.id, viewerId) : null;
  assertCanView(row.visibility, membership, isOwner);

  const base = await publicPostWhere(viewerId);
  const where: Prisma.PostWhereInput = { ...base, communityId: row.id };
  if (cursor) where.createdAt = { lt: requireValidCursor(cursor) };

  const rows = await db.post.findMany({
    where,
    select: feedPostSelect,
    orderBy: { createdAt: "desc" },
    take: limit + 1,
  });

  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  return {
    items: await withInteractionState(items.filter((r) => r.author.profile).map(toFeedPost), viewerId),
    hasMore,
    nextCursor: hasMore && items.length > 0 ? encodeCursor(items[items.length - 1]!.createdAt) : null,
  };
}

export async function createCommunityPost(
  slug: string,
  authorId: string,
  content: string
): Promise<{ postId: string }> {
  const row = await getCommunityBySlug(slug);
  const membership = await getMembership(row.id, authorId);
  if (!membership) throw Forbidden("Only members can post in this community");
  if (membership.isMuted) throw Forbidden("You are muted in this community");

  const [post] = await db.$transaction([
    db.post.create({
      data: { authorId, content, communityId: row.id },
      select: { id: true },
    }),
    db.community.update({
      where: { id: row.id },
      data: { postCount: { increment: 1 } },
    }),
  ]);

  return { postId: post.id };
}

// ─── Pinned posts ────────────────────────────────────────────────────────────

async function assertModeratorOrAdmin(slug: string, userId: string) {
  const row = await getCommunityBySlug(slug);
  const membership = await getMembership(row.id, userId);
  if (row.ownerId === userId) return row.id;
  if (membership && (membership.role === "ADMIN" || membership.role === "MODERATOR")) return row.id;
  throw Forbidden("Only owners, admins, and moderators can pin posts");
}

const MAX_PINS = 5;

export async function pinPost(
  slug: string,
  actorId: string,
  postId: string
): Promise<{ id: string; postId: string; createdAt: string }> {
  const communityId = await assertModeratorOrAdmin(slug, actorId);

  const existingPins = await db.communityPin.count({ where: { communityId } });
  if (existingPins >= MAX_PINS) throw Conflict(`Maximum of ${MAX_PINS} pinned posts reached`);

  const alreadyPinned = await db.communityPin.findUnique({
    where: { communityId_postId: { communityId, postId } },
    select: { id: true },
  });
  if (alreadyPinned) throw Conflict("Post is already pinned");

  const row = await db.communityPin.create({
    data: { communityId, postId, pinnedById: actorId },
    select: { id: true, postId: true, createdAt: true },
  });
  return { id: row.id, postId: row.postId, createdAt: row.createdAt.toISOString() };
}

export async function unpinPost(slug: string, actorId: string, pinId: string): Promise<void> {
  const communityId = await assertModeratorOrAdmin(slug, actorId);
  const pin = await db.communityPin.findFirst({ where: { id: pinId, communityId }, select: { id: true } });
  if (!pin) throw NotFound("Pin not found");
  await db.communityPin.delete({ where: { id: pinId } });
}

export async function getPinnedPosts(
  slug: string,
  viewerId: string | undefined
): Promise<CommunityPin[]> {
  const row = await getCommunityBySlug(slug);
  const isOwner = viewerId ? row.ownerId === viewerId : false;
  const membership = viewerId ? await getMembership(row.id, viewerId) : null;
  assertCanView(row.visibility, membership, isOwner);

  const pins = await db.communityPin.findMany({
    where: { communityId: row.id },
    select: {
      id: true,
      postId: true,
      createdAt: true,
      post: { select: feedPostSelect },
    },
    orderBy: { createdAt: "desc" },
    take: MAX_PINS,
  });

  const items = pins.filter((p) => p.post.author.profile);
  const posts = await withInteractionState(items.map((p) => toFeedPost(p.post)), viewerId);
  return items.map((p, i) => ({
    id: p.id,
    postId: p.postId,
    createdAt: p.createdAt.toISOString(),
    post: posts[i]!,
  }));
}

// ─── Rules ───────────────────────────────────────────────────────────────────

export async function getCommunityRules(slug: string, viewerId?: string) {
  const row = await getCommunityBySlug(slug);
  const isOwner = viewerId ? row.ownerId === viewerId : false;
  const membership = viewerId ? await getMembership(row.id, viewerId) : null;
  assertCanView(row.visibility, membership, isOwner);

  return db.communityRule.findMany({
    where: { communityId: row.id },
    select: { id: true, text: true, position: true },
    orderBy: { position: "asc" },
  });
}

export async function addRule(slug: string, actorId: string, text: string) {
  const communityId = await assertModeratorOrAdmin(slug, actorId);
  const maxPos = await db.communityRule.aggregate({
    where: { communityId },
    _max: { position: true },
  });
  const nextPos = (maxPos._max.position ?? -1) + 1;

  return db.communityRule.create({
    data: { communityId, text, position: nextPos },
    select: { id: true, text: true, position: true },
  });
}

export async function deleteRule(slug: string, actorId: string, ruleId: string): Promise<void> {
  const communityId = await assertModeratorOrAdmin(slug, actorId);
  const rule = await db.communityRule.findFirst({ where: { id: ruleId, communityId }, select: { id: true } });
  if (!rule) throw NotFound("Rule not found");
  await db.communityRule.delete({ where: { id: ruleId } });
}
