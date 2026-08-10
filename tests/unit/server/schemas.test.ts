import { describe, expect, it } from "vitest";
import {
  analyticsQuerySchema,
  createPostSchema,
  editPostSchema,
  postIdParamsSchema,
  premiumTierSchema,
  reportBodySchema,
  usernameParamsSchema,
  verificationRequestSchema,
} from "@/server/schemas";
import { POST_MAX_LENGTH, POST_MAX_LENGTH_PREMIUM } from "@/server/schemas/post";

describe("usernameParamsSchema", () => {
  it("accepts letters, numbers, underscores", () => {
    expect(usernameParamsSchema.parse({ username: "john_doe1" }).username).toBe("john_doe1");
  });

  it("rejects spaces and symbols", () => {
    expect(() => usernameParamsSchema.parse({ username: "john doe" })).toThrow();
    expect(() => usernameParamsSchema.parse({ username: "john!" })).toThrow();
  });

  it("rejects empty and over-long usernames", () => {
    expect(() => usernameParamsSchema.parse({ username: "" })).toThrow();
    expect(() => usernameParamsSchema.parse({ username: "a".repeat(65) })).toThrow();
  });
});

describe("createPostSchema", () => {
  it("accepts valid content and normalizes whitespace", () => {
    const out = createPostSchema.parse({ content: "  hello world  " });
    expect(out.content).toBe("hello world");
  });

  it("rejects empty posts", () => {
    expect(() => createPostSchema.parse({ content: "   " })).toThrow();
  });

  it("enforces the premium length ceiling", () => {
    expect(() => createPostSchema.parse({ content: "x".repeat(POST_MAX_LENGTH_PREMIUM + 1) })).toThrow();
    expect(createPostSchema.parse({ content: "x".repeat(POST_MAX_LENGTH_PREMIUM) }).content).toHaveLength(
      POST_MAX_LENGTH_PREMIUM
    );
  });

  it("rejects draft flag type errors", () => {
    expect(() => createPostSchema.parse({ content: "ok", isDraft: "yes" })).toThrow();
  });
});

describe("editPostSchema", () => {
  it("accepts valid edits", () => {
    expect(editPostSchema.parse({ content: "edited" }).content).toBe("edited");
  });

  it("rejects empty edits", () => {
    expect(() => editPostSchema.parse({ content: "" })).toThrow();
  });
});

describe("postIdParamsSchema", () => {
  it("requires a non-empty id", () => {
    expect(postIdParamsSchema.parse({ id: "abc" }).id).toBe("abc");
    expect(() => postIdParamsSchema.parse({ id: "" })).toThrow();
  });
});

describe("premiumTierSchema", () => {
  it("accepts the two tiers", () => {
    expect(premiumTierSchema.parse({ tier: "PREMIUM" }).tier).toBe("PREMIUM");
    expect(premiumTierSchema.parse({ tier: "PREMIUM_PLUS" }).tier).toBe("PREMIUM_PLUS");
  });

  it("rejects unknown tiers", () => {
    expect(() => premiumTierSchema.parse({ tier: "PLATINUM" })).toThrow();
  });
});

describe("analyticsQuerySchema", () => {
  it("defaults to 30 days and coerces integers", () => {
    expect(analyticsQuerySchema.parse({}).days).toBe(30);
    expect(analyticsQuerySchema.parse({ days: "7" }).days).toBe(7);
  });

  it("clamps to the allowed window", () => {
    expect(() => analyticsQuerySchema.parse({ days: 0 })).toThrow();
    expect(() => analyticsQuerySchema.parse({ days: 91 })).toThrow();
  });
});

describe("reportBodySchema", () => {
  it("accepts a valid report", () => {
    const out = reportBodySchema.parse({ targetType: "POST", targetId: "p1", reason: "SPAM" });
    expect(out.targetType).toBe("POST");
  });

  it("rejects unknown reason and target types", () => {
    expect(() => reportBodySchema.parse({ targetType: "POST", targetId: "p1", reason: "MEAN" })).toThrow();
    expect(() => reportBodySchema.parse({ targetType: "THING", targetId: "p1", reason: "SPAM" })).toThrow();
  });
});

describe("verificationRequestSchema", () => {
  it("accepts a minimal request", () => {
    expect(verificationRequestSchema.parse({ category: "Creator" }).category).toBe("Creator");
  });

  it("requires a category and validates evidence URL", () => {
    expect(() => verificationRequestSchema.parse({ category: "" })).toThrow();
    expect(() => verificationRequestSchema.parse({ category: "Creator", evidenceUrl: "not-a-url" })).toThrow();
  });
});

describe("post length constants", () => {
  it("keeps the free ceiling below the premium ceiling", () => {
    expect(POST_MAX_LENGTH).toBeLessThan(POST_MAX_LENGTH_PREMIUM);
  });
});
