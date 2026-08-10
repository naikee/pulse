import {
  assertRateLimit,
  parseParams,
  requireApiUser,
  withApi,
} from "@/lib/api";
import { conversationIdParamsSchema } from "@/server/schemas";
import { markConversationRead } from "@/features/messages/api";

type RouteContext = { params: Promise<{ id: string }> };

export const PUT = withApi(async (_request: Request, ctx: RouteContext) => {
  const { user } = await requireApiUser();
  const { id } = parseParams(conversationIdParamsSchema, await ctx.params);
  await assertRateLimit(_request, "messages:read", { userId: user.id });

  await markConversationRead(user.id, id);
  return new Response(null, { status: 204 });
});
