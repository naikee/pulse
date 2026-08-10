"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSession } from "@/server/auth/session";
import { ApiError, assertActionRateLimit } from "@/lib/api";
import { createPost, createReply } from "@/features/posts/api";
import { createPostSchema, createReplySchema } from "@/server/schemas";
import { getMaxPostLength } from "@/features/premium/api";

export type ActionResult = { ok: true } | { ok: false; error: string };

function toActionResult(error: unknown): ActionResult {
  if (error instanceof ApiError) return { ok: false, error: error.message };
  if (error instanceof z.ZodError) {
    return { ok: false, error: error.issues[0]?.message ?? "Invalid input" };
  }
  console.error("Post action failed:", error);
  return { ok: false, error: "Something went wrong. Please try again." };
}

export type CreatePostActionResult = ActionResult & { postId?: string };

export async function createPostAction(input: {
  content: string;
  scheduledFor?: string | null;
  isDraft?: boolean;
}): Promise<CreatePostActionResult> {
  try {
    const { user } = await requireSession();
    await assertActionRateLimit(user.id, "posts:create", { windowSeconds: 60, max: 30 });

    const parsed = createPostSchema.parse(input);
    const maxLength = await getMaxPostLength(user.id);
    const post = await createPost(
      {
        authorId: user.id,
        content: parsed.content,
        isDraft: parsed.isDraft,
        scheduledFor: parsed.scheduledFor ? new Date(parsed.scheduledFor) : null,
      },
      { maxLength }
    );

    revalidatePath("/home");
    return { ok: true, postId: post.id };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function createReplyAction(
  postId: string,
  content: string
): Promise<ActionResult> {
  try {
    const { user } = await requireSession();
    await assertActionRateLimit(user.id, "posts:reply", { windowSeconds: 60, max: 60 });

    const parsed = createReplySchema.parse({ content });
    const maxLength = await getMaxPostLength(user.id);
    await createReply({ authorId: user.id, postId, content: parsed.content }, { maxLength });

    revalidatePath(`/post/${postId}`);
    return { ok: true };
  } catch (error) {
    return toActionResult(error);
  }
}
