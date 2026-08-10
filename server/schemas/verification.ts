import { z } from "zod";

export const verificationRequestSchema = z.object({
  category: z
    .string()
    .trim()
    .min(1, "Category is required")
    .max(40, "Category is too long"),
  evidenceUrl: z
    .string()
    .trim()
    .url("Provide a valid URL (website, press article, or main profile)")
    .max(500, "URL is too long")
    .optional()
    .nullable(),
  bio: z.string().trim().max(400, "Bio cannot exceed 400 characters").optional().nullable(),
});

export type VerificationRequestInput = z.infer<typeof verificationRequestSchema>;
