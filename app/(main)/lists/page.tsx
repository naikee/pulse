import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSession } from "@/server/auth/session";
import { getMyLists } from "@/features/lists/api";
import { ListCard } from "@/components/lists/list-card";
import { CreateListForm } from "@/components/lists/create-list-form";

export const metadata: Metadata = { title: "Lists" };

export default async function ListsPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const lists = await getMyLists(session.user.id);

  return (
    <div className="mx-auto max-w-xl border-x border-border">
      <div className="sticky top-0 z-10 border-b border-border bg-background/80 px-4 py-3 backdrop-blur">
        <h1 className="text-lg font-bold">Lists</h1>
      </div>

      <div className="p-4">
        <CreateListForm />
      </div>

      {lists.length === 0 ? (
        <div className="px-4 py-16 text-center">
          <p className="text-sm text-muted-foreground">
            You haven&apos;t created any lists yet. Create a list to group people you want to follow together.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-border">
          {lists.map((list) => (
            <ListCard key={list.id} list={list} />
          ))}
        </div>
      )}
    </div>
  );
}
