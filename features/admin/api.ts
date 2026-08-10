import type { Prisma } from "@prisma/client";
import { db } from "@/server/db/prisma";
import type { PaginatedResult } from "@/types";
import { Conflict, encodeCursor, NotFound, requireValidCursor } from "@/lib/api";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface AdminStats {
  users: number;
  bannedUsers: number;
  moderators: number;
  posts: number;
  pendingReports: number;
  pendingVerifications: number;
  reports: number;
  media: number;
  messages: number;
}

export interface ReportItem {
  id: string;
  targetType: string;
  reason: string;
  details: string | null;
  status: string;
  moderationNote: string | null;
  createdAt: string;
  resolvedAt: string | null;
  reporter: {
    username: string;
    displayName: string;
    avatarUrl: string | null;
  } | null;
  target: {
    type: string;
    label: string;
    href: string;
  } | null;
}

export interface AdminUser {
  id: string;
  name: string | null;
  email: string | null;
  emailVerified: boolean;
  role: string;
  banned: boolean;
  banReason: string | null;
  banExpires: string | null;
  createdAt: string;
  profile: {
    username: string;
    displayName: string;
    avatarUrl: string | null;
    isVerified: boolean;
  } | null;
}

export interface AuditEntry {
  id: string;
  action: string;
  entityType: string | null;
  entityId: string | null;
  metadata: unknown;
  ip: string | null;
  createdAt: string;
  actor: {
    username: string;
    displayName: string;
  } | null;
}

export interface VerificationItem {
  id: string;
  status: string;
  category: string | null;
  evidenceUrl: string | null;
  bio: string | null;
  adminNote: string | null;
  submittedAt: string;
  reviewedAt: string | null;
  user: {
    username: string;
    displayName: string;
    avatarUrl: string | null;
    isVerified: boolean;
  } | null;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Persist an audit-log entry. Never throws; failures are logged only. */
export async function logAuditAction(input: {
  actorId: string;
  action: string;
  entityType?: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
  ip?: string;
}): Promise<void> {
  try {
    await db.auditLog.create({
      data: {
        actorId: input.actorId,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
        metadata: (input.metadata ?? undefined) as Prisma.InputJsonValue | undefined,
        ip: input.ip,
      },
    });
  } catch (error) {
    console.error("[admin] audit log write failed:", error);
  }
}

// ─── Dashboard stats ─────────────────────────────────────────────────────────

export async function getAdminStats(): Promise<AdminStats> {
  const [
    users,
    bannedUsers,
    moderators,
    posts,
    pendingReports,
    pendingVerifications,
    reports,
    media,
    messages,
  ] = await Promise.all([
    db.user.count(),
    db.user.count({ where: { banned: true } }),
    db.user.count({ where: { role: { in: ["MODERATOR", "ADMIN"] } } }),
    db.post.count(),
    db.report.count({ where: { status: "PENDING" } }),
    db.verificationRequest.count({ where: { status: "PENDING" } }),
    db.report.count(),
    db.media.count(),
    db.message.count(),
  ]);

  return {
    users,
    bannedUsers,
    moderators,
    posts,
    pendingReports,
    pendingVerifications,
    reports,
    media,
    messages,
  };
}

// ─── Reports ─────────────────────────────────────────────────────────────────

const reportSelect = {
  id: true,
  targetType: true,
  reason: true,
  details: true,
  status: true,
  moderationNote: true,
  createdAt: true,
  resolvedAt: true,
  reporter: {
    select: {
      profile: { select: { username: true, displayName: true, avatarUrl: true } },
    },
  },
  post: { select: { id: true, content: true } },
  reportedUser: {
    select: { profile: { select: { username: true, displayName: true } } },
  },
  community: { select: { id: true, name: true } },
  message: { select: { id: true, content: true } },
} satisfies Prisma.ReportSelect;

type ReportRow = {
  id: string;
  targetType: "POST" | "USER" | "PROFILE" | "COMMUNITY" | "MESSAGE";
  reason: string;
  details: string | null;
  status: string;
  moderationNote: string | null;
  createdAt: Date;
  resolvedAt: Date | null;
  reporter: {
    profile: { username: string; displayName: string; avatarUrl: string | null } | null;
  } | null;
  post: { id: string; content: string | null } | null;
  reportedUser: { profile: { username: string; displayName: string } | null } | null;
  community: { id: string; name: string } | null;
  message: { id: string; content: string | null } | null;
};

function reportTargetLabel(row: ReportRow): ReportItem["target"] {
  switch (row.targetType) {
    case "POST":
      return row.post
        ? {
            type: "POST",
            label: row.post.content?.slice(0, 120) ?? "Post",
            href: `/post/${row.post.id}`,
          }
        : { type: "POST", label: "Post (deleted)", href: "#" };
    case "USER":
    case "PROFILE":
      return row.reportedUser?.profile
        ? {
            type: row.targetType,
            label: `@${row.reportedUser.profile.username}`,
            href: `/profile/${row.reportedUser.profile.username}`,
          }
        : { type: row.targetType, label: "User (deleted)", href: "#" };
    case "COMMUNITY":
      return row.community
        ? { type: "COMMUNITY", label: row.community.name, href: "#" }
        : { type: "COMMUNITY", label: "Community (deleted)", href: "#" };
    case "MESSAGE":
      return row.message
        ? { type: "MESSAGE", label: row.message.content?.slice(0, 120) ?? "Message", href: "#" }
        : { type: "MESSAGE", label: "Message (deleted)", href: "#" };
  }
}

export async function getReports(
  filters: { status?: string; targetType?: string } = {},
  cursor?: string,
  limit = 20
): Promise<PaginatedResult<ReportItem>> {
  const where: Prisma.ReportWhereInput = {};
  if (filters.status) where.status = filters.status as Prisma.ReportWhereInput["status"];
  if (filters.targetType)
    where.targetType = filters.targetType as Prisma.ReportWhereInput["targetType"];
  if (cursor) where.createdAt = { lt: requireValidCursor(cursor) };

  const rows = await db.report.findMany({
    where,
    select: reportSelect,
    orderBy: { createdAt: "desc" },
    take: limit + 1,
  });

  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  return {
    items: items.map((row) => ({
      id: row.id,
      targetType: row.targetType,
      reason: row.reason,
      details: row.details,
      status: row.status,
      moderationNote: row.moderationNote,
      createdAt: row.createdAt.toISOString(),
      resolvedAt: row.resolvedAt?.toISOString() ?? null,
      reporter: row.reporter?.profile ?? null,
      target: reportTargetLabel(row),
    })),
    hasMore,
    nextCursor: hasMore && items.length > 0 ? encodeCursor(items[items.length - 1]!.createdAt) : null,
  };
}

export async function resolveReport(
  reportId: string,
  moderatorId: string,
  status: "PENDING" | "REVIEWING" | "ACTIONED" | "DISMISSED",
  note?: string,
  ip?: string
): Promise<void> {
  const existing = await db.report.findUnique({ where: { id: reportId }, select: { id: true } });
  if (!existing) throw NotFound("Report not found");

  await db.report.update({
    where: { id: reportId },
    data: {
      status,
      moderationNote: note ?? null,
      moderatedById: moderatorId,
      resolvedAt: status === "ACTIONED" || status === "DISMISSED" ? new Date() : null,
    },
  });

  await logAuditAction({
    actorId: moderatorId,
    action: `report.${status.toLowerCase()}`,
    entityType: "REPORT",
    entityId: reportId,
    metadata: { note },
    ip,
  });
}

// ─── Users ───────────────────────────────────────────────────────────────────

const adminUserSelect = {
  id: true,
  name: true,
  email: true,
  emailVerified: true,
  role: true,
  banned: true,
  banReason: true,
  banExpires: true,
  createdAt: true,
  profile: {
    select: {
      username: true,
      displayName: true,
      avatarUrl: true,
      isVerified: true,
    },
  },
} satisfies Prisma.UserSelect;

export async function getUsers(
  query: string | undefined,
  cursor?: string,
  limit = 20
): Promise<PaginatedResult<AdminUser>> {
  const where: Prisma.UserWhereInput = {};
  if (query) {
    where.OR = [
      { name: { contains: query, mode: "insensitive" } },
      { email: { contains: query, mode: "insensitive" } },
      { profile: { is: { username: { contains: query, mode: "insensitive" } } } },
    ];
  }
  if (cursor) where.createdAt = { lt: requireValidCursor(cursor) };

  const rows = await db.user.findMany({
    where,
    select: adminUserSelect,
    orderBy: { createdAt: "desc" },
    take: limit + 1,
  });

  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  return {
    items: items.map((row) => ({
      id: row.id,
      name: row.name,
      email: row.email,
      emailVerified: row.emailVerified,
      role: row.role,
      banned: row.banned,
      banReason: row.banReason,
      banExpires: row.banExpires?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
      profile: row.profile,
    })),
    hasMore,
    nextCursor: hasMore && items.length > 0 ? encodeCursor(items[items.length - 1]!.createdAt) : null,
  };
}

export async function banUser(
  userId: string,
  adminId: string,
  reason: string,
  durationDays?: number,
  ip?: string
): Promise<void> {
  const user = await db.user.findUnique({ where: { id: userId }, select: { id: true, role: true } });
  if (!user) throw NotFound("User not found");

  const banExpires = durationDays
    ? new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000)
    : null;

  await db.user.update({
    where: { id: userId },
    data: { banned: true, banReason: reason, banExpires },
  });

  await db.moderationAction.create({
    data: {
      adminId,
      targetUserId: userId,
      actionType: "SUSPEND",
      reason,
      durationDays,
    },
  });

  await logAuditAction({
    actorId: adminId,
    action: "user.ban",
    entityType: "USER",
    entityId: userId,
    metadata: { reason, durationDays },
    ip,
  });
}

export async function unbanUser(userId: string, adminId: string, ip?: string): Promise<void> {
  const user = await db.user.findUnique({ where: { id: userId }, select: { id: true } });
  if (!user) throw NotFound("User not found");

  await db.user.update({
    where: { id: userId },
    data: { banned: false, banReason: null, banExpires: null },
  });

  await logAuditAction({
    actorId: adminId,
    action: "user.unban",
    entityType: "USER",
    entityId: userId,
    ip,
  });
}

export async function updateUserRole(
  userId: string,
  adminId: string,
  role: "USER" | "MODERATOR" | "ADMIN",
  ip?: string
): Promise<void> {
  const user = await db.user.findUnique({ where: { id: userId }, select: { id: true } });
  if (!user) throw NotFound("User not found");

  await db.user.update({ where: { id: userId }, data: { role } });

  await logAuditAction({
    actorId: adminId,
    action: "user.role",
    entityType: "USER",
    entityId: userId,
    metadata: { role },
    ip,
  });
}

// ─── Audit log ───────────────────────────────────────────────────────────────

export async function getAuditLog(
  cursor?: string,
  limit = 30
): Promise<PaginatedResult<AuditEntry>> {
  const where: Prisma.AuditLogWhereInput = {};
  if (cursor) where.createdAt = { lt: requireValidCursor(cursor) };

  const rows = await db.auditLog.findMany({
    where,
    select: {
      id: true,
      action: true,
      entityType: true,
      entityId: true,
      metadata: true,
      ip: true,
      createdAt: true,
      actor: {
        select: { profile: { select: { username: true, displayName: true } } },
      },
    },
    orderBy: { createdAt: "desc" },
    take: limit + 1,
  });

  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  return {
    items: items.map((row) => ({
      id: row.id,
      action: row.action,
      entityType: row.entityType,
      entityId: row.entityId,
      metadata: row.metadata,
      ip: row.ip,
      createdAt: row.createdAt.toISOString(),
      actor: row.actor?.profile ?? null,
    })),
    hasMore,
    nextCursor: hasMore && items.length > 0 ? encodeCursor(items[items.length - 1]!.createdAt) : null,
  };
}

// ─── Verification requests ───────────────────────────────────────────────────

export async function getVerificationRequests(
  status: string | undefined,
  cursor?: string,
  limit = 20
): Promise<PaginatedResult<VerificationItem>> {
  const where: Prisma.VerificationRequestWhereInput = {};
  if (status) where.status = status as Prisma.VerificationRequestWhereInput["status"];
  if (cursor) where.submittedAt = { lt: requireValidCursor(cursor) };

  const rows = await db.verificationRequest.findMany({
    where,
    select: {
      id: true,
      status: true,
      category: true,
      evidenceUrl: true,
      bio: true,
      adminNote: true,
      submittedAt: true,
      reviewedAt: true,
      user: {
        select: {
          profile: {
            select: { username: true, displayName: true, avatarUrl: true, isVerified: true },
          },
        },
      },
    },
    orderBy: { submittedAt: "desc" },
    take: limit + 1,
  });

  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  return {
    items: items.map((row) => ({
      id: row.id,
      status: row.status,
      category: row.category,
      evidenceUrl: row.evidenceUrl,
      bio: row.bio,
      adminNote: row.adminNote,
      submittedAt: row.submittedAt.toISOString(),
      reviewedAt: row.reviewedAt?.toISOString() ?? null,
      user: row.user.profile,
    })),
    hasMore,
    nextCursor: hasMore && items.length > 0 ? encodeCursor(items[items.length - 1]!.submittedAt) : null,
  };
}

export async function reviewVerificationRequest(
  requestId: string,
  reviewerId: string,
  status: "APPROVED" | "REJECTED",
  note?: string,
  ip?: string
): Promise<void> {
  const existing = await db.verificationRequest.findUnique({
    where: { id: requestId },
    select: { id: true, userId: true, status: true },
  });
  if (!existing) throw NotFound("Verification request not found");
  if (existing.status !== "PENDING") throw Conflict("This request has already been reviewed");

  await db.$transaction(async (tx) => {
    await tx.verificationRequest.update({
      where: { id: requestId },
      data: {
        status,
        adminNote: note ?? null,
        reviewedById: reviewerId,
        reviewedAt: new Date(),
      },
    });

    if (status === "APPROVED") {
      await tx.profile.update({
        where: { userId: existing.userId },
        data: { isVerified: true },
      });
    }
  });

  await logAuditAction({
    actorId: reviewerId,
    action: `verification.${status.toLowerCase()}`,
    entityType: "VERIFICATION_REQUEST",
    entityId: requestId,
    metadata: { note },
    ip,
  });
}
