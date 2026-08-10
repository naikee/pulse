import { z } from "zod";
import { paginationQuerySchema } from "./common";

export const notificationsQuerySchema = paginationQuerySchema;

export const markNotificationsReadSchema = z.object({
  ids: z.array(z.string().min(1)).optional(),
});

export type MarkNotificationsReadInput = z.infer<typeof markNotificationsReadSchema>;
