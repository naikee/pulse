import { z } from "zod";
import { paginationQuerySchema } from "./common";

export const createListSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100, "Name must be 100 characters or less"),
  description: z
    .string()
    .trim()
    .max(300, "Description must be 300 characters or less")
    .optional()
    .or(z.literal("").transform(() => undefined)),
  isPrivate: z.boolean().default(false),
});

export const updateListSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100).optional(),
  description: z
    .string()
    .trim()
    .max(300)
    .optional()
    .or(z.literal("").transform(() => undefined)),
  isPrivate: z.boolean().optional(),
});

export const listIdParamsSchema = z.object({
  id: z.string().min(1),
});

export const listMemberParamsSchema = listIdParamsSchema.extend({
  userId: z.string().min(1),
});

export const listMemberBodySchema = z.object({
  userId: z.string().min(1),
});

export const listMembersQuerySchema = paginationQuerySchema;

export type CreateListInput = z.infer<typeof createListSchema>;
export type UpdateListInput = z.infer<typeof updateListSchema>;
export type ListIdParams = z.infer<typeof listIdParamsSchema>;
export type ListMemberParams = z.infer<typeof listMemberParamsSchema>;
export type ListMemberBody = z.infer<typeof listMemberBodySchema>;
