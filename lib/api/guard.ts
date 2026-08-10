import { getSession, type SessionResult } from "@/server/auth/session";
import { Forbidden, Unauthorized } from "./errors";

/** Require an authenticated session or throw 401. */
export async function requireApiUser(): Promise<SessionResult> {
  const session = await getSession();
  if (!session) throw Unauthorized("Authentication required");
  return session;
}

/** Require an authenticated session with one of the given roles or throw 403. */
export async function requireApiRole(...roles: string[]): Promise<SessionResult> {
  const session = await requireApiUser();
  const role = (session.user as Record<string, unknown>)["role"] as string | undefined;
  if (!role || !roles.includes(role)) throw Forbidden("Insufficient permissions");
  return session;
}
