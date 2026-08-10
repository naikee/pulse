import { z } from "zod";
import { paginationQuerySchema } from "./common";

export const engagementPostIdParamsSchema = z.object({
  id: z.string().min(1),
});

export const bookmarksQuerySchema = paginationQuerySchema;

export type EngagementPostIdParams = z.infer<typeof engagementPostIdParamsSchema>;
