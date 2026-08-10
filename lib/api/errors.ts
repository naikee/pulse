import { ZodError } from "zod";
import { NextResponse } from "next/server";

/**
 * Canonical API error codes and their HTTP status mapping.
 * See docs/architecture.md §5.2 for the wire format:
 * `{ "error": { "code", "message", "details?" } }`
 */
export const HTTP_STATUS = {
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  METHOD_NOT_ALLOWED: 405,
  CONFLICT: 409,
  UNPROCESSABLE_ENTITY: 422,
  RATE_LIMITED: 429,
  INTERNAL_SERVER_ERROR: 500,
} as const;

export type ApiErrorCode = keyof typeof HTTP_STATUS;

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly details?: Record<string, unknown>;
  readonly retryAfter?: number;

  constructor(
    code: ApiErrorCode,
    message?: string,
    details?: Record<string, unknown>,
    retryAfter?: number
  ) {
    super(message ?? code);
    this.name = "ApiError";
    this.code = code;
    this.details = details;
    this.retryAfter = retryAfter;
  }
}

export const BadRequest = (message?: string, details?: Record<string, unknown>) =>
  new ApiError("BAD_REQUEST", message, details);
export const Unauthorized = (message?: string) => new ApiError("UNAUTHORIZED", message);
export const Forbidden = (message?: string) => new ApiError("FORBIDDEN", message);
export const NotFound = (message?: string) => new ApiError("NOT_FOUND", message);
export const MethodNotAllowed = (message?: string) =>
  new ApiError("METHOD_NOT_ALLOWED", message);
export const Conflict = (message?: string, details?: Record<string, unknown>) =>
  new ApiError("CONFLICT", message, details);
export const Unprocessable = (message?: string, details?: Record<string, unknown>) =>
  new ApiError("UNPROCESSABLE_ENTITY", message, details);
export const RateLimited = (retryAfter: number, message?: string) =>
  new ApiError("RATE_LIMITED", message ?? "Too many requests", undefined, retryAfter);

/**
 * Normalize any thrown value into an ApiError. Zod failures surface as 422 with
 * flattened field errors; unexpected errors become 500 and are logged server-side.
 */
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;

  if (error instanceof ZodError) {
    return new ApiError("UNPROCESSABLE_ENTITY", "Validation failed", {
      fields: error.flatten(),
    });
  }

  console.error("[API]", error);
  return new ApiError("INTERNAL_SERVER_ERROR", "Internal server error");
}

/** Serialize an error into the canonical REST error envelope. */
export function apiError(error: unknown): NextResponse {
  const apiErr = toApiError(error);
  const headers: Record<string, string> = {};
  if (apiErr.retryAfter !== undefined) headers["Retry-After"] = String(apiErr.retryAfter);
  return NextResponse.json(
    {
      error: {
        code: apiErr.code,
        message: apiErr.message,
        ...(apiErr.details ? { details: apiErr.details } : {}),
      },
    },
    { status: HTTP_STATUS[apiErr.code], headers }
  );
}
