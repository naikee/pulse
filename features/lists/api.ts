import { db } from "@/server/db/prisma";
import type { Prisma } from "@prisma/client";
import type { FeedPost, ListDetail, ListMemberWithProfile, ListSummary, PaginatedResult } from "@/types";
import { encodeCursor, Forbidden, NotFound, requireValidCursor } from "@/lib/api";
import { feedPostSelect, toFeedPost } from "@/features/posts/select";
import { withInteractionState } from "@/features/engagement/api";
import { publicPostWhere } from "@/features/timeline/api";

const LIST_SELECT = {
  id: true,
  name: true,
  description: true,
  isPrivate: true,
  memberCount: true,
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

type ListRow = Prisma.ListGetPayload<{ select: typeof LIST_SELECT }>;

function toListSummary(row: ListRow, viewerId?: string, memberListIds?: Set<string>): ListSummary {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    isPrivate: row.isPrivate,
    memberCount: row.memberCount,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    owner: {
      username: row.owner.profile?.username ?? "unknown",
      displayName: row.owner.profile?.displayName ?? "User",
      avatarUrl: row.owner.profile?.avatarUrl ?? null,
      isVerified: row.owner.profile?.isVerified ?? false,
    },
    isOwner: viewerId ? row.ownerId === viewerId : false,
    isMember: viewerId ? memberListIds?.has(row.id) ?? false : false,
  };
}

/** Lists the viewer owns plus lists they belong to, newest first. */
export async function getMyLists(viewerId: string): Promise<ListSummary[]> {
  const [owned, memberships] = await Promise.all([
    db.list.findMany({
      where: { ownerId: viewerId },
      select: LIST_SELECT,
      orderBy: { updatedAt: "desc" },
    }),
    db.listMember.findMany({
      where: { userId: viewerId },
      select: { listId: true, list: { select: LIST_SELECT } },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const memberListIds = new Set(memberships.map((m) => m.listId));
  const combined = new Map<string, ListRow>();
  for (const row of owned) combined.set(row.id, row);
  for (const m of memberships) if (m.list) combined.set(m.list.id, m.list);

  return [...combined.values()].map((row) => toListSummary(row, viewerId, memberListIds));
}

/** Fetch a single list. Private lists are only visible to their owner. */
export async function getList(listId: string, viewerId?: string): Promise<ListDetail | null> {
  const row = await db.list.findUnique({
    where: { id: listId },
    select: LIST_SELECT,
  });
  if (!row) return null;
  if (row.isPrivate && viewerId !== row.ownerId) return null;

  const isMember = viewerId
    ? !!(await db.listMember.findUnique({
        where: { listId_userId: { listId, userId: viewerId } },
        select: { id: true },
      }))
    : false;

  return {
    id: row.id,
    name: row.name,
    description: row.description,
    isPrivate: row.isPrivate,
    memberCount: row.memberCount,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    ownerId: row.ownerId,
    owner: {
      username: row.owner.profile?.username ?? "unknown",
      displayName: row.owner.profile?.displayName ?? "User",
      avatarUrl: row.owner.profile?.avatarUrl ?? null,
      isVerified: row.owner.profile?.isVerified ?? false,
    },
    isOwner: viewerId ? row.ownerId === viewerId : false,
    isMember,
  };
}

export async function createList(input: {
  ownerId: string;
  name: string;
  description?: string;
  isPrivate?: boolean;
}): Promise<ListSummary> {
  const row = await db.list.create({
    data: {
      ownerId: input.ownerId,
      name: input.name,
      description: input.description ?? null,
      isPrivate: input.isPrivate ?? false,
    },
    select: LIST_SELECT,
  });
  return toListSummary(row, input.ownerId, new Set([row.id]));
}

export async function updateList(
  listId: string,
  ownerId: string,
  input: { name?: string; description?: string; isPrivate?: boolean }
): Promise<ListSummary> {
  const existing = await db.list.findUnique({ where: { id: listId }, select: { ownerId: true } });
  if (!existing) throw NotFound("List not found");
  if (existing.ownerId !== ownerId) throw Forbidden("Only the list owner can edit it");

  const row = await db.list.update({
    where: { id: listId },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description ?? null } : {}),
      ...(input.isPrivate !== undefined ? { isPrivate: input.isPrivate } : {}),
    },
    select: LIST_SELECT,
  });
  return toListSummary(row, ownerId, new Set([row.id]));
}

export async function deleteList(listId: string, ownerId: string): Promise<void> {
  const existing = await db.list.findUnique({ where: { id: listId }, select: { ownerId: true } });
  if (!existing) throw NotFound("List not found");
  if (existing.ownerId !== ownerId) throw Forbidden("Only the list owner can delete it");
  await db.list.delete({ where: { id: listId } });
}

/** Ensure the viewer may read the list; throws when private and not the owner. */
async function assertListReadable(listId: string, viewerId?: string): Promise<{ ownerId: string }> {
  const list = await db.list.findUnique({ where: { id: listId }, select: { ownerId: true, isPrivate: true } });
  if (!list) throw NotFound("List not found");
  if (list.isPrivate && viewerId !== list.ownerId) throw Forbidden("This list is private");
  return list;
}

export async function getListMembers(
  listId: string,
  viewerId: string | undefined,
  cursor?: string,
  limit = 20
): Promise<PaginatedResult<ListMemberWithProfile>> {
  await assertListReadable(listId, viewerId);

  const where: Prisma.ListMemberWhereInput = { listId };
  if (cursor) where.createdAt = { lt: requireValidCursor(cursor) };

  const rows = await db.listMember.findMany({
    where,
    select: {
      id: true,
      listId: true,
      userId: true,
      createdAt: true,
      user: { select: { profile: { select: { username: true, displayName: true, avatarUrl: true, isVerified: true } } } },
    },
    orderBy: { createdAt: "desc" },
    take: limit + 1,
  });

  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  return {
    items: items
      .filter((row) => row.user.profile)
      .map((row) => ({
        id: row.id,
        listId: row.listId,
        userId: row.userId,
        createdAt: row.createdAt.toISOString(),
        user: {
          username: row.user.profile!.username,
          displayName: row.user.profile!.displayName,
          avatarUrl: row.user.profile!.avatarUrl,
          isVerified: row.user.profile!.isVerified,
        },
      })),
    hasMore,
    nextCursor: hasMore && items.length > 0 ? encodeCursor(items[items.length - 1]!.createdAt) : null,
  };
}

async function getListOwner(listId: string): Promise<string> {
  const list = await db.list.findUnique({ where: { id: listId }, select: { ownerId: true } });
  if (!list) throw NotFound("List not found");
  return list.ownerId;
}

export async function addListMember(listId: string, actorId: string, memberUserId: string): Promise<{ memberCount: number }> {
  const ownerId = await getListOwner(listId);
  if (ownerId !== actorId) throw Forbidden("Only the list owner can add members");

  const existing = await db.listMember.findUnique({
    where: { listId_userId: { listId, userId: memberUserId } },
    select: { id: true },
  });
  if (existing) {
    const list = await db.list.findUnique({ where: { id: listId }, select: { memberCount: true } });
    return { memberCount: list?.memberCount ?? 0 };
  }

  const [, list] = await db.$transaction([
    db.listMember.create({ data: { listId, userId: memberUserId } }),
    db.list.update({ where: { id: listId }, data: { memberCount: { increment: 1 } } }),
  ]);
  return { memberCount: list.memberCount };
}

export async function removeListMember(listId: string, actorId: string, memberUserId: string): Promise<{ memberCount: number }> {
  const ownerId = await getListOwner(listId);
  if (ownerId !== actorId) throw Forbidden("Only the list owner can remove members");

  const existing = await db.listMember.findUnique({
    where: { listId_userId: { listId, userId: memberUserId } },
    select: { id: true },
  });
  if (!existing) {
    const list = await db.list.findUnique({ where: { id: listId }, select: { memberCount: true } });
    return { memberCount: list?.memberCount ?? 0 };
  }

  const [, list] = await db.$transaction([
    db.listMember.delete({ where: { id: existing.id } }),
    db.list.update({ where: { id: listId }, data: { memberCount: { decrement: 1 } } }),
  ]);
  return { memberCount: Math.max(0, list.memberCount) };
}

/** Posts authored by list members, newest first. */
export async function getListPosts(
  listId: string,
  viewerId: string | undefined,
  cursor?: string,
  limit = 20
): Promise<PaginatedResult<FeedPost>> {
  await assertListReadable(listId, viewerId);

  const members = await db.listMember.findMany({
    where: { listId },
    select: { userId: true },
  });
  if (members.length === 0) return { items: [], nextCursor: null, hasMore: false };

  const base = await publicPostWhere(viewerId);
  const where: Prisma.PostWhereInput = {
    ...base,
    authorId: { in: members.map((m) => m.userId) },
  };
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
