"use client";

import { authClient } from "@/features/auth/client";

export function useAuthSession() {
  return authClient.useSession();
}
