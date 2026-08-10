import {
  apiPaginated,
  apiResponse,
  assertRateLimit,
  parseJson,
  parseQuery,
  requireApiUser,
  withApi,
} from "@/lib/api";
import { conversationsQuerySchema, createConversationSchema } from "@/server/schemas";
import { getConversations, getOrCreateDirectConversation } from "@/features/messages/api";

export const GET = withApi(async (request: Request) => {
  const { user } = await requireApiUser();
  await assertRateLimit(request, "messages:list", { userId: user.id });

  const { limit, cursor } = parseQuery(conversationsQuerySchema, new URL(request.url).searchParams);
  const result = await getConversations(user.id, cursor, limit);

  return apiPaginated(result.items, {
    nextCursor: result.nextCursor,
    hasMore: result.hasMore,
    count: result.items.length,
  });
});

export const POST = withApi(async (request: Request) => {
  const { user } = await requireApiUser();
  await assertRateLimit(request, "messages:create", { userId: user.id, windowSeconds: 60, max: 30 });

  const body = await parseJson(createConversationSchema, request);
  const conversationId = await getOrCreateDirectConversation(user.id, body.userId);

  return apiResponse({ conversationId }, undefined, { status: 201 });
});
