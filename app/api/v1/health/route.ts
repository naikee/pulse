import { apiResponse, withApi } from "@/lib/api";
import { db } from "@/server/db/prisma";

export const GET = withApi(async () => {
  try {
    await db.$queryRaw`SELECT 1`;
    return apiResponse({ status: "ok", db: "ok", timestamp: new Date().toISOString() });
  } catch {
    return apiResponse(
      { status: "degraded", db: "error", timestamp: new Date().toISOString() },
      undefined,
      { status: 503 }
    );
  }
});
