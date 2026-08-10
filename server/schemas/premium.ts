import { z } from "zod";

export const premiumTierSchema = z.object({
  tier: z.enum(["PREMIUM", "PREMIUM_PLUS"]),
});

export type PremiumTierInput = z.infer<typeof premiumTierSchema>;
