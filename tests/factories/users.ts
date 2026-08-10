import { db } from "@/server/db/prisma";
import { createPost } from "@/features/posts/api";

export interface TestUser {
  id: string;
  email: string;
  username: string;
  profileId: string;
}

let counter = 0;

export function uniqueStem(prefix: string): string {
  counter += 1;
  return `${prefix}-${Date.now()}-${counter}`;
}

export async function createTestUser(prefix = "test"): Promise<TestUser> {
  const stem = uniqueStem(prefix);
  const email = `${stem}@test.dev`;
  const username = `${stem}`.replace(/-/g, "_");

  const user = await db.user.create({
    data: {
      name: `Test ${stem}`,
      email,
      emailVerified: true,
    },
  });
  const profile = await db.profile.create({
    data: {
      userId: user.id,
      username,
      displayName: `Test ${stem}`,
    },
  });
  return { id: user.id, email, username, profileId: profile.id };
}

export async function createTestPost(authorId: string, content: string) {
  return createPost({ authorId, content });
}

export async function cleanupUsers(prefix: string): Promise<void> {
  const users = await db.user.findMany({
    where: { email: { startsWith: `${prefix}-` } },
    select: { id: true },
  });
  if (users.length === 0) return;
  await db.user.deleteMany({ where: { id: { in: users.map((u) => u.id) } } });
}
