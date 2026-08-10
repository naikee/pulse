import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/server/db/prisma";
import { cleanupUsers, createTestUser } from "@/tests/factories/users";
import { getVerificationState, requestVerification } from "@/features/verification/api";

const PREFIX = "itv";

describe("verification requests", () => {
  let user: Awaited<ReturnType<typeof createTestUser>>;

  beforeAll(async () => {
    await cleanupUsers(PREFIX);
    user = await createTestUser(PREFIX);
  });

  afterAll(async () => {
    await cleanupUsers(PREFIX);
  });

  it("starts unverified with no request", async () => {
    const state = await getVerificationState(user.id);
    expect(state.isVerified).toBe(false);
    expect(state.request?.status ?? null).toBeNull();
  });

  it("creates a pending request", async () => {
    const state = await requestVerification(user.id, {
      category: "Creator",
      evidenceUrl: "https://example.com/profile",
      bio: "I make things",
    });
    expect(state.status).toBe("PENDING");
    expect(state.isVerified).toBe(false);

    const row = await db.verificationRequest.findFirst({
      where: { userId: user.id },
      orderBy: { submittedAt: "desc" },
    });
    expect(row?.category).toBe("Creator");
    expect(row?.evidenceUrl).toBe("https://example.com/profile");
  });

  it("blocks duplicate pending requests", async () => {
    await expect(requestVerification(user.id, { category: "Creator" })).rejects.toMatchObject({ code: "CONFLICT" });
  });
});
