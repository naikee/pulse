import { describe, expect, it } from "vitest";
import {
  DEFAULT_LIMIT,
  MAX_LIMIT,
  BadRequest,
  buildPageInfo,
  decodeCursor,
  encodeCursor,
  normalizeLimit,
  requireValidCursor,
} from "@/lib/api";

describe("cursor encoding", () => {
  it("round-trips a date through encode/decode", () => {
    const d = new Date("2026-08-09T12:00:00.000Z");
    const cursor = encodeCursor(d);
    expect(decodeCursor(cursor)?.toISOString()).toBe(d.toISOString());
  });

  it("cursor is URL-safe (no +, /, =)", () => {
    const cursor = encodeCursor(new Date("2026-08-09T12:00:00.000Z"));
    expect(cursor).not.toMatch(/[+/=]/);
  });

  it("returns null for garbage", () => {
    expect(decodeCursor("not-a-cursor")).toBeNull();
    expect(decodeCursor("")).toBeNull();
  });

  it("accepts legacy standard-base64 cursors", () => {
    const iso = new Date("2026-08-09T12:00:00.000Z").toISOString();
    const legacy = Buffer.from(iso).toString("base64");
    expect(decodeCursor(legacy)?.toISOString()).toBe(iso);
  });

  it("requireValidCursor throws 400 for malformed input", () => {
    expect(() => requireValidCursor("garbage")).toThrow(BadRequest("Invalid cursor"));
  });
});

describe("normalizeLimit", () => {
  it("defaults when empty", () => {
    expect(normalizeLimit()).toBe(DEFAULT_LIMIT);
    expect(normalizeLimit(null)).toBe(DEFAULT_LIMIT);
    expect(normalizeLimit("")).toBe(DEFAULT_LIMIT);
  });

  it("parses valid integers", () => {
    expect(normalizeLimit("5")).toBe(5);
    expect(normalizeLimit(String(MAX_LIMIT))).toBe(MAX_LIMIT);
  });

  it("rejects out-of-range or non-integer values", () => {
    expect(() => normalizeLimit("0")).toThrow();
    expect(() => normalizeLimit(String(MAX_LIMIT + 1))).toThrow();
    expect(() => normalizeLimit("abc")).toThrow();
    expect(() => normalizeLimit("1.5")).toThrow();
  });
});

describe("buildPageInfo", () => {
  it("marks more pages when rows exceed the limit", () => {
    const rows = [{ at: new Date("2026-08-09T00:00:00Z") }, { at: new Date("2026-08-08T00:00:00Z") }];
    const { items, meta } = buildPageInfo(rows, 1, (r) => r.at);
    expect(items).toHaveLength(1);
    expect(meta.hasMore).toBe(true);
    expect(meta.nextCursor).not.toBeNull();
    expect(meta.count).toBe(1);
  });

  it("returns no next cursor when the page is exhausted", () => {
    const rows = [{ at: new Date("2026-08-09T00:00:00Z") }];
    const { meta } = buildPageInfo(rows, 2, (r) => r.at);
    expect(meta.hasMore).toBe(false);
    expect(meta.nextCursor).toBeNull();
  });
});
