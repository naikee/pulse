import {
  apiResponse,
  assertRateLimit,
  parseJson,
  requireApiUser,
  withApi,
} from "@/lib/api";
import { createPostSchema } from "@/server/schemas";
import { createPost } from "@/features/posts/api";
import { getMaxPostLength } from "@/features/premium/api";

export const POST = withApi(async (request: Request) => {
  const { user } = await requireApiUser();
  await assertRateLimit(request, "posts:create", { userId: user.id, windowSeconds: 60, max: 30 });

  const body = await parseJson(createPostSchema, request);
  const maxLength = await getMaxPostLength(user.id);
  const post = await createPost(
    {
      authorId: user.id,
      content: body.content,
      isDraft: body.isDraft,
      scheduledFor: body.scheduledFor ? new Date(body.scheduledFor) : null,
    },
    { maxLength }
  );

  return apiResponse({ post }, undefined, { status: 201 });
});
