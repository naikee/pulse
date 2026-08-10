/**
 * Analytics rollup worker.
 *
 * Computes per-post (DailyPostStat) and platform (DailyStat) daily aggregates
 * for the previous day (or `--date=YYYY-MM-DD`). Idempotent: reruns overwrite
 * the day's rows with freshly computed values.
 *
 * Usage: npm run worker:analytics [-- --date=2026-08-01]
 */
import { db } from "@/server/db/prisma";

const PREMIUM_PRICE_CENTS: Record<string, number> = { PREMIUM: 399, PREMIUM_PLUS: 799 };

function dayRange(dateArg?: string): { start: Date; end: Date; key: string } {
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - 1);
  if (dateArg) {
    const parsed = new Date(`${dateArg}T00:00:00.000Z`);
    if (!Number.isNaN(parsed.getTime())) {
      start.setTime(parsed.getTime());
    }
  }
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 1);
  const key = start.toISOString().slice(0, 10);
  return { start, end, key };
}

async function rollupPerPost({ start, end, key }: { start: Date; end: Date; key: string }) {
  const impressions = await db.postImpression.groupBy({
    by: ["postId"],
    where: { createdAt: { gte: start, lt: end } },
    _count: { id: true },
  });
  const likes = await db.like.groupBy({
    by: ["postId"],
    where: { createdAt: { gte: start, lt: end } },
    _count: { id: true },
  });
  const reposts = await db.repost.groupBy({
    by: ["postId"],
    where: { createdAt: { gte: start, lt: end } },
    _count: { id: true },
  });
  const replies = await db.post.groupBy({
    by: ["replyToId"],
    where: { replyToId: { not: null }, createdAt: { gte: start, lt: end } },
    _count: { id: true },
  });

  const replyMap = new Map<string, number>();
  for (const row of replies) {
    if (row.replyToId) replyMap.set(row.replyToId, row._count.id);
  }
  const postIds = new Set<string>([
    ...impressions.map((r) => r.postId),
    ...likes.map((r) => r.postId),
    ...reposts.map((r) => r.postId),
    ...replyMap.keys(),
  ]);

  for (const postId of postIds) {
    const views = impressions.find((r) => r.postId === postId)?._count.id ?? 0;
    const likeCount = likes.find((r) => r.postId === postId)?._count.id ?? 0;
    const repostCount = reposts.find((r) => r.postId === postId)?._count.id ?? 0;
    const replyCount = replyMap.get(postId) ?? 0;
    await db.dailyPostStat.upsert({
      where: { date_postId: { date: new Date(`${key}T00:00:00.000Z`), postId } },
      create: {
        date: new Date(`${key}T00:00:00.000Z`),
        postId,
        views,
        likes: likeCount,
        reposts: repostCount,
        replies: replyCount,
      },
      update: { views, likes: likeCount, reposts: repostCount, replies: replyCount },
    });
  }
  console.log(`[analytics] DailyPostStat: ${postIds.size} posts for ${key}`);
}

async function rollupPlatform({ start, end, key }: { start: Date; end: Date; key: string }) {
  const [dauRows, newUsers, newPosts, likes, reposts, replies, newMessages, reports, newSubs] =
    await Promise.all([
      db.postImpression.groupBy({
        by: ["userId"],
        where: { userId: { not: null }, createdAt: { gte: start, lt: end } },
      }),
      db.user.count({ where: { createdAt: { gte: start, lt: end } } }),
      db.post.count({ where: { createdAt: { gte: start, lt: end }, isDraft: false } }),
      db.like.count({ where: { createdAt: { gte: start, lt: end } } }),
      db.repost.count({ where: { createdAt: { gte: start, lt: end } } }),
      db.post.count({ where: { createdAt: { gte: start, lt: end }, replyToId: { not: null } } }),
      db.message.count({ where: { createdAt: { gte: start, lt: end } } }),
      db.report.count({ where: { createdAt: { gte: start, lt: end } } }),
      db.premiumSubscription.findMany({
        where: { createdAt: { gte: start, lt: end } },
        select: { tier: true },
      }),
    ]);

  const revenueCents = newSubs.reduce(
    (sum, s) => sum + (PREMIUM_PRICE_CENTS[s.tier] ?? 0),
    0
  );

  await db.dailyStat.upsert({
    where: { date: new Date(`${key}T00:00:00.000Z`) },
    create: {
      date: new Date(`${key}T00:00:00.000Z`),
      dau: dauRows.length,
      newUsers,
      newPosts,
      likes,
      reposts,
      replies,
      newMessages,
      reports,
      revenueCents,
    },
    update: {
      dau: dauRows.length,
      newUsers,
      newPosts,
      likes,
      reposts,
      replies,
      newMessages,
      reports,
      revenueCents,
    },
  });
  console.log(
    `[analytics] DailyStat ${key}: dau=${dauRows.length} newUsers=${newUsers} newPosts=${newPosts} revenue=${revenueCents}`
  );
}

async function main() {
  const dateArg = process.argv.find((a) => a.startsWith("--date="))?.split("=")[1];
  const range = dayRange(dateArg);
  console.log(`[analytics] rollup starting for ${range.key}`);
  await rollupPerPost(range);
  await rollupPlatform(range);
  console.log(`[analytics] rollup complete`);
  await db.$disconnect();
}

main().catch(async (e) => {
  console.error("[analytics] rollup failed:", e);
  await db.$disconnect();
  process.exit(1);
});
