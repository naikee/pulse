import { z } from "zod";

/** Shared REST query params: `limit` (coerced) and optional opaque `cursor`. */
export const paginationQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().min(1).optional(),
});

/** Route param schema for `username`-keyed endpoints. */
export const usernameParamsSchema = z.object({
  username: z
    .string()
    .min(1)
    .max(64)
    .regex(/^[a-zA-Z0-9_]+$/, "username may only contain letters, numbers, and underscores"),
});

export type PaginationQuery = z.infer<typeof paginationQuerySchema>;
export type UsernameParams = z.infer<typeof usernameParamsSchema>;
