import { z } from "zod";
import { paginationQuerySchema } from "./common";

export const feedTabSchema = z.enum(["following", "recommended", "trending", "latest"]);

export const feedQuerySchema = paginationQuerySchema.extend({
  tab: feedTabSchema.default("following"),
});

export type FeedTab = z.infer<typeof feedTabSchema>;
export type FeedQuery = z.infer<typeof feedQuerySchema>;
