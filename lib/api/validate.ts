import type { z, ZodTypeAny } from "zod";
import { BadRequest, toApiError } from "./errors";

/**
 * Zod parsing helpers for Route Handlers. Failures throw ApiError(422) with
 * flattened field errors — see docs/architecture.md §5.2.
 * Output types are inferred via `z.output<S>` so schema defaults are reflected
 * in the returned type.
 */

export async function parseJson<S extends ZodTypeAny>(
  schema: S,
  request: Request
): Promise<z.output<S>> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw BadRequest("Invalid JSON body");
  }
  const result = schema.safeParse(body);
  if (!result.success) throw toApiError(result.error);
  return result.data;
}

export function parseQuery<S extends ZodTypeAny>(
  schema: S,
  searchParams: URLSearchParams
): z.output<S> {
  const result = schema.safeParse(Object.fromEntries(searchParams));
  if (!result.success) throw toApiError(result.error);
  return result.data;
}

export function parseParams<S extends ZodTypeAny>(
  schema: S,
  params: Record<string, string | string[]>
): z.output<S> {
  const result = schema.safeParse(params);
  if (!result.success) throw toApiError(result.error);
  return result.data;
}
