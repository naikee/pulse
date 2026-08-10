import { z } from "zod";
import { paginationQuerySchema } from "./common";

export const POST_MAX_LENGTH = 1000;
export const POST_MAX_LENGTH_PREMIUM = 5000;

export const createPostSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Post cannot be empty")
    .max(POST_MAX_LENGTH_PREMIUM, `Post cannot exceed ${POST_MAX_LENGTH_PREMIUM} characters`),
  scheduledFor: z.string().datetime({ offset: true }).optional().nullable(),
  isDraft: z.boolean().optional().default(false),
});

export type CreatePostInput = z.infer<typeof createPostSchema>;

export const createReplySchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Reply cannot be empty")
    .max(POST_MAX_LENGTH_PREMIUM, `Reply cannot exceed ${POST_MAX_LENGTH_PREMIUM} characters`),
});

export type CreateReplyInput = z.infer<typeof createReplySchema>;

export const editPostSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Post cannot be empty")
    .max(POST_MAX_LENGTH_PREMIUM, `Post cannot exceed ${POST_MAX_LENGTH_PREMIUM} characters`),
});

export type EditPostInput = z.infer<typeof editPostSchema>;

export const postIdParamsSchema = z.object({
  id: z.string().min(1, "Post id is required"),
});

export type PostIdParams = z.infer<typeof postIdParamsSchema>;

export const postRepliesQuerySchema = paginationQuerySchema;

export type PostRepliesQuery = z.infer<typeof postRepliesQuerySchema>;
