import {
  apiResponse,
  assertRateLimit,
  parseJson,
  requireApiUser,
  withApi,
} from "@/lib/api";
import { createListSchema } from "@/server/schemas";
import { getMyLists, createList } from "@/features/lists/api";

export const GET = withApi(async (request: Request) => {
  const { user } = await requireApiUser();
  await assertRateLimit(request, "lists:read", { userId: user.id });

  const lists = await getMyLists(user.id);
  return apiResponse({ lists });
});

export const POST = withApi(async (request: Request) => {
  const { user } = await requireApiUser();
  await assertRateLimit(request, "lists:create", { userId: user.id, windowSeconds: 60, max: 20 });

  const input = await parseJson(createListSchema, request);
  const list = await createList({ ownerId: user.id, ...input });

  return apiResponse({ list }, undefined, { status: 201 });
});
