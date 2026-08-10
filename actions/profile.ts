"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { db } from "@/server/db/prisma";
import { requireSession } from "@/server/auth/session";
import { isFollowing, isBlocked } from "@/features/profiles/api";
import { getPresignedUploadUrl } from "@/lib/s3/presign";
import { redirect } from "next/navigation";

const profileUpdateSchema = z.object({
  displayName: z.string().min(1, "Display name is required").max(50),
  bio: z.string().max(400).optional().default(""),
  location: z.string().max(100).optional().default(""),
  website: z.string().max(200).url("Invalid URL").or(z.literal("")).optional().default(""),
  avatarUrl: z.string().url().optional().default(""),
  bannerUrl: z.string().url().optional().default(""),
  birthday: z.string().optional(),
});

export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;

export interface ActionResponse<T = void> {
  success: boolean;
  data?: T;
  error?: string;
}

export async function updateProfile(
  input: ProfileUpdateInput
): Promise<ActionResponse> {
  try {
    const { user } = await requireSession();
    const data = profileUpdateSchema.parse(input);

    await db.profile.update({
      where: { userId: user.id },
      data: {
        displayName: data.displayName,
        bio: data.bio || null,
        location: data.location || null,
        website: data.website || null,
        avatarUrl: data.avatarUrl || null,
        bannerUrl: data.bannerUrl || null,
        birthday: data.birthday ? new Date(data.birthday) : null,
      },
    });

    revalidatePath("/settings/profile");
    revalidatePath("/profile/[username]", "page");
    return { success: true };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { success: false, error: error.errors[0]?.message ?? "Validation error" };
    }
    console.error("[updateProfile]", error);
    return { success: false, error: "Failed to update profile" };
  }
}

export async function followUser(targetUsername: string): Promise<ActionResponse<{ isFollowing: boolean }>> {
  try {
    const { user } = await requireSession();
    const target = await db.profile.findUnique({
      where: { username: targetUsername.toLowerCase() },
      select: { userId: true, isProtected: true },
    });

    if (!target) return { success: false, error: "User not found" };
    if (target.userId === user.id) return { success: false, error: "Cannot follow yourself" };

    const blocked = await isBlocked(user.id, target.userId);
    if (blocked) return { success: false, error: "You are blocked by this user" };

    const alreadyFollowing = await isFollowing(user.id, target.userId);

    if (alreadyFollowing) {
      await db.$transaction([
        db.follow.delete({
          where: { followerId_followingId: { followerId: user.id, followingId: target.userId } },
        }),
        db.profile.update({ where: { userId: target.userId }, data: { followersCount: { decrement: 1 } } }),
        db.profile.update({ where: { userId: user.id }, data: { followingCount: { decrement: 1 } } }),
      ]);
      revalidatePath("/profile/[username]", "page");
      return { success: true, data: { isFollowing: false } };
    }

    await db.$transaction([
      db.follow.create({ data: { followerId: user.id, followingId: target.userId } }),
      db.profile.update({ where: { userId: target.userId }, data: { followersCount: { increment: 1 } } }),
      db.profile.update({ where: { userId: user.id }, data: { followingCount: { increment: 1 } } }),
      db.notification.create({
        data: {
          userId: target.userId,
          actorId: user.id,
          type: "FOLLOW",
        },
      }),
    ]);

    revalidatePath("/profile/[username]", "page");
    return { success: true, data: { isFollowing: true } };
  } catch (error) {
    console.error("[followUser]", error);
    return { success: false, error: "Failed to update follow status" };
  }
}

export async function getAvatarUploadUrl(contentType: string): Promise<ActionResponse<{ url: string; publicUrl: string }>> {
  try {
    const { user } = await requireSession();
    const { url, key } = await getPresignedUploadUrl(contentType, "avatars", user.id);
    return { success: true, data: { url, publicUrl: key } };
  } catch (error) {
    console.error("[getAvatarUploadUrl]", error);
    return { success: false, error: "Failed to generate upload URL" };
  }
}

export async function getBannerUploadUrl(contentType: string): Promise<ActionResponse<{ url: string; publicUrl: string }>> {
  try {
    const { user } = await requireSession();
    const { url, key } = await getPresignedUploadUrl(contentType, "banners", user.id);
    return { success: true, data: { url, publicUrl: key } };
  } catch (error) {
    console.error("[getBannerUploadUrl]", error);
    return { success: false, error: "Failed to generate upload URL" };
  }
}

export async function deleteAccount(): Promise<ActionResponse> {
  try {
    const { user } = await requireSession();
    await db.user.delete({ where: { id: user.id } });
    redirect("/login");
  } catch (error) {
    console.error("[deleteAccount]", error);
    return { success: false, error: "Failed to delete account" };
  }
}
