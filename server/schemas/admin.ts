import { z } from "zod";
import { paginationQuerySchema } from "./common";

const ReportStatusEnum = z.enum(["PENDING", "REVIEWING", "ACTIONED", "DISMISSED"]);
const ReportTargetEnum = z.enum(["POST", "USER", "PROFILE", "COMMUNITY", "MESSAGE"]);
const UserRoleEnum = z.enum(["USER", "MODERATOR", "ADMIN"]);
const VerificationStatusEnum = z.enum(["PENDING", "APPROVED", "REJECTED", "REVOKED"]);

export const reportsQuerySchema = paginationQuerySchema.extend({
  status: ReportStatusEnum.optional(),
  targetType: ReportTargetEnum.optional(),
});

export const resolveReportSchema = z.object({
  status: ReportStatusEnum,
  note: z.string().trim().max(1000).optional(),
});

export const usersQuerySchema = paginationQuerySchema.extend({
  q: z.string().trim().max(100).optional(),
});

export const banUserSchema = z.object({
  reason: z.string().trim().min(1).max(500),
  durationDays: z.number().int().min(1).max(3650).optional(),
});

export const updateUserRoleSchema = z.object({
  role: UserRoleEnum,
});

export const auditQuerySchema = paginationQuerySchema;

export const verificationsQuerySchema = paginationQuerySchema.extend({
  status: VerificationStatusEnum.optional(),
});

export const reviewVerificationSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED"]),
  note: z.string().trim().max(500).optional(),
});

export const adminIdParamsSchema = z.object({ id: z.string().min(1) });

export type ReportsQuery = z.infer<typeof reportsQuerySchema>;
export type ResolveReportInput = z.infer<typeof resolveReportSchema>;
export type UsersQuery = z.infer<typeof usersQuerySchema>;
export type BanUserInput = z.infer<typeof banUserSchema>;
export type UpdateUserRoleInput = z.infer<typeof updateUserRoleSchema>;
export type VerificationsQuery = z.infer<typeof verificationsQuerySchema>;
export type ReviewVerificationInput = z.infer<typeof reviewVerificationSchema>;
export type AdminIdParams = z.infer<typeof adminIdParamsSchema>;
