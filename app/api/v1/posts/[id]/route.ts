import {
  apiResponse,
  assertRateLimit,
  NotFound,
  parseJson,
  parseParams,
  requireApiUser,
  withApi,
  ipFromRequest,
} from "@/lib/api";
import { editPostSchema, postIdParamsSchema } from "@/server/schemas";
import { editPost, getPost } from "@/features/posts/api";
import { getEditWindowMinutes, getMaxPostLength } from "@/features/premium/api";
import { trackPostImpression } from "@/features/analytics/api";
import { getSession } from "@/server/auth/session";

export const GET = withApi(async (request: Request, { params }: { params: Promise<Record<string, string>> }) => {
  await assertRateLimit(request, "posts:read");

  const { id } = parseParams(postIdParamsSchema, await params);
  const session = await getSession();
  const post = await getPost(id, session?.user.id);
  if (!post) throw NotFound("Post not found");

  await trackPostImpression({
    postId: id,
    viewerId: session?.user.id,
    ip: ipFromRequest(request),
  });

  return apiResponse({ post });
});

export const PATCH = withApi(async (request: Request, { params }: { params: Promise<Record<string, string>> }) => {
  const { user } = await requireApiUser();
  await assertRateLimit(request, "posts:edit", { userId: user.id, windowSeconds: 60, max: 30 });

  const { id } = parseParams(postIdParamsSchema, await params);
  const { content } = await parseJson(editPostSchema, request);
  const [editWindowMinutes, maxLength] = await Promise.all([
    getEditWindowMinutes(user.id),
    getMaxPostLength(user.id),
  ]);

  const post = await editPost(
    { postId: id, authorId: user.id, content },
    { editWindowMinutes, maxLength }
  );
  return apiResponse({ post });
});
