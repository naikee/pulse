import { z } from "zod";
import { paginationQuerySchema } from "./common";

export const createCommunitySchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100, "Name must be 100 characters or less"),
  description: z
    .string()
    .trim()
    .max(500, "Description must be 500 characters or less")
    .optional()
    .or(z.literal("").transform(() => undefined)),
  visibility: z.enum(["PUBLIC", "PRIVATE", "HIDDEN"]).default("PUBLIC"),
});

export const updateCommunitySchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  description: z
    .string()
    .trim()
    .max(500)
    .optional()
    .or(z.literal("").transform(() => undefined)),
  visibility: z.enum(["PUBLIC", "PRIVATE", "HIDDEN"]).optional(),
  avatarUrl: z.string().url().optional().or(z.literal("").transform(() => undefined)),
  bannerUrl: z.string().url().optional().or(z.literal("").transform(() => undefined)),
});

export const communitySlugParamsSchema = z.object({
  slug: z.string().min(1),
});

export const communityMembersQuerySchema = paginationQuerySchema;

export const communityPostBodySchema = z.object({
  content: z.string().trim().min(1, "Content is required").max(1000, "Content must be 1000 characters or less"),
});

export const pinPostSchema = z.object({
  postId: z.string().min(1),
});

export const updateMemberRoleSchema = z.object({
  role: z.enum(["MEMBER", "MODERATOR", "ADMIN"]),
});

export const ruleInputSchema = z.object({
  text: z.string().trim().min(1, "Rule text is required").max(300, "Rule must be 300 characters or less"),
});

export type CreateCommunityInput = z.infer<typeof createCommunitySchema>;
export type UpdateCommunityInput = z.infer<typeof updateCommunitySchema>;
export type CommunitySlugParams = z.infer<typeof communitySlugParamsSchema>;
export type UpdateMemberRoleInput = z.infer<typeof updateMemberRoleSchema>;
export type RuleInput = z.infer<typeof ruleInputSchema>;
