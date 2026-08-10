import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/server/db/prisma";
import { cleanupUsers, createTestUser, createTestPost } from "@/tests/factories/users";
import { getProfileAnalytics, trackPostImpression } from "@/features/analytics/api";

const PREFIX = "ita";

describe("analytics: impressions", () => {
  let author: Awaited<ReturnType<typeof createTestUser>>;
  let viewer: Awaited<ReturnType<typeof createTestUser>>;

  beforeAll(async () => {
    await cleanupUsers(PREFIX);
    author = await createTestUser(PREFIX);
    viewer = await createTestUser(PREFIX);
  });

  afterAll(async () => {
    await cleanupUsers(PREFIX);
  });

  it("records a viewer impression and bumps viewCount", async () => {
    const post = await createTestPost(author.id, "analytics post");
    await trackPostImpression({ postId: post.id, viewerId: viewer.id, ip: "10.0.0.1" });

    const row = await db.post.findUnique({ where: { id: post.id }, select: { viewCount: true } });
    expect(row?.viewCount).toBe(1);
    const impressions = await db.postImpression.count({ where: { postId: post.id } });
    expect(impressions).toBe(1);
  });

  it("skips the author's own views", async () => {
    const post = await createTestPost(author.id, "own view");
    await trackPostImpression({ postId: post.id, viewerId: author.id });
    const row = await db.post.findUnique({ where: { id: post.id }, select: { viewCount: true } });
    expect(row?.viewCount).toBe(0);
  });

  it("de-dupes rapid repeat views from the same IP", async () => {
    const post = await createTestPost(author.id, "dedupe");
    await trackPostImpression({ postId: post.id, viewerId: viewer.id, ip: "10.0.0.9" });
    await trackPostImpression({ postId: post.id, viewerId: viewer.id, ip: "10.0.0.9" });

    const impressions = await db.postImpression.count({ where: { postId: post.id } });
    expect(impressions).toBe(1);
  });
});

describe("analytics: profile rollup", () => {
  let author: Awaited<ReturnType<typeof createTestUser>>;

  beforeAll(async () => {
    await cleanupUsers(PREFIX);
    author = await createTestUser(PREFIX);
    const post = await createTestPost(author.id, "rollup target");
    await trackPostImpression({ postId: post.id, viewerId: author.id }); // skipped (own view)
    await trackPostImpression({ postId: post.id, ip: "10.1.1.1" }); // anonymous view counts
  });

  afterAll(async () => {
    await cleanupUsers(PREFIX);
  });

  it("reports totals, series, and top posts for the author", async () => {
    const analytics = await getProfileAnalytics(author.id, 30);
    expect(analytics.totals.views).toBe(1);
    expect(analytics.totals.impressions).toBe(1);
    expect(analytics.totals.posts).toBe(1);
    expect(analytics.totals.engagementRate).toBeTypeOf("number");
    expect(analytics.series).toHaveLength(30);
    expect(analytics.topPosts[0]?.views).toBe(1);
  });

  it("returns zeroed totals for a user with no posts", async () => {
    const nobody = await createTestUser(PREFIX);
    const analytics = await getProfileAnalytics(nobody.id, 7);
    expect(analytics.totals.views).toBe(0);
    expect(analytics.totals.posts).toBe(0);
    expect(analytics.series).toHaveLength(7);
  });
});
