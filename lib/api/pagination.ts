import { BadRequest } from "./errors";

export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 100;

/**
 * Opaque, URL-safe cursor: base64url of the ISO-8601 sort key.
 * base64url avoids `+`, `/`, `=` which break URL query-string round trips.
 * The same format is used by server actions and REST reads so cursors stay
 * interchangeable between the two surfaces.
 */
export function encodeCursor(date: Date): string {
  return Buffer.from(date.toISOString()).toString("base64url");
}

export function decodeCursor(cursor: string): Date | null {
  try {
    // Accept both base64url and legacy standard-base64 cursors.
    const normalized = cursor.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized + "=".repeat(((4 - (normalized.length % 4)) % 4));
    const iso = Buffer.from(padded, "base64").toString("utf8");
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? null : date;
  } catch {
    return null;
  }
}

/** Decode a client-supplied cursor or throw 400 when it is malformed. */
export function requireValidCursor(cursor: string): Date {
  const date = decodeCursor(cursor);
  if (!date) throw BadRequest("Invalid cursor");
  return date;
}

/** Normalize a raw limit value into the accepted range. */
export function normalizeLimit(raw?: string | null): number {
  if (raw === undefined || raw === null || raw === "") return DEFAULT_LIMIT;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > MAX_LIMIT) {
    throw BadRequest("limit must be an integer between 1 and " + MAX_LIMIT);
  }
  return parsed;
}

export interface PageInfo {
  nextCursor: string | null;
  hasMore: boolean;
  count: number;
}

/**
 * Build pagination metadata from a `take: limit + 1` result set.
 * `encode` extracts the sort key from the last item to continue from.
 */
export function buildPageInfo<T>(
  rows: T[],
  limit: number,
  encode: (item: T) => Date
): { items: T[]; meta: PageInfo } {
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  return {
    items,
    meta: {
      nextCursor: hasMore && items.length > 0 ? encodeCursor(encode(items[items.length - 1]!)) : null,
      hasMore,
      count: items.length,
    },
  };
}
