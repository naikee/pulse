import { describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";
import {
  ApiError,
  HTTP_STATUS,
  BadRequest,
  Conflict,
  Forbidden,
  NotFound,
  RateLimited,
  Unauthorized,
  Unprocessable,
  apiError,
  toApiError,
} from "@/lib/api";

describe("ApiError constructors", () => {
  it("builds errors with the correct code and status", () => {
    expect(BadRequest("nope").code).toBe("BAD_REQUEST");
    expect(Unauthorized().code).toBe("UNAUTHORIZED");
    expect(Forbidden().code).toBe("FORBIDDEN");
    expect(NotFound("missing").message).toBe("missing");
    expect(Conflict().code).toBe("CONFLICT");
    expect(Unprocessable().code).toBe("UNPROCESSABLE_ENTITY");
    expect(HTTP_STATUS.NOT_FOUND).toBe(404);
    expect(HTTP_STATUS.RATE_LIMITED).toBe(429);
  });

  it("carries details and retry-after", () => {
    const err = Unprocessable("bad", { fields: { x: ["required"] } });
    expect(err.details).toEqual({ fields: { x: ["required"] } });

    const limited = RateLimited(12);
    expect(limited.retryAfter).toBe(12);
    expect(limited.message).toBe("Too many requests");
  });

  it("defaults message to the code when omitted", () => {
    expect(new ApiError("CONFLICT").message).toBe("CONFLICT");
  });
});

describe("toApiError", () => {
  it("passes ApiError through unchanged", () => {
    const err = NotFound("gone");
    expect(toApiError(err)).toBe(err);
  });

  it("converts ZodError to 422 with flattened details", () => {
    const zod = new ZodError([{ code: "invalid_type", expected: "string", received: "number", path: ["email"], message: "Expected string" }]);
    const err = toApiError(zod);
    expect(err.code).toBe("UNPROCESSABLE_ENTITY");
    expect(err.message).toBe("Validation failed");
    expect(err.details).toHaveProperty("fields");
  });

  it("converts unknown errors to 500", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const err = toApiError(new Error("boom"));
    expect(err.code).toBe("INTERNAL_SERVER_ERROR");
    expect(err.message).toBe("Internal server error");
    spy.mockRestore();
  });
});

describe("apiError", () => {
  it("serializes the canonical error envelope", async () => {
    const res = apiError(RateLimited(7, "slow down"));
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("7");
    const body = await res.json();
    expect(body.error.code).toBe("RATE_LIMITED");
    expect(body.error.message).toBe("slow down");
  });
});
