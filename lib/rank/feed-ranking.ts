/**
 * Feed ranking — engagement score with logarithmic scaling and time decay.
 * Mirrors the Reddit/HN gravity approach: newer and more-engaged posts rank
 * higher; engagement is compressed logarithmically so one viral post does not
 * drown the feed.
 */

export interface RankablePost {
  likeCount: number;
  repostCount: number;
  quoteCount: number;
  replyCount: number;
  viewCount: number;
  createdAt: Date | string;
}

const MINUTES = 60_000;
const HOURS = 60 * MINUTES;

/** Time after which a post is considered stale for trending (in ms). */
export const TRENDING_WINDOW = 48 * HOURS;
export const RECOMMENDED_WINDOW = 7 * 24 * HOURS;

/** Weighted engagement value, compressing raw counts to a comparable scale. */
export function engagementValue(post: RankablePost): number {
  return (
    post.likeCount * 1 +
    post.repostCount * 3 +
    post.quoteCount * 2.5 +
    post.replyCount * 1.5 +
    Math.log10(Math.max(1, post.viewCount)) * 2
  );
}

/**
 * Reddit-style score: engagement divided by a time-decay gravity term.
 * `ageHours` is floored to avoid an infinite boost for brand-new posts.
 */
export function engagementScore(post: RankablePost, now: number = Date.now()): number {
  const ageHours = Math.max(0, (now - new Date(post.createdAt).getTime()) / HOURS);
  const engagement = engagementValue(post);
  return engagement / Math.pow(ageHours + 2, 1.5);
}

/** Compose a stable, URL-safe sort key for ranked cursor pagination. */
export function encodeRankCursor(score: number, createdAt: Date): string {
  const payload = `${score.toFixed(6)}:${createdAt.toISOString()}`;
  return Buffer.from(payload).toString("base64url");
}

export function decodeRankCursor(cursor: string): { score: number; createdAt: Date } | null {
  try {
    const payload = Buffer.from(cursor, "base64url").toString("utf8");
    // Split on the FIRST colon only — ISO timestamps themselves contain colons.
    const sep = payload.indexOf(":");
    if (sep === -1) return null;
    const score = Number(payload.slice(0, sep));
    const createdAt = new Date(payload.slice(sep + 1));
    if (!Number.isFinite(score) || Number.isNaN(createdAt.getTime())) return null;
    return { score, createdAt };
  } catch {
    return null;
  }
}
