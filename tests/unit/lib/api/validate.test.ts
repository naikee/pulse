import { describe, expect, it } from "vitest";
import { z } from "zod";
import { ApiError, parseJson, parseParams, parseQuery } from "@/lib/api";

const schema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().optional(),
});

describe("parseQuery", () => {
  it("parses and coerces query params", () => {
    const out = parseQuery(schema, new URLSearchParams("limit=5&q=hello"));
    expect(out).toEqual({ limit: 5, q: "hello" });
  });

  it("applies defaults for missing fields", () => {
    const out = parseQuery(schema, new URLSearchParams());
    expect(out.limit).toBe(20);
    expect(out.q).toBeUndefined();
  });

  it("throws 422 ApiError on invalid values", () => {
    try {
      parseQuery(schema, new URLSearchParams("limit=banana"));
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(ApiError);
      expect((e as ApiError).code).toBe("UNPROCESSABLE_ENTITY");
    }
  });
});

describe("parseParams", () => {
  const paramsSchema = z.object({ id: z.string().min(1) });

  it("parses route params", () => {
    expect(parseParams(paramsSchema, { id: "abc" })).toEqual({ id: "abc" });
  });

  it("throws 422 when params are missing", () => {
    try {
      parseParams(paramsSchema, {});
      expect.unreachable();
    } catch (e) {
      expect((e as ApiError).code).toBe("UNPROCESSABLE_ENTITY");
    }
  });
});

describe("parseJson", () => {
  it("parses valid JSON bodies", async () => {
    const body = new Request("http://localhost/x", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ a: 1 }),
    });
    const out = await parseJson(z.object({ a: z.number() }), body);
    expect(out).toEqual({ a: 1 });
  });

  it("throws 400 on malformed JSON", async () => {
    const body = new Request("http://localhost/x", {
      method: "POST",
      body: "{not json",
    });
    try {
      await parseJson(z.object({}), body);
      expect.unreachable();
    } catch (e) {
      expect((e as ApiError).code).toBe("BAD_REQUEST");
    }
  });
});
