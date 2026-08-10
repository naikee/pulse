export {
  ApiError,
  HTTP_STATUS,
  BadRequest,
  Unauthorized,
  Forbidden,
  NotFound,
  MethodNotAllowed,
  Conflict,
  Unprocessable,
  RateLimited,
  toApiError,
  apiError,
} from "./errors";
export type { ApiErrorCode } from "./errors";

export {
  DEFAULT_LIMIT,
  MAX_LIMIT,
  encodeCursor,
  decodeCursor,
  requireValidCursor,
  normalizeLimit,
  buildPageInfo,
} from "./pagination";
export type { PageInfo } from "./pagination";

export { apiResponse, apiPaginated, withApi } from "./response";

export { parseJson, parseQuery, parseParams } from "./validate";

export { requireApiUser, requireApiRole } from "./guard";

export { assertRateLimit, assertActionRateLimit, ipFromRequest } from "./rate-limit";
export type { ApiRateLimitOptions } from "./rate-limit";
