import { z } from "zod";
import { paginationQuerySchema } from "./common";

export const conversationsQuerySchema = paginationQuerySchema;

export const messagesQuerySchema = paginationQuerySchema;

export const createConversationSchema = z.object({
  userId: z.string().min(1, "userId is required"),
});

export const createMessageSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Message cannot be empty")
    .max(4000, "Message must be at most 4000 characters"),
});

export const conversationIdParamsSchema = z.object({
  id: z.string().min(1),
});

export type CreateConversationInput = z.infer<typeof createConversationSchema>;
export type CreateMessageInput = z.infer<typeof createMessageSchema>;
export type ConversationIdParams = z.infer<typeof conversationIdParamsSchema>;
