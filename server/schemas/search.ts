import { z } from "zod";
import { paginationQuerySchema } from "./common";

export const searchTypeSchema = z.enum(["users", "posts", "hashtags", "media"]);

export const searchQuerySchema = paginationQuerySchema.extend({
  q: z.string().trim().min(1, "Search query is required").max(100, "Query must be 100 characters or less"),
  type: searchTypeSchema.default("posts"),
});

export const trendsQuerySchema = paginationQuerySchema.extend({
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export type SearchType = z.infer<typeof searchTypeSchema>;
export type SearchQuery = z.infer<typeof searchQuerySchema>;
export type TrendsQuery = z.infer<typeof trendsQuerySchema>;
