import {
  apiResponse,
  assertRateLimit,
  NotFound,
  parseJson,
  parseParams,
  requireApiUser,
  withApi,
} from "@/lib/api";
import { listIdParamsSchema, updateListSchema } from "@/server/schemas";
import { getList, updateList, deleteList } from "@/features/lists/api";
import { getSession } from "@/server/auth/session";

type RouteContext = { params: Promise<{ id: string }> };

export const GET = withApi(async (request: Request, ctx: RouteContext) => {
  await assertRateLimit(request, "lists:read");
  const { id } = parseParams(listIdParamsSchema, await ctx.params);

  const session = await getSession();
  const list = await getList(id, session?.user.id);
  if (!list) throw NotFound("List not found");

  return apiResponse({ list });
});

export const PATCH = withApi(async (request: Request, ctx: RouteContext) => {
  const { user } = await requireApiUser();
  const { id } = parseParams(listIdParamsSchema, await ctx.params);
  await assertRateLimit(request, "lists:update", { userId: user.id, windowSeconds: 60, max: 60 });

  const input = await parseJson(updateListSchema, request);
  const list = await updateList(id, user.id, input);

  return apiResponse({ list });
});

export const DELETE = withApi(async (request: Request, ctx: RouteContext) => {
  const { user } = await requireApiUser();
  const { id } = parseParams(listIdParamsSchema, await ctx.params);
  await assertRateLimit(request, "lists:delete", { userId: user.id, windowSeconds: 60, max: 60 });

  await deleteList(id, user.id);
  return apiResponse({ success: true });
});
