import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSession } from "@/server/auth/session";
import { getUsers } from "@/features/admin/api";
import { AdminUserList } from "@/components/admin/user-list";

export const metadata: Metadata = { title: "Users" };

export default async function AdminUsersPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const role = (session.user as Record<string, unknown>).role as string | undefined;
  if (role !== "ADMIN") redirect("/admin");

  const result = await getUsers(undefined, undefined, 20);
  const initialUsers = {
    data: result.items,
    meta: { nextCursor: result.nextCursor, hasMore: result.hasMore, count: result.items.length },
  };

  return (
    <div>
      <h1 className="text-2xl font-extrabold tracking-tight">Users</h1>
      <p className="mt-1 text-sm text-muted-foreground">Manage accounts, bans, and roles</p>
      <div className="mt-6">
        <AdminUserList initialUsers={initialUsers} />
      </div>
    </div>
  );
}
