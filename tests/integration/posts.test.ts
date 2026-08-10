import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/server/db/prisma";
import { cleanupUsers, createTestUser, createTestPost, uniqueStem } from "@/tests/factories/users";
import { editPost } from "@/features/posts/api";

const PREFIX = "itp";

describe("posts: hashtag counters", () => {
  let author: Awaited<ReturnType<typeof createTestUser>>;

  beforeAll(async () => {
    await cleanupUsers(PREFIX);
    author = await createTestUser(PREFIX);
  });

  afterAll(async () => {
    await cleanupUsers(PREFIX);
  });

  it("counts a brand-new hashtag starting at 1", async () => {
    const tag = uniqueStem("newtag").replace(/-/g, "_");
    await createTestPost(author.id, `hello #${tag}`);
    const row = await db.hashtag.findUnique({ where: { name: tag } });
    expect(row?.postCount).toBe(1);
  });

  it("increments an existing hashtag on a second post", async () => {
    const tag = uniqueStem("sameday").replace(/-/g, "_");
    await createTestPost(author.id, `post one #${tag}`);
    await createTestPost(author.id, `post two #${tag}`);
    const row = await db.hashtag.findUnique({ where: { name: tag } });
    expect(row?.postCount).toBe(2);
  });

  it("keeps count stable when an edit keeps a hashtag (no double count)", async () => {
    const tag = uniqueStem("keep").replace(/-/g, "_");
    const post = await createTestPost(author.id, `original #${tag}`);
    await editPost(
      { postId: post.id, authorId: author.id, content: `rewritten #${tag} still there` },
      { editWindowMinutes: 60 }
    );
    const row = await db.hashtag.findUnique({ where: { name: tag } });
    expect(row?.postCount).toBe(1);
  });

  it("decrements a hashtag when an edit removes it, never going negative", async () => {
    const keep = uniqueStem("keep2").replace(/-/g, "_");
    const drop = uniqueStem("drop").replace(/-/g, "_");
    const post = await createTestPost(author.id, `has #${keep} and #${drop}`);
    await editPost(
      { postId: post.id, authorId: author.id, content: `only #${keep} remains` },
      { editWindowMinutes: 60 }
    );
    const keepRow = await db.hashtag.findUnique({ where: { name: keep } });
    const dropRow = await db.hashtag.findUnique({ where: { name: drop } });
    expect(keepRow?.postCount).toBe(1);
    expect(dropRow?.postCount).toBe(0);
  });

  it("increments a hashtag when an edit adds it", async () => {
    const tag = uniqueStem("added").replace(/-/g, "_");
    const post = await createTestPost(author.id, "no tags yet");
    await editPost(
      { postId: post.id, authorId: author.id, content: `now tagged #${tag}` },
      { editWindowMinutes: 60 }
    );
    const row = await db.hashtag.findUnique({ where: { name: tag } });
    expect(row?.postCount).toBe(1);
  });

  it("strips all tags down to zero", async () => {
    const tag = uniqueStem("strip").replace(/-/g, "_");
    const post = await createTestPost(author.id, `tagged #${tag}`);
    await editPost(
      { postId: post.id, authorId: author.id, content: "no tags" },
      { editWindowMinutes: 60 }
    );
    const row = await db.hashtag.findUnique({ where: { name: tag } });
    expect(row?.postCount).toBe(0);
  });
});

describe("posts: edit permissions and window", () => {
  let owner: Awaited<ReturnType<typeof createTestUser>>;
  let other: Awaited<ReturnType<typeof createTestUser>>;

  beforeAll(async () => {
    await cleanupUsers(PREFIX);
    owner = await createTestUser(PREFIX);
    other = await createTestUser(PREFIX);
  });

  afterAll(async () => {
    await cleanupUsers(PREFIX);
  });

  it("rejects edits without an active premium window", async () => {
    const post = await createTestPost(owner.id, "original");
    await expect(
      editPost({ postId: post.id, authorId: owner.id, content: "edited" }, { editWindowMinutes: 0 })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("rejects edits from a different author", async () => {
    const post = await createTestPost(owner.id, "mine");
    await expect(
      editPost({ postId: post.id, authorId: other.id, content: "hijack" }, { editWindowMinutes: 60 })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("rejects edits past the window deadline", async () => {
    const post = await createTestPost(owner.id, "old");
    await db.post.update({ where: { id: post.id }, data: { createdAt: new Date(Date.now() - 10 * 60_000) } });
    await expect(
      editPost({ postId: post.id, authorId: owner.id, content: "too late" }, { editWindowMinutes: 5 })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("enforces the maxLength option", async () => {
    const post = await createTestPost(owner.id, "short");
    await expect(
      editPost({ postId: post.id, authorId: owner.id, content: "x".repeat(5001) }, { editWindowMinutes: 60, maxLength: 1000 })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
});
