import {
  apiPaginated,
  apiResponse,
  assertRateLimit,
  parseJson,
  parseParams,
  parseQuery,
  requireApiUser,
  withApi,
} from "@/lib/api";
import {
  conversationIdParamsSchema,
  createMessageSchema,
  messagesQuerySchema,
} from "@/server/schemas";
import { getMessages, sendMessage } from "@/features/messages/api";

type RouteContext = { params: Promise<{ id: string }> };

export const GET = withApi(async (request: Request, ctx: RouteContext) => {
  const { user } = await requireApiUser();
  const { id } = parseParams(conversationIdParamsSchema, await ctx.params);
  await assertRateLimit(request, "messages:read", { userId: user.id });

  const { limit, cursor } = parseQuery(messagesQuerySchema, new URL(request.url).searchParams);
  const result = await getMessages(user.id, id, cursor, limit);

  return apiPaginated(result.items, {
    nextCursor: result.nextCursor,
    hasMore: result.hasMore,
    count: result.items.length,
  });
});

export const POST = withApi(async (request: Request, ctx: RouteContext) => {
  const { user } = await requireApiUser();
  const { id } = parseParams(conversationIdParamsSchema, await ctx.params);
  await assertRateLimit(request, "messages:send", { userId: user.id, windowSeconds: 60, max: 60 });

  const body = await parseJson(createMessageSchema, request);
  const message = await sendMessage(user.id, id, body.content);

  return apiResponse({ message }, undefined, { status: 201 });
});
