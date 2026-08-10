"use server";

import { redirect } from "next/navigation";
import { requireSession } from "@/server/auth/session";
import { db } from "@/server/db/prisma";
import { ApiError, NotFound } from "@/lib/api";
import { getOrCreateDirectConversation } from "@/features/messages/api";

export async function startDirectConversationAction(
  username: string
): Promise<{ conversationId?: string; error?: string }> {
  try {
    const { user } = await requireSession();

    const profile = await db.profile.findUnique({
      where: { username },
      select: { userId: true },
    });
    if (!profile) throw NotFound("User not found");

    const conversationId = await getOrCreateDirectConversation(user.id, profile.userId);
    redirect(`/messages/${conversationId}`);
  } catch (error) {
    if (error instanceof ApiError) return { error: error.message };
    throw error;
  }
}
