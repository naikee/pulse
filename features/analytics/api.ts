import { db } from "@/server/db/prisma";
import { NotFound } from "@/lib/api";

export interface AnalyticsTotals {
  views: number;
  impressions: number;
  likes: number;
  reposts: number;
  replies: number;
  engagementRate: number;
  posts: number;
}

export type AnalyticsSeriesPoint = {
  date: string;
  impressions: number;
  likes: number;
  reposts: number;
  replies: number;
};

export interface TopPost {
  id: string;
  content: string | null;
  createdAt: string;
  views: number;
  likes: number;
  reposts: number;
  replies: number;
}

export interface ProfileAnalytics {
  totals: AnalyticsTotals;
  series: AnalyticsSeriesPoint[];
  topPosts: TopPost[];
}

export interface AdminAnalyticsTotals {
  users: number;
  posts: number;
  impressions: number;
  likes: number;
  reposts: number;
  replies: number;
  messages: number;
  reports: number;
  activeSubscriptions: number;
  premiumRevenueCents: number;
}

export type AdminAnalyticsSeriesPoint = {
  date: string;
  dau: number;
  newUsers: number;
  newPosts: number;
  likes: number;
  reposts: number;
  replies: number;
  newMessages: number;
  reports: number;
  revenueCents: number;
}

export interface AdminAnalytics {
  totals: AdminAnalyticsTotals;
  series: AdminAnalyticsSeriesPoint[];
}

const dayKey = (d: Date) => d.toISOString().slice(0, 10);

function buildDailySeries(
  days: number,
  augment: (point: Record<string, number | string>, day: Date) => void
): Array<Record<string, number | string>> {
  const series: Array<Record<string, number | string>> = [];
  for (let i = days - 1; i >= 0; i--) {
    const day = new Date();
    day.setUTCHours(0, 0, 0, 0);
    day.setUTCDate(day.getUTCDate() - i);
    const point: Record<string, number | string> = {
      date: dayKey(day),
      impressions: 0,
      likes: 0,
      reposts: 0,
      replies: 0,
    };
    augment(point, day);
    series.push(point);
  }
  return series;
}

/**
 * Record a post impression (a view) and bump the denormalized view counter.
 * Skips the author's own views and de-dupes rapid repeat views from the same IP.
 */
export async function trackPostImpression({
  postId,
  viewerId,
  ip,
}: {
  postId: string;
  viewerId?: string;
  ip?: string;
}): Promise<void> {
  const post = await db.post.findUnique({
    where: { id: postId },
    select: { id: true, authorId: true },
  });
  if (!post) throw NotFound("Post not found");
  if (viewerId && post.authorId === viewerId) return;

  const since = new Date(Date.now() - 60 * 1000);
  const recent = ip
    ? await db.postImpression.findFirst({
        where: { postId, ipHash: ip, createdAt: { gte: since } },
        select: { id: true },
      })
    : null;
  if (recent) return;

  await db.$transaction([
    db.postImpression.create({
      data: { postId, userId: viewerId ?? null, ipHash: ip ?? null },
    }),
    db.post.update({
      where: { id: postId },
      data: { viewCount: { increment: 1 } },
    }),
  ]);
}

export async function getProfileAnalytics(userId: string, days: number): Promise<ProfileAnalytics> {
  const profile = await db.profile.findUnique({ where: { userId }, select: { username: true } });
  if (!profile) throw NotFound("Profile not found");

  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - (days - 1));

  const [aggregate, impressions, likes, reposts, replies, topPosts] = await Promise.all([
    db.post.aggregate({
      where: { authorId: userId, deletedAt: null, isDraft: false },
      _count: { id: true },
      _sum: { viewCount: true, likeCount: true, repostCount: true, replyCount: true },
    }),
    db.postImpression.findMany({
      where: { createdAt: { gte: start }, post: { authorId: userId } },
      select: { createdAt: true },
    }),
    db.like.findMany({
      where: { createdAt: { gte: start }, post: { authorId: userId } },
      select: { createdAt: true },
    }),
    db.repost.findMany({
      where: { createdAt: { gte: start }, post: { authorId: userId } },
      select: { createdAt: true },
    }),
    db.post.findMany({
      where: { createdAt: { gte: start }, replyTo: { authorId: userId } },
      select: { createdAt: true },
    }),
    db.post.findMany({
      where: { authorId: userId, deletedAt: null, isDraft: false },
      orderBy: { viewCount: "desc" },
      take: 5,
      select: {
        id: true,
        content: true,
        createdAt: true,
        viewCount: true,
        likeCount: true,
        repostCount: true,
        replyCount: true,
      },
    }),
  ]);

  const views = aggregate._sum.viewCount ?? 0;
  const engagement =
    views > 0
      ? Number(
          (
            (((aggregate._sum.likeCount ?? 0) + (aggregate._sum.repostCount ?? 0) + (aggregate._sum.replyCount ?? 0)) /
              views) *
            100
          ).toFixed(2)
        )
      : 0;

  const totals: AnalyticsTotals = {
    views,
    impressions: impressions.length,
    likes: aggregate._sum.likeCount ?? 0,
    reposts: aggregate._sum.repostCount ?? 0,
    replies: aggregate._sum.replyCount ?? 0,
    engagementRate: engagement,
    posts: aggregate._count.id,
  };

  const impByDay = new Map<string, number>();
  const likeByDay = new Map<string, number>();
  const repostByDay = new Map<string, number>();
  const replyByDay = new Map<string, number>();
  for (const i of impressions) impByDay.set(dayKey(i.createdAt), (impByDay.get(dayKey(i.createdAt)) ?? 0) + 1);
  for (const l of likes) likeByDay.set(dayKey(l.createdAt), (likeByDay.get(dayKey(l.createdAt)) ?? 0) + 1);
  for (const r of reposts) repostByDay.set(dayKey(r.createdAt), (repostByDay.get(dayKey(r.createdAt)) ?? 0) + 1);
  for (const r of replies) replyByDay.set(dayKey(r.createdAt), (replyByDay.get(dayKey(r.createdAt)) ?? 0) + 1);

  const series = buildDailySeries(days, (point, day) => {
    const key = dayKey(day);
    point.impressions = impByDay.get(key) ?? 0;
    point.likes = likeByDay.get(key) ?? 0;
    point.reposts = repostByDay.get(key) ?? 0;
    point.replies = replyByDay.get(key) ?? 0;
  }) as unknown as AnalyticsSeriesPoint[];

  return {
    totals,
    series,
    topPosts: topPosts.map((p) => ({
      id: p.id,
      content: p.content,
      createdAt: p.createdAt.toISOString(),
      views: p.viewCount,
      likes: p.likeCount,
      reposts: p.repostCount,
      replies: p.replyCount,
    })),
  };
}

export async function getAdminAnalytics(days: number): Promise<AdminAnalytics> {
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - (days - 1));

  const [
    users,
    posts,
    impressions,
    likes,
    reposts,
    replies,
    messages,
    reports,
    subscriptions,
    dailyStats,
  ] = await Promise.all([
    db.user.count({ where: { createdAt: { gte: start } } }),
    db.post.count({ where: { createdAt: { gte: start }, isDraft: false } }),
    db.postImpression.count({ where: { createdAt: { gte: start } } }),
    db.like.count({ where: { createdAt: { gte: start } } }),
    db.repost.count({ where: { createdAt: { gte: start } } }),
    db.post.count({ where: { createdAt: { gte: start }, replyToId: { not: null } } }),
    db.message.count({ where: { createdAt: { gte: start } } }),
    db.report.count({ where: { createdAt: { gte: start } } }),
    db.premiumSubscription.findMany({
      where: { status: "ACTIVE" },
      select: { tier: true },
    }),
    db.dailyStat.findMany({
      where: { date: { gte: start } },
      orderBy: { date: "asc" },
      select: {
        date: true,
        dau: true,
        newUsers: true,
        newPosts: true,
        likes: true,
        reposts: true,
        replies: true,
        newMessages: true,
        reports: true,
        revenueCents: true,
      },
    }),
  ]);

  const revenueCents = subscriptions.reduce((sum, s) => sum + (s.tier === "PREMIUM_PLUS" ? 799 : 399), 0);

  const byDay = new Map<string, AdminAnalyticsSeriesPoint>();
  for (const s of dailyStats) {
    byDay.set(dayKey(s.date), {
      date: dayKey(s.date),
      dau: s.dau,
      newUsers: s.newUsers,
      newPosts: s.newPosts,
      likes: s.likes,
      reposts: s.reposts,
      replies: s.replies,
      newMessages: s.newMessages,
      reports: s.reports,
      revenueCents: s.revenueCents,
    });
  }

  const series = buildDailySeries(days, (point, day) => {
    const row = byDay.get(dayKey(day));
    if (row) Object.assign(point, row);
  }) as unknown as AdminAnalyticsSeriesPoint[];

  return {
    totals: {
      users,
      posts,
      impressions,
      likes,
      reposts,
      replies,
      messages,
      reports,
      activeSubscriptions: subscriptions.length,
      premiumRevenueCents: revenueCents,
    },
    series,
  };
}
