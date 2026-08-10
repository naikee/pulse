import {
  apiPaginated,
  apiResponse,
  assertRateLimit,
  NotFound,
  parseJson,
  parseParams,
  parseQuery,
  requireApiUser,
  withApi,
} from "@/lib/api";
import { postIdParamsSchema, postRepliesQuerySchema, createReplySchema } from "@/server/schemas";
import { getPost, getReplies, createReply } from "@/features/posts/api";
import { getMaxPostLength } from "@/features/premium/api";
import { getSession } from "@/server/auth/session";

export const GET = withApi(async (request: Request, { params }: { params: Promise<Record<string, string>> }) => {
  await assertRateLimit(request, "posts:read");

  const { id } = parseParams(postIdParamsSchema, await params);
  const { limit, cursor } = parseQuery(postRepliesQuerySchema, new URL(request.url).searchParams);
  const session = await getSession();

  const post = await getPost(id, session?.user.id);
  if (!post) throw NotFound("Post not found");

  const result = await getReplies(id, cursor, limit, session?.user.id);
  return apiPaginated(result.items, {
    nextCursor: result.nextCursor,
    hasMore: result.hasMore,
    count: result.items.length,
  });
});

export const POST = withApi(async (request: Request, { params }: { params: Promise<Record<string, string>> }) => {
  const { user } = await requireApiUser();
  await assertRateLimit(request, "posts:reply", { userId: user.id, windowSeconds: 60, max: 60 });

  const { id: postId } = parseParams(postIdParamsSchema, await params);
  const { content } = await parseJson(createReplySchema, request);
  const maxLength = await getMaxPostLength(user.id);
  const reply = await createReply({ authorId: user.id, postId, content }, { maxLength });

  return apiResponse({ reply }, undefined, { status: 201 });
});
