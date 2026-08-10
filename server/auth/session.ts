import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth, type Session } from "@/server/auth";

export type AuthSession = NonNullable<Session["session"]>;
export type AuthUser = NonNullable<Session["user"]>;

export interface SessionResult {
  session: AuthSession;
  user: AuthUser;
}

export async function getSession(): Promise<SessionResult | null> {
  try {
    const h = await headers();
    const result = await auth.api.getSession({ headers: h });
    if (!result?.session || !result?.user) return null;
    return { session: result.session, user: result.user };
  } catch {
    return null;
  }
}

export async function requireSession(): Promise<SessionResult> {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}

export async function requireRole(role: string): Promise<SessionResult> {
  const session = await requireSession();
  const userRole = (session.user as Record<string, unknown>)["role"];
  if (userRole !== role && userRole !== "ADMIN") redirect("/");
  return session;
}
