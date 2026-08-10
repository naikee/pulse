"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/server/auth/session";
import { ApiError } from "@/lib/api";
import { markNotificationsRead } from "@/features/notifications/api";

export async function markNotificationsReadAction(): Promise<{ ok: boolean; error?: string }> {
  try {
    const { user } = await requireSession();
    await markNotificationsRead(user.id);
    revalidatePath("/notifications");
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (error) {
    const message = error instanceof ApiError ? error.message : "Failed to mark notifications read";
    return { ok: false, error: message };
  }
}
