import { NextResponse } from "next/server";
import { apiError } from "./errors";
import type { PageInfo } from "./pagination";

/** Success envelope: `{ data, meta? }` per docs/architecture.md §5.2. */
export function apiResponse<T>(
  data: T,
  meta?: Record<string, unknown>,
  init?: ResponseInit
): NextResponse {
  return NextResponse.json(meta ? { data, meta } : { data }, init);
}

/** Paginated success envelope: `{ data, meta: { nextCursor, hasMore, count } }`. */
export function apiPaginated<T>(
  data: T[],
  meta: PageInfo & Record<string, unknown>,
  init?: ResponseInit
): NextResponse {
  return NextResponse.json({ data, meta }, init);
}

/** Wrap any handler so thrown ApiError/Zod errors become canonical responses. */
export function withApi<Args extends unknown[]>(
  handler: (...args: Args) => Promise<NextResponse | Response>
): (...args: Args) => Promise<NextResponse | Response> {
  return async (...args: Args) => {
    try {
      return await handler(...args);
    } catch (error) {
      return apiError(error);
    }
  };
}

export { apiError };
