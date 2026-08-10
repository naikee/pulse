import { db } from "@/server/db/prisma";

export interface SessionDevice {
  id: string;
  token: string;
  userAgent: string;
  ipAddress: string | null;
  createdAt: string;
  expiresAt: string;
}

/** List a user's active sessions (devices), newest first. */
export async function listUserSessions(userId: string): Promise<SessionDevice[]> {
  const sessions = await db.session.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      token: true,
      userAgent: true,
      ipAddress: true,
      createdAt: true,
      expiresAt: true,
    },
  });
  return sessions.map((s) => ({
    ...s,
    userAgent: s.userAgent ?? "",
    createdAt: s.createdAt.toISOString(),
    expiresAt: s.expiresAt.toISOString(),
  }));
}

/** Revoke one session belonging to the given user (ownership enforced). */
export async function revokeSession(sessionId: string, userId: string): Promise<void> {
  await db.session.deleteMany({ where: { id: sessionId, userId } });
}

/** Revoke every session except the current one. */
export async function revokeAllOtherSessions(userId: string, currentToken: string): Promise<void> {
  await db.session.deleteMany({ where: { userId, NOT: { token: currentToken } } });
}
