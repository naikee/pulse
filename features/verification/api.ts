import type { Prisma } from "@prisma/client";
import { db } from "@/server/db/prisma";
import { Conflict, NotFound } from "@/lib/api";
import type { VerificationRequestInput } from "@/server/schemas";

export const verificationRequestSelect = {
  id: true,
  status: true,
  category: true,
  evidenceUrl: true,
  bio: true,
  adminNote: true,
  submittedAt: true,
  reviewedAt: true,
} satisfies Prisma.VerificationRequestSelect;

export type VerificationStatus =
  | "NONE"
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "REVOKED";

export interface VerificationState {
  status: VerificationStatus;
  isVerified: boolean;
  request: Prisma.VerificationRequestGetPayload<{
    select: typeof verificationRequestSelect;
  }> | null;
}

export async function getVerificationState(userId: string): Promise<VerificationState> {
  const [profile, latest] = await Promise.all([
    db.profile.findUnique({
      where: { userId },
      select: { isVerified: true },
    }),
    db.verificationRequest.findFirst({
      where: { userId },
      orderBy: { submittedAt: "desc" },
      select: verificationRequestSelect,
    }),
  ]);

  const isVerified = profile?.isVerified ?? false;
  if (!latest) return { status: "NONE", isVerified, request: null };

  const requestStatus = latest.status as "PENDING" | "APPROVED" | "REJECTED" | "REVOKED";
  return { status: requestStatus, isVerified, request: latest };
}

export async function requestVerification(
  userId: string,
  input: VerificationRequestInput
): Promise<VerificationState> {
  const profile = await db.profile.findUnique({
    where: { userId },
    select: { isVerified: true },
  });
  if (!profile) throw NotFound("Profile not found");
  if (profile.isVerified) throw Conflict("Your account is already verified");

  const pending = await db.verificationRequest.findFirst({
    where: { userId, status: "PENDING" },
    select: { id: true },
  });
  if (pending) throw Conflict("You already have a verification request under review");

  await db.verificationRequest.create({
    data: {
      userId,
      category: input.category,
      evidenceUrl: input.evidenceUrl ?? null,
      bio: input.bio ?? null,
    },
  });

  return getVerificationState(userId);
}
