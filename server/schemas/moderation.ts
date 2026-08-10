import { z } from "zod";

export const blockMuteParamsSchema = z.object({
  username: z
    .string()
    .min(1)
    .max(64)
    .regex(/^[a-zA-Z0-9_]+$/, "username may only contain letters, numbers, and underscores"),
});

export const muteBodySchema = z.object({
  expiresInDays: z.coerce.number().int().min(1).max(90).optional(),
});

export const reportBodySchema = z.object({
  targetType: z.enum(["POST", "USER", "PROFILE", "COMMUNITY", "MESSAGE"]),
  targetId: z.string().min(1),
  reason: z.enum([
    "SPAM",
    "HARASSMENT",
    "HATE_SPEECH",
    "NUDITY",
    "VIOLENCE",
    "ILLEGAL",
    "COPYRIGHT",
    "MISINFORMATION",
    "SELF_HARM",
    "OTHER",
  ]),
  details: z.string().trim().max(1000).optional().or(z.literal("").transform(() => undefined)),
});

export const sensitiveBodySchema = z.object({
  sensitiveType: z.enum(["SENSITIVE", "NSFW", "SPOILER"]).nullable(),
});

export type BlockMuteParams = z.infer<typeof blockMuteParamsSchema>;
export type MuteBody = z.infer<typeof muteBodySchema>;
export type ReportBody = z.infer<typeof reportBodySchema>;
export type SensitiveBody = z.infer<typeof sensitiveBodySchema>;
