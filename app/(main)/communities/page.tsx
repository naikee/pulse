import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSession } from "@/server/auth/session";
import { getCommunities } from "@/features/communities/api";
import { CommunityCard } from "@/components/communities/community-card";
import { CreateCommunityForm } from "@/components/communities/create-community-form";

export const metadata: Metadata = { title: "Communities" };

export default async function CommunitiesPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const result = await getCommunities(session.user.id, undefined, 20);

  return (
    <div className="mx-auto max-w-xl border-x border-border">
      <div className="sticky top-0 z-10 border-b border-border bg-background/80 px-4 py-3 backdrop-blur">
        <h1 className="text-lg font-bold">Communities</h1>
        <p className="text-sm text-muted-foreground">Groups for people with shared interests.</p>
      </div>

      <div className="p-4">
        <CreateCommunityForm />
      </div>

      {result.items.length === 0 ? (
        <div className="px-4 py-16 text-center">
          <p className="text-sm text-muted-foreground">
            No communities yet. Create one to start a group.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-border">
          {result.items.map((community) => (
            <CommunityCard key={community.id} community={community} />
          ))}
        </div>
      )}
    </div>
  );
}
