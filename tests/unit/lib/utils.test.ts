import { describe, expect, it } from "vitest";
import { cn, formatCount, formatDate, formatRelativeTime } from "@/lib/utils";

describe("cn", () => {
  it("joins class names and merges tailwind conflicts", () => {
    expect(cn("a", "b")).toBe("a b");
    expect(cn("px-2", "px-4")).toBe("px-4");
    expect(cn("a", false && "b", null, undefined, "")).toBe("a");
  });
});

describe("formatCount", () => {
  it("keeps small numbers as-is", () => {
    expect(formatCount(0)).toBe("0");
    expect(formatCount(42)).toBe("42");
    expect(formatCount(999)).toBe("999");
  });

  it("formats thousands as K", () => {
    expect(formatCount(1000)).toBe("1.0K");
    expect(formatCount(1500)).toBe("1.5K");
  });

  it("formats millions as M", () => {
    expect(formatCount(1_000_000)).toBe("1.0M");
    expect(formatCount(2_500_000)).toBe("2.5M");
  });
});

describe("formatDate", () => {
  it("formats a date as month + year", () => {
    const d = new Date("2026-08-09T12:00:00Z");
    expect(formatDate(d)).toBe("August 2026");
  });

  it("accepts ISO strings", () => {
    expect(formatDate("2026-08-09T12:00:00Z")).toBe("August 2026");
  });
});

describe("formatRelativeTime", () => {
  const now = new Date();

  it("formats sub-minute as now", () => {
    expect(formatRelativeTime(new Date(now.getTime() - 30_000))).toBe("now");
  });

  it("formats minutes ago", () => {
    expect(formatRelativeTime(new Date(now.getTime() - 5 * 60_000))).toBe("5m");
  });

  it("formats hours ago", () => {
    expect(formatRelativeTime(new Date(now.getTime() - 3 * 3_600_000))).toBe("3h");
  });

  it("formats days ago", () => {
    expect(formatRelativeTime(new Date(now.getTime() - 2 * 86_400_000))).toBe("2d");
  });
});
