import { apiResponse, assertRateLimit, NotFound, parseParams, withApi } from "@/lib/api";
import { usernameParamsSchema } from "@/server/schemas";
import { getProfileByUsername } from "@/features/profiles/api";

export const GET = withApi(
  async (request: Request, { params }: { params: Promise<{ username: string }> }) => {
    await assertRateLimit(request, "users:read");

    const { username } = parseParams(usernameParamsSchema, await params);
    const profile = await getProfileByUsername(username);
    if (!profile) throw NotFound("User not found");

    return apiResponse({ profile });
  }
);
